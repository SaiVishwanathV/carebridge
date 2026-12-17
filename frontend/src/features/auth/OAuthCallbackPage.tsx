import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import type { AuthTokenResponse, UserRole } from '@carebridge/shared-types';
import { apiClient, parseProblemDetails } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { Card } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';

function getDashboardRoute(role: UserRole): string {
  switch (role) {
    case 'PATIENT':
      return '/patient/dashboard';
    case 'INDEPENDENT_NURSE':
      return '/nurse/dashboard';
    case 'AGENCY_OWNER':
    case 'AGENCY_STAFF':
      return '/agency/dashboard';
    case 'PLATFORM_ADMIN':
    case 'FINANCE_ADMIN':
    case 'AUDIT_ADMIN':
    case 'SECURITY_ADMIN':
      return '/admin/dashboard';
    default:
      return '/';
  }
}

export function OAuthCallbackPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const handoff = searchParams.get('handoff');
    const oauthError = searchParams.get('oauthError');

    if (oauthError) {
      setError(oauthError);
      return;
    }

    if (!handoff) {
      setError('Missing OAuth handoff token.');
      return;
    }

    apiClient
      .post<AuthTokenResponse>('/auth/oauth/exchange', { handoff })
      .then((res) => {
        const { user, accessToken } = res.data;
        setAuth(user, accessToken);
        navigate(getDashboardRoute(user.role), { replace: true });
      })
      .catch((err) => {
        setError(parseProblemDetails(err).detail);
      });
  }, [searchParams, navigate, setAuth]);

  return (
    <div className="min-h-screen bg-surface-background flex items-center justify-center p-6">
      <Card className="w-full max-w-md text-center space-y-4">
        {error ? (
          <>
            <h1 className="text-lg font-bold text-slate-900">Google Sign-In Failed</h1>
            <p className="text-sm text-red-700">{error}</p>
            <Button className="w-full" onClick={() => navigate('/login', { replace: true })}>
              Back to Sign In
            </Button>
          </>
        ) : (
          <>
            <div className="h-8 w-8 mx-auto rounded-full border-2 border-[#0E8492] border-t-transparent animate-spin" />
            <h1 className="text-lg font-bold text-slate-900">Completing Google Sign-In...</h1>
            <p className="text-sm text-slate-500">Verifying your CareBridge session.</p>
          </>
        )}
      </Card>
    </div>
  );
}
