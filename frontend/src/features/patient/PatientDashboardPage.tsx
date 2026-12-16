import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Calendar,
  Clock,
  MapPin,
  Search,
  User,
} from 'lucide-react';
import type { BookingDTO, BookingStatus, PaginatedResponse } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';

const PAST_STATUSES: ReadonlySet<BookingStatus> = new Set([
  'COMPLETED',
  'CANCELLED',
  'REJECTED',
]);

function unwrapBookings(
  payload: BookingDTO[] | PaginatedResponse<BookingDTO> | { data: BookingDTO[] }
): BookingDTO[] {
  if (Array.isArray(payload)) {
    return payload;
  }
  if (payload && Array.isArray(payload.data)) {
    return payload.data;
  }
  return [];
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function PatientDashboardPage() {
  const navigate = useNavigate();
  const user = useAuthStore((state) => state.user);
  const [activeTab, setActiveTab] = useState<'upcoming' | 'past'>('upcoming');

  const bookingsQuery = useQuery({
    queryKey: ['patient-bookings'],
    queryFn: async () => {
      const res = await apiClient.get<BookingDTO[] | PaginatedResponse<BookingDTO>>('/bookings');
      return unwrapBookings(res.data);
    },
  });

  const allBookings = bookingsQuery.data ?? [];
  const upcomingBookings = allBookings.filter((b) => !PAST_STATUSES.has(b.status));
  const pastBookings = allBookings.filter((b) => PAST_STATUSES.has(b.status));
  const displayedBookings = activeTab === 'upcoming' ? upcomingBookings : pastBookings;

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopNavBar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
              {user ? `Welcome back, ${user.fullName.split(' ')[0]}` : 'My Care Bookings'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Track active nurse shifts, view upcoming appointments, and manage care history.
            </p>
          </div>

          <Button
            variant="primary"
            size="md"
            leftIcon={<Search className="h-4 w-4" />}
            onClick={() => navigate('/marketplace')}
          >
            Find a Verified Nurse
          </Button>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
          <Card variant="stat">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Upcoming &amp; Active
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#0E8492] tabular-nums">
              {upcomingBookings.length}
            </p>
          </Card>

          <Card variant="stat">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Completed &amp; Past
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-[#1E3C66] tabular-nums">
              {pastBookings.length}
            </p>
          </Card>

          <Card variant="stat">
            <p className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Total Bookings
            </p>
            <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
              {allBookings.length}
            </p>
          </Card>
        </div>

        {/* Tabs */}
        <div className="mb-6 flex items-center gap-2 border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('upcoming')}
            className={[
              'px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors -mb-px',
              activeTab === 'upcoming'
                ? 'border-[#0E8492] text-[#0F6976]'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            ].join(' ')}
          >
            Upcoming ({upcomingBookings.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('past')}
            className={[
              'px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors -mb-px',
              activeTab === 'past'
                ? 'border-[#0E8492] text-[#0F6976]'
                : 'border-transparent text-slate-500 hover:text-slate-800',
            ].join(' ')}
          >
            Past ({pastBookings.length})
          </button>
        </div>

        {/* Bookings List */}
        {bookingsQuery.isLoading ? (
          <LoadingSkeleton variant="list" count={3} />
        ) : bookingsQuery.isError ? (
          <ErrorBanner
            error={parseProblemDetails(bookingsQuery.error)}
            onRetry={() => bookingsQuery.refetch()}
          />
        ) : displayedBookings.length === 0 ? (
          <EmptyState
            title={
              activeTab === 'upcoming'
                ? 'No upcoming care shifts'
                : 'No past care bookings yet'
            }
            description={
              activeTab === 'upcoming'
                ? 'Browse our verified nurses and agencies to schedule home nursing care.'
                : 'Completed or cancelled bookings will appear here for your records.'
            }
            actionLabel="Browse Care Providers"
            onAction={() => navigate('/marketplace')}
          />
        ) : (
          <div className="space-y-4">
            {displayedBookings.map((booking) => (
              <Card key={booking.id} variant="interactive">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-2 min-w-0">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-mono text-xs font-semibold text-[#0F6976] bg-[#EFFCFC] border border-teal-200 px-2.5 py-0.5 rounded-md">
                        {booking.bookingCode}
                      </span>
                      <Badge status={booking.status} />
                      <span className="text-xs font-medium text-slate-500">
                        Payment: {booking.paymentStatus}
                      </span>
                    </div>

                    <h2 className="font-display text-lg font-bold text-slate-900 truncate">
                      {booking.serviceName}
                    </h2>

                    <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs sm:text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5">
                        <User className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        Care Recipient: <strong className="text-slate-800">{booking.careRecipientName}</strong>
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        {formatDateTime(booking.scheduledStart)}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        {booking.durationHours} hrs
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4 text-slate-400" aria-hidden="true" />
                        {booking.city}
                      </span>
                    </div>
                  </div>

                  <div className="flex sm:flex-row md:flex-col items-center md:items-end justify-between gap-3 shrink-0 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
                    <div className="text-left md:text-right">
                      <p className="text-xs text-slate-500">Total Amount</p>
                      <p className="font-display text-xl font-bold text-[#1E3C66] tabular-nums">
                        ₹{booking.totalAmountInr.toLocaleString('en-IN')}
                      </p>
                    </div>

                    <Link
                      to={`/bookings/${booking.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E8492] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F6976] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
                    >
                      <span>Track Booking</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}

export default PatientDashboardPage;
