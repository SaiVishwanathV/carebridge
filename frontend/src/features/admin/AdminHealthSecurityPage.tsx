import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  Activity,
  Ban,
  Database,
  HardDrive,
  RefreshCw,
  Search,
  Server,
  ShieldAlert,
  UserCheck,
  Users,
} from 'lucide-react';
import type { AccountStatus, ProblemDetails } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';
import {
  ADMIN_NAV_ITEMS,
  extractArray,
  formatDateTime,
  getHealthPillClasses,
  normalizeHealthResponse,
  toSecurityEventItem,
  truncateHash,
  type AdminUserItem,
  type DependencyHealth,
  type NormalizedHealthData,
  type SecurityEventItem,
  type SecuritySeverity,
} from './adminShared';

type SeverityFilter = 'ALL' | SecuritySeverity;

const SEVERITY_BADGE: Record<SecuritySeverity, string> = {
  CRITICAL: 'border-red-300 bg-red-100 text-red-900',
  HIGH: 'border-red-200 bg-red-50 text-red-800',
  MEDIUM: 'border-amber-200 bg-amber-50 text-amber-800',
  LOW: 'border-slate-200 bg-slate-100 text-slate-700',
};

const ACCOUNT_STATUS_BADGE: Record<AccountStatus, string> = {
  ACTIVE: 'border-emerald-200 bg-emerald-50 text-emerald-800',
  SUSPENDED: 'border-red-200 bg-red-50 text-red-800',
  PENDING_VERIFICATION: 'border-amber-200 bg-amber-50 text-amber-800',
  DEACTIVATED: 'border-slate-300 bg-slate-100 text-slate-700',
};

function DependencyCard({ dep, icon }: { dep: DependencyHealth; icon: ReactNode }) {
  const styles = getHealthPillClasses(dep.status);
  return (
    <Card variant="stat" className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-[#1E3C66]">
            {icon}
          </span>
          <div>
            <h3 className="text-sm font-semibold text-slate-900">{dep.name}</h3>
            <p className="text-xs text-slate-500">
              {typeof dep.latencyMs === 'number' ? `Latency: ${dep.latencyMs}ms` : 'Health probe'}
            </p>
          </div>
        </div>
        <span
          className={[
            'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold',
            styles.pill,
          ].join(' ')}
        >
          <span className={`h-2 w-2 rounded-full ${styles.dot}`} aria-hidden="true" />
          <span>{styles.label}</span>
        </span>
      </div>
      {dep.message && <p className="mt-3 text-xs text-slate-600">{dep.message}</p>}
    </Card>
  );
}

export function AdminHealthSecurityPage() {
  const currentUser = useAuthStore((s) => s.user);

  const [health, setHealth] = useState<NormalizedHealthData | null>(null);
  const [securityEvents, setSecurityEvents] = useState<SecurityEventItem[]>([]);
  const [users, setUsers] = useState<AdminUserItem[]>([]);

  const [severityFilter, setSeverityFilter] = useState<SeverityFilter>('ALL');
  const [userSearch, setUserSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | AccountStatus>('ALL');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ProblemDetails | null>(null);
  const [actionError, setActionError] = useState<ProblemDetails | null>(null);
  const [updatingUserId, setUpdatingUserId] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      const [healthRes, securityRes, usersRes] = await Promise.all([
        apiClient.get<unknown>('/admin/health'),
        apiClient.get<unknown>('/admin/security'),
        apiClient.get<unknown>('/admin/users'),
      ]);

      setHealth(normalizeHealthResponse(healthRes.data));
      setSecurityEvents(
        extractArray<Record<string, unknown>>(securityRes.data).map(toSecurityEventItem)
      );
      setUsers(extractArray<AdminUserItem>(usersRes.data, ['data', 'users', 'items']));
    } catch (err) {
      setError(parseProblemDetails(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadData(false);
  }, [loadData]);

  const handleToggleUserStatus = async (user: AdminUserItem) => {
    const nextStatus: AccountStatus = user.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    setUpdatingUserId(user.id);
    setActionError(null);

    try {
      await apiClient.patch(`/admin/users/${user.id}/status`, {
        status: nextStatus,
      });

      setUsers((prev) =>
        prev.map((item) => (item.id === user.id ? { ...item, status: nextStatus } : item))
      );
    } catch (err) {
      setActionError(parseProblemDetails(err));
    } finally {
      setUpdatingUserId(null);
    }
  };

  const filteredSecurity = useMemo(() => {
    if (severityFilter === 'ALL') return securityEvents;
    return securityEvents.filter((evt) => evt.severity === severityFilter);
  }, [securityEvents, severityFilter]);

  const filteredUsers = useMemo(() => {
    const q = userSearch.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'ALL' && u.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.role.toLowerCase().includes(q)
      );
    });
  }, [users, userSearch, statusFilter]);

  return (
    <PortalLayout
      portalType="admin"
      navItems={ADMIN_NAV_ITEMS}
      title="System Health, Security & Users"
      subtitle="Live infrastructure dependencies, security event feed, and account governance"
      headerActions={
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          onClick={() => void loadData(true)}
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
            onRetry={() => void loadData(false)}
            onDismiss={() => setError(null)}
          />
        )}

        {actionError && (
          <ErrorBanner error={actionError} onDismiss={() => setActionError(null)} />
        )}

        {/* Live Dependency Health */}
        <section aria-label="Live dependency health">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900">
              <Server className="h-4 w-4 text-[#0E8492]" aria-hidden="true" />
              <span>Live Dependency Health</span>
            </h2>
            {health?.checkedAt && (
              <span className="text-xs text-slate-500">
                Last checked: {formatDateTime(health.checkedAt)}
              </span>
            )}
          </div>

          {loading ? (
            <LoadingSkeleton variant="card" count={3} />
          ) : health ? (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <DependencyCard dep={health.mongodb} icon={<Database className="h-5 w-5" />} />
              <DependencyCard dep={health.redis} icon={<Activity className="h-5 w-5" />} />
              <DependencyCard dep={health.rustfs} icon={<HardDrive className="h-5 w-5" />} />
            </div>
          ) : null}
        </section>

        {/* Security Activity Feed */}
        <section aria-label="Security activity feed">
          <Card>
            <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShieldAlert className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />
                  <span>Security Activity Feed</span>
                </CardTitle>
                <CardDescription>
                  Authentication anomalies, rate-limit triggers, and privilege-escalation alerts.
                </CardDescription>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by severity">
                {(['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'] as const).map((sev) => (
                  <button
                    key={sev}
                    type="button"
                    onClick={() => setSeverityFilter(sev)}
                    className={[
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      severityFilter === sev
                        ? 'border-[#0E8492] bg-[#EFFCFC] text-[#0F6976]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    {sev}
                  </button>
                ))}
              </div>
            </CardHeader>

            {loading ? (
              <LoadingSkeleton variant="list" count={4} />
            ) : filteredSecurity.length === 0 ? (
              <EmptyState
                title="No security events"
                description="No security alerts or anomalies matched the selected severity filter."
              />
            ) : (
              <div className="divide-y divide-slate-200 rounded-xl border border-slate-200">
                {filteredSecurity.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={[
                            'inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                            SEVERITY_BADGE[evt.severity] ?? SEVERITY_BADGE.LOW,
                          ].join(' ')}
                        >
                          {evt.severity}
                        </span>
                        <span className="font-mono text-xs font-semibold text-slate-900">
                          {evt.eventType}
                        </span>
                        {evt.actorRole && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700">
                            {evt.actorRole}
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-700">{evt.description}</p>
                      <div className="flex flex-wrap items-center gap-4 text-xs text-slate-500">
                        {evt.ipAddressMasked && (
                          <span>
                            Source IP: <code className="font-mono">{evt.ipAddressMasked}</code>
                          </span>
                        )}
                        {evt.correlationId && (
                          <span>
                            Correlation:{' '}
                            <code className="font-mono">
                              {truncateHash(evt.correlationId, 8, 6)}
                            </code>
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-xs text-slate-500 tabular-nums">
                      {formatDateTime(evt.timestamp)}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </section>

        {/* User Management Table */}
        <section id="users" className="scroll-mt-20" aria-label="User management">
          <Card>
            <CardHeader className="flex-col gap-4">
              <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Users className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />
                    <span>User Management</span>
                  </CardTitle>
                  <CardDescription>
                    Inspect platform accounts and suspend or reactivate access when required.
                  </CardDescription>
                </div>

                <div className="relative w-full sm:w-72">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Search name, email, role..."
                    aria-label="Search users"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by account status">
                {(['ALL', 'ACTIVE', 'SUSPENDED', 'PENDING_VERIFICATION', 'DEACTIVATED'] as const).map(
                  (st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className={[
                        'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                        statusFilter === st
                          ? 'border-[#0E8492] bg-[#EFFCFC] text-[#0F6976]'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                      ].join(' ')}
                    >
                      {st.replace('_', ' ')}
                    </button>
                  )
                )}
              </div>
            </CardHeader>

            {loading ? (
              <LoadingSkeleton variant="table" count={5} />
            ) : filteredUsers.length === 0 ? (
              <EmptyState
                title="No users found"
                description="No user accounts matched your current search or status filter."
              />
            ) : (
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        User
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Role
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Account Status
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Created
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Governance Action
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredUsers.map((u) => {
                      const isSelf = currentUser?.id === u.id;
                      const isSuspended = u.status === 'SUSPENDED';
                      const isDeactivated = u.status === 'DEACTIVATED';
                      const isBusy = updatingUserId === u.id;

                      return (
                        <tr key={u.id} className="hover:bg-slate-50/70">
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-slate-900">{u.fullName}</p>
                            <p className="text-xs text-slate-500">
                              {u.email} &middot; <span className="font-mono">@{u.username}</span>
                            </p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span className="inline-flex rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {u.role}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={[
                                'inline-flex rounded-full border px-2.5 py-0.5 text-xs font-medium',
                                ACCOUNT_STATUS_BADGE[u.status] ?? ACCOUNT_STATUS_BADGE.ACTIVE,
                              ].join(' ')}
                            >
                              {u.status.replace('_', ' ')}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-500 tabular-nums">
                            {formatDateTime(u.createdAt)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            {isSelf ? (
                              <span className="text-xs font-medium text-slate-400">
                                Current session
                              </span>
                            ) : isDeactivated ? (
                              <span className="text-xs text-slate-400">Deactivated</span>
                            ) : (
                              <Button
                                variant={isSuspended ? 'primary' : 'outline'}
                                size="sm"
                                loading={isBusy}
                                onClick={() => void handleToggleUserStatus(u)}
                                leftIcon={
                                  isSuspended ? (
                                    <UserCheck className="h-3.5 w-3.5" />
                                  ) : (
                                    <Ban className="h-3.5 w-3.5 text-red-700" />
                                  )
                                }
                                className={
                                  isSuspended
                                    ? ''
                                    : 'border-red-200 text-red-700 hover:bg-red-50'
                                }
                              >
                                {isSuspended ? 'Reactivate' : 'Suspend'}
                              </Button>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </section>
      </div>
    </PortalLayout>
  );
}

export default AdminHealthSecurityPage;
