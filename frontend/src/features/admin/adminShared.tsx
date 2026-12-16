import {
  Activity,
  CalendarCheck,
  ClipboardCheck,
  FileText,
  LayoutDashboard,
  ShieldAlert,
  Users,
} from 'lucide-react';
import type {
  AccountStatus,
  AuditEventDTO,
  BookingDTO,
  UserRole,
  VerificationStatus,
} from '@carebridge/shared-types';
import type { PortalNavItem } from '../../components/layout/PortalLayout';

export const ADMIN_NAV_ITEMS: PortalNavItem[] = [
  {
    label: 'Overview',
    to: '/admin',
    end: true,
    icon: <LayoutDashboard className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Verifications',
    to: '/admin#verifications',
    icon: <ClipboardCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Bookings',
    to: '/admin/bookings',
    icon: <CalendarCheck className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Audit Trail',
    to: '/admin/audit',
    end: true,
    icon: <FileText className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Operational Logs',
    to: '/admin/audit?tab=logs',
    icon: <Activity className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'System Health & Security',
    to: '/admin/security',
    end: true,
    icon: <ShieldAlert className="h-4 w-4" aria-hidden="true" />,
  },
  {
    label: 'Users',
    to: '/admin/security#users',
    icon: <Users className="h-4 w-4" aria-hidden="true" />,
  },
];

export type DependencyStatus = 'UP' | 'DEGRADED' | 'DOWN' | 'UNKNOWN';

export interface DependencyHealth {
  name: string;
  status: DependencyStatus;
  latencyMs?: number;
  message?: string;
}

export interface NormalizedHealthData {
  overall: DependencyStatus;
  checkedAt?: string;
  mongodb: DependencyHealth;
  redis: DependencyHealth;
  rustfs: DependencyHealth;
}

export interface AdminDashboardKPIs {
  pendingNurseVerifications: number;
  pendingAgencyVerifications: number;
  activeBookings: number;
  auditEventsToday: number;
  securityAlerts: number;
}

export interface NurseVerificationItem {
  id: string;
  nurseName: string;
  email?: string;
  licenseNumberMasked?: string;
  registrationCouncil?: string;
  city?: string;
  state?: string;
  specialties: string[];
  submittedAt: string;
  status: VerificationStatus;
  documentsCount?: number;
}

export interface AgencyVerificationItem {
  id: string;
  agencyName: string;
  ownerName?: string;
  email?: string;
  registrationNumberMasked?: string;
  city?: string;
  state?: string;
  submittedAt: string;
  status: VerificationStatus;
  nurseCount?: number;
}

export type LogLevel = 'INFO' | 'WARN' | 'ERROR' | 'DEBUG';

export interface OperationalLogEntry {
  id: string;
  timestamp: string;
  level: LogLevel;
  service?: string;
  message: string;
  correlationId?: string;
  actorRole?: UserRole | string;
  method?: string;
  path?: string;
  statusCode?: number;
  durationMs?: number;
  metadata?: Record<string, unknown>;
}

export type SecuritySeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface SecurityEventItem {
  id: string;
  timestamp: string;
  severity: SecuritySeverity;
  eventType: string;
  description: string;
  actorId?: string;
  actorRole?: UserRole | string;
  ipAddressMasked?: string;
  correlationId?: string;
  resolved?: boolean;
}

export interface AdminUserItem {
  id: string;
  username: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: AccountStatus;
  emailVerified: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function extractArray<T>(payload: unknown, fallbackKeys: string[] = ['data', 'items', 'results']): T[] {
  if (Array.isArray(payload)) {
    return payload as T[];
  }
  if (isRecord(payload)) {
    for (const key of fallbackKeys) {
      const candidate = payload[key];
      if (Array.isArray(candidate)) {
        return candidate as T[];
      }
    }
  }
  return [];
}

function normalizeStatus(raw: unknown): DependencyStatus {
  if (typeof raw !== 'string') return 'UNKNOWN';
  const upper = raw.trim().toUpperCase();
  if (upper === 'UP' || upper === 'OK' || upper === 'HEALTHY' || upper === 'CONNECTED') {
    return 'UP';
  }
  if (upper === 'DEGRADED' || upper === 'WARN' || upper === 'WARNING') {
    return 'DEGRADED';
  }
  if (upper === 'DOWN' || upper === 'ERROR' || upper === 'UNHEALTHY' || upper === 'DISCONNECTED') {
    return 'DOWN';
  }
  return 'UNKNOWN';
}

function parseSingleDependency(name: string, raw: unknown): DependencyHealth {
  if (typeof raw === 'boolean') {
    return { name, status: raw ? 'UP' : 'DOWN' };
  }
  if (typeof raw === 'string') {
    return { name, status: normalizeStatus(raw) };
  }
  if (isRecord(raw)) {
    return {
      name: typeof raw.name === 'string' ? raw.name : name,
      status: normalizeStatus(raw.status ?? raw.state),
      latencyMs: typeof raw.latencyMs === 'number' ? raw.latencyMs : undefined,
      message: typeof raw.message === 'string' ? raw.message : undefined,
    };
  }
  return { name, status: 'UNKNOWN' };
}

export function normalizeHealthResponse(raw: unknown): NormalizedHealthData {
  const defaultData: NormalizedHealthData = {
    overall: 'UNKNOWN',
    mongodb: { name: 'MongoDB', status: 'UNKNOWN' },
    redis: { name: 'Redis', status: 'UNKNOWN' },
    rustfs: { name: 'RustFS', status: 'UNKNOWN' },
  };

  if (!isRecord(raw)) return defaultData;

  const depsSource = isRecord(raw.dependencies)
    ? raw.dependencies
    : isRecord(raw.services)
      ? raw.services
      : raw;

  let mongodb = parseSingleDependency(
    'MongoDB',
    depsSource.mongodb ?? depsSource.mongo ?? depsSource.database
  );
  let redis = parseSingleDependency('Redis', depsSource.redis ?? depsSource.cache);
  let rustfs = parseSingleDependency(
    'RustFS',
    depsSource.rustfs ?? depsSource.storage ?? depsSource.s3
  );

  if (Array.isArray(raw.dependencies)) {
    for (const entry of raw.dependencies) {
      if (!isRecord(entry) || typeof entry.name !== 'string') continue;
      const lower = entry.name.toLowerCase();
      if (lower.includes('mongo')) mongodb = parseSingleDependency('MongoDB', entry);
      if (lower.includes('redis')) redis = parseSingleDependency('Redis', entry);
      if (lower.includes('rust') || lower.includes('s3') || lower.includes('storage')) {
        rustfs = parseSingleDependency('RustFS', entry);
      }
    }
  }

  const statuses = [mongodb.status, redis.status, rustfs.status];
  let overall = normalizeStatus(raw.status ?? raw.overall);
  if (overall === 'UNKNOWN') {
    if (statuses.includes('DOWN')) overall = 'DOWN';
    else if (statuses.includes('DEGRADED')) overall = 'DEGRADED';
    else if (statuses.every((s) => s === 'UP')) overall = 'UP';
  }

  return {
    overall,
    checkedAt:
      typeof raw.timestamp === 'string'
        ? raw.timestamp
        : typeof raw.checkedAt === 'string'
          ? raw.checkedAt
          : undefined,
    mongodb,
    redis,
    rustfs,
  };
}

export function normalizeDashboardKPIs(raw: unknown): AdminDashboardKPIs {
  if (!isRecord(raw)) {
    return {
      pendingNurseVerifications: 0,
      pendingAgencyVerifications: 0,
      activeBookings: 0,
      auditEventsToday: 0,
      securityAlerts: 0,
    };
  }
  const source = isRecord(raw.kpis) ? raw.kpis : isRecord(raw.data) ? raw.data : raw;
  const num = (val: unknown): number => (typeof val === 'number' && !Number.isNaN(val) ? val : 0);

  return {
    pendingNurseVerifications: num(
      source.pendingNurseVerifications ?? source.pendingNurses ?? source.pendingVerifications
    ),
    pendingAgencyVerifications: num(
      source.pendingAgencyVerifications ?? source.pendingAgencies
    ),
    activeBookings: num(source.activeBookings ?? source.openBookings),
    auditEventsToday: num(source.auditEventsToday ?? source.auditEventsCount),
    securityAlerts: num(source.securityAlerts ?? source.activeSecurityAlerts),
  };
}

type Raw = Record<string, unknown>;
const str = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
const rec = (v: unknown): Raw => (isRecord(v) ? v : {});

export function toNurseVerificationItem(raw: Raw): NurseVerificationItem {
  const user = rec(raw.userId);
  return {
    id: String(raw._id),
    nurseName: str(user.fullName) ?? 'Unnamed nurse',
    email: str(user.email),
    licenseNumberMasked: str(raw.registrationNumber),
    registrationCouncil: str(raw.councilName),
    city: str(raw.city),
    state: str(raw.state),
    specialties: Array.isArray(raw.specialties) ? (raw.specialties as string[]) : [],
    submittedAt: str(raw.updatedAt) ?? '',
    status: raw.verificationStatus as VerificationStatus,
  };
}

export function toAgencyVerificationItem(raw: Raw): AgencyVerificationItem {
  const owner = rec(raw.ownerUserId);
  return {
    id: String(raw._id),
    agencyName: str(raw.name) ?? 'Unnamed agency',
    ownerName: str(owner.fullName),
    email: str(owner.email),
    registrationNumberMasked: str(raw.registrationNumber),
    city: str(raw.city),
    state: str(raw.state),
    submittedAt: str(raw.updatedAt) ?? '',
    status: raw.verificationStatus as VerificationStatus,
  };
}

export function toSecurityEventItem(raw: Raw): SecurityEventItem {
  const eventType = str(raw.eventType) ?? 'UNKNOWN';
  const severity: SecuritySeverity = eventType.includes('REUSE')
    ? 'CRITICAL'
    : eventType.includes('BLOCKED')
      ? 'HIGH'
      : raw.success === false
        ? 'MEDIUM'
        : 'LOW';
  return {
    id: String(raw._id),
    timestamp: str(raw.createdAt) ?? '',
    severity,
    eventType,
    description: [str(raw.detail), str(raw.email)].filter(Boolean).join(' · '),
    actorId: str(raw.userId),
  };
}

export function formatDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatCurrencyInr(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function truncateHash(value: string, head = 10, tail = 6): string {
  if (!value) return '—';
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}...${value.slice(-tail)}`;
}

export function getHealthPillClasses(status: DependencyStatus): {
  pill: string;
  dot: string;
  label: string;
} {
  switch (status) {
    case 'UP':
      return {
        pill: 'border-emerald-200 bg-emerald-50 text-emerald-800',
        dot: 'bg-emerald-500',
        label: 'Operational',
      };
    case 'DEGRADED':
      return {
        pill: 'border-amber-200 bg-amber-50 text-amber-800',
        dot: 'bg-amber-500',
        label: 'Degraded',
      };
    case 'DOWN':
      return {
        pill: 'border-red-200 bg-red-50 text-red-800',
        dot: 'bg-red-500',
        label: 'Down',
      };
    default:
      return {
        pill: 'border-slate-200 bg-slate-100 text-slate-700',
        dot: 'bg-slate-400',
        label: 'Unknown',
      };
  }
}

export type { AuditEventDTO, BookingDTO };
