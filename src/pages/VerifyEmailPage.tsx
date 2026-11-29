import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, MailCheck, RefreshCw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { notify } from '@/lib/feedback';
import {
  refreshEmailVerificationStatus,
  sendVerificationCodeEmail,
  verifyEmailOtp,
} from '@/services/auth.service';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

export function VerifyEmailPage() {
  const navigate = useNavigate();
  const { user, profile, refreshProfile, signOut } = useAuth();

  const [code, setCode] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (!user) {
      navigate('/auth', { replace: true });
      return;
    }
    if (user.emailVerified) {
      navigate(profile?.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true });
    }
  }, [user, profile, navigate]);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(code.trim())) {
      notify.error('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setVerifying(true);
    const res = await verifyEmailOtp(code);
    setVerifying(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }

    await refreshProfile();
    notify.success('Email verified! Welcome to CareerPilot AI.');
    navigate(profile?.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true });
  };

  const handleResend = async () => {
    setResending(true);
    const res = await sendVerificationCodeEmail();
    setResending(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }

    setCooldown(60);
    notify.success(
      res.data?.mode === 'link'
        ? 'Verification link sent to your email inbox. Click it, then click Check Verification.'
        : 'Verification code sent to your email.'
    );
  };

  const handleCheckLink = async () => {
    setVerifying(true);
    const res = await refreshEmailVerificationStatus();
    setVerifying(false);

    if (!res.success && res.error) {
      notify.error(res.error.message);
      return;
    }
    if (!res.data?.verified) {
      notify.info('Email is not verified yet. Please click the verification link in your inbox.');
      return;
    }
    await refreshProfile();
    notify.success('Email verified! Welcome to CareerPilot AI.');
    navigate(profile?.onboarding_completed ? '/dashboard' : '/onboarding', { replace: true });
  };

  return (
    <div className="bg-ambient-grid flex min-h-screen flex-col items-center justify-center bg-[#F8F9FC] px-4 py-10">
      <div className="mb-6 flex items-center gap-2.5">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#635BFF] text-white">
          <Compass className="h-4 w-4" strokeWidth={2} />
        </div>
        <span className="text-lg font-semibold tracking-tight text-[#18181B]">
          CareerPilot AI
        </span>
      </div>

      <Card className="w-full max-w-md">
        <CardHeader>
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#635BFF]/10 text-[#635BFF]">
            <MailCheck className="h-5 w-5" />
          </div>
          <CardTitle className="mt-3 text-lg">Verify your email address</CardTitle>
          <CardDescription>
            We sent a 6-digit verification code to{' '}
            <strong className="text-[#18181B]">{user?.email}</strong>.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="otp-code">6-Digit Verification Code</Label>
              <Input
                id="otp-code"
                inputMode="numeric"
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                placeholder="123456"
                className="text-center text-lg font-semibold tracking-[0.35em] tabular-nums"
              />
            </div>

            <Button type="submit" className="w-full" isLoading={verifying}>
              Verify Email
            </Button>
          </form>

          <Button
            type="button"
            variant="secondary"
            className="w-full"
            disabled={verifying}
            onClick={handleCheckLink}
          >
            I&apos;ve Verified via Email Link — Continue
          </Button>

          <div className="flex items-center justify-between pt-2 text-xs text-[#71717A]">
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={cooldown > 0 || resending}
              isLoading={resending}
              onClick={handleResend}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              {cooldown > 0 ? `Resend in ${cooldown}s` : 'Resend code'}
            </Button>

            <button
              type="button"
              onClick={async () => {
                await signOut();
                navigate('/auth');
              }}
              className="font-medium text-[#71717A] hover:text-[#18181B]"
            >
              Use another account
            </button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
