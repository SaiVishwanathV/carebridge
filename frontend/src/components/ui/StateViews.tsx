import type { ReactNode } from 'react';
import { AlertTriangle, Inbox, RefreshCw, X } from 'lucide-react';
import type { ProblemDetails } from '@carebridge/shared-types';
import { Button } from './Button';

export interface LoadingSkeletonProps {
  variant?: 'card' | 'list' | 'table' | 'text';
  count?: number;
  className?: string;
}

export function LoadingSkeleton({
  variant = 'card',
  count = 3,
  className = '',
}: LoadingSkeletonProps) {
  const items = Array.from({ length: count }, (_, idx) => idx);

  if (variant === 'table') {
    return (
      <div
        role="status"
        aria-label="Loading table data"
        className={[
          'w-full rounded-xl border border-slate-200 bg-white overflow-hidden',
          className,
        ]
          .filter(Boolean)
          .join(' ')}
      >
        <div className="border-b border-slate-200 bg-slate-50 px-6 py-3.5">
          <div className="h-4 w-48 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="divide-y divide-slate-100">
          {items.map((item) => (
            <div key={item} className="flex items-center justify-between gap-4 px-6 py-4">
              <div className="h-4 w-1/3 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
              <div className="h-4 w-1/4 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
              <div className="h-6 w-20 rounded-full bg-slate-200 animate-pulse motion-reduce:animate-none" />
            </div>
          ))}
        </div>
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (variant === 'list') {
    return (
      <div
        role="status"
        aria-label="Loading list"
        className={['space-y-3', className].filter(Boolean).join(' ')}
      >
        {items.map((item) => (
          <div
            key={item}
            className="rounded-xl border border-slate-200 bg-white p-4 flex items-center gap-4"
          >
            <div className="h-11 w-11 rounded-full bg-slate-200 shrink-0 animate-pulse motion-reduce:animate-none" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-1/2 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-3/4 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        ))}
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  if (variant === 'text') {
    return (
      <div
        role="status"
        aria-label="Loading content"
        className={['space-y-2.5', className].filter(Boolean).join(' ')}
      >
        {items.map((item) => (
          <div
            key={item}
            className="h-4 rounded bg-slate-200 animate-pulse motion-reduce:animate-none"
            style={{ width: item === items.length - 1 ? '65%' : '100%' }}
          />
        ))}
        <span className="sr-only">Loading...</span>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-label="Loading cards"
      className={['grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6', className]
        .filter(Boolean)
        .join(' ')}
    >
      {items.map((item) => (
        <div
          key={item}
          className="rounded-xl border border-slate-200 bg-white p-6 space-y-4"
        >
          <div className="flex items-center gap-3">
            <div className="h-12 w-12 rounded-full bg-slate-200 animate-pulse motion-reduce:animate-none" />
            <div className="flex-1 space-y-2">
              <div className="h-4 w-2/3 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-1/2 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
          <div className="space-y-2">
            <div className="h-3 w-full rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-4/5 rounded bg-slate-200 animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="pt-2 flex justify-between items-center">
            <div className="h-5 w-24 rounded-full bg-slate-200 animate-pulse motion-reduce:animate-none" />
            <div className="h-9 w-24 rounded-lg bg-slate-200 animate-pulse motion-reduce:animate-none" />
          </div>
        </div>
      ))}
      <span className="sr-only">Loading...</span>
    </div>
  );
}

export interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  action,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={[
        'rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500">
        {icon ?? <Inbox className="h-6 w-6" aria-hidden="true" />}
      </div>
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-600">{description}</p>
      {(action || (actionLabel && onAction)) && (
        <div className="mt-6 flex justify-center">
          {action ?? (
            <Button variant="primary" size="md" onClick={onAction}>
              {actionLabel}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

export interface ErrorBannerProps {
  error: ProblemDetails | string | null | undefined;
  title?: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
}

export function ErrorBanner({
  error,
  title,
  onRetry,
  onDismiss,
  className = '',
}: ErrorBannerProps) {
  if (!error) return null;

  const isProblem = typeof error === 'object';
  const resolvedTitle = title ?? (isProblem ? error.title : 'Something went wrong');
  const detail = isProblem ? error.detail : error;
  const requestId = isProblem ? error.requestId : undefined;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className={[
        'rounded-xl border border-red-200 bg-red-50 p-4 text-red-900',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle
          className="h-5 w-5 text-red-700 shrink-0 mt-0.5"
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <h4 className="text-sm font-semibold text-red-900">{resolvedTitle}</h4>
          <p className="mt-1 text-sm text-red-800">{detail}</p>
          {isProblem && error.code && (
            <p className="mt-2 text-xs text-red-700">
              Error code: <code className="font-mono bg-red-100 px-1.5 py-0.5 rounded">{error.code}</code>
            </p>
          )}
          {requestId && requestId !== 'unavailable' && (
            <p className="mt-2 text-xs text-red-700">
              Reference ID:{' '}
              <code className="font-mono bg-red-100 px-1.5 py-0.5 rounded">
                {requestId}
              </code>
            </p>
          )}
          {onRetry && (
            <div className="mt-3">
              <Button
                variant="outline"
                size="sm"
                onClick={onRetry}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                className="border-red-300 text-red-800 hover:bg-red-100"
              >
                Retry
              </Button>
            </div>
          )}
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss error"
            className="rounded-lg p-1 text-red-700 hover:bg-red-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>
    </div>
  );
}
