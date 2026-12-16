import { useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Building2,
  Clock,
  Headphones,
  MapPin,
  Search,
  ShieldCheck,
  Star,
  Stethoscope,
  UserCheck,
} from 'lucide-react';
import type {
  MarketplaceProviderSummary,
  PaginatedResponse,
  ServiceCategoryDTO,
} from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';

function unwrapList<T>(payload: T[] | PaginatedResponse<T> | { data: T[] }): T[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (payload && Array.isArray(payload.data)) {
    return payload.data;
  }
  return [];
}

function getProfileRoute(provider: MarketplaceProviderSummary): string {
  return provider.providerType === 'AGENCY'
    ? `/agencies/${provider.id}`
    : `/nurses/${provider.id}`;
}

export function LandingMarketplacePage() {
  const navigate = useNavigate();
  const agenciesOnly = useLocation().pathname === '/agencies';

  const [cityInput, setCityInput] = useState('');
  const [specialtyInput, setSpecialtyInput] = useState('');
  const [appliedCity, setAppliedCity] = useState('');
  const [appliedSpecialty, setAppliedSpecialty] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>('');

  const categoriesQuery = useQuery({
    queryKey: ['service-categories'],
    queryFn: async () => {
      const res = await apiClient.get<ServiceCategoryDTO[] | { data: ServiceCategoryDTO[] }>(
        '/services/categories'
      );
      return unwrapList(res.data);
    },
  });

  const providersQuery = useQuery({
    queryKey: ['marketplace-providers', appliedCity, appliedSpecialty, selectedCategoryId, agenciesOnly],
    queryFn: async () => {
      const params: Record<string, string> = {};
      if (appliedCity.trim()) params.city = appliedCity.trim();
      if (appliedSpecialty.trim()) params.specialty = appliedSpecialty.trim();
      if (selectedCategoryId) params.serviceCategoryId = selectedCategoryId;
      if (agenciesOnly) params.providerType = 'AGENCY';

      const res = await apiClient.get<
        MarketplaceProviderSummary[] | PaginatedResponse<MarketplaceProviderSummary>
      >('/marketplace/providers', { params });
      return unwrapList(res.data);
    },
  });

  const handleSearchSubmit = (e: FormEvent) => {
    e.preventDefault();
    setAppliedCity(cityInput);
    setAppliedSpecialty(specialtyInput);
  };

  const handleResetFilters = () => {
    setCityInput('');
    setSpecialtyInput('');
    setAppliedCity('');
    setAppliedSpecialty('');
    setSelectedCategoryId('');
  };

  const categories = categoriesQuery.data ?? [];
  const providers = providersQuery.data ?? [];

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopNavBar />

      {/* Hero Section */}
      <section className="bg-gradient-to-br from-[#0E8492] via-[#13657E] to-[#1E3C66] text-white">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50 border border-white/20">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              INC &amp; State Nursing Council Verified Marketplace
            </span>

            <h1 className="mt-4 font-display text-3xl sm:text-4xl lg:text-5xl font-bold tracking-tight leading-tight">
              Verified Home Nursing Care, On Your Schedule
            </h1>

            <p className="mt-3 text-base sm:text-lg text-teal-50/90 max-w-2xl">
              Book credential-verified independent nurses and licensed home care agencies for
              post-op recovery, elder care, ICU support, and pediatric nursing.
            </p>
          </div>

          {/* City & Specialty Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="mt-8 rounded-2xl bg-white p-3 shadow-lg sm:p-4 max-w-4xl"
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
              <div className="sm:col-span-4 relative">
                <MapPin
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Filter by city"
                  placeholder="City (e.g. Bengaluru, Mumbai)"
                  value={cityInput}
                  onChange={(e) => setCityInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E8492]/20"
                />
              </div>

              <div className="sm:col-span-5 relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  aria-label="Filter by specialty or care need"
                  placeholder="Specialty (e.g. Post-Op Care, ICU, Elder Care)"
                  value={specialtyInput}
                  onChange={(e) => setSpecialtyInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0E8492]/20"
                />
              </div>

              <div className="sm:col-span-3 flex gap-2">
                <Button type="submit" variant="primary" size="md" fullWidth>
                  Search Care
                </Button>
              </div>
            </div>
          </form>

          {/* Trust Badges */}
          <div className="mt-6 flex flex-wrap items-center gap-4 sm:gap-8 text-xs sm:text-sm text-teal-50">
            <span className="inline-flex items-center gap-2 font-medium">
              <ShieldCheck className="h-4 w-4 text-teal-200" aria-hidden="true" />
              INC/SNC Verified
            </span>
            <span className="inline-flex items-center gap-2 font-medium">
              <UserCheck className="h-4 w-4 text-teal-200" aria-hidden="true" />
              Background Checked
            </span>
            <span className="inline-flex items-center gap-2 font-medium">
              <Headphones className="h-4 w-4 text-teal-200" aria-hidden="true" />
              24/7 Support
            </span>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Service Category Filter Pills */}
        <section aria-label="Service categories" className="mb-8">
          <div className="flex items-center justify-between gap-4 mb-3">
            <h2 className="font-display text-lg font-bold text-slate-900">
              Browse by Care Specialty
            </h2>
            {(appliedCity || appliedSpecialty || selectedCategoryId) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-[#0E8492] hover:text-[#0F6976] underline-offset-2 hover:underline"
              >
                Reset all filters
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setSelectedCategoryId('')}
              className={[
                'rounded-full px-4 py-2 text-xs sm:text-sm font-medium border transition-colors',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]',
                selectedCategoryId === ''
                  ? 'bg-[#0E8492] text-white border-[#0E8492] shadow-xs'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
              ].join(' ')}
            >
              All Services
            </button>

            {categories.map((cat) => {
              const isActive = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(isActive ? '' : cat.id)}
                  className={[
                    'rounded-full px-4 py-2 text-xs sm:text-sm font-medium border transition-colors',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]',
                    isActive
                      ? 'bg-[#0E8492] text-white border-[#0E8492] shadow-xs'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-slate-300 hover:bg-slate-50',
                  ].join(' ')}
                >
                  {cat.name}
                </button>
              );
            })}
          </div>
        </section>

        {/* Providers Grid */}
        <section aria-label="Verified care providers">
          <div className="mb-5 flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-slate-900">
              Verified Nurses &amp; Agencies
            </h2>
            {!providersQuery.isLoading && !providersQuery.isError && (
              <p className="text-sm text-slate-600">
                Showing <span className="font-semibold text-slate-900">{providers.length}</span>{' '}
                {providers.length === 1 ? 'provider' : 'providers'}
              </p>
            )}
          </div>

          {providersQuery.isLoading ? (
            <LoadingSkeleton variant="card" count={6} />
          ) : providersQuery.isError ? (
            <ErrorBanner
              error={parseProblemDetails(providersQuery.error)}
              onRetry={() => providersQuery.refetch()}
            />
          ) : providers.length === 0 ? (
            <EmptyState
              title="No matching providers found"
              description="Try clearing your city or specialty filters to view all verified nurses and nursing agencies."
              actionLabel="Reset Filters"
              onAction={handleResetFilters}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {providers.map((provider) => {
                const isAgency = provider.providerType === 'AGENCY';
                const profileUrl = getProfileRoute(provider);
                const bookUrl = `/bookings/new?providerType=${encodeURIComponent(
                  provider.providerType
                )}&providerId=${encodeURIComponent(provider.id)}${
                  selectedCategoryId
                    ? `&serviceCategoryId=${encodeURIComponent(selectedCategoryId)}`
                    : ''
                }`;

                return (
                  <Card
                    key={`${provider.providerType}-${provider.id}`}
                    variant="interactive"
                    className="flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EFFCFC] text-[#0E8492] border border-teal-200 font-semibold">
                            {isAgency ? (
                              <Building2 className="h-5 w-5" aria-hidden="true" />
                            ) : (
                              <Stethoscope className="h-5 w-5" aria-hidden="true" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h3 className="truncate font-display text-base font-bold text-slate-900">
                              {provider.displayName}
                            </h3>
                            <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                              <MapPin className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                              <span className="truncate">
                                {provider.city}, {provider.state}
                              </span>
                            </p>
                          </div>
                        </div>

                        <Badge status={provider.verificationStatus} />
                      </div>

                      <div className="mt-4 flex flex-wrap items-center gap-3 text-xs text-slate-600">
                        <span className="inline-flex items-center gap-1 font-medium text-slate-800">
                          <Star
                            className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                            aria-hidden="true"
                          />
                          {provider.ratingAverage > 0 ? provider.ratingAverage.toFixed(1) : 'New'}
                          <span className="text-slate-500 font-normal">
                            ({provider.reviewCount})
                          </span>
                        </span>
                        <span aria-hidden="true" className="text-slate-300">
                          •
                        </span>
                        <span>{provider.yearsExperience}+ yrs exp</span>
                        <span aria-hidden="true" className="text-slate-300">
                          •
                        </span>
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {provider.availabilityLabel}
                        </span>
                      </div>

                      {provider.specialties.length > 0 && (
                        <div className="mt-4 flex flex-wrap gap-1.5">
                          {provider.specialties.slice(0, 3).map((spec) => (
                            <span
                              key={spec}
                              className="rounded-md bg-slate-100 px-2.5 py-1 text-[11px] font-medium text-slate-700"
                            >
                              {spec}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <div className="flex items-baseline justify-between mb-3">
                        <span className="text-xs text-slate-500">Starting rate</span>
                        <span className="font-display text-lg font-bold text-[#1E3C66] tabular-nums">
                          ₹{provider.startingRateInr.toLocaleString('en-IN')}
                          <span className="text-xs font-normal text-slate-500">/hr</span>
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => navigate(profileUrl)}
                        >
                          View Profile
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => navigate(bookUrl)}
                        >
                          Book Shift
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}

export default LandingMarketplacePage;
