import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  CheckCircle2,
  HeartPulse,
  ShieldCheck,
  Stethoscope,
  User,
} from 'lucide-react';
import type { AuthTokenResponse, ProblemDetails, UserRole } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ErrorBanner } from '../../components/ui/StateViews';

const registerSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters'),
  username: z
    .string()
    .trim()
    .min(3, 'Username must be at least 3 characters')
    .regex(/^[a-zA-Z0-9._-]+$/, 'Username may only contain letters, numbers, ., _, and -'),
  email: z.string().trim().email('Please enter a valid email address'),
  phone: z
    .string()
    .trim()
    .min(10, 'Please enter a valid phone number')
    .max(16, 'Phone number is too long'),
  password: z
    .string()
    .min(8, 'Password must be at least 8 characters')
    .regex(/[A-Z]/, 'Include at least one uppercase letter')
    .regex(/[0-9]/, 'Include at least one number'),
});

type RegisterFormValues = z.infer<typeof registerSchema>;
type RegisterRole = 'PATIENT' | 'INDEPENDENT_NURSE' | 'AGENCY_OWNER';

interface RoleOption {
  role: RegisterRole;
  label: string;
  description: string;
  icon: typeof User;
}

const ROLE_OPTIONS: RoleOption[] = [
  {
    role: 'PATIENT',
    label: 'Patient / Family',
    description: 'Book verified home nurses for loved ones',
    icon: User,
  },
  {
    role: 'INDEPENDENT_NURSE',
    label: 'Independent Nurse',
    description: 'Offer home nursing services & manage shifts',
    icon: Stethoscope,
  },
  {
    role: 'AGENCY_OWNER',
    label: 'Nursing Agency',
    description: 'Onboard your nursing roster & fulfill requests',
    icon: Building2,
  },
];

function getOnboardingRoute(role: UserRole): string {
  switch (role) {
    case 'INDEPENDENT_NURSE':
      return '/nurse/credentials';
    case 'AGENCY_OWNER':
    case 'AGENCY_STAFF':
      return '/agency';
    case 'PATIENT':
    default:
      return '/bookings';
  }
}

export function RegisterPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [selectedRole, setSelectedRole] = useState<RegisterRole>('PATIENT');
  const [apiError, setApiError] = useState<ProblemDetails | string | null>(null);

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      username: '',
      email: '',
      phone: '',
      password: '',
    },
  });

  const onSubmit = async (values: RegisterFormValues) => {
    setApiError(null);
    try {
      const response = await apiClient.post<AuthTokenResponse>('/auth/register', {
        ...values,
        role: selectedRole,
      });

      const { user, accessToken } = response.data;
      setAuth(user, accessToken);
      navigate('/verify-email', { replace: true, state: { next: getOnboardingRoute(user.role) } });
    } catch (err) {
      const problem = parseProblemDetails(err);
      if (problem.errors) {
        for (const fieldErr of problem.errors) {
          if (
            fieldErr.field === 'fullName' ||
            fieldErr.field === 'username' ||
            fieldErr.field === 'email' ||
            fieldErr.field === 'phone' ||
            fieldErr.field === 'password'
          ) {
            setError(fieldErr.field, { message: fieldErr.message });
          }
        }
      }
      setApiError(problem);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#F8FAFC]">
      {/* Left 45% Trust Panel */}
      <aside className="lg:w-[45%] bg-gradient-to-br from-[#0E8492] via-[#15607D] to-[#1E3C66] text-white p-8 sm:p-12 lg:p-14 flex flex-col justify-between">
        <div>
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/80"
          >
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm border border-white/20">
              <HeartPulse className="h-5 w-5 text-white" aria-hidden="true" />
            </span>
            <span className="font-display text-xl font-bold tracking-tight">CareBridge</span>
          </Link>

          <div className="mt-12 lg:mt-16 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50 border border-white/20">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Verified Healthcare Network
            </span>

            <h1 className="mt-5 font-display text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
              Join India&apos;s verified home nursing platform.
            </h1>

            <p className="mt-4 text-sm sm:text-base text-teal-50/90 leading-relaxed">
              Whether you are booking post-operative care for a family member or offering your
              clinical nursing expertise, CareBridge keeps every interaction safe and transparent.
            </p>

            <ul className="mt-8 space-y-3.5 text-sm text-teal-50">
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-teal-200 shrink-0" aria-hidden="true" />
                <span>Fast onboarding with guided credential verification</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-teal-200 shrink-0" aria-hidden="true" />
                <span>Direct booking coordination &amp; shift status updates</span>
              </li>
              <li className="flex items-center gap-2.5">
                <CheckCircle2 className="h-4 w-4 text-teal-200 shrink-0" aria-hidden="true" />
                <span>Protected payments and immutable audit records</span>
              </li>
            </ul>
          </div>
        </div>

        <p className="mt-12 text-xs text-teal-100/80">
          By registering, you agree to CareBridge&apos;s Clinical Code of Conduct and Privacy Policy.
        </p>
      </aside>

      {/* Right 55% Registration Card */}
      <main className="lg:w-[55%] flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Create your account
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Choose your role to get started with CareBridge.
            </p>
          </div>

          {/* Role Selector */}
          <div
            role="radiogroup"
            aria-label="Account role"
            className="mt-5 grid grid-cols-1 sm:grid-cols-3 gap-2.5"
          >
            {ROLE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isSelected = selectedRole === option.role;
              return (
                <button
                  key={option.role}
                  type="button"
                  role="radio"
                  aria-checked={isSelected}
                  onClick={() => setSelectedRole(option.role)}
                  className={[
                    'flex flex-col items-start rounded-xl border p-3 text-left transition-all',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]',
                    isSelected
                      ? 'border-[#0E8492] bg-[#EFFCFC] text-[#0F6976] shadow-xs'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300',
                  ].join(' ')}
                >
                  <Icon className="h-4 w-4 mb-1.5" aria-hidden="true" />
                  <span className="text-xs font-semibold">{option.label}</span>
                  <span className="mt-0.5 text-[11px] text-slate-500 leading-snug">
                    {option.description}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="mt-4">
            <Button
              type="button"
              variant="outline"
              size="md"
              fullWidth
              onClick={async () => {
                setApiError(null);
                try {
                  const res = await apiClient.get<{ authorizationUrl?: string }>(
                    '/auth/oauth/google/authorize',
                    { params: { role: selectedRole } },
                  );
                  if (res.data.authorizationUrl) {
                    window.location.assign(res.data.authorizationUrl);
                  }
                } catch (err) {
                  setApiError(parseProblemDetails(err));
                }
              }}
            >
              Continue with Google
            </Button>
          </div>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2.5 text-slate-500 font-medium">
                Or register with email
              </span>
            </div>
          </div>

          {apiError && (
            <ErrorBanner
              error={apiError}
              onDismiss={() => setApiError(null)}
              className="mt-5"
            />
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={selectedRole === 'AGENCY_OWNER' ? 'Agency / Owner Name' : 'Full Name'}
                type="text"
                placeholder="e.g. Ananya Sharma"
                required
                error={errors.fullName?.message}
                {...register('fullName')}
              />

              <Input
                label="Username"
                type="text"
                placeholder="e.g. ananya.sharma"
                required
                error={errors.username?.message}
                {...register('username')}
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label="Email Address"
                type="email"
                autoComplete="email"
                placeholder="you@example.com"
                required
                error={errors.email?.message}
                {...register('email')}
              />

              <Input
                label="Phone Number"
                type="tel"
                autoComplete="tel"
                placeholder="+919811112233"
                required
                error={errors.phone?.message}
                {...register('phone')}
              />
            </div>

            <Input
              label="Password"
              type="password"
              autoComplete="new-password"
              placeholder="Minimum 8 chars, 1 uppercase & 1 number"
              required
              error={errors.password?.message}
              {...register('password')}
            />

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
              className="mt-2"
            >
              Create {ROLE_OPTIONS.find((r) => r.role === selectedRole)?.label} Account
            </Button>
          </form>

          <p className="mt-6 text-center text-sm text-slate-600">
            Already have an account?{' '}
            <Link
              to="/login"
              className="font-semibold text-[#0E8492] hover:text-[#0F6976] underline-offset-2 hover:underline"
            >
              Sign in
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default RegisterPage;
