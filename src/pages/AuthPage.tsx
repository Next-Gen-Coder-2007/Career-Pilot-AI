import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Compass, Eye, EyeOff, Lock, Mail, User } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { notify } from '@/lib/feedback';
import {
  sendPasswordReset,
  sendVerificationCodeEmail,
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  updateUserPassword,
  validatePassword,
} from '@/services/auth.service';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';

export type AuthMode = 'login' | 'register' | 'reset' | 'update-password';

function getPasswordStrength(pwd: string): { label: string; pct: number; color: string } {
  if (!pwd) return { label: '', pct: 0, color: 'bg-[#E8EAF0]' };
  let score = 0;
  if (pwd.length >= 8) score += 1;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
  if (/\d/.test(pwd)) score += 1;
  if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

  if (score <= 1) return { label: 'Weak', pct: 25, color: 'bg-[#DC2626]' };
  if (score === 2) return { label: 'Fair', pct: 50, color: 'bg-[#EA580C]' };
  if (score === 3) return { label: 'Good', pct: 75, color: 'bg-[#635BFF]' };
  return { label: 'Strong', pct: 100, color: 'bg-[#16A34A]' };
}

export function AuthPage({ initialMode = 'login' }: { initialMode?: AuthMode }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { isConfigured } = useAuth();

  const resolvedInitial: AuthMode =
    searchParams.get('mode') === 'update-password' ? 'update-password' : initialMode;

  const [mode, setMode] = useState<AuthMode>(resolvedInitial);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    setMode(searchParams.get('mode') === 'update-password' ? 'update-password' : initialMode);
  }, [initialMode, searchParams]);

  useEffect(() => {
    if (!isConfigured) {
      notify.warning(
        'Firebase environment variables missing. Add VITE_FIREBASE_* keys to .env.local.'
      );
    }
  }, [isConfigured]);

  const strength = getPasswordStrength(password);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (mode === 'reset') {
      if (!email.trim()) {
        notify.error('Please enter your email address.');
        return;
      }
      setSubmitting(true);
      const res = await sendPasswordReset(email);
      setSubmitting(false);
      if (!res.success && res.error) {
        notify.error(res.error.message);
        return;
      }
      notify.success('Password reset instructions sent to your email.');
      navigate('/login');
      return;
    }

    if (mode === 'update-password') {
      const pwdErr = validatePassword(password);
      if (pwdErr) {
        notify.error(pwdErr);
        return;
      }
      setSubmitting(true);
      const res = await updateUserPassword(password, searchParams.get('oobCode'));
      setSubmitting(false);
      if (!res.success && res.error) {
        notify.error(res.error.message);
        return;
      }
      notify.success('Password updated successfully.');
      navigate('/dashboard', { replace: true });
      return;
    }

    if (!email.trim() || !password) {
      notify.error('Email and password are required.');
      return;
    }

    if (mode === 'register') {
      if (fullName.trim().length < 2) {
        notify.error('Please enter your full name.');
        return;
      }
      const pwdErr = validatePassword(password);
      if (pwdErr) {
        notify.error(pwdErr);
        return;
      }
      if (password !== confirmPassword) {
        notify.error('Passwords do not match.');
        return;
      }
      setSubmitting(true);
      const res = await signUpWithEmail(email, password, fullName);
      setSubmitting(false);
      if (!res.success && res.error) {
        notify.error(res.error.message);
        return;
      }
      if (res.data?.user) {
        const emailRes = await sendVerificationCodeEmail();
        if (!emailRes.success) {
          notify.info('Account created. Request your verification code on the next screen.');
        } else {
          notify.success('Account created! Enter the verification code sent to your email.');
        }
        navigate('/verify-email', { replace: true });
      }
      return;
    }

    setSubmitting(true);
    const res = await signInWithEmail(email, password);
    setSubmitting(false);
    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }
    notify.success('Welcome back!');
  };

  const handleGoogleSignIn = async () => {
    const res = await signInWithGoogle();
    if (!res.success && res.error) {
      notify.error(res.error.message);
    }
  };

  return (
    <div className="grid min-h-[100dvh] grid-cols-1 bg-[#F8F9FC] lg:grid-cols-12">
      {/* Left Split Panel: Brand & Illustrative Product Context */}
      <div className="bg-ambient-grid hidden flex-col justify-between border-r border-[#E8EAF0] bg-white p-8 lg:col-span-5 lg:flex">
        <Link to="/" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#635BFF] text-white">
            <Compass className="h-4 w-4" strokeWidth={2} />
          </div>
          <span className="text-[15px] font-semibold tracking-tight text-[#18181B]">
            CareerPilot AI
          </span>
        </Link>

        <div className="space-y-6">
          <Badge variant="primary">Evidence-Based Career Platform</Badge>
          <h2 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            Turn career ambitions into measurable engineering progress.
          </h2>
          <ul className="space-y-3 text-sm text-[#71717A]">
            {[
              'Adaptive 8–10 question technical skill diagnostics',
              'Explainable skill-gap analysis against real role models',
              'Personalized 3-phase weekly roadmaps & portfolio builds',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#635BFF]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-xs text-[#71717A]">
          © {new Date().getFullYear()} CareerPilot AI · Backed by Firebase &amp; Gemini
        </p>
      </div>

      {/* Right Split Panel: Auth Form */}
      <div className="flex flex-col items-center justify-center px-4 py-4 sm:px-8 lg:col-span-7">
        <div className="mb-4 flex items-center gap-2 lg:hidden">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#635BFF] text-white">
              <Compass className="h-4 w-4" />
            </div>
            <span className="text-base font-semibold text-[#18181B]">CareerPilot AI</span>
          </Link>
        </div>

        <div className="w-full max-w-md rounded-2xl border border-[#E8EAF0] bg-white p-5 shadow-[0_8px_24px_rgba(16,24,40,0.06)] sm:p-6">
          <div>
            <h1 className="text-lg font-semibold text-[#18181B] sm:text-xl">
              {mode === 'login' && 'Welcome back'}
              {mode === 'register' && 'Create your account'}
              {mode === 'reset' && 'Reset your password'}
              {mode === 'update-password' && 'Set a new password'}
            </h1>
            <p className="mt-0.5 text-xs text-[#71717A] sm:text-sm">
              {mode === 'login' && 'Sign in to continue your personalized career journey.'}
              {mode === 'register' && 'Start benchmarking your skills in under two minutes.'}
              {mode === 'reset' && 'Enter your email and we will send a recovery link.'}
              {mode === 'update-password' && 'Choose a strong password for your account.'}
            </p>
          </div>

          <div className="mt-4 space-y-3">
            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === 'register' && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-name" className="block leading-5">
                    Full name
                  </Label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                    <Input
                      id="auth-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="Maya Patel"
                      className="h-9 pl-9"
                      autoComplete="name"
                    />
                  </div>
                </div>
              )}

              {mode !== 'update-password' && (
                <div className="space-y-1.5">
                  <Label htmlFor="auth-email" className="block leading-5">
                    Email address
                  </Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                    <Input
                      id="auth-email"
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="you@university.edu"
                      className="h-9 pl-9"
                      autoComplete="email"
                    />
                  </div>
                </div>
              )}

              {mode !== 'reset' && (
                <div
                  className={
                    mode === 'register'
                      ? 'grid grid-cols-1 items-start gap-3 sm:grid-cols-2'
                      : 'space-y-3'
                  }
                >
                  <div className="space-y-1.5">
                    <div className="flex h-5 items-center justify-between">
                      <Label htmlFor="auth-password" className="leading-5">
                        Password
                      </Label>
                      {mode === 'login' && (
                        <Link
                          to="/forgot-password"
                          className="text-xs font-medium text-[#635BFF] hover:text-[#5145E5]"
                        >
                          Forgot password?
                        </Link>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                      <Input
                        id="auth-password"
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        className="h-9 pl-9 pr-9"
                        autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                      />
                      <button
                        type="button"
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        onClick={() => setShowPassword((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#71717A] hover:text-[#18181B]"
                      >
                        {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  {mode === 'register' && (
                    <div className="space-y-1.5">
                      <div className="flex h-5 items-center">
                        <Label htmlFor="auth-confirm-password" className="leading-5">
                          Confirm password
                        </Label>
                      </div>
                      <div className="relative">
                        <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#71717A]" />
                        <Input
                          id="auth-confirm-password"
                          type={showPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          placeholder="••••••••"
                          className="h-9 pl-9"
                          autoComplete="new-password"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {(mode === 'register' || mode === 'update-password') && password && (
                <div className="space-y-1">
                  <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E8EAF0]">
                    <div
                      className={`h-full transition-all duration-200 ${strength.color}`}
                      style={{ width: `${strength.pct}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-[#71717A]">
                    Strength: <strong className="text-[#18181B]">{strength.label}</strong> (8+ chars, upper, lower &amp; number)
                  </p>
                </div>
              )}

              <Button type="submit" className="w-full" isLoading={submitting}>
                {mode === 'login' && 'Sign in'}
                {mode === 'register' && 'Create account'}
                {mode === 'reset' && 'Send reset link'}
                {mode === 'update-password' && 'Update password'}
              </Button>
            </form>

            {(mode === 'login' || mode === 'register') && (
              <>
                <div className="relative py-1">
                  <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t border-[#E8EAF0]" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-white px-2 text-[#71717A]">Or continue with</span>
                  </div>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  className="w-full"
                  onClick={handleGoogleSignIn}
                >
                  Continue with Google
                </Button>
              </>
            )}

            <div className="pt-2 text-center text-[13px] text-[#71717A]">
              {mode === 'login' ? (
                <>
                  New to CareerPilot AI?{' '}
                  <Link to="/register" className="font-medium text-[#635BFF] hover:text-[#5145E5]">
                    Create an account
                  </Link>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <Link to="/login" className="font-medium text-[#635BFF] hover:text-[#5145E5]">
                    Sign in
                  </Link>
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
