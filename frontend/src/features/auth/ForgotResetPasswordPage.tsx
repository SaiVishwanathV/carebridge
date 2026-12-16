import React, { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, KeyRound, Mail } from 'lucide-react';
import { apiClient, parseProblemDetails } from '../../api/client';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { Input } from '../../components/ui/Input';

export function ForgotResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tokenFromUrl = searchParams.get('token') || '';
  const emailFromUrl = searchParams.get('email') || '';

  const [step, setStep] = useState<'request' | 'reset' | 'done'>(tokenFromUrl ? 'reset' : 'request');
  const [email, setEmail] = useState(emailFromUrl);
  const [code, setCode] = useState('');
  const [token] = useState(tokenFromUrl);
  const [newPassword, setNewPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setLoading(true);
    try {
      const res = await apiClient.post('/auth/forgot-password', { email });
      setMessage(res.data?.message || 'Reset code sent to your email.');
      setStep('reset');
    } catch (err) {
      setError(parseProblemDetails(err).detail);
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      await apiClient.post('/auth/reset-password', {
        email,
        ...(code ? { code } : {}),
        ...(token ? { token } : {}),
        newPassword,
      });
      setStep('done');
    } catch (err) {
      setError(parseProblemDetails(err).detail);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface-background flex items-center justify-center p-6">
      <Card className="w-full max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <div className="h-11 w-11 rounded-xl bg-brand-primary-50 text-brand-primary-600 flex items-center justify-center">
            {step === 'done' ? (
              <CheckCircle2 className="h-6 w-6 text-emerald-600" />
            ) : step === 'request' ? (
              <Mail className="h-6 w-6" />
            ) : (
              <KeyRound className="h-6 w-6" />
            )}
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              {step === 'done'
                ? 'Password Updated'
                : step === 'request'
                  ? 'Reset Your Password'
                  : 'Enter Reset Code'}
            </h1>
            <p className="text-sm text-slate-500">
              {step === 'done'
                ? 'You can now sign in with your new password.'
                : step === 'request'
                  ? 'We will send a 6-digit reset code to your email.'
                  : 'Check your MailHog inbox for the 6-digit code.'}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}
        {message && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            {message}
          </div>
        )}

        {step === 'done' ? (
          <Button className="w-full" onClick={() => navigate('/login')}>
            Go to Sign In
          </Button>
        ) : step === 'request' ? (
          <form onSubmit={handleRequestReset} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              placeholder="ananya.sharma@carebridge.in"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            <Button type="submit" className="w-full" loading={loading}>
              Send Reset Code
            </Button>
            <p className="text-center text-xs text-slate-500">
              <Link to="/login" className="text-brand-primary-600 hover:underline">
                Back to Sign In
              </Link>
            </p>
          </form>
        ) : (
          <form onSubmit={handleResetPassword} className="space-y-4">
            <Input
              label="Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
            {!token && (
              <Input
                label="6-Digit Reset Code"
                type="text"
                placeholder="e.g. 482910"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                maxLength={6}
                required
              />
            )}
            <Input
              label="New Password"
              type="password"
              placeholder="Minimum 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              minLength={8}
              required
            />
            <Button type="submit" className="w-full" loading={loading}>
              Reset Password
            </Button>
            <p className="text-center text-xs text-slate-500">
              <button
                type="button"
                onClick={() => setStep('request')}
                className="text-brand-primary-600 hover:underline"
              >
                Request a new code
              </button>
            </p>
          </form>
        )}
      </Card>
    </div>
  );
}
