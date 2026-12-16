import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  Building2,
  Calendar,
  CheckCircle2,
  Globe,
  MapPin,
  ShieldCheck,
  Star,
  Stethoscope,
} from 'lucide-react';
import type { ProviderType, VerificationStatus } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';

interface ProviderDetailResponse {
  id: string;
  providerType?: ProviderType;
  displayName?: string;
  name?: string;
  fullName?: string;
  city: string;
  state: string;
  verificationStatus: VerificationStatus;
  licenseNumberMasked?: string;
  councilName?: string;
  specialties?: string[];
  languages?: string[];
  yearsExperience?: number;
  ratingAverage?: number;
  reviewCount?: number;
  hourlyRateInr?: number;
  visitRateInr?: number;
  startingRateInr?: number;
  bio?: string;
  description?: string;
  availabilityLabel?: string;
  verifiedRosterCount?: number;
}

export function ProviderProfilePage() {
  const { id } = useParams<{ id: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const isAgency = location.pathname.startsWith('/agencies');
  const providerType: ProviderType = isAgency ? 'AGENCY' : 'INDEPENDENT_NURSE';
  const endpoint = isAgency ? `/agencies/${id}` : `/nurses/${id}`;

  const profileQuery = useQuery({
    queryKey: ['provider-profile', providerType, id],
    enabled: Boolean(id),
    queryFn: async () => {
      const res = await apiClient.get<ProviderDetailResponse>(endpoint);
      return res.data;
    },
  });

  const provider = profileQuery.data;
  const displayName =
    provider?.displayName ?? provider?.name ?? provider?.fullName ?? 'Care Provider';
  const hourlyRate = provider?.hourlyRateInr ?? provider?.startingRateInr ?? 0;
  const bio =
    provider?.bio ??
    provider?.description ??
    'Verified clinical care provider registered on CareBridge.';

  const handleBookShift = () => {
    if (!id) return;
    navigate(
      `/bookings/new?providerType=${encodeURIComponent(providerType)}&providerId=${encodeURIComponent(
        id
      )}`
    );
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopNavBar />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6">
          <Link
            to="/marketplace"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-[#0E8492]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Marketplace</span>
          </Link>
        </div>

        {profileQuery.isLoading ? (
          <LoadingSkeleton variant="card" count={2} />
        ) : profileQuery.isError ? (
          <ErrorBanner
            error={parseProblemDetails(profileQuery.error)}
            onRetry={() => profileQuery.refetch()}
          />
        ) : !provider ? (
          <EmptyState
            title="Provider not found"
            description="The requested nurse or agency profile could not be located."
            actionLabel="Browse Marketplace"
            onAction={() => navigate('/marketplace')}
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* Main Profile Details */}
            <div className="lg:col-span-8 space-y-6">
              <Card>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-[#EFFCFC] text-[#0E8492] border border-teal-200">
                      {isAgency ? (
                        <Building2 className="h-8 w-8" aria-hidden="true" />
                      ) : (
                        <Stethoscope className="h-8 w-8" aria-hidden="true" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="font-display text-2xl font-bold text-slate-900">
                          {displayName}
                        </h1>
                        <Badge status={provider.verificationStatus} />
                      </div>

                      <p className="mt-1 text-sm text-slate-600 flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        <span>
                          {provider.city}, {provider.state}
                        </span>
                      </p>

                      <div className="mt-3 flex flex-wrap items-center gap-4 text-sm text-slate-700">
                        <span className="inline-flex items-center gap-1 font-semibold">
                          <Star
                            className="h-4 w-4 fill-amber-400 text-amber-400"
                            aria-hidden="true"
                          />
                          {(provider.ratingAverage ?? 0) > 0
                            ? (provider.ratingAverage ?? 0).toFixed(1)
                            : 'New'}
                          <span className="text-slate-500 font-normal">
                            ({provider.reviewCount ?? 0} reviews)
                          </span>
                        </span>
                        {provider.yearsExperience !== undefined && (
                          <span>{provider.yearsExperience}+ years experience</span>
                        )}
                        {isAgency && provider.verifiedRosterCount !== undefined && (
                          <span>{provider.verifiedRosterCount} verified nurses on roster</span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-6 border-t border-slate-100">
                  <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                    Clinical Bio
                  </h2>
                  <p className="mt-2 text-sm sm:text-base text-slate-700 leading-relaxed">
                    {bio}
                  </p>
                </div>

                {provider.specialties && provider.specialties.length > 0 && (
                  <div className="mt-6 pt-6 border-t border-slate-100">
                    <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">
                      Clinical Specialties
                    </h2>
                    <div className="mt-3 flex flex-wrap gap-2">
                      {provider.specialties.map((spec) => (
                        <span
                          key={spec}
                          className="inline-flex items-center gap-1.5 rounded-full bg-[#EFFCFC] border border-teal-200 px-3 py-1 text-xs font-medium text-[#0F6976]"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          {spec}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-6 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {provider.councilName && (
                    <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/70">
                      <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                        <ShieldCheck className="h-4 w-4 text-[#0E8492]" aria-hidden="true" />
                        Registration &amp; Council
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {provider.councilName}
                      </p>
                      {provider.licenseNumberMasked && (
                        <p className="mt-0.5 text-xs font-mono text-slate-600">
                          License: {provider.licenseNumberMasked}
                        </p>
                      )}
                    </div>
                  )}

                  {provider.languages && provider.languages.length > 0 && (
                    <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/70">
                      <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                        <Globe className="h-4 w-4 text-[#0E8492]" aria-hidden="true" />
                        Languages Spoken
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {provider.languages.join(', ')}
                      </p>
                    </div>
                  )}
                </div>
              </Card>
            </div>

            {/* Right Sidebar: Rates & Book CTA */}
            <div className="lg:col-span-4">
              <Card className="sticky top-24">
                <h2 className="font-display text-lg font-bold text-slate-900">
                  Shift Rates &amp; Booking
                </h2>

                <div className="mt-4 space-y-3">
                  <div className="flex items-baseline justify-between rounded-xl bg-slate-50 px-4 py-3 border border-slate-200/80">
                    <span className="text-sm text-slate-600">Hourly Care Rate</span>
                    <span className="font-display text-2xl font-bold text-[#1E3C66] tabular-nums">
                      ₹{hourlyRate.toLocaleString('en-IN')}
                      <span className="text-xs font-normal text-slate-500">/hr</span>
                    </span>
                  </div>

                  {provider.visitRateInr !== undefined && provider.visitRateInr > 0 && (
                    <div className="flex items-baseline justify-between rounded-xl bg-slate-50 px-4 py-3 border border-slate-200/80">
                      <span className="text-sm text-slate-600">Standard Visit Rate</span>
                      <span className="font-display text-lg font-bold text-slate-900 tabular-nums">
                        ₹{provider.visitRateInr.toLocaleString('en-IN')}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-2 text-xs text-slate-600">
                  <Calendar className="h-4 w-4 text-[#0E8492] shrink-0" aria-hidden="true" />
                  <span>
                    {provider.availabilityLabel ?? 'Available for scheduled shifts'}
                  </span>
                </div>

                <Button
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={handleBookShift}
                  className="mt-6"
                >
                  Book Shift
                </Button>

                <p className="mt-3 text-center text-xs text-slate-500">
                  10% platform fee applies at checkout. Free cancellation before nurse dispatch.
                </p>
              </Card>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default ProviderProfilePage;
