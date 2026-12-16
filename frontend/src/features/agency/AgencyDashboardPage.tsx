import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CalendarCheck,
  Clock,
  LayoutDashboard,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  BookingDTO,
  PaginatedResponse,
  ProblemDetails,
  VerificationStatus,
} from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { PortalLayout, type PortalNavItem } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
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

interface AgencyProfileSummary {
  id: string;
  agencyName?: string;
  name?: string;
  verificationStatus: VerificationStatus;
  verificationRemarks?: string | null;
  city?: string;
}

interface RosterNurse {
  id: string;
  fullName: string;
  registrationNumber?: string;
  specialties?: string[];
  yearsExperience?: number;
  city?: string;
  verificationStatus?: VerificationStatus;
  isAvailable?: boolean;
}

function unwrapList<T>(payload: T[] | PaginatedResponse<T> | { data?: T[] } | null | undefined): T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatVerificationLabel(status: VerificationStatus): string {
  switch (status) {
    case 'VERIFIED':
      return 'Verified';
    case 'PENDING_REVIEW':
      return 'Pending Review';
    case 'REJECTED':
      return 'Rejected';
    default:
      return 'Not Submitted';
  }
}

function AgencyVerificationBanner({
  agencyName,
  status,
  rejectionReason,
}: {
  agencyName: string;
  status: VerificationStatus;
  rejectionReason?: string | null;
}) {
  if (status === 'VERIFIED') {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4 text-emerald-900">
        <div className="flex items-start gap-3">
          <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">{agencyName} — Agency Verified</h2>
              <Badge status="VERIFIED" />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-emerald-800">
              Your agency registration and clinical roster are verified for CareBridge platform bookings.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'PENDING_REVIEW') {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-5 py-4 text-amber-900">
        <div className="flex items-start gap-3">
          <Clock className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">{agencyName} — Verification Pending</h2>
              <Badge status="PENDING_REVIEW" />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-amber-800">
              Your agency credentials are currently under governance review. You can continue onboarding roster nurses.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'REJECTED') {
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-red-900">
        <div className="flex items-start gap-3">
          <XCircle className="h-5 w-5 text-red-700 shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold">{agencyName} — Verification Rejected</h2>
              <Badge status="REJECTED" />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-red-800">
              {rejectionReason
                ? `Reason: ${rejectionReason}`
                : 'Agency verification was rejected. Please review your agency profile and registration details.'}
            </p>
          </div>
        </div>
        <Link
          to="/agency/nurses"
          className="inline-flex items-center justify-center rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 shrink-0"
        >
          Update Agency Profile
        </Link>
      </div>
    );
  }

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-300 bg-slate-100 px-5 py-4 text-slate-900">
      <div className="flex items-start gap-3">
        <ShieldAlert className="h-5 w-5 text-slate-700 shrink-0 mt-0.5" aria-hidden="true" />
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold">{agencyName} — Verification Not Submitted</h2>
            <Badge status="NOT_SUBMITTED" />
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-700">
            Complete your agency registration and onboard verified nurses to start receiving bookings.
          </p>
        </div>
      </div>
      <Link
        to="/agency/nurses"
        className="inline-flex items-center justify-center rounded-lg bg-[#0E8492] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F6976] shrink-0"
      >
        Manage Profile &amp; Roster
      </Link>
    </div>
  );
}

export function AgencyDashboardPage() {
  const [agency, setAgency] = useState<AgencyProfileSummary | null>(null);
  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  const [roster, setRoster] = useState<RosterNurse[]>([]);
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ProblemDetails | null>(null);
  const [actionError, setActionError] = useState<ProblemDetails | null>(null);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [assigningNurseId, setAssigningNurseId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [agencyRes, bookingsRes, rosterRes] = await Promise.all([
        apiClient.get<AgencyProfileSummary>('/agencies/me'),
        apiClient.get<BookingDTO[] | PaginatedResponse<BookingDTO>>('/bookings'),
        apiClient.get<RosterNurse[] | PaginatedResponse<RosterNurse>>('/agencies/me/nurses'),
      ]);

      const bookingList = unwrapList(bookingsRes.data);
      setAgency(agencyRes.data);
      setBookings(bookingList);
      setRoster(unwrapList(rosterRes.data));

      const firstAccepted = bookingList.find((b) => b.status === 'ACCEPTED');
      setSelectedBookingId((prev) => prev ?? firstAccepted?.id ?? null);
    } catch (err) {
      setError(parseProblemDetails(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const pendingBookings = useMemo(
    () => bookings.filter((b) => b.status === 'REQUESTED' || b.status === 'ACCEPTED'),
    [bookings]
  );

  const selectedBooking = useMemo(
    () => pendingBookings.find((b) => b.id === selectedBookingId) ?? null,
    [pendingBookings, selectedBookingId]
  );

  const kpis = useMemo(() => {
    const activeBookings = bookings.filter(
      (b) => b.status === 'ACCEPTED' || b.status === 'ASSIGNED' || b.status === 'IN_PROGRESS'
    ).length;
    const pendingAssignments = bookings.filter(
      (b) => b.status === 'REQUESTED' || b.status === 'ACCEPTED'
    ).length;
    return {
      activeBookings,
      rosterSize: roster.length,
      pendingAssignments,
      verificationStatus: agency?.verificationStatus ?? 'NOT_SUBMITTED',
    };
  }, [bookings, roster.length, agency?.verificationStatus]);

  const handleBookingDecision = async (bookingId: string, action: 'accept' | 'reject') => {
    setBusyBookingId(bookingId);
    setActionError(null);
    try {
      const payload = action === 'reject' ? { reason: 'No nurse available for requested slot' } : {};
      const res = await apiClient.post<BookingDTO>(`/bookings/${bookingId}/${action}`, payload);
      setBookings((prev) => prev.map((b) => (b.id === bookingId ? res.data : b)));
      if (action === 'accept') {
        setSelectedBookingId(bookingId);
      } else if (selectedBookingId === bookingId) {
        setSelectedBookingId(null);
      }
    } catch (err) {
      setActionError(parseProblemDetails(err));
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleAssignNurse = async (nurseId: string) => {
    if (!selectedBooking) return;
    setAssigningNurseId(nurseId);
    setActionError(null);
    try {
      const res = await apiClient.post<BookingDTO>(
        `/bookings/${selectedBooking.id}/assign`,
        { nurseId }
      );
      setBookings((prev) => prev.map((b) => (b.id === selectedBooking.id ? res.data : b)));
      setSelectedBookingId(null);
    } catch (err) {
      setActionError(parseProblemDetails(err));
    } finally {
      setAssigningNurseId(null);
    }
  };

  const agencyDisplayName = agency?.agencyName ?? agency?.name ?? 'Your Agency';

  return (
    <PortalLayout
      portalType="agency"
      navItems={AGENCY_NAV_ITEMS}
      title="Agency Dashboard"
      subtitle="Coordinate incoming care requests and assign verified roster nurses."
      headerActions={
        <Link to="/agency/nurses">
          <Button variant="primary" size="sm">
            Manage Roster &amp; Profile
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {error && <ErrorBanner error={error} onRetry={loadDashboard} />}

        {loading ? (
          <LoadingSkeleton variant="card" count={4} />
        ) : (
          <>
            <AgencyVerificationBanner
              agencyName={agencyDisplayName}
              status={kpis.verificationStatus}
              rejectionReason={agency?.verificationRemarks}
            />

            {/* 4 KPI Cards */}
            <section aria-label="Agency key metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card variant="stat">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Active Bookings
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#0E8492] tabular-nums">
                  {kpis.activeBookings}
                </p>
                <p className="mt-1 text-xs text-slate-600">Accepted, assigned, or live</p>
              </Card>

              <Card variant="stat">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Roster Size
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#1E3C66] tabular-nums">
                  {kpis.rosterSize}
                </p>
                <p className="mt-1 text-xs text-slate-600">Onboarded agency nurses</p>
              </Card>

              <Card variant="stat">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Pending Assignments
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-amber-700 tabular-nums">
                  {kpis.pendingAssignments}
                </p>
                <p className="mt-1 text-xs text-slate-600">Requests needing action</p>
              </Card>

              <Card variant="stat">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Verification Status
                </p>
                <div className="mt-2.5 flex items-center gap-2">
                  <span className="font-display text-xl font-bold text-slate-900">
                    {formatVerificationLabel(kpis.verificationStatus)}
                  </span>
                </div>
                <div className="mt-1.5">
                  <Badge status={kpis.verificationStatus} />
                </div>
              </Card>
            </section>

            {actionError && (
              <ErrorBanner
                error={actionError}
                onDismiss={() => setActionError(null)}
              />
            )}

            {/* Split View: Pending Nurse Assignment */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: REQUESTED / ACCEPTED Agency Bookings */}
              <section id="bookings" aria-label="Agency booking requests" className="scroll-mt-20 lg:col-span-6">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Pending Booking Requests</CardTitle>
                      <CardDescription>
                        Accept incoming requests, then select an accepted booking to assign a nurse.
                      </CardDescription>
                    </div>
                  </CardHeader>

                  {pendingBookings.length === 0 ? (
                    <EmptyState
                      icon={<CalendarCheck className="h-6 w-6" aria-hidden="true" />}
                      title="No pending booking assignments"
                      description="All incoming requests have been assigned or completed."
                    />
                  ) : (
                    <div className="space-y-3">
                      {pendingBookings.map((booking) => {
                        const isSelected = selectedBooking?.id === booking.id;
                        const isBusy = busyBookingId === booking.id;
                        return (
                          <div
                            key={booking.id}
                            className={[
                              'rounded-xl border p-4 transition-colors',
                              isSelected
                                ? 'border-[#0E8492] bg-[#EFFCFC]/70 ring-1 ring-[#0E8492]'
                                : 'border-slate-200 bg-slate-50/60 hover:border-slate-300',
                            ].join(' ')}
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-slate-600">
                                    {booking.bookingCode}
                                  </span>
                                  <Badge status={booking.status} />
                                </div>
                                <h4 className="mt-1 text-sm font-semibold text-slate-900">
                                  {booking.serviceName}
                                </h4>
                              </div>
                              <span className="text-sm font-bold text-[#1E3C66] tabular-nums">
                                ₹{booking.totalAmountInr}
                              </span>
                            </div>

                            <div className="mt-2 space-y-1 text-xs text-slate-600">
                              <p>Patient: {booking.careRecipientName}</p>
                              <p className="flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                <span>
                                  {formatDateTime(booking.scheduledStart)} · {booking.durationHours}h
                                </span>
                              </p>
                              <p className="flex items-center gap-1.5">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                <span>
                                  {booking.addressSummary}, {booking.city}
                                </span>
                              </p>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {booking.status === 'REQUESTED' && (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    loading={isBusy}
                                    disabled={isBusy}
                                    onClick={() => void handleBookingDecision(booking.id, 'accept')}
                                  >
                                    Accept
                                  </Button>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    loading={isBusy}
                                    disabled={isBusy}
                                    onClick={() => void handleBookingDecision(booking.id, 'reject')}
                                  >
                                    Reject
                                  </Button>
                                </>
                              )}

                              {booking.status === 'ACCEPTED' && (
                                <Button
                                  variant={isSelected ? 'secondary' : 'outline'}
                                  size="sm"
                                  onClick={() =>
                                    setSelectedBookingId(isSelected ? null : booking.id)
                                  }
                                >
                                  {isSelected ? 'Selected for Assignment' : 'Select to Assign Nurse'}
                                </Button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </section>

              {/* Right: Agency Roster Nurses */}
              <section aria-label="Agency roster nurses" className="lg:col-span-6">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Agency Nurse Roster</CardTitle>
                      <CardDescription>
                        {selectedBooking
                          ? `Assigning nurse to ${selectedBooking.bookingCode} (${selectedBooking.serviceName}).`
                          : 'Select an accepted booking on the left to assign a nurse.'}
                      </CardDescription>
                    </div>
                  </CardHeader>

                  {roster.length === 0 ? (
                    <EmptyState
                      icon={<Users className="h-6 w-6" aria-hidden="true" />}
                      title="No nurses on your roster"
                      description="Onboard nurses in the Roster & Profile section before assigning bookings."
                    />
                  ) : (
                    <div className="space-y-3">
                      {roster.map((nurse) => {
                        const isAssigning = assigningNurseId === nurse.id;
                        const canAssign = Boolean(
                          selectedBooking && selectedBooking.status === 'ACCEPTED'
                        );
                        return (
                          <div
                            key={nurse.id}
                            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <h4 className="text-sm font-semibold text-slate-900">
                                  {nurse.fullName}
                                </h4>
                                {nurse.verificationStatus && (
                                  <Badge status={nurse.verificationStatus} />
                                )}
                              </div>
                              <p className="mt-1 text-xs text-slate-600">
                                {nurse.registrationNumber ? `Reg: ${nurse.registrationNumber}` : 'Roster Nurse'}
                                {nurse.yearsExperience !== undefined
                                  ? ` · ${nurse.yearsExperience} yrs exp`
                                  : ''}
                                {nurse.city ? ` · ${nurse.city}` : ''}
                              </p>
                              {nurse.specialties && nurse.specialties.length > 0 && (
                                <p className="mt-1 text-xs text-slate-500">
                                  {nurse.specialties.join(', ')}
                                </p>
                              )}
                            </div>

                            <Button
                              variant="primary"
                              size="sm"
                              loading={isAssigning}
                              disabled={!canAssign || Boolean(assigningNurseId)}
                              leftIcon={<UserCheck className="h-4 w-4" />}
                              onClick={() => void handleAssignNurse(nurse.id)}
                              className="shrink-0"
                            >
                              Assign Nurse
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </Card>
              </section>
            </div>
          </>
        )}
      </div>
    </PortalLayout>
  );
}

export default AgencyDashboardPage;
