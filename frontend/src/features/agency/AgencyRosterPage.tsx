import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarCheck,
  CheckCircle2,
  LayoutDashboard,
  Save,
  UserPlus,
  Users,
} from 'lucide-react';
import type {
  PaginatedResponse,
  ProblemDetails,
  VerificationStatus,
} from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';

const AGENCY_NAV_ITEMS: PortalNavItem[] = [
  {
    label: 'Dashboard',
    to: '/agency',
    end: true,
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Booking Requests',
    to: '/agency/bookings',
    icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Nurse Roster',
    to: '/agency/nurses',
    icon: <Users className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Profile',
    to: '/agency/profile',
    icon: <Building2 className="h-4 w-4" aria-hidden="true" />,
  },
];

interface AgencyProfileDTO {
  id: string;
  agencyName?: string;
  name?: string;
  registrationNumber?: string;
  city?: string;
  state?: string;
  contactPhone?: string;
  contactEmail?: string;
  description?: string;
  verificationStatus: VerificationStatus;
}

interface RosterNurseDTO {
  id: string;
  fullName: string;
  email?: string;
  phone?: string;
  registrationNumber?: string;
  councilName?: string;
  specialties?: string[];
  yearsExperience?: number;
  city?: string;
  verificationStatus?: VerificationStatus;
  temporaryPassword?: string;
}

function unwrapList<T>(payload: T[] | PaginatedResponse<T> | { data?: T[] } | null | undefined): T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

export function AgencyRosterPage() {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<ProblemDetails | null>(null);

  // Agency profile state
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>('NOT_SUBMITTED');
  const [agencyName, setAgencyName] = useState('');
  const [agencyRegNumber, setAgencyRegNumber] = useState('');
  const [agencyCity, setAgencyCity] = useState('');
  const [agencyState, setAgencyState] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [description, setDescription] = useState('');
  const [savingAgency, setSavingAgency] = useState(false);
  const [agencyError, setAgencyError] = useState<ProblemDetails | null>(null);
  const [agencySaved, setAgencySaved] = useState(false);

  // Roster list & onboard nurse form state
  const [roster, setRoster] = useState<RosterNurseDTO[]>([]);
  const [nurseName, setNurseName] = useState('');
  const [nurseEmail, setNurseEmail] = useState('');
  const [nursePhone, setNursePhone] = useState('');
  const [nurseRegNumber, setNurseRegNumber] = useState('');
  const [nurseCouncil, setNurseCouncil] = useState('');
  const [nurseSpecialties, setNurseSpecialties] = useState('');
  const [nurseYearsExp, setNurseYearsExp] = useState('2');
  const [nurseCity, setNurseCity] = useState('');

  const [onboarding, setOnboarding] = useState(false);
  const [onboardError, setOnboardError] = useState<ProblemDetails | null>(null);
  const [onboardSuccess, setOnboardSuccess] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const [agencyRes, nursesRes] = await Promise.all([
        apiClient.get<AgencyProfileDTO>('/agencies/me'),
        apiClient.get<RosterNurseDTO[] | PaginatedResponse<RosterNurseDTO>>('/agencies/me/nurses'),
      ]);

      const agency = agencyRes.data;
      setVerificationStatus(agency.verificationStatus ?? 'NOT_SUBMITTED');
      setAgencyName(agency.agencyName ?? agency.name ?? '');
      setAgencyRegNumber(agency.registrationNumber ?? '');
      setAgencyCity(agency.city ?? '');
      setAgencyState(agency.state ?? '');
      setContactPhone(agency.contactPhone ?? '');
      setContactEmail(agency.contactEmail ?? '');
      setDescription(agency.description ?? '');

      setRoster(unwrapList(nursesRes.data));
    } catch (err) {
      setLoadError(parseProblemDetails(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveAgencyProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingAgency(true);
    setAgencyError(null);
    setAgencySaved(false);

    try {
      const res = await apiClient.patch<AgencyProfileDTO>('/agencies/me', {
        name: agencyName.trim(),
        registrationNumber: agencyRegNumber.trim(),
        city: agencyCity.trim(),
        state: agencyState.trim() || undefined,
        contactPhone: contactPhone.trim() || undefined,
        contactEmail: contactEmail.trim() || undefined,
        description: description.trim() || undefined,
      });

      setVerificationStatus(res.data.verificationStatus ?? verificationStatus);
      setAgencySaved(true);
    } catch (err) {
      setAgencyError(parseProblemDetails(err));
    } finally {
      setSavingAgency(false);
    }
  };

  const handleOnboardNurse = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setOnboarding(true);
    setOnboardError(null);
    setOnboardSuccess(null);

    const parsedSpecialties = nurseSpecialties
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    try {
      const res = await apiClient.post<RosterNurseDTO>('/agencies/me/nurses', {
        fullName: nurseName.trim(),
        email: nurseEmail.trim(),
        phone: nursePhone.trim(),
        registrationNumber: nurseRegNumber.trim(),
        councilName: nurseCouncil.trim(),
        specialties: parsedSpecialties,
        yearsExperience: Math.max(0, Number(nurseYearsExp) || 0),
        city: nurseCity.trim() || agencyCity.trim(),
      });

      setRoster((prev) => [res.data, ...prev]);
      const added = `${res.data.fullName || nurseName.trim()} added to your agency roster.`;
      setOnboardSuccess(
        res.data.temporaryPassword
          ? `${added} Temporary password (shown only once, share it securely): ${res.data.temporaryPassword}`
          : added
      );
      setNurseName('');
      setNurseEmail('');
      setNursePhone('');
      setNurseRegNumber('');
      setNurseCouncil('');
      setNurseSpecialties('');
      setNurseYearsExp('2');
      setNurseCity('');
    } catch (err) {
      setOnboardError(parseProblemDetails(err));
    } finally {
      setOnboarding(false);
    }
  };

  return (
    <PortalLayout
      portalType="agency"
      navItems={AGENCY_NAV_ITEMS}
      title="Agency Profile & Nurse Roster"
      subtitle="Manage your agency registration details and onboard clinical nursing staff."
      headerActions={
        <div className="flex items-center gap-3">
          <Badge status={verificationStatus} />
          <Link to="/agency">
            <Button variant="outline" size="sm">
              Back to Dashboard
            </Button>
          </Link>
        </div>
      }
    >
      <div className="space-y-6">
        {loadError && <ErrorBanner error={loadError} onRetry={loadData} />}

        {loading ? (
          <LoadingSkeleton variant="card" count={2} />
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Left: Agency Profile (GET / PATCH /agencies/me) */}
            <section aria-label="Agency profile settings" className="lg:col-span-5">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Agency Profile</CardTitle>
                    <CardDescription>
                      Keep your registered agency name, license, and contact details up to date.
                    </CardDescription>
                  </div>
                </CardHeader>

                <form onSubmit={handleSaveAgencyProfile} className="space-y-4">
                  {agencyError && (
                    <ErrorBanner
                      error={agencyError}
                      onDismiss={() => setAgencyError(null)}
                    />
                  )}

                  {agencySaved && (
                    <div
                      role="status"
                      className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>Agency profile saved.</span>
                    </div>
                  )}

                  <Input
                    label="Agency Name"
                    required
                    placeholder="e.g. Nightingale Home Health Services"
                    value={agencyName}
                    onChange={(e) => setAgencyName(e.target.value)}
                  />

                  <Input
                    label="Registration / License Number"
                    required
                    placeholder="e.g. KA-HEA-2024-0912"
                    value={agencyRegNumber}
                    onChange={(e) => setAgencyRegNumber(e.target.value)}
                  />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="City"
                      required
                      placeholder="e.g. Bengaluru"
                      value={agencyCity}
                      onChange={(e) => setAgencyCity(e.target.value)}
                    />
                    <Input
                      label="State"
                      placeholder="e.g. Karnataka"
                      value={agencyState}
                      onChange={(e) => setAgencyState(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Contact Phone"
                      type="tel"
                      placeholder="+91 98765 43210"
                      value={contactPhone}
                      onChange={(e) => setContactPhone(e.target.value)}
                    />
                    <Input
                      label="Contact Email"
                      type="email"
                      placeholder="ops@agency.in"
                      value={contactEmail}
                      onChange={(e) => setContactEmail(e.target.value)}
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="agency-description"
                      className="block text-sm font-medium text-slate-800 mb-1.5"
                    >
                      Agency Overview
                    </label>
                    <textarea
                      id="agency-description"
                      rows={3}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Describe your nursing specialties, service coverage, and clinical standards..."
                      className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                    />
                  </div>

                  <Button
                    type="submit"
                    variant="primary"
                    fullWidth
                    loading={savingAgency}
                    disabled={savingAgency}
                    leftIcon={<Save className="h-4 w-4" />}
                  >
                    Save Agency Profile
                  </Button>
                </form>
              </Card>
            </section>

            {/* Right: Onboard Nurse + Roster List */}
            <section aria-label="Roster management" className="lg:col-span-7 space-y-6">
              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Onboard Roster Nurse</CardTitle>
                    <CardDescription>
                      Add a verified nurse to your agency roster for shift assignments.
                    </CardDescription>
                  </div>
                </CardHeader>

                <form onSubmit={handleOnboardNurse} className="space-y-4">
                  {onboardError && (
                    <ErrorBanner
                      error={onboardError}
                      onDismiss={() => setOnboardError(null)}
                    />
                  )}

                  {onboardSuccess && (
                    <div
                      role="status"
                      className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm font-medium text-emerald-800"
                    >
                      <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{onboardSuccess}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Full Name"
                      required
                      placeholder="e.g. Ananya Rao"
                      value={nurseName}
                      onChange={(e) => setNurseName(e.target.value)}
                    />
                    <Input
                      label="Email"
                      type="email"
                      required
                      placeholder="ananya.rao@care.in"
                      value={nurseEmail}
                      onChange={(e) => setNurseEmail(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <Input
                      label="Phone"
                      type="tel"
                      required
                      placeholder="+91 98450 12345"
                      value={nursePhone}
                      onChange={(e) => setNursePhone(e.target.value)}
                    />
                    <Input
                      label="INC / SNC Registration Number"
                      required
                      placeholder="e.g. KNC-RN-2020-1189"
                      value={nurseRegNumber}
                      onChange={(e) => setNurseRegNumber(e.target.value)}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <Input
                      label="Council Name"
                      required
                      placeholder="e.g. KNC"
                      value={nurseCouncil}
                      onChange={(e) => setNurseCouncil(e.target.value)}
                    />
                    <Input
                      label="Years of Experience"
                      type="number"
                      min={0}
                      max={60}
                      required
                      value={nurseYearsExp}
                      onChange={(e) => setNurseYearsExp(e.target.value)}
                    />
                    <Input
                      label="City"
                      placeholder={agencyCity || 'e.g. Bengaluru'}
                      value={nurseCity}
                      onChange={(e) => setNurseCity(e.target.value)}
                    />
                  </div>

                  <Input
                    label="Specialties"
                    placeholder="e.g. ICU Care, Wound Dressing, Pediatric Care"
                    helperText="Comma-separated list of specialties."
                    value={nurseSpecialties}
                    onChange={(e) => setNurseSpecialties(e.target.value)}
                  />

                  <div className="flex justify-end">
                    <Button
                      type="submit"
                      variant="secondary"
                      loading={onboarding}
                      disabled={onboarding}
                      leftIcon={<UserPlus className="h-4 w-4" />}
                    >
                      Onboard Nurse
                    </Button>
                  </div>
                </form>
              </Card>

              <Card>
                <CardHeader>
                  <div>
                    <CardTitle>Roster Nurses ({roster.length})</CardTitle>
                    <CardDescription>
                      Active clinical nurses registered under your agency.
                    </CardDescription>
                  </div>
                </CardHeader>

                {roster.length === 0 ? (
                  <EmptyState
                    icon={<Users className="h-6 w-6" aria-hidden="true" />}
                    title="No nurses on your roster yet"
                    description="Use the onboarding form above to add your first roster nurse."
                  />
                ) : (
                  <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                    {roster.map((nurse) => (
                      <div
                        key={nurse.id}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">
                              {nurse.fullName}
                            </p>
                            {nurse.verificationStatus && (
                              <Badge status={nurse.verificationStatus} />
                            )}
                          </div>
                          <p className="mt-1 text-xs text-slate-600">
                            {nurse.registrationNumber ? `Reg: ${nurse.registrationNumber}` : 'Pending Reg'}
                            {nurse.councilName ? ` (${nurse.councilName})` : ''}
                            {nurse.yearsExperience !== undefined
                              ? ` · ${nurse.yearsExperience} yrs`
                              : ''}
                            {nurse.city ? ` · ${nurse.city}` : ''}
                          </p>
                          {(nurse.email || nurse.phone) && (
                            <p className="mt-0.5 text-xs text-slate-500">
                              {[nurse.email, nurse.phone].filter(Boolean).join(' · ')}
                            </p>
                          )}
                        </div>

                        {nurse.specialties && nurse.specialties.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            {nurse.specialties.map((spec) => (
                              <span
                                key={spec}
                                className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700"
                              >
                                {spec}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    ))}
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

export default AgencyRosterPage;
