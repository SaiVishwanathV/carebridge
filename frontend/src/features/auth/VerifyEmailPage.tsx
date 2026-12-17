import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Mail, RefreshCw, ShieldCheck } from 'lucide-react';
import { apiClient, parseProblemDetails } from '../../api/client';
import { useAuthStore } from '../../stores/authStore';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';

export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const next = (useLocation().state as { next?: string } | null)?.next ?? '/';
  const { user, accessToken, setAuth } = useAuthStore();

  const [email, setEmail] = useState(searchParams.get('email') || user?.email || '');
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [verified, setVerified] = useState(Boolean(user?.emailVerified));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  const tokenFromUrl = searchParams.get('token');

  // The link token is single use, so send it once (StrictMode runs effects twice).
  const sentToken = useRef<string | null>(null);

  useEffect(() => {
    if (tokenFromUrl && email && sentToken.current !== tokenFromUrl) {
      sentToken.current = tokenFromUrl;
      setLoading(true);
      apiClient
        .post('/auth/verify-email', { email, token: tokenFromUrl })
        .then((res) => {
          setVerified(true);
          if (accessToken && res.data?.user) {
            setAuth(res.data.user, accessToken);
          }
        })
        .catch((err) => {
          setError(parseProblemDetails(err).detail);
        })
        .finally(() => setLoading(false));
    }
  }, [tokenFromUrl]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/verify-email', { email, code });
      setVerified(true);
      if (accessToken && res.data?.user) {
        setAuth(res.data.user, accessToken);
      }
    } catch (err) {
      setError(parseProblemDetails(err).detail);
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    setError(null);
    setInfo(null);
    setResending(true);
    try {
      await apiClient.post('/auth/resend-verification');
      setInfo('A new 6-digit verification code has been sent to your email.');
    } catch (err) {
      setError(parseProblemDetails(err).detail);
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-background flex items-center justify-center p-6">
      <Card className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-brand-primary-50 text-brand-primary-600 flex items-center justify-center">
            {verified ? <CheckCircle2 className="h-6 w-6 text-emerald-600" /> : <Mail className="h-6 w-6" />}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {verified ? 'Email Verified' : 'Verify Your Email'}
            </h1>
            <p className="text-sm text-slate-500">
              {verified
                ? 'Your CareBridge email address is confirmed.'
                : 'Enter the 6-digit verification code sent to your inbox.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {info}
          </div>
        )}

        {verified ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2 rounded-lg bg-emerald-50 border border-emerald-200 p-3 text-sm text-emerald-800">
              <ShieldCheck className="h-4 w-4 shrink-0" />
              <span>Email verification complete for {email || user?.email}.</span>
            </div>
            <Button className="w-full" onClick={() => navigate(next)}>
              Continue to CareBridge
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Input
              label="6-Digit Verification Code"
              type="text"
              placeholder="e.g. 482910"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              maxLength={6}
              required
            />
            <Button type="submit" className="w-full" loading={loading}>
              Verify Email
            </Button>

            {accessToken && (
              <Button
                type="button"
                variant="outline"
                className="w-full"
                loading={resending}
                onClick={handleResend}
              >
                <RefreshCw className="h-4 w-4 mr-2" />
                Resend Verification Code
              </Button>
            )}

            <p className="text-center text-xs text-slate-500">
              <Link to={accessToken ? next : '/login'} className="text-brand-primary-600 hover:underline">
                {accessToken ? 'Skip for now' : 'Back to Sign In'}
              </Link>
            </p>
          </form>
        )}
      </Card>
    </div>
  );
}
