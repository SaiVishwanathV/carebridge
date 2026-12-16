import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Building2,
  CalendarCheck,
  CheckCircle2,
  ClipboardCheck,
  Database,
  HardDrive,
  RefreshCw,
  Server,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from 'lucide-react';
import type { AuditEventDTO, ProblemDetails } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Badge } from '../../components/ui/Badge';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';
import {
  ADMIN_NAV_ITEMS,
  extractArray,
  formatDateTime,
  getHealthPillClasses,
  normalizeDashboardKPIs,
  normalizeHealthResponse,
  toAgencyVerificationItem,
  toNurseVerificationItem,
  truncateHash,
  type AdminDashboardKPIs,
  type AgencyVerificationItem,
  type DependencyHealth,
  type NormalizedHealthData,
  type NurseVerificationItem,
} from './adminShared';

type VerificationTab = 'nurses' | 'agencies';

interface RejectTarget {
  type: VerificationTab;
  id: string;
  name: string;
}

function HealthPill({ dep, icon }: { dep: DependencyHealth; icon: ReactNode }) {
  const styles = getHealthPillClasses(dep.status);
  return (
    <div
      className={[
        'inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium',
        styles.pill,
      ].join(' ')}
      title={dep.message ?? `${dep.name}: ${styles.label}`}
    >
      <span className={`h-2 w-2 rounded-full ${styles.dot}`} aria-hidden="true" />
      <span className="shrink-0 opacity-80" aria-hidden="true">
        {icon}
      </span>
      <span className="font-semibold">{dep.name}</span>
      <span className="opacity-85">{styles.label}</span>
      {typeof dep.latencyMs === 'number' && (
        <span className="font-mono text-[11px] opacity-75 tabular-nums">{dep.latencyMs}ms</span>
      )}
    </div>
  );
}

export function AdminDashboardPage() {
  const [health, setHealth] = useState<NormalizedHealthData | null>(null);
  const [kpis, setKpis] = useState<AdminDashboardKPIs | null>(null);
  const [nurseQueue, setNurseQueue] = useState<NurseVerificationItem[]>([]);
  const [agencyQueue, setAgencyQueue] = useState<AgencyVerificationItem[]>([]);
  const [recentAudit, setRecentAudit] = useState<AuditEventDTO[]>([]);

  const [activeQueueTab, setActiveQueueTab] = useState<VerificationTab>('nurses');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ProblemDetails | null>(null);
  const [actionError, setActionError] = useState<ProblemDetails | null>(null);
  const [processingKey, setProcessingKey] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<RejectTarget | null>(null);
  const [rejectReason, setRejectReason] = useState('');

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const [healthRes, dashboardRes, nursesRes, agenciesRes, auditRes] = await Promise.all([
        apiClient.get<unknown>('/admin/health'),
        apiClient.get<unknown>('/admin/dashboard'),
        apiClient.get<unknown>('/admin/verifications/nurses'),
        apiClient.get<unknown>('/admin/verifications/agencies'),
        apiClient.get<unknown>('/admin/audit', { params: { limit: 8 } }),
      ]);

      setHealth(normalizeHealthResponse(healthRes.data));
      setKpis(normalizeDashboardKPIs(dashboardRes.data));
      setNurseQueue(extractArray<Record<string, unknown>>(nursesRes.data).map(toNurseVerificationItem));
      setAgencyQueue(
        extractArray<Record<string, unknown>>(agenciesRes.data).map(toAgencyVerificationItem)
      );
      setRecentAudit(extractArray<AuditEventDTO>(auditRes.data, ['data', 'events', 'items']));
    } catch (err) {
      setError(parseProblemDetails(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadDashboard(false);
  }, [loadDashboard]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && rejectTarget) {
        setRejectTarget(null);
        setRejectReason('');
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [rejectTarget]);

  const submitVerificationDecision = async (
    type: VerificationTab,
    id: string,
    decision: 'VERIFIED' | 'REJECTED',
    reason?: string
  ) => {
    const key = `${type}:${id}`;
    setProcessingKey(key);
    setActionError(null);

    try {
      const endpoint =
        type === 'nurses'
          ? `/admin/verifications/nurses/${id}/decision`
          : `/admin/verifications/agencies/${id}/decision`;

      await apiClient.post(endpoint, {
        decision,
        ...(reason && reason.trim().length > 0 ? { remarks: reason.trim() } : {}),
      });

      if (type === 'nurses') {
        setNurseQueue((prev) => prev.filter((item) => item.id !== id));
        setKpis((prev) =>
          prev
            ? {
                ...prev,
                pendingNurseVerifications: Math.max(0, prev.pendingNurseVerifications - 1),
              }
            : prev
        );
      } else {
        setAgencyQueue((prev) => prev.filter((item) => item.id !== id));
        setKpis((prev) =>
          prev
            ? {
                ...prev,
                pendingAgencyVerifications: Math.max(0, prev.pendingAgencyVerifications - 1),
              }
            : prev
        );
      }

      if (rejectTarget?.id === id) {
        setRejectTarget(null);
        setRejectReason('');
      }
    } catch (err) {
      setActionError(parseProblemDetails(err));
    } finally {
      setProcessingKey(null);
    }
  };

  const kpiCards = [
    {
      label: 'Pending Nurse Verifications',
      value: kpis?.pendingNurseVerifications ?? nurseQueue.length,
      icon: <UserCheck className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />,
      accent: 'bg-[#EFFCFC] border-[#B2ECEF]',
    },
    {
      label: 'Active Bookings',
      value: kpis?.activeBookings ?? 0,
      icon: <CalendarCheck className="h-5 w-5 text-[#1E3C66]" aria-hidden="true" />,
      accent: 'bg-[#F0F5FA] border-[#DCE7F3]',
    },
    {
      label: 'Audit Events Today',
      value: kpis?.auditEventsToday ?? 0,
      icon: <Activity className="h-5 w-5 text-emerald-700" aria-hidden="true" />,
      accent: 'bg-emerald-50 border-emerald-200',
    },
    {
      label: 'Security Alerts',
      value: kpis?.securityAlerts ?? 0,
      icon: <ShieldAlert className="h-5 w-5 text-amber-700" aria-hidden="true" />,
      accent: 'bg-amber-50 border-amber-200',
    },
  ];

  return (
    <PortalLayout
      portalType="admin"
      navItems={ADMIN_NAV_ITEMS}
      title="Governance Overview"
      subtitle="Clinical credential verification, live infrastructure health, and immutable audit trail"
      headerActions={
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          onClick={() => void loadDashboard(true)}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Top System Health Pills */}
        <section aria-label="System dependency health">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3">
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Server className="h-4 w-4 text-[#0E8492]" aria-hidden="true" />
              <span>Infrastructure Health</span>
            </div>
            <div className="flex flex-wrap items-center gap-2.5">
              {health ? (
                <>
                  <HealthPill
                    dep={health.mongodb}
                    icon={<Database className="h-3.5 w-3.5" />}
                  />
                  <HealthPill
                    dep={health.redis}
                    icon={<Activity className="h-3.5 w-3.5" />}
                  />
                  <HealthPill
                    dep={health.rustfs}
                    icon={<HardDrive className="h-3.5 w-3.5" />}
                  />
                </>
              ) : (
                <span className="text-xs text-slate-500">Checking dependencies...</span>
              )}
            </div>
          </div>
        </section>

        {error && (
          <ErrorBanner
            error={error}
            onRetry={() => void loadDashboard(false)}
            onDismiss={() => setError(null)}
          />
        )}

        {actionError && (
          <ErrorBanner error={actionError} onDismiss={() => setActionError(null)} />
        )}

        {/* 4 KPI Cards */}
        <section aria-label="Governance KPIs">
          {loading ? (
            <LoadingSkeleton variant="card" count={4} className="lg:grid-cols-4" />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {kpiCards.map((kpi) => (
                <Card key={kpi.label} variant="stat" className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                        {kpi.label}
                      </p>
                      <p className="mt-2 font-display text-3xl font-bold text-slate-900 tabular-nums">
                        {kpi.value.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <span
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${kpi.accent}`}
                    >
                      {kpi.icon}
                    </span>
                  </div>
                </Card>
              ))}
            </div>
          )}
        </section>

        {/* Pending Nurse & Agency Verification Queue */}
        <section id="verifications" className="scroll-mt-20" aria-label="Pending verification queue">
          <Card>
            <CardHeader className="flex-col sm:flex-row sm:items-center">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ClipboardCheck className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />
                  <span>Verification Queue</span>
                </CardTitle>
                <CardDescription>
                  Review submitted nursing licenses and agency registrations before platform activation.
                </CardDescription>
              </div>

              <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  onClick={() => setActiveQueueTab('nurses')}
                  className={[
                    'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                    activeQueueTab === 'nurses'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900',
                  ].join(' ')}
                >
                  <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Nurses</span>
                  <span className="rounded-full bg-[#EFFCFC] px-2 py-0.5 text-[11px] text-[#0F6976] tabular-nums">
                    {nurseQueue.length}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveQueueTab('agencies')}
                  className={[
                    'inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors',
                    activeQueueTab === 'agencies'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900',
                  ].join(' ')}
                >
                  <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Agencies</span>
                  <span className="rounded-full bg-[#F0F5FA] px-2 py-0.5 text-[11px] text-[#1E3C66] tabular-nums">
                    {agencyQueue.length}
                  </span>
                </button>
              </div>
            </CardHeader>

            {loading ? (
              <LoadingSkeleton variant="list" count={3} />
            ) : activeQueueTab === 'nurses' ? (
              nurseQueue.length === 0 ? (
                <EmptyState
                  title="No pending nurse verifications"
                  description="All submitted nurse credentials have been reviewed."
                />
              ) : (
                <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                  {nurseQueue.map((nurse) => {
                    const isBusy = processingKey === `nurses:${nurse.id}`;
                    return (
                      <div
                        key={nurse.id}
                        className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold text-slate-900">
                              {nurse.nurseName}
                            </p>
                            <Badge status={nurse.status} />
                            {nurse.licenseNumberMasked && (
                              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                                {nurse.licenseNumberMasked}
                              </span>
                            )}
                          </div>
                          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                            {nurse.registrationCouncil && (
                              <span>Council: {nurse.registrationCouncil}</span>
                            )}
                            {(nurse.city || nurse.state) && (
                              <span>
                                Location: {[nurse.city, nurse.state].filter(Boolean).join(', ')}
                              </span>
                            )}
                            <span>Submitted: {formatDateTime(nurse.submittedAt)}</span>
                          </div>
                          {nurse.specialties && nurse.specialties.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {nurse.specialties.map((spec) => (
                                <span
                                  key={spec}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  {spec}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className="flex shrink-0 items-center gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={isBusy}
                            onClick={() =>
                              setRejectTarget({
                                type: 'nurses',
                                id: nurse.id,
                                name: nurse.nurseName,
                              })
                            }
                            leftIcon={<XCircle className="h-4 w-4 text-red-700" />}
                            className="border-red-200 text-red-700 hover:bg-red-50"
                          >
                            Reject
                          </Button>
                          <Button
                            variant="primary"
                            size="sm"
                            loading={isBusy}
                            onClick={() =>
                              void submitVerificationDecision('nurses', nurse.id, 'VERIFIED')
                            }
                            leftIcon={<CheckCircle2 className="h-4 w-4" />}
                          >
                            Approve
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : agencyQueue.length === 0 ? (
              <EmptyState
                title="No pending agency verifications"
                description="All submitted home-care agencies have been reviewed."
              />
            ) : (
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                {agencyQueue.map((agency) => {
                  const isBusy = processingKey === `agencies:${agency.id}`;
                  return (
                    <div
                      key={agency.id}
                      className="flex flex-col gap-4 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-semibold text-slate-900">
                            {agency.agencyName}
                          </p>
                          <Badge status={agency.status} />
                          {agency.registrationNumberMasked && (
                            <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                              {agency.registrationNumberMasked}
                            </span>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                          {agency.ownerName && <span>Owner: {agency.ownerName}</span>}
                          {(agency.city || agency.state) && (
                            <span>
                              Location: {[agency.city, agency.state].filter(Boolean).join(', ')}
                            </span>
                          )}
                          {typeof agency.nurseCount === 'number' && (
                            <span>Roster: {agency.nurseCount} nurses</span>
                          )}
                          <span>Submitted: {formatDateTime(agency.submittedAt)}</span>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={isBusy}
                          onClick={() =>
                            setRejectTarget({
                              type: 'agencies',
                              id: agency.id,
                              name: agency.agencyName,
                            })
                          }
                          leftIcon={<XCircle className="h-4 w-4 text-red-700" />}
                          className="border-red-200 text-red-700 hover:bg-red-50"
                        >
                          Reject
                        </Button>
                        <Button
                          variant="primary"
                          size="sm"
                          loading={isBusy}
                          onClick={() =>
                            void submitVerificationDecision('agencies', agency.id, 'VERIFIED')
                          }
                          leftIcon={<CheckCircle2 className="h-4 w-4" />}
                        >
                          Approve
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </section>

        {/* Recent Immutable Audit Trail */}
        <section aria-label="Recent immutable audit trail">
          <Card>
            <CardHeader>
              <div>
                <CardTitle>Recent Immutable Audit Trail</CardTitle>
                <CardDescription>
                  Hash-chained administrative and security events recorded by the platform.
                </CardDescription>
              </div>
              <Link
                to="/admin/audit"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#0E8492] hover:text-[#0F6976]"
              >
                <span>View full audit trail</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </CardHeader>

            {loading ? (
              <LoadingSkeleton variant="table" count={5} />
            ) : recentAudit.length === 0 ? (
              <EmptyState
                title="No audit events recorded"
                description="Audit events will appear here as governance actions occur."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Event ID
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Actor Role
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Action
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Correlation ID
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Integrity Hash
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Timestamp
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {recentAudit.map((evt) => (
                      <tr key={evt.id || evt.eventId} className="hover:bg-slate-50/70">
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-xs font-medium text-slate-900">
                          {evt.eventId}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3">
                          <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                            {evt.actorRole}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-800">
                          {evt.action}
                        </td>
                        <td
                          className="whitespace-nowrap px-4 py-3 font-mono text-xs text-slate-600"
                          title={evt.correlationId}
                        >
                          {truncateHash(evt.correlationId, 8, 6)}
                        </td>
                        <td
                          className="whitespace-nowrap px-4 py-3 font-mono text-xs text-emerald-700"
                          title={evt.integrityHash}
                        >
                          {truncateHash(evt.integrityHash, 10, 8)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500 tabular-nums">
                          {formatDateTime(evt.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      </div>

      {/* Rejection Reason Modal */}
      {rejectTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="reject-modal-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-red-50 text-red-700">
                  <AlertTriangle className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2 id="reject-modal-title" className="text-base font-semibold text-slate-900">
                    Reject Verification
                  </h2>
                  <p className="text-xs text-slate-500">{rejectTarget.name}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
                aria-label="Close rejection dialog"
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4">
              <label
                htmlFor="reject-reason-input"
                className="block text-sm font-medium text-slate-800"
              >
                Rejection Reason
              </label>
              <textarea
                id="reject-reason-input"
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g., Registration certificate expired or license number mismatch"
                className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
              />
            </div>

            <div className="mt-5 flex justify-end gap-2.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setRejectTarget(null);
                  setRejectReason('');
                }}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                size="sm"
                loading={processingKey === `${rejectTarget.type}:${rejectTarget.id}`}
                onClick={() =>
                  void submitVerificationDecision(
                    rejectTarget.type,
                    rejectTarget.id,
                    'REJECTED',
                    rejectReason
                  )
                }
              >
                Confirm Rejection
              </Button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}

export default AdminDashboardPage;
