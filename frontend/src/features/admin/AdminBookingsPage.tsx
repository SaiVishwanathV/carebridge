import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarCheck,
  Clock,
  RefreshCw,
  Search,
  X,
} from 'lucide-react';
import type { BookingDTO, BookingStatus, ProblemDetails } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';
import {
  ADMIN_NAV_ITEMS,
  extractArray,
  formatCurrencyInr,
  formatDateTime,
} from './adminShared';

type StatusFilter = 'ALL' | BookingStatus;

const STATUS_FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'All Bookings' },
  { value: 'REQUESTED', label: 'Requested' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'ASSIGNED', label: 'Assigned' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
  { value: 'REJECTED', label: 'Rejected' },
];

export function AdminBookingsPage() {
  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ProblemDetails | null>(null);
  const [selectedBooking, setSelectedBooking] = useState<BookingDTO | null>(null);

  const loadBookings = useCallback(
    async (status: StatusFilter, isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setError(null);

      try {
        const params = status === 'ALL' ? undefined : { status };
        const res = await apiClient.get<unknown>('/admin/bookings', { params });
        setBookings(
          extractArray<BookingDTO & { _id?: string }>(res.data).map((b) => ({
            ...b,
            id: b.id ?? b._id ?? b.bookingCode,
          }))
        );
      } catch (err) {
        setError(parseProblemDetails(err));
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    []
  );

  useEffect(() => {
    void loadBookings(statusFilter, false);
  }, [loadBookings, statusFilter]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && selectedBooking) {
        setSelectedBooking(null);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedBooking]);

  const filteredBookings = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return bookings.filter((booking) => {
      if (statusFilter !== 'ALL' && booking.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        booking.bookingCode.toLowerCase().includes(q) ||
        booking.serviceName.toLowerCase().includes(q) ||
        booking.careRecipientName.toLowerCase().includes(q) ||
        booking.city.toLowerCase().includes(q)
      );
    });
  }, [bookings, statusFilter, searchQuery]);

  const summary = useMemo(() => {
    let activeCount = 0;
    let totalVolumeInr = 0;
    for (const b of filteredBookings) {
      if (
        b.status === 'REQUESTED' ||
        b.status === 'ACCEPTED' ||
        b.status === 'ASSIGNED' ||
        b.status === 'IN_PROGRESS'
      ) {
        activeCount += 1;
      }
      totalVolumeInr += b.totalAmountInr;
    }
    return {
      total: filteredBookings.length,
      activeCount,
      totalVolumeInr,
    };
  }, [filteredBookings]);

  return (
    <PortalLayout
      portalType="admin"
      navItems={ADMIN_NAV_ITEMS}
      title="Bookings & Disputes"
      subtitle="Monitor platform bookings, payment states, and care delivery timelines"
      headerActions={
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          onClick={() => void loadBookings(statusFilter, true)}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {error && (
          <ErrorBanner
            error={error}
            onRetry={() => void loadBookings(statusFilter, false)}
            onDismiss={() => setError(null)}
          />
        )}

        {/* Summary Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Card variant="stat" className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Matching Bookings
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {summary.total}
            </p>
          </Card>
          <Card variant="stat" className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Active / In-Flight
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-[#0E8492] tabular-nums">
              {summary.activeCount}
            </p>
          </Card>
          <Card variant="stat" className="p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Total Booking Volume
            </p>
            <p className="mt-1 font-display text-2xl font-bold text-slate-900 tabular-nums">
              {formatCurrencyInr(summary.totalVolumeInr)}
            </p>
          </Card>
        </div>

        <Card>
          <CardHeader className="flex-col gap-4">
            <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <CalendarCheck className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />
                  <span>Platform Bookings</span>
                </CardTitle>
                <CardDescription>
                  Filter by lifecycle status or inspect individual booking timelines.
                </CardDescription>
              </div>

              <div className="relative w-full sm:w-72">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search code, patient, city..."
                  aria-label="Search bookings"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by booking status">
              {STATUS_FILTERS.map((item) => {
                const active = statusFilter === item.value;
                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setStatusFilter(item.value)}
                    className={[
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      active
                        ? 'border-[#0E8492] bg-[#EFFCFC] text-[#0F6976]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </CardHeader>

          {loading ? (
            <LoadingSkeleton variant="table" count={6} />
          ) : filteredBookings.length === 0 ? (
            <EmptyState
              title="No bookings match your filters"
              description="Try selecting a different booking status or clearing your search query."
            />
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <tr>
                    <th scope="col" className="px-4 py-3">
                      Booking Code
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Service &amp; Recipient
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Schedule
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Amount &amp; Payment
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Timeline
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {filteredBookings.map((booking) => (
                    <tr key={booking.id} className="hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {booking.bookingCode}
                        </span>
                        <p className="mt-0.5 text-[11px] text-slate-500">
                          {booking.providerType === 'AGENCY' ? 'Agency' : 'Independent Nurse'}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-900">{booking.serviceName}</p>
                        <p className="text-xs text-slate-600">
                          {booking.careRecipientName} &middot; {booking.city}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-xs text-slate-600 tabular-nums">
                        <p>{formatDateTime(booking.scheduledStart)}</p>
                        <p className="mt-0.5 text-slate-500">{booking.durationHours} hrs</p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top tabular-nums">
                        <p className="font-semibold text-slate-900">
                          {formatCurrencyInr(booking.totalAmountInr)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Payment: {booking.paymentStatus}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top">
                        <Badge status={booking.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 align-top text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedBooking(booking)}
                          leftIcon={<Clock className="h-3.5 w-3.5" />}
                        >
                          Summary ({booking.timeline?.length ?? 0})
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Booking Timeline Modal */}
      {selectedBooking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-timeline-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[#0E8492]">
                  {selectedBooking.bookingCode}
                </p>
                <h2 id="booking-timeline-title" className="mt-0.5 text-lg font-semibold text-slate-900">
                  {selectedBooking.serviceName}
                </h2>
                <p className="text-xs text-slate-500">
                  {selectedBooking.careRecipientName} &middot; {selectedBooking.addressSummary},{' '}
                  {selectedBooking.city}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedBooking(null)}
                aria-label="Close timeline dialog"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 grid grid-cols-3 gap-3 rounded-xl bg-slate-50 p-3 text-xs">
              <div>
                <span className="text-slate-500">Service Rate</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatCurrencyInr(selectedBooking.serviceRateInr)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Platform Fee</span>
                <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                  {formatCurrencyInr(selectedBooking.platformFeeInr)}
                </p>
              </div>
              <div>
                <span className="text-slate-500">Total Amount</span>
                <p className="mt-0.5 font-semibold text-[#0E8492] tabular-nums">
                  {formatCurrencyInr(selectedBooking.totalAmountInr)}
                </p>
              </div>
            </div>

            <div className="mt-5 max-h-72 space-y-3 overflow-y-auto pr-1">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Lifecycle Timeline
              </h3>
              {selectedBooking.timeline && selectedBooking.timeline.length > 0 ? (
                <ol className="space-y-3 border-l-2 border-slate-200 pl-4">
                  {selectedBooking.timeline.map((evt, index) => (
                    <li key={`${evt.status}-${evt.timestamp}-${index}`} className="relative">
                      <span
                        className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-[#0E8492]"
                        aria-hidden="true"
                      />
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <Badge status={evt.status} />
                        <span className="text-[11px] text-slate-500 tabular-nums">
                          {formatDateTime(evt.timestamp)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-600">
                        Actor: <span className="font-medium text-slate-800">{evt.actorRole}</span>
                        {evt.note ? ` — ${evt.note}` : ''}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="text-sm text-slate-500">No timeline events recorded yet.</p>
              )}
            </div>

            <div className="mt-6 flex justify-end">
              <Button variant="outline" size="sm" onClick={() => setSelectedBooking(null)}>
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}

export default AdminBookingsPage;
