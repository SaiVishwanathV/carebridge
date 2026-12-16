import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Ban,
  Calendar,
  Check,
  CheckCircle2,
  ChevronRight,
  Clock,
  CreditCard,
  FileText,
  MapPin,
  ShieldCheck,
  User,
} from 'lucide-react';
import type { BookingDTO, BookingStatus, ProblemDetails } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { TopNavBar } from '../../components/layout/TopNavBar';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';

interface TimelineStep {
  key: 'REQUESTED' | 'ACCEPTED' | 'IN_PROGRESS' | 'COMPLETED';
  label: string;
}

const TIMELINE_STEPS: TimelineStep[] = [
  { key: 'REQUESTED', label: 'Requested' },
  { key: 'ACCEPTED', label: 'Accepted' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'COMPLETED', label: 'Completed' },
];

function getStepIndex(status: BookingStatus): number {
  switch (status) {
    case 'REQUESTED':
      return 0;
    case 'ACCEPTED':
    case 'ASSIGNED':
      return 1;
    case 'IN_PROGRESS':
      return 2;
    case 'COMPLETED':
      return 3;
    default:
      return -1;
  }
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

interface PaymentOrderResponse {
  orderId: string;
  razorpayOrderId?: string;
  amountInr?: number;
  currency?: string;
}

export function BookingTrackingPage() {
  const { bookingId } = useParams<{ bookingId: string }>();
  const queryClient = useQueryClient();

  const [actionError, setActionError] = useState<ProblemDetails | string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);
  const [showCancelConfirm, setShowCancelConfirm] = useState(false);
  const [cancelReason, setCancelReason] = useState('');

  const bookingQuery = useQuery({
    queryKey: ['booking-detail', bookingId],
    enabled: Boolean(bookingId),
    queryFn: async () => {
      const res = await apiClient.get<BookingDTO>(`/bookings/${bookingId}`);
      return res.data;
    },
  });

  const payMutation = useMutation({
    mutationFn: async (booking: BookingDTO) => {
      const orderRes = await apiClient.post<PaymentOrderResponse>('/payments/orders', {
        bookingId: booking.id,
        amountInr: booking.totalAmountInr,
      });

      const orderId = orderRes.data.razorpayOrderId ?? orderRes.data.orderId;
      const mockPaymentId = `pay_test_${Date.now()}`;
      const mockSignature = `sig_test_${Date.now()}`;

      await apiClient.post('/payments/verify', {
        bookingId: booking.id,
        orderId,
        razorpayOrderId: orderId,
        razorpayPaymentId: mockPaymentId,
        razorpaySignature: mockSignature,
      });
    },
    onSuccess: async () => {
      setActionError(null);
      setActionSuccess('Payment verified in Razorpay TEST MODE. Your booking is confirmed.');
      await queryClient.invalidateQueries({ queryKey: ['booking-detail', bookingId] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(parseProblemDetails(err));
    },
  });

  const cancelMutation = useMutation({
    mutationFn: async (id: string) => {
      const res = await apiClient.post<BookingDTO>(`/bookings/${id}/cancel`, {
        reason: cancelReason.trim() || 'Cancelled by patient',
      });
      return res.data;
    },
    onSuccess: async () => {
      setActionError(null);
      setShowCancelConfirm(false);
      setActionSuccess('Booking has been cancelled.');
      await queryClient.invalidateQueries({ queryKey: ['booking-detail', bookingId] });
    },
    onError: (err) => {
      setActionSuccess(null);
      setActionError(parseProblemDetails(err));
    },
  });

  const booking = bookingQuery.data;
  const currentStepIdx = booking ? getStepIndex(booking.status) : -1;
  const isTerminalNegative =
    booking?.status === 'CANCELLED' || booking?.status === 'REJECTED';
  const canPay =
    booking &&
    !isTerminalNegative &&
    (booking.paymentStatus === 'PENDING' || booking.paymentStatus === 'FAILED');
  const canCancel =
    booking &&
    (booking.status === 'REQUESTED' ||
      booking.status === 'ACCEPTED' ||
      booking.status === 'ASSIGNED');

  return (
    <div className="min-h-screen bg-[#F8FAFC] flex flex-col">
      <TopNavBar />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {bookingQuery.isLoading ? (
          <LoadingSkeleton variant="card" count={3} />
        ) : bookingQuery.isError ? (
          <ErrorBanner
            error={parseProblemDetails(bookingQuery.error)}
            onRetry={() => bookingQuery.refetch()}
          />
        ) : !booking ? (
          <EmptyState
            title="Booking not found"
            description="We could not locate this booking record."
          />
        ) : (
          <div className="space-y-6">
            {/* Breadcrumb & Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <nav
                  aria-label="Breadcrumb"
                  className="flex items-center gap-1.5 text-sm text-slate-500 mb-2"
                >
                  <Link to="/bookings" className="hover:text-[#0E8492] font-medium">
                    Bookings
                  </Link>
                  <ChevronRight className="h-4 w-4 text-slate-400" aria-hidden="true" />
                  <span className="font-mono font-semibold text-slate-800">
                    {booking.bookingCode}
                  </span>
                </nav>

                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900">
                    {booking.serviceName}
                  </h1>
                  <Badge status={booking.status} />
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-600">
                <Calendar className="h-4 w-4 text-[#0E8492]" aria-hidden="true" />
                <span>{formatDateTime(booking.scheduledStart)}</span>
                <span aria-hidden="true">•</span>
                <Clock className="h-4 w-4 text-[#0E8492]" aria-hidden="true" />
                <span>{booking.durationHours} hrs</span>
              </div>
            </div>

            {actionError && (
              <ErrorBanner error={actionError} onDismiss={() => setActionError(null)} />
            )}

            {actionSuccess && (
              <div
                role="status"
                className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-medium text-emerald-800 flex items-center gap-2.5"
              >
                <CheckCircle2 className="h-5 w-5 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{actionSuccess}</span>
              </div>
            )}

            {/* 4-Step Horizontal Timeline */}
            <Card>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-bold text-slate-900">
                  Shift Progress Timeline
                </h2>
                {isTerminalNegative && (
                  <span className="text-xs font-semibold text-red-700">
                    Shift {booking.status.toLowerCase()}
                  </span>
                )}
              </div>

              <ol className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {TIMELINE_STEPS.map((step, idx) => {
                  const isCompleted = !isTerminalNegative && currentStepIdx > idx;
                  const isCurrent = !isTerminalNegative && currentStepIdx === idx;
                  const matchingEvent = booking.timeline?.find(
                    (e) =>
                      e.status === step.key ||
                      (step.key === 'ACCEPTED' && e.status === 'ASSIGNED')
                  );

                  return (
                    <li key={step.key} className="relative flex flex-col">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={[
                            'flex h-8 w-8 shrink-0 items-center justify-center rounded-full border text-xs font-bold transition-colors',
                            isCompleted
                              ? 'bg-[#0E8492] border-[#0E8492] text-white'
                              : isCurrent
                                ? 'bg-[#EFFCFC] border-[#0E8492] text-[#0E8492] ring-4 ring-[#0E8492]/15'
                                : 'bg-slate-100 border-slate-300 text-slate-500',
                          ].join(' ')}
                        >
                          {isCompleted ? (
                            <Check className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            idx + 1
                          )}
                        </span>
                        <span
                          className={[
                            'text-sm font-semibold',
                            isCompleted || isCurrent ? 'text-slate-900' : 'text-slate-400',
                          ].join(' ')}
                        >
                          {step.label}
                        </span>
                      </div>
                      <p className="mt-1.5 pl-10 text-xs text-slate-500">
                        {matchingEvent
                          ? formatDateTime(matchingEvent.timestamp)
                          : isCurrent
                            ? 'Current stage'
                            : 'Pending'}
                      </p>
                    </li>
                  );
                })}
              </ol>
            </Card>

            {/* 12-Col Detail Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 8 Columns */}
              <div className="lg:col-span-8 space-y-6">
                {/* Care Recipient & Address Card */}
                <Card>
                  <h2 className="font-display text-lg font-bold text-slate-900 mb-4">
                    Care Recipient &amp; Visit Address
                  </h2>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/80">
                      <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-[#0E8492]" aria-hidden="true" />
                        Care Recipient
                      </p>
                      <p className="mt-1 text-base font-semibold text-slate-900">
                        {booking.careRecipientName}
                      </p>
                    </div>

                    <div className="rounded-xl bg-slate-50 p-4 border border-slate-200/80">
                      <p className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
                        <MapPin className="h-3.5 w-3.5 text-[#0E8492]" aria-hidden="true" />
                        Location
                      </p>
                      <p className="mt-1 text-sm font-semibold text-slate-900">
                        {booking.addressSummary}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">{booking.city}</p>
                    </div>
                  </div>
                </Card>

                {/* Clinical Notes Card */}
                <Card>
                  <h2 className="font-display text-lg font-bold text-slate-900 mb-3 flex items-center gap-2">
                    <FileText className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />
                    <span>Clinical Notes</span>
                  </h2>
                  <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                    {booking.clinicalNotes?.trim() ||
                      'No additional clinical notes were provided for this shift.'}
                  </p>
                </Card>
              </div>

              {/* Right 4 Columns: Fee Breakdown, Payment & Cancel */}
              <div className="lg:col-span-4 space-y-6">
                <Card>
                  <div className="flex items-center justify-between mb-4">
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      Fee Breakdown
                    </h2>
                    <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-bold text-amber-800">
                      TEST MODE
                    </span>
                  </div>

                  <dl className="space-y-3 text-sm">
                    <div className="flex items-center justify-between text-slate-600">
                      <dt>Service Rate ({booking.durationHours} hrs)</dt>
                      <dd className="font-medium text-slate-900 tabular-nums">
                        ₹{booking.serviceRateInr.toLocaleString('en-IN')}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <dt>Platform Fee (10%)</dt>
                      <dd className="font-medium text-slate-900 tabular-nums">
                        ₹{booking.platformFeeInr.toLocaleString('en-IN')}
                      </dd>
                    </div>
                    <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                      <dt className="font-semibold text-slate-900">Total Amount</dt>
                      <dd className="font-display text-2xl font-bold text-[#1E3C66] tabular-nums">
                        ₹{booking.totalAmountInr.toLocaleString('en-IN')}
                      </dd>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500 pt-1">
                      <dt>Payment Status</dt>
                      <dd className="font-semibold text-slate-800">{booking.paymentStatus}</dd>
                    </div>
                  </dl>

                  {canPay && (
                    <div className="mt-5 space-y-2.5">
                      <Button
                        variant="primary"
                        size="lg"
                        fullWidth
                        loading={payMutation.isPending}
                        leftIcon={<CreditCard className="h-4 w-4" />}
                        onClick={() => payMutation.mutate(booking)}
                      >
                        Pay ₹{booking.totalAmountInr.toLocaleString('en-IN')} (Razorpay TEST MODE)
                      </Button>
                      <p className="text-[11px] text-center text-slate-500 flex items-center justify-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5 text-[#0E8492]" aria-hidden="true" />
                        Simulated Razorpay sandbox verification
                      </p>
                    </div>
                  )}

                  {canCancel && (
                    <div className="mt-5 pt-5 border-t border-slate-100">
                      {!showCancelConfirm ? (
                        <Button
                          variant="outline"
                          size="sm"
                          fullWidth
                          leftIcon={<Ban className="h-4 w-4 text-red-700" />}
                          onClick={() => setShowCancelConfirm(true)}
                          className="border-red-200 text-red-700 hover:bg-red-50"
                        >
                          Cancel Booking
                        </Button>
                      ) : (
                        <div className="space-y-3 rounded-xl bg-red-50/70 border border-red-200 p-3.5">
                          <label
                            htmlFor="cancel-reason"
                            className="block text-xs font-semibold text-red-900"
                          >
                            Reason for cancellation (optional)
                          </label>
                          <input
                            id="cancel-reason"
                            type="text"
                            value={cancelReason}
                            onChange={(e) => setCancelReason(e.target.value)}
                            placeholder="e.g. Schedule changed"
                            className="w-full rounded-lg border border-red-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-red-600 focus:outline-none"
                          />
                          <div className="flex gap-2">
                            <Button
                              variant="danger"
                              size="sm"
                              fullWidth
                              loading={cancelMutation.isPending}
                              onClick={() => cancelMutation.mutate(booking.id)}
                            >
                              Confirm Cancel
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => setShowCancelConfirm(false)}
                            >
                              Keep
                            </Button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </Card>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default BookingTrackingPage;
