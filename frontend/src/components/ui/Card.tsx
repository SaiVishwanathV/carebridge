import type { HTMLAttributes, ReactNode } from 'react';

export type CardVariant = 'default' | 'interactive' | 'stat';

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
  noPadding?: boolean;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<CardVariant, string> = {
  default: 'bg-white border border-slate-200 rounded-xl',
  interactive:
    'bg-white border border-slate-200 rounded-xl transition-shadow duration-150 hover:shadow-md hover:border-slate-300',
  stat: 'bg-white border border-slate-200 rounded-xl shadow-sm',
};

export function Card({
  variant = 'default',
  noPadding = false,
  className = '',
  children,
  ...rest
}: CardProps) {
  return (
    <div
      className={[
        VARIANT_CLASSES[variant],
        noPadding ? '' : 'p-4 sm:p-6',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export function CardHeader({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={['mb-4 flex items-start justify-between gap-4', className].join(' ')} {...rest}>
      {children}
    </div>
  );
}

export function CardTitle({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3
      className={['text-lg font-semibold text-slate-900 leading-7', className].join(' ')}
      {...rest}
    >
      {children}
    </h3>
  );
}

export function CardDescription({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={['text-sm text-slate-600 mt-1', className].join(' ')} {...rest}>
      {children}
    </p>
  );
}

export function CardFooter({
  className = '',
  children,
  ...rest
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={['mt-4 pt-4 border-t border-slate-100 flex items-center justify-end gap-3', className].join(' ')}
      {...rest}
    >
      {children}
    </div>
  );
}

export default Card;
