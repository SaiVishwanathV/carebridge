import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  LayoutDashboard,
  Save,
  Stethoscope,
} from 'lucide-react';
import type {
  PaginatedResponse,
  ProblemDetails,
  ServiceCategoryDTO,
  VerificationStatus,
} from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';

const NURSE_NAV_ITEMS: PortalNavItem[] = [
  {
    label: 'Dashboard',
    to: '/nurse',
    end: true,
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Booking Requests',
    to: '/nurse/bookings',
    icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Profile & Services',
    to: '/nurse/profile',
    icon: <Stethoscope className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Credentials Vault',
    to: '/nurse/credentials',
    icon: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
  },
];

interface NurseServiceSetting {
  serviceCategoryId: string;
  customRateInr?: number;
  isEnabled?: boolean;
}

interface NurseProfileDTO {
  id: string;
  verificationStatus: VerificationStatus;
  registrationNumber?: string;
  licenseNumber?: string;
  councilName?: string;
  registrationCouncil?: string;
  specialties?: string[];
  yearsExperience?: number;
  city?: string;
  state?: string;
  bio?: string;
  hourlyRateInr?: number;
  visitRateInr?: number;
  isAvailable?: boolean;
  serviceCategoryIds?: string[];
  services?: NurseServiceSetting[];
}

function unwrapServices(
  payload: ServiceCategoryDTO[] | PaginatedResponse<ServiceCategoryDTO> | { data?: ServiceCategoryDTO[] } | null | undefined
): ServiceCategoryDTO[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

export function NurseProfilePage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ProblemDetails | null>(null);

  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('NOT_SUBMITTED');
  const [registrationNumber, setRegistrationNumber] = useState('');
  const [councilName, setCouncilName] = useState('');
  const [specialtiesText, setSpecialtiesText] = useState('');
  const [yearsExperience, setYearsExperience] = useState('0');
  const [city, setCity] = useState('');
  const [stateName, setStateName] = useState('');
  const [bio, setBio] = useState('');
  const [hourlyRateInr, setHourlyRateInr] = useState('500');
  const [visitRateInr, setVisitRateInr] = useState('800');
  const [isAvailable, setIsAvailable] = useState(true);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<ProblemDetails | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  const [catalogServices, setCatalogServices] = useState<ServiceCategoryDTO[]>([]);
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [savingServices, setSavingServices] = useState(false);
  const [servicesError, setServicesError] = useState<ProblemDetails | null>(null);
  const [servicesSaved, setServicesSaved] = useState(false);

  const loadProfileAndServices = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [profileRes, servicesRes] = await Promise.all([
        apiClient.get<NurseProfileDTO>('/nurses/me'),
        apiClient
          .get<ServiceCategoryDTO[] | PaginatedResponse<ServiceCategoryDTO>>('/services')
          .catch(() => ({ data: [] as ServiceCategoryDTO[] })),
      ]);

      const data = profileRes.data;
      setVerificationStatus(data.verificationStatus ?? 'NOT_SUBMITTED');
      setRegistrationNumber(data.registrationNumber ?? data.licenseNumber ?? '');
      setCouncilName(data.councilName ?? data.registrationCouncil ?? '');
      setSpecialtiesText((data.specialties ?? []).join(', '));
      setYearsExperience(String(data.yearsExperience ?? 0));
      setCity(data.city ?? '');
      setStateName(data.state ?? '');
      setBio(data.bio ?? '');
      setHourlyRateInr(String(data.hourlyRateInr ?? 500));
      setVisitRateInr(String(data.visitRateInr ?? 800));
      setIsAvailable(data.isAvailable ?? true);

      const servicesList = unwrapServices(servicesRes.data);
      setCatalogServices(servicesList);

      if (Array.isArray(data.serviceCategoryIds) && data.serviceCategoryIds.length > 0) {
        setSelectedServiceIds(data.serviceCategoryIds);
      } else if (Array.isArray(data.services) && data.services.length > 0) {
        setSelectedServiceIds(
          data.services
            .filter((s) => s.isEnabled !== false)
            .map((s) => s.serviceCategoryId)
        );
      } else {
        setSelectedServiceIds([]);
      }
    } catch (err) {
      setLoadError(parseProblemDetails(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadProfileAndServices();
  }, [loadProfileAndServices]);

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingProfile(true);
    setProfileError(null);
    setProfileSaved(false);

    const parsedSpecialties = specialtiesText
      .split(',')
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    try {
      const res = await apiClient.patch<NurseProfileDTO>('/nurses/me', {
        registrationNumber: registrationNumber.trim(),
        councilName: councilName.trim(),
        specialties: parsedSpecialties,
        yearsExperience: Math.max(0, Number(yearsExperience) || 0),
        city: city.trim(),
        state: stateName.trim() || undefined,
        bio: bio.trim(),
        hourlyRateInr: Math.max(0, Number(hourlyRateInr) || 0),
        visitRateInr: Math.max(0, Number(visitRateInr) || 0),
        isAvailable,
      });

      setVerificationStatus(res.data.verificationStatus ?? verificationStatus);
      setProfileSaved(true);
    } catch (err) {
      setProfileError(parseProblemDetails(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const toggleService = (serviceId: string) => {
    setServicesSaved(false);
    setSelectedServiceIds((prev) =>
      prev.includes(serviceId)
        ? prev.filter((id) => id !== serviceId)
        : [...prev, serviceId]
    );
  };

  const handleSaveServices = async () => {
    setSavingServices(true);
    setServicesError(null);
    setServicesSaved(false);

    try {
      await apiClient.put('/nurses/me/services', {
        serviceCategoryIds: selectedServiceIds,
        serviceIds: selectedServiceIds,
      });
      setServicesSaved(true);
    } catch (err) {
      setServicesError(parseProblemDetails(err));
    } finally {
      setSavingServices(false);
    }
  };

  return (
    <PortalLayout
      portalType="nurse"
      navItems={NURSE_NAV_ITEMS}
      title="Nurse Profile & Services"
      subtitle="Update your INC/SNC registration, specialties, clinical rates, and enabled care categories."
      headerActions={
        <div className="flex items-center gap-3">
          <Badge status={verificationStatus} />
          <Link to="/nurse">
            <Button variant="outline" size="sm">
              Back to Dashboard
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {loadError && <ErrorBanner error={loadError} onRetry={loadProfileAndServices} />}

        {loading ? (
          <LoadingSkeleton variant="card" count={2} />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Clinical Profile & Rates (PATCH /nurses/me) */}
            <section aria-label="Clinical profile details" className="lg:col-span-7">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Registration &amp; Clinical Profile</CardTitle>
                    <CardDescription>
                      Ensure your INC/SNC registration details match your uploaded certificates.
                    </CardDescription>
                  </div>
                </CardHeader>

                <form onSubmit={handleSaveProfile} className="space-y-4">
                  {profileError && (
                    <ErrorBanner
                      error={profileError}
                      onDismiss={() => setProfileError(null)}
                    />
                  )}

                  {profileSaved && (
                    <div
                      role="status"
                      className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Nurse profile and rates saved successfully.</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="INC / SNC Registration Number"
                      required
                      placeholder="e.g. INC-RN-2021-48921"
                      value={registrationNumber}
                      onChange={(e) => setRegistrationNumber(e.target.value)}
                    />

                    <Input
                      label="State Nursing Council Name"
                      required
                      placeholder="e.g. Karnataka State Nursing Council"
                      value={councilName}
                      onChange={(e) => setCouncilName(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Input
                      label="Years of Experience"
                      type="number"
                      min={0}
                      max={60}
                      required
                      value={yearsExperience}
                      onChange={(e) => setYearsExperience(e.target.value)}
                    />

                    <Input
                      label="City"
                      required
                      placeholder="e.g. Bengaluru"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                    />

                    <Input
                      label="State"
                      placeholder="e.g. Karnataka"
                      value={stateName}
                      onChange={(e) => setStateName(e.target.value)}
                    />
                  </div>

                  <Input
                    label="Clinical Specialties"
                    placeholder="e.g. ICU Care, Post-Operative Care, Geriatric Nursing"
                    helperText="Separate multiple specialties with commas."
                    value={specialtiesText}
                    onChange={(e) => setSpecialtiesText(e.target.value)}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Hourly Rate (INR)"
                      type="number"
                      min={0}
                      required
                      value={hourlyRateInr}
                      onChange={(e) => setHourlyRateInr(e.target.value)}
                    />

                    <Input
                      label="Per-Visit Rate (INR)"
                      type="number"
                      min={0}
                      required
                      value={visitRateInr}
                      onChange={(e) => setVisitRateInr(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="nurse-bio"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Clinical Bio
                    </label>
                    <textarea
                      id="nurse-bio"
                      rows={4}
                      value={bio}
                      onChange={(e) => setBio(e.target.value)}
                      placeholder="Describe your hospital experience, certifications, and home-care focus..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                    />
                  </div>

                  <label className="flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isAvailable}
                      onChange={(e) => setIsAvailable(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 text-[#0E8492] focus:ring-[#0E8492]"
                    />
                    <div>
                      <span className="block text-sm font-medium text-slate-900">
                        Available for New Bookings
                      </span>
                      <span className="block text-xs text-slate-600">
                        When enabled, patients can discover your profile and send visit requests.
                      </span>
                    </div>
                  </label>

                  <div className="flex justify-end pt-2">
                    <Button
                      type="submit"
                      variant="primary"
                      loading={savingProfile}
                      disabled={savingProfile}
                      leftIcon={<Save className="h-4 w-4" />}
                    >
                      Save Profile &amp; Rates
                    </Button>
                  </div>
                </form>
              </Card>
            </section>

            {/* Right: Enabled Service Categories (PUT /nurses/me/services) */}
            <section aria-label="Enabled service categories" className="lg:col-span-5">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Enabled Service Categories</CardTitle>
                    <CardDescription>
                      Select the home-care procedures and shift categories you offer.
                    </CardDescription>
                  </div>
                </CardHeader>

                {servicesError && (
                  <ErrorBanner
                    error={servicesError}
                    onDismiss={() => setServicesError(null)}
                    className="mb-4"
                  />
                )}

                {servicesSaved && (
                  <div
                    role="status"
                    className="mb-4 flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Enabled services updated.</span>
                  </div>
                )}

                {catalogServices.length === 0 ? (
                  <EmptyState
                    icon={<Stethoscope className="h-6 w-6" aria-hidden="true" />}
                    title="No service categories available"
                    description="The platform service catalog is currently empty. Check back shortly."
                  />
                ) : (
                  <div className="space-y-3">
                    {catalogServices.map((service) => {
                      const checked = selectedServiceIds.includes(service.id);
                      return (
                        <label
                          key={service.id}
                          className={[
                            'flex items-start gap-3 rounded-xl border p-3.5 cursor-pointer transition-colors',
                            checked
                              ? 'border-[#0E8492] bg-[#EFFCFC]/60'
                              : 'border-slate-200 bg-white hover:border-slate-300',
                          ].join(' ')}
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleService(service.id)}
                            className="mt-1 h-4 w-4 rounded border-slate-300 text-[#0E8492] focus:ring-[#0E8492]"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-sm font-semibold text-slate-900">
                                {service.name}
                              </span>
                              <span className="text-xs font-semibold text-[#1E3C66] tabular-nums">
                                Base ₹{service.basePriceInr}
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-slate-600">{service.description}</p>
                          </div>
                        </label>
                      );
                    })}

                    <div className="pt-3">
                      <Button
                        type="button"
                        variant="secondary"
                        fullWidth
                        loading={savingServices}
                        disabled={savingServices}
                        onClick={() => void handleSaveServices()}
                      >
                        Save Enabled Services ({selectedServiceIds.length})
                      </Button>
                    </div>
                  </div>
                )}
              </Card>
            </section>
          </div>
        )}
      </div>
    </PortalLayout>
  );
}

export default NurseProfilePage;
