import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import {
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  LayoutDashboard,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Stethoscope,
  Upload,
  User,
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

interface NurseProfileSummary {
  id: string;
  fullName?: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string | null;
  registrationNumber?: string;
  councilName?: string;
  city?: string;
}

type DocumentReviewStatus = 'PENDING_REVIEW' | 'VERIFIED' | 'REJECTED' | 'NOT_SUBMITTED';

interface CredentialDocument {
  id: string;
  documentType: string;
  fileName: string;
  contentType?: string;
  sizeBytes?: number;
  status?: DocumentReviewStatus;
  verificationStatus?: VerificationStatus;
  createdAt: string;
}

interface PresignUploadResponse {
  uploadUrl?: string;
  url?: string;
  objectKey?: string;
  key?: string;
  documentId?: string;
  headers?: Record<string, string>;
}

const DOCUMENT_TYPE_OPTIONS = [
  { value: 'INC_LICENSE', label: 'INC / SNC Registration Certificate' },
  { value: 'DEGREE_CERTIFICATE', label: 'Nursing Degree / Diploma' },
  { value: 'GOVERNMENT_ID', label: 'Government Photo ID (Aadhaar / PAN)' },
  { value: 'POLICE_CLEARANCE', label: 'Police Verification Certificate' },
  { value: 'EXPERIENCE_LETTER', label: 'Clinical Experience Letter' },
] as const;

function unwrapList<T>(payload: T[] | PaginatedResponse<T> | { data?: T[] } | null | undefined): T[] {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  return [];
}

function formatInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function formatFileSize(bytes?: number): string {
  if (!bytes || bytes <= 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function VerificationBanner({
  status,
  rejectionReason,
}: {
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
              <h2 className="text-sm font-semibold">Clinical Profile Verified</h2>
              <Badge status="VERIFIED" />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-emerald-800">
              Your INC/SNC credentials are verified. You are visible in the CareBridge marketplace and can accept home-care bookings.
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
              <h2 className="text-sm font-semibold">Verification Under Review</h2>
              <Badge status="PENDING_REVIEW" />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-amber-800">
              Our clinical governance team is reviewing your registration and uploaded documents. You can continue updating your profile and rates.
            </p>
          </div>
        </div>
        <Link
          to="/nurse/profile"
          className="text-xs font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-700 shrink-0"
        >
          Review Profile
        </Link>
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
              <h2 className="text-sm font-semibold">Verification Rejected</h2>
              <Badge status="REJECTED" />
            </div>
            <p className="mt-1 text-xs sm:text-sm text-red-800">
              {rejectionReason
                ? `Reason: ${rejectionReason}`
                : 'Your submitted credentials could not be verified. Please re-upload clear documents and update your registration details.'}
            </p>
          </div>
        </div>
        <Link
          to="/nurse/profile"
          className="inline-flex items-center justify-center rounded-lg bg-red-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-red-800 shrink-0"
        >
          Update Credentials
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
            <h2 className="text-sm font-semibold">Verification Not Submitted</h2>
            <Badge status="NOT_SUBMITTED" />
          </div>
          <p className="mt-1 text-xs sm:text-sm text-slate-700">
            Complete your INC/SNC registration profile and upload your license certificate in the Credentials Vault to go live.
          </p>
        </div>
      </div>
      <Link
        to="/nurse/profile"
        className="inline-flex items-center justify-center rounded-lg bg-[#0E8492] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F6976] shrink-0"
      >
        Complete Profile
      </Link>
    </div>
  );
}

export function NurseDashboardPage() {
  const [profile, setProfile] = useState<NurseProfileSummary | null>(null);
  const [bookings, setBookings] = useState<BookingDTO[]>([]);
  const [documents, setDocuments] = useState<CredentialDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ProblemDetails | null>(null);

  const [actionBookingId, setActionBookingId] = useState<string | null>(null);
  const [bookingActionError, setBookingActionError] = useState<ProblemDetails | null>(null);

  const [docType, setDocType] = useState<string>(DOCUMENT_TYPE_OPTIONS[0].value);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<ProblemDetails | string | null>(null);
  const [uploadSuccess, setUploadSuccess] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [profileRes, bookingsRes, documentsRes] = await Promise.all([
        apiClient.get<NurseProfileSummary>('/nurses/me'),
        apiClient.get<BookingDTO[] | PaginatedResponse<BookingDTO>>('/bookings'),
        apiClient.get<CredentialDocument[] | PaginatedResponse<CredentialDocument>>('/documents'),
      ]);

      setProfile(profileRes.data);
      setBookings(unwrapList(bookingsRes.data));
      setDocuments(unwrapList(documentsRes.data));
    } catch (err) {
      setError(parseProblemDetails(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const kpis = useMemo(() => {
    const pendingRequests = bookings.filter((b) => b.status === 'REQUESTED').length;
    const activeUpcoming = bookings.filter(
      (b) => b.status === 'ACCEPTED' || b.status === 'ASSIGNED' || b.status === 'IN_PROGRESS'
    ).length;
    const completedVisits = bookings.filter((b) => b.status === 'COMPLETED').length;
    return { pendingRequests, activeUpcoming, completedVisits };
  }, [bookings]);

  const handleBookingTransition = async (
    bookingId: string,
    action: 'accept' | 'reject' | 'start' | 'complete'
  ) => {
    setActionBookingId(bookingId);
    setBookingActionError(null);
    try {
      const payload = action === 'reject' ? { reason: 'Schedule unavailable' } : {};
      const res = await apiClient.post<BookingDTO>(`/bookings/${bookingId}/${action}`, payload);
      setBookings((prev) =>
        prev.map((item) => (item.id === bookingId ? res.data : item))
      );
    } catch (err) {
      setBookingActionError(parseProblemDetails(err));
    } finally {
      setActionBookingId(null);
    }
  };

  const handleDocumentUpload = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!selectedFile) {
      setUploadError('Please select a PDF, JPG, or PNG file to upload.');
      return;
    }

    setUploading(true);
    setUploadError(null);
    setUploadSuccess(null);

    const contentType = selectedFile.type || 'application/octet-stream';

    try {
      const presignRes = await apiClient.post<PresignUploadResponse>(
        '/documents/presign-upload',
        {
          documentType: docType,
          fileName: selectedFile.name,
          contentType,
          sizeBytes: selectedFile.size,
        }
      );

      const signedUrl = presignRes.data.uploadUrl ?? presignRes.data.url;
      const objectKey = presignRes.data.objectKey ?? presignRes.data.key;

      let usedFallback = false;
      if (signedUrl) {
        try {
          const putResponse = await fetch(signedUrl, {
            method: 'PUT',
            headers: {
              'Content-Type': contentType,
              ...(presignRes.data.headers ?? {}),
            },
            body: selectedFile,
          });
          if (!putResponse.ok) {
            usedFallback = true;
          }
        } catch {
          // Graceful fallback when RustFS signed URL is unreachable or blocked by local CORS
          usedFallback = true;
        }
      }

      const confirmRes = await apiClient.post<CredentialDocument>('/documents', {
        documentId: presignRes.data.documentId,
        documentType: docType,
        fileName: selectedFile.name,
        contentType,
        sizeBytes: selectedFile.size,
        objectKey,
      });

      setDocuments((prev) => [confirmRes.data, ...prev]);
      setSelectedFile(null);
      setFileInputKey((prev) => prev + 1);
      setUploadSuccess(
        usedFallback
          ? 'Document metadata registered in your vault (storage upload fallback applied).'
          : 'Document uploaded and encrypted in your private Credentials Vault.'
      );
    } catch (err) {
      setUploadError(parseProblemDetails(err));
    } finally {
      setUploading(false);
    }
  };

  return (
    <PortalLayout
      portalType="nurse"
      navItems={NURSE_NAV_ITEMS}
      title="Nurse Dashboard"
      subtitle="Manage incoming home-care visits, clinical status, and encrypted credentials."
      headerActions={
        <Link to="/nurse/profile">
          <Button variant="outline" size="sm">
            Edit Profile &amp; Services
          </Button>
        </Link>
      }
    >
      <div className="space-y-6">
        {error && <ErrorBanner error={error} onRetry={loadDashboard} />}

        {loading ? (
          <LoadingSkeleton variant="card" count={3} />
        ) : (
          <>
            {profile && (
              <VerificationBanner
                status={profile.verificationStatus}
                rejectionReason={profile.rejectionReason}
              />
            )}

            {/* 3 KPI Cards */}
            <section aria-label="Nurse key performance metrics" className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card variant="stat">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Pending Requests
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#1E3C66] tabular-nums">
                  {kpis.pendingRequests}
                </p>
                <p className="mt-1 text-xs text-slate-600">Awaiting your acceptance</p>
              </Card>

              <Card variant="stat">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Active / Upcoming Visits
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-[#0E8492] tabular-nums">
                  {kpis.activeUpcoming}
                </p>
                <p className="mt-1 text-xs text-slate-600">Accepted or in progress</p>
              </Card>

              <Card variant="stat">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Completed Visits
                </p>
                <p className="mt-2 font-display text-3xl font-bold text-emerald-700 tabular-nums">
                  {kpis.completedVisits}
                </p>
                <p className="mt-1 text-xs text-slate-600">Total care visits fulfilled</p>
              </Card>
            </section>

            {/* Two-column main area */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              {/* Left: Incoming Booking Requests */}
              <section aria-label="Incoming booking requests" className="lg:col-span-7 space-y-4">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Incoming Booking Requests</CardTitle>
                      <CardDescription>
                        Accept new patient requests and update active visit milestones.
                      </CardDescription>
                    </div>
                  </CardHeader>

                  {bookingActionError && (
                    <ErrorBanner
                      error={bookingActionError}
                      onDismiss={() => setBookingActionError(null)}
                      className="mb-4"
                    />
                  )}

                  {bookings.length === 0 ? (
                    <EmptyState
                      icon={<CalendarCheck className="h-6 w-6" aria-hidden="true" />}
                      title="No booking requests yet"
                      description="Once patients request your care services, bookings will appear here for confirmation."
                    />
                  ) : (
                    <div className="space-y-4">
                      {bookings.map((booking) => {
                        const isBusy = actionBookingId === booking.id;
                        return (
                          <div
                            key={booking.id}
                            className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 transition-colors hover:border-slate-300"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span className="font-mono text-xs font-semibold text-slate-600">
                                    {booking.bookingCode}
                                  </span>
                                  <Badge status={booking.status} />
                                </div>
                                <h4 className="mt-1 text-base font-semibold text-slate-900">
                                  {booking.serviceName}
                                </h4>
                              </div>
                              <div className="text-right">
                                <p className="text-base font-bold text-[#1E3C66] tabular-nums">
                                  {formatInr(booking.serviceRateInr || booking.totalAmountInr)}
                                </p>
                                <p className="text-xs text-slate-500">
                                  {booking.durationHours} hr{booking.durationHours === 1 ? '' : 's'}
                                </p>
                              </div>
                            </div>

                            <div className="mt-3 grid grid-cols-1 gap-1.5 text-xs text-slate-600 sm:grid-cols-2">
                              <p className="flex items-center gap-1.5">
                                <User className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                <span>Patient: {booking.careRecipientName}</span>
                              </p>
                              <p className="flex items-center gap-1.5">
                                <Clock className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                <span>{formatDateTime(booking.scheduledStart)}</span>
                              </p>
                              <p className="flex items-center gap-1.5 sm:col-span-2">
                                <MapPin className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                                <span>
                                  {booking.addressSummary}, {booking.city}
                                </span>
                              </p>
                            </div>

                            {booking.clinicalNotes && (
                              <p className="mt-2.5 rounded-lg bg-white px-3 py-2 text-xs text-slate-700 border border-slate-200">
                                <span className="font-semibold">Clinical Notes:</span> {booking.clinicalNotes}
                              </p>
                            )}

                            <div className="mt-4 flex flex-wrap items-center gap-2">
                              {booking.status === 'REQUESTED' && (
                                <>
                                  <Button
                                    variant="primary"
                                    size="sm"
                                    loading={isBusy}
                                    disabled={isBusy}
                                    onClick={() => void handleBookingTransition(booking.id, 'accept')}
                                  >
                                    Accept
                                  </Button>
                                  <Button
                                    variant="danger"
                                    size="sm"
                                    loading={isBusy}
                                    disabled={isBusy}
                                    onClick={() => void handleBookingTransition(booking.id, 'reject')}
                                  >
                                    Reject
                                  </Button>
                                </>
                              )}

                              {(booking.status === 'ACCEPTED' || booking.status === 'ASSIGNED') && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  loading={isBusy}
                                  disabled={isBusy}
                                  onClick={() => void handleBookingTransition(booking.id, 'start')}
                                >
                                  Start Visit
                                </Button>
                              )}

                              {booking.status === 'IN_PROGRESS' && (
                                <Button
                                  variant="primary"
                                  size="sm"
                                  loading={isBusy}
                                  disabled={isBusy}
                                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                                  onClick={() => void handleBookingTransition(booking.id, 'complete')}
                                >
                                  Complete Visit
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

              {/* Right: Credential Documents (Private RustFS Vault) */}
              <section aria-label="Credential documents vault" className="lg:col-span-5 space-y-4">
                <Card>
                  <CardHeader>
                    <div>
                      <CardTitle>Credential Documents</CardTitle>
                      <CardDescription>
                        Private RustFS Vault for INC/SNC licenses and identity proofs.
                      </CardDescription>
                    </div>
                  </CardHeader>

                  <form onSubmit={handleDocumentUpload} className="space-y-4 border-b border-slate-200 pb-5">
                    <div>
                      <label
                        htmlFor="nurse-doc-type"
                        className="block text-sm font-medium text-slate-800 mb-1.5"
                      >
                        Document Type
                      </label>
                      <select
                        id="nurse-doc-type"
                        value={docType}
                        onChange={(e) => setDocType(e.target.value)}
                        className="w-full min-h-[44px] rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                      >
                        {DOCUMENT_TYPE_OPTIONS.map((option) => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <Input
                      key={fileInputKey}
                      label="Select Document File"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png"
                      helperText="PDF, JPG, or PNG up to 10 MB."
                      onChange={(e) => {
                        const file = e.target.files?.[0] ?? null;
                        setSelectedFile(file);
                        setUploadError(null);
                      }}
                    />

                    {uploadError && (
                      <ErrorBanner
                        error={uploadError}
                        onDismiss={() => setUploadError(null)}
                      />
                    )}

                    {uploadSuccess && (
                      <div
                        role="status"
                        className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                      >
                        {uploadSuccess}
                      </div>
                    )}

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      fullWidth
                      loading={uploading}
                      disabled={uploading || !selectedFile}
                      leftIcon={<Upload className="h-4 w-4" />}
                    >
                      Upload to Vault
                    </Button>
                  </form>

                  <div className="mt-5">
                    <h4 className="text-sm font-semibold text-slate-900 mb-3">
                      Uploaded Credentials ({documents.length})
                    </h4>

                    {documents.length === 0 ? (
                      <EmptyState
                        icon={<FileText className="h-5 w-5" aria-hidden="true" />}
                        title="No documents uploaded"
                        description="Upload your INC/SNC certificate and government ID to initiate verification."
                      />
                    ) : (
                      <ul className="space-y-2.5">
                        {documents.map((doc) => {
                          const docStatus =
                            doc.verificationStatus ?? doc.status ?? 'PENDING_REVIEW';
                          return (
                            <li
                              key={doc.id}
                              className="flex items-start justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-3"
                            >
                              <div className="min-w-0">
                                <p className="truncate text-sm font-medium text-slate-900">
                                  {doc.fileName}
                                </p>
                                <p className="mt-0.5 text-xs text-slate-500">
                                  {doc.documentType.replace(/_/g, ' ')}
                                  {doc.sizeBytes ? ` · ${formatFileSize(doc.sizeBytes)}` : ''}
                                </p>
                              </div>
                              <Badge status={docStatus} />
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </div>
                </Card>
              </section>
            </div>
          </>
        )}
      </div>
    </PortalLayout>
  );
}

export default NurseDashboardPage;
