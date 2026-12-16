import { forwardRef, useId, useState, type InputHTMLAttributes } from 'react';
import { AlertCircle, Eye, EyeOff } from 'lucide-react';
import type { FieldError } from '@carebridge/shared-types';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  helperText?: string;
  error?: string | FieldError | null;
  containerClassName?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  (
    {
      label,
      helperText,
      error,
      type = 'text',
      id,
      required,
      className = '',
      containerClassName = '',
      ...rest
    },
    ref
  ) => {
    const generatedId = useId();
    const inputId = id ?? generatedId;
    const helperId = `${inputId}-helper`;
    const errorId = `${inputId}-error`;

    const [showPassword, setShowPassword] = useState(false);
    const isPassword = type === 'password';
    const resolvedType = isPassword && showPassword ? 'text' : type;

    const errorMessage =
      typeof error === 'string'
        ? error
        : error && typeof error === 'object'
          ? error.message
          : undefined;

    const hasError = Boolean(errorMessage);
    const describedBy = [
      hasError ? errorId : null,
      helperText ? helperId : null,
    ]
      .filter(Boolean)
      .join(' ') || undefined;

    return (
      <div className={['w-full', containerClassName].filter(Boolean).join(' ')}>
        <label
          htmlFor={inputId}
          className="block text-sm font-medium text-slate-800 mb-1.5"
        >
          {label}
          {required && (
            <span className="text-red-700 ml-1" aria-hidden="true">
              *
            </span>
          )}
        </label>

        <div className="relative">
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            required={required}
            aria-invalid={hasError || undefined}
            aria-describedby={describedBy}
            className={[
              'w-full min-h-[44px] rounded-lg border bg-white px-3.5 py-2 text-base text-slate-900 placeholder:text-slate-400',
              'transition-colors duration-150',
              'focus:outline-none focus:ring-2 focus:ring-offset-0',
              'disabled:bg-slate-50 disabled:text-slate-500 disabled:cursor-not-allowed',
              isPassword ? 'pr-11' : '',
              hasError
                ? 'border-red-600 focus:border-red-700 focus:ring-red-600/20'
                : 'border-slate-300 focus:border-[#0E8492] focus:ring-[#0E8492]/25',
              className,
            ]
              .filter(Boolean)
              .join(' ')}
            {...rest}
          />

          {isPassword && (
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-500 hover:text-slate-700 focus-visible:outline-none focus-visible:text-[#0E8492]"
            >
              {showPassword ? (
                <EyeOff className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Eye className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          )}
        </div>

        {helperText && !hasError && (
          <p id={helperId} className="mt-1.5 text-xs text-slate-600">
            {helperText}
          </p>
        )}

        {hasError && (
          <p
            id={errorId}
            role="alert"
            className="mt-1.5 flex items-start gap-1.5 text-xs font-medium text-red-700"
          >
            <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
            <span>{errorMessage}</span>
          </p>
        )}
      </div>
    );
  }
);

Input.displayName = 'Input';
export default Input;
