import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Activity,
  Eye,
  FileText,
  RefreshCw,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { AuditEventDTO, ProblemDetails } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { PortalLayout } from '../../components/layout/PortalLayout';
import { Button } from '../../components/ui/Button';
import { Card, CardDescription, CardHeader, CardTitle } from '../../components/ui/Card';
import { EmptyState, ErrorBanner, LoadingSkeleton } from '../../components/ui/StateViews';
import {
  ADMIN_NAV_ITEMS,
  extractArray,
  formatDateTime,
  truncateHash,
  type LogLevel,
  type OperationalLogEntry,
} from './adminShared';

type AuditLogsTab = 'audit' | 'logs';
type LogLevelFilter = 'ALL' | LogLevel;

const LOG_LEVEL_BADGE: Record<LogLevel, string> = {
  INFO: 'border-sky-200 bg-sky-50 text-sky-800',
  WARN: 'border-amber-200 bg-amber-50 text-amber-800',
  ERROR: 'border-red-200 bg-red-50 text-red-800',
  DEBUG: 'border-slate-200 bg-slate-100 text-slate-700',
};

export function AdminAuditLogsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab: AuditLogsTab = searchParams.get('tab') === 'logs' ? 'logs' : 'audit';

  const [auditEvents, setAuditEvents] = useState<AuditEventDTO[]>([]);
  const [logs, setLogs] = useState<OperationalLogEntry[]>([]);

  const [auditSearch, setAuditSearch] = useState('');
  const [logSearch, setLogSearch] = useState('');
  const [logLevelFilter, setLogLevelFilter] = useState<LogLevelFilter>('ALL');

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<ProblemDetails | null>(null);

  const [selectedAuditEvent, setSelectedAuditEvent] = useState<AuditEventDTO | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState<ProblemDetails | null>(null);

  const switchTab = (tab: AuditLogsTab) => {
    if (tab === 'logs') {
      setSearchParams({ tab: 'logs' });
    } else {
      setSearchParams({});
    }
  };

  const loadTabData = useCallback(async (tab: AuditLogsTab, isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    setError(null);

    try {
      if (tab === 'audit') {
        const res = await apiClient.get<unknown>('/admin/audit');
        setAuditEvents(extractArray<AuditEventDTO>(res.data, ['data', 'events', 'items']));
      } else {
        const res = await apiClient.get<unknown>('/admin/logs');
        setLogs(extractArray<OperationalLogEntry>(res.data, ['data', 'logs', 'items']));
      }
    } catch (err) {
      setError(parseProblemDetails(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadTabData(activeTab, false);
  }, [activeTab, loadTabData]);

  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape' && selectedAuditEvent) {
        setSelectedAuditEvent(null);
        setDetailError(null);
      }
    }
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedAuditEvent]);

  const openAuditDetail = async (evt: AuditEventDTO) => {
    setSelectedAuditEvent(evt);
    setDetailLoading(true);
    setDetailError(null);

    try {
      const res = await apiClient.get<AuditEventDTO | { data: AuditEventDTO }>(
        `/admin/audit/${encodeURIComponent(evt.eventId)}`
      );
      const payload = res.data;
      if (payload && typeof payload === 'object' && 'data' in payload) {
        setSelectedAuditEvent(payload.data);
      } else if (payload && typeof payload === 'object') {
        setSelectedAuditEvent(payload);
      }
    } catch (err) {
      setDetailError(parseProblemDetails(err));
    } finally {
      setDetailLoading(false);
    }
  };

  const filteredAudit = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    if (!q) return auditEvents;
    return auditEvents.filter(
      (evt) =>
        evt.eventId.toLowerCase().includes(q) ||
        evt.action.toLowerCase().includes(q) ||
        evt.actorRole.toLowerCase().includes(q) ||
        evt.correlationId.toLowerCase().includes(q) ||
        evt.resourceType.toLowerCase().includes(q)
    );
  }, [auditEvents, auditSearch]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      if (logLevelFilter !== 'ALL' && entry.level !== logLevelFilter) {
        return false;
      }
      if (!q) return true;
      return (
        entry.message.toLowerCase().includes(q) ||
        (entry.correlationId?.toLowerCase().includes(q) ?? false) ||
        (entry.service?.toLowerCase().includes(q) ?? false) ||
        (entry.path?.toLowerCase().includes(q) ?? false)
      );
    });
  }, [logs, logLevelFilter, logSearch]);

  return (
    <PortalLayout
      portalType="admin"
      navItems={ADMIN_NAV_ITEMS}
      title="Audit Trail & Operational Logs"
      subtitle="Tamper-evident hash-chained audit records and PII-redacted structured logs"
      headerActions={
        <Button
          variant="outline"
          size="sm"
          loading={refreshing}
          onClick={() => void loadTabData(activeTab, true)}
          leftIcon={<RefreshCw className="h-4 w-4" />}
        >
          Refresh
        </Button>
      }
    >
      <div className="space-y-6">
        {/* Tab Switcher */}
        <div
          className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-xs"
          role="tablist"
          aria-label="Audit and logs views"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'audit'}
            onClick={() => switchTab('audit')}
            className={[
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
              activeTab === 'audit'
                ? 'bg-[#EFFCFC] text-[#0F6976]'
                : 'text-slate-600 hover:text-slate-900',
            ].join(' ')}
          >
            <FileText className="h-4 w-4" aria-hidden="true" />
            <span>Audit Trail</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'logs'}
            onClick={() => switchTab('logs')}
            className={[
              'inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-colors',
              activeTab === 'logs'
                ? 'bg-[#EFFCFC] text-[#0F6976]'
                : 'text-slate-600 hover:text-slate-900',
            ].join(' ')}
          >
            <Activity className="h-4 w-4" aria-hidden="true" />
            <span>Operational Logs</span>
          </button>
        </div>

        {error && (
          <ErrorBanner
            error={error}
            onRetry={() => void loadTabData(activeTab, false)}
            onDismiss={() => setError(null)}
          />
        )}

        {activeTab === 'audit' ? (
          <Card>
            <CardHeader className="flex-col gap-3 sm:flex-row sm:items-center">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />
                  <span>Immutable Audit Trail</span>
                </CardTitle>
                <CardDescription>
                  Click any audit record to inspect full hash-chain integrity and event metadata.
                </CardDescription>
              </div>

              <div className="relative w-full sm:w-80">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={auditSearch}
                  onChange={(e) => setAuditSearch(e.target.value)}
                  placeholder="Search eventId, action, correlationId..."
                  aria-label="Search audit trail"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                />
              </div>
            </CardHeader>

            {loading ? (
              <LoadingSkeleton variant="table" count={6} />
            ) : filteredAudit.length === 0 ? (
              <EmptyState
                title="No audit events found"
                description="No audit trail entries matched your current filter."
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
                        Resource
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
                      <th scope="col" className="px-4 py-3 text-right">
                        Inspect
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {filteredAudit.map((evt) => (
                      <tr
                        key={evt.id || evt.eventId}
                        onClick={() => void openAuditDetail(evt)}
                        className="cursor-pointer transition-colors hover:bg-[#EFFCFC]/50"
                      >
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
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                          {evt.resourceType}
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
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              void openAuditDetail(evt);
                            }}
                            leftIcon={<Eye className="h-3.5 w-3.5" />}
                          >
                            Details
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        ) : (
          <Card>
            <CardHeader className="flex-col gap-4">
              <div className="flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <CardTitle className="flex items-center gap-2">
                    <Activity className="h-5 w-5 text-[#0E8492]" aria-hidden="true" />
                    <span>Operational Logs (PII-Redacted)</span>
                  </CardTitle>
                  <CardDescription>
                    Structured platform runtime activity with sensitive personal identifiers automatically masked.
                  </CardDescription>
                </div>

                <div className="relative w-full sm:w-80">
                  <Search
                    className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder="Search message, path, correlationId..."
                    aria-label="Search operational logs"
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0E8492] focus:outline-none focus:ring-2 focus:ring-[#0E8492]/25"
                  />
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter by log level">
                {(['ALL', 'INFO', 'WARN', 'ERROR', 'DEBUG'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLogLevelFilter(lvl)}
                    className={[
                      'rounded-full border px-3 py-1 text-xs font-medium transition-colors',
                      logLevelFilter === lvl
                        ? 'border-[#0E8492] bg-[#EFFCFC] text-[#0F6976]'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50',
                    ].join(' ')}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </CardHeader>

            {loading ? (
              <LoadingSkeleton variant="list" count={5} />
            ) : filteredLogs.length === 0 ? (
              <EmptyState
                title="No operational logs found"
                description="No structured log entries matched your current filter."
              />
            ) : (
              <div className="space-y-3">
                {filteredLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className="rounded-xl border border-slate-200 bg-white p-4 transition-colors hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={[
                            'inline-flex rounded-full border px-2.5 py-0.5 text-[11px] font-semibold',
                            LOG_LEVEL_BADGE[entry.level] ?? LOG_LEVEL_BADGE.INFO,
                          ].join(' ')}
                        >
                          {entry.level}
                        </span>
                        {entry.service && (
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs text-slate-700">
                            {entry.service}
                          </span>
                        )}
                        {entry.method && entry.path && (
                          <span className="font-mono text-xs text-slate-600">
                            {entry.method} {entry.path}
                          </span>
                        )}
                        {typeof entry.statusCode === 'number' && (
                          <span className="font-mono text-xs font-medium text-slate-700">
                            HTTP {entry.statusCode}
                          </span>
                        )}
                        {typeof entry.durationMs === 'number' && (
                          <span className="font-mono text-xs text-slate-500 tabular-nums">
                            {entry.durationMs}ms
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-500 tabular-nums">
                        {formatDateTime(entry.timestamp)}
                      </span>
                    </div>

                    <p className="mt-2 text-sm text-slate-900">{entry.message}</p>

                    <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-slate-500">
                      {entry.correlationId && (
                        <span>
                          Correlation:{' '}
                          <code className="font-mono text-slate-700">{entry.correlationId}</code>
                        </span>
                      )}
                      {entry.actorRole && <span>Actor Role: {entry.actorRole}</span>}
                    </div>

                    {entry.metadata && Object.keys(entry.metadata).length > 0 && (
                      <pre className="mt-2.5 overflow-x-auto rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-700">
                        {JSON.stringify(entry.metadata, null, 2)}
                      </pre>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card>
        )}
      </div>

      {/* Audit Event Detail Modal */}
      {selectedAuditEvent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="audit-detail-title"
        >
          <div className="w-full max-w-2xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <p className="font-mono text-xs font-semibold text-[#0E8492]">
                  {selectedAuditEvent.eventId}
                </p>
                <h2 id="audit-detail-title" className="mt-0.5 text-lg font-semibold text-slate-900">
                  {selectedAuditEvent.action}
                </h2>
                <p className="text-xs text-slate-500">
                  Recorded {formatDateTime(selectedAuditEvent.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedAuditEvent(null);
                  setDetailError(null);
                }}
                aria-label="Close audit event detail"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {detailError && (
              <div className="mt-4">
                <ErrorBanner error={detailError} onDismiss={() => setDetailError(null)} />
              </div>
            )}

            {detailLoading ? (
              <div className="mt-4">
                <LoadingSkeleton variant="text" count={5} />
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <dl className="grid grid-cols-1 gap-3 rounded-xl bg-slate-50 p-4 text-xs sm:grid-cols-2">
                  <div>
                    <dt className="text-slate-500">Actor ID</dt>
                    <dd className="mt-0.5 font-mono text-slate-900">{selectedAuditEvent.actorId}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Actor Role</dt>
                    <dd className="mt-0.5 font-semibold text-slate-900">
                      {selectedAuditEvent.actorRole}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Resource Type</dt>
                    <dd className="mt-0.5 text-slate-900">{selectedAuditEvent.resourceType}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Resource ID</dt>
                    <dd className="mt-0.5 font-mono text-slate-900">
                      {selectedAuditEvent.resourceId}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Correlation ID</dt>
                    <dd className="mt-0.5 break-all font-mono text-slate-900">
                      {selectedAuditEvent.correlationId}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Integrity Hash (SHA-256)</dt>
                    <dd className="mt-0.5 break-all font-mono text-emerald-700">
                      {selectedAuditEvent.integrityHash}
                    </dd>
                  </div>
                  <div className="sm:col-span-2">
                    <dt className="text-slate-500">Previous Hash</dt>
                    <dd className="mt-0.5 break-all font-mono text-slate-700">
                      {selectedAuditEvent.previousHash || 'GENESIS'}
                    </dd>
                  </div>
                </dl>

                {selectedAuditEvent.metadata && (
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Event Metadata
                    </h3>
                    <pre className="mt-1.5 max-h-52 overflow-auto rounded-xl border border-slate-200 bg-slate-900 p-3.5 font-mono text-xs text-slate-100">
                      {JSON.stringify(selectedAuditEvent.metadata, null, 2)}
                    </pre>
                  </div>
                )}
              </div>
            )}

            <div className="mt-6 flex justify-end">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSelectedAuditEvent(null);
                  setDetailError(null);
                }}
              >
                Close
              </Button>
            </div>
          </div>
        </div>
      )}
    </PortalLayout>
  );
}

export default AdminAuditLogsPage;
