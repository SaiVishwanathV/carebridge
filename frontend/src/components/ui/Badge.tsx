import type { ReactNode } from 'react';
import {
  Activity,
  Ban,
  Check,
  CheckCheck,
  CheckCircle2,
  Clock,
  Send,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { BookingStatus, VerificationStatus } from '@carebridge/shared-types';

export type BadgeStatus =
  | 'Verified'
  | 'Pending'
  | 'Rejected'
  | 'Requested'
  | 'Accepted'
  | 'Assigned'
  | 'In Progress'
  | 'Completed'
  | 'Cancelled'
  | VerificationStatus
  | BookingStatus;

export interface BadgeProps {
  status: BadgeStatus;
  label?: string;
  className?: string;
}

interface StatusConfig {
  label: string;
  classes: string;
  icon: ReactNode;
}

const STATUS_MAP: Record<string, StatusConfig> = {
  VERIFIED: {
    label: 'Verified',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  PENDING: {
    label: 'Pending',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  PENDING_REVIEW: {
    label: 'Pending Review',
    classes: 'bg-amber-50 text-amber-800 border-amber-200',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  NOT_SUBMITTED: {
    label: 'Not Submitted',
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  REJECTED: {
    label: 'Rejected',
    classes: 'bg-red-50 text-red-700 border-red-200',
    icon: <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  REQUESTED: {
    label: 'Requested',
    classes: 'bg-sky-50 text-sky-700 border-sky-200',
    icon: <Send className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  ACCEPTED: {
    label: 'Accepted',
    classes: 'bg-brand-primary-50 text-brand-primary-700 border-brand-primary-200',
    icon: <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  ASSIGNED: {
    label: 'Assigned',
    classes: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    icon: <UserCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  IN_PROGRESS: {
    label: 'In Progress',
    classes: 'bg-blue-50 text-blue-700 border-blue-200',
    icon: <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  COMPLETED: {
    label: 'Completed',
    classes: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    icon: <CheckCheck className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
  CANCELLED: {
    label: 'Cancelled',
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: <Ban className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  },
};

function normalizeStatusKey(status: string): string {
  return status.trim().toUpperCase().replace(/\s+/g, '_');
}

export function Badge({ status, label, className = '' }: BadgeProps) {
  const key = normalizeStatusKey(status);
  const config = STATUS_MAP[key] ?? {
    label: status,
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
    icon: <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />,
  };

  return (
    <span
      className={[
        'inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-4 whitespace-nowrap',
        config.classes,
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {config.icon}
      <span>{label ?? config.label}</span>
    </span>
  );
}

export default Badge;
