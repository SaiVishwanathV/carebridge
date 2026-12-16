import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  CheckCircle2,
  HeartPulse,
  Lock,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  User,
} from 'lucide-react';
import type { AuthTokenResponse, ProblemDetails, UserRole } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { ErrorBanner } from '../../components/ui/StateViews';

const loginSchema = z.object({
  identifier: z
    .string()
    .trim()
    .min(3, 'Please enter your email or username'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

type LoginRoleTab = 'PATIENT' | 'INDEPENDENT_NURSE' | 'AGENCY_OWNER';

interface RoleTabConfig {
  role: LoginRoleTab;
  label: string;
  icon: typeof User;
  subtitle: string;
}

const ROLE_TABS: RoleTabConfig[] = [
  {
    role: 'PATIENT',
    label: 'Patient',
    icon: User,
    subtitle: 'Book verified nurses & track home care visits',
  },
  {
    role: 'INDEPENDENT_NURSE',
    label: 'Independent Nurse',
    icon: Stethoscope,
    subtitle: 'Manage shifts, credentials & patient care',
  },
  {
    role: 'AGENCY_OWNER',
    label: 'Nursing Agency',
    icon: Building2,
    subtitle: 'Coordinate nurse rosters & agency bookings',
  },
];

interface DemoAccount {
  label: string;
  roleLabel: string;
  roleTab: LoginRoleTab;
  email: string;
  password: string;
}

const DEMO_ACCOUNTS: DemoAccount[] = [
  {
    label: 'Ananya Sharma',
    roleLabel: 'Patient',
    roleTab: 'PATIENT',
    email: 'ananya.sharma@carebridge.in',
    password: 'PatientPass123!',
  },
  {
    label: 'Priya Nair, RN',
    roleLabel: 'Nurse',
    roleTab: 'INDEPENDENT_NURSE',
    email: 'priya.nair@carebridge.in',
    password: 'NursePass123!',
  },
  {
    label: 'CareFirst Agency',
    roleLabel: 'Agency',
    roleTab: 'AGENCY_OWNER',
    email: 'carefirst@carebridge.in',
    password: 'AgencyPass123!',
  },
  {
    label: 'Vikramaditya Rao',
    roleLabel: 'Admin',
    roleTab: 'PATIENT',
    email: 'admin@carebridge.in',
    password: 'AdminPass123!',
  },
];

function getDashboardRoute(role: UserRole): string {
  switch (role) {
    case 'INDEPENDENT_NURSE':
      return '/nurse';
    case 'AGENCY_OWNER':
    case 'AGENCY_STAFF':
      return '/agency';
    case 'PLATFORM_ADMIN':
    case 'FINANCE_ADMIN':
    case 'AUDIT_ADMIN':
    case 'SECURITY_ADMIN':
      return '/admin';
    case 'PATIENT':
    default:
      return '/bookings';
  }
}

export function LoginPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const setAuth = useAuthStore((state) => state.setAuth);

  const [selectedTab, setSelectedTab] = useState<LoginRoleTab>('PATIENT');
  const [apiError, setApiError] = useState<ProblemDetails | string | null>(null);
  const [oauthLoading, setOauthLoading] = useState<'google' | 'apple' | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      identifier: '',
      password: '',
    },
  });

  const activeTabConfig = ROLE_TABS.find((t) => t.role === selectedTab) ?? ROLE_TABS[0];

  const handleDemoFill = (account: DemoAccount) => {
    setApiError(null);
    setSelectedTab(account.roleTab);
    setValue('identifier', account.email, { shouldValidate: true });
    setValue('password', account.password, { shouldValidate: true });
  };

  const handleOAuth = async (provider: 'google' | 'apple') => {
    setApiError(null);
    setOauthLoading(provider);
    try {
      const endpoint =
        provider === 'google'
          ? '/auth/oauth/google/authorize'
          : '/auth/oauth/apple/authorize';
      const response = await apiClient.get<{ authorizationUrl?: string; url?: string }>(
        endpoint,
        { params: { role: selectedTab } }
      );
      const targetUrl = response.data.authorizationUrl ?? response.data.url;
      if (targetUrl) {
        window.location.assign(targetUrl);
        return;
      }
      setApiError('OAuth authorization URL was not returned by the server.');
    } catch (err) {
      setApiError(parseProblemDetails(err));
    } finally {
      setOauthLoading(null);
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    setApiError(null);
    try {
      const response = await apiClient.post<AuthTokenResponse>('/auth/login', {
        identifier: values.identifier,
        password: values.password,
      });

      const { user, accessToken } = response.data;
      setAuth(user, accessToken);

      const redirectParam = searchParams.get('redirect');
      if (redirectParam && redirectParam.startsWith('/')) {
        navigate(redirectParam, { replace: true });
        return;
      }

      navigate(getDashboardRoute(user.role), { replace: true });
    } catch (err) {
      setApiError(parseProblemDetails(err));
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
            <span className="font-display text-xl font-bold tracking-tight">
              CareBridge
            </span>
          </Link>

          <div className="mt-12 lg:mt-16 max-w-md">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-teal-50 border border-white/20">
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              Clinical-Grade Home Healthcare
            </span>

            <h1 className="mt-5 font-display text-3xl sm:text-4xl font-bold leading-tight tracking-tight">
              Trusted nursing care, delivered safely to your home.
            </h1>

            <p className="mt-4 text-sm sm:text-base text-teal-50/90 leading-relaxed">
              Every nurse and agency on CareBridge undergoes Indian Nursing Council &amp; State
              Council license verification before accepting a single shift.
            </p>

            <ul className="mt-8 space-y-4">
              <li className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-teal-200 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">INC / SNC Credential Verified</p>
                  <p className="text-xs text-teal-100/80">
                    Active registration numbers and background checks audited by clinical admins.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-teal-200 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">Real-Time Shift Tracking</p>
                  <p className="text-xs text-teal-100/80">
                    Live booking timeline from request to nurse arrival and completion.
                  </p>
                </div>
              </li>
              <li className="flex items-start gap-3">
                <CheckCircle2 className="h-5 w-5 text-teal-200 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-sm font-semibold">Transparent Pricing &amp; Escrow</p>
                  <p className="text-xs text-teal-100/80">
                    Clear hourly rates with itemized 10% platform fee and Razorpay protection.
                  </p>
                </div>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-white/15 flex items-center justify-between text-xs text-teal-100/80">
          <span className="inline-flex items-center gap-1.5">
            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
            256-bit TLS &amp; Audit-Logged Access
          </span>
          <span>CareBridge India</span>
        </div>
      </aside>

      {/* Right 55% Auth Card */}
      <main className="lg:w-[55%] flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
          <div>
            <h2 className="font-display text-2xl font-bold text-slate-900">
              Sign in to CareBridge
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              {activeTabConfig.subtitle}
            </p>
          </div>

          {/* Role Selector Tabs */}
          <div
            role="tablist"
            aria-label="Select account role"
            className="mt-6 grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1"
          >
            {ROLE_TABS.map((tab) => {
              const Icon = tab.icon;
              const isSelected = selectedTab === tab.role;
              return (
                <button
                  key={tab.role}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedTab(tab.role)}
                  className={[
                    'flex flex-col items-center justify-center gap-1 rounded-lg px-2 py-2.5 text-xs font-medium transition-all',
                    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]',
                    isSelected
                      ? 'bg-white text-[#0F6976] shadow-sm'
                      : 'text-slate-600 hover:text-slate-900',
                  ].join(' ')}
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  <span className="truncate max-w-full">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* OAuth Buttons */}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <Button
              type="button"
              variant="outline"
              size="md"
              loading={oauthLoading === 'google'}
              onClick={() => handleOAuth('google')}
              className="text-xs sm:text-sm"
            >
              Continue with Google
            </Button>
            <Button
              type="button"
              variant="outline"
              size="md"
              loading={oauthLoading === 'apple'}
              onClick={() => handleOAuth('apple')}
              className="text-xs sm:text-sm"
            >
              Continue with Apple
            </Button>
          </div>

          <div className="relative my-5">
            <div className="absolute inset-0 flex items-center" aria-hidden="true">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-white px-2.5 text-slate-500 font-medium">
                Or sign in with credentials
              </span>
            </div>
          </div>

          {apiError && (
            <ErrorBanner
              error={apiError}
              onDismiss={() => setApiError(null)}
              className="mb-4"
            />
          )}

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
            <Input
              label="Email or Username"
              type="text"
              autoComplete="username"
              placeholder="e.g. ananya.sharma@carebridge.in"
              required
              error={errors.identifier?.message}
              {...register('identifier')}
            />

            <Input
              label="Password"
              type="password"
              autoComplete="current-password"
              placeholder="Enter your password"
              required
              error={errors.password?.message}
              {...register('password')}
            />

            <div className="flex items-center justify-end">
              <Link
                to="/forgot-password"
                className="text-xs font-medium text-[#0E8492] hover:text-[#0F6976] hover:underline"
              >
                Forgot password?
              </Link>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              fullWidth
              loading={isSubmitting}
            >
              Sign In
            </Button>
          </form>

          {/* Investor Demo Quick-Fill */}
          <div className="mt-6 rounded-xl border border-teal-200/80 bg-[#EFFCFC]/70 p-3.5">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-[#0F6976]">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Investor Demo Quick-Fill</span>
            </div>
            <div className="mt-2.5 grid grid-cols-2 gap-2">
              {DEMO_ACCOUNTS.map((account) => (
                <button
                  key={account.email}
                  type="button"
                  onClick={() => handleDemoFill(account)}
                  className="flex flex-col items-start rounded-lg border border-teal-200 bg-white px-2.5 py-2 text-left transition-colors hover:border-[#0E8492] hover:bg-teal-50/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0E8492]"
                >
                  <span className="text-xs font-semibold text-slate-800 truncate w-full">
                    {account.label}
                  </span>
                  <span className="text-[11px] text-[#0E8492] font-medium">
                    {account.roleLabel}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <p className="mt-6 text-center text-sm text-slate-600">
            New to CareBridge?{' '}
            <Link
              to="/register"
              className="font-semibold text-[#0E8492] hover:text-[#0F6976] underline-offset-2 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

export default LoginPage;
