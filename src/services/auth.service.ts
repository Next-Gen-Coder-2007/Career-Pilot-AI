import {
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  updateProfile,
  type User,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { auth, functions, googleProvider, isFirebaseConfigured } from '@/lib/firebase';
import type { ApiResponse } from '@/types/api';

export function validatePassword(password: string): string | null {
  if (password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password) || !/[a-z]/.test(password) || !/\d/.test(password)) {
    return 'Password must include uppercase, lowercase, and a number.';
  }
  return null;
}

function unconfiguredError<T>(): ApiResponse<T> {
  return {
    success: false,
    data: null,
    error: {
      code: 'INTERNAL_ERROR',
      message:
        'Firebase is not configured. Add VITE_FIREBASE_* keys to .env.local.',
    },
  };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  fullName: string
): Promise<ApiResponse<{ user: User }>> {
  if (!isFirebaseConfigured) return unconfiguredError();

  const passwordError = validatePassword(password);
  if (passwordError) {
    return {
      success: false,
      data: null,
      error: { code: 'VALIDATION_ERROR', message: passwordError },
    };
  }

  try {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    if (fullName.trim()) {
      await updateProfile(cred.user, { displayName: fullName.trim() });
    }
    return { success: true, data: { user: cred.user }, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: err instanceof Error ? err.message : 'Registration failed.',
      },
    };
  }
}

export async function signInWithEmail(
  email: string,
  password: string
): Promise<ApiResponse<{ user: User }>> {
  if (!isFirebaseConfigured) return unconfiguredError();

  try {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    return { success: true, data: { user: cred.user }, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'UNAUTHORIZED',
        message: err instanceof Error ? err.message : 'Invalid email or password.',
      },
    };
  }
}

export async function signInWithGoogle(): Promise<ApiResponse<{ user: User }>> {
  if (!isFirebaseConfigured) return unconfiguredError();

  try {
    const cred = await signInWithPopup(auth, googleProvider);
    return { success: true, data: { user: cred.user }, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'UNAUTHORIZED',
        message: err instanceof Error ? err.message : 'Google sign-in failed.',
      },
    };
  }
}

export async function sendPasswordReset(email: string): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return unconfiguredError();

  try {
    await sendPasswordResetEmail(auth, email.trim());
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: err instanceof Error ? err.message : 'Password reset failed.',
      },
    };
  }
}

export async function updateUserPassword(
  newPassword: string,
  oobCode?: string | null
): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return unconfiguredError();

  const passwordError = validatePassword(newPassword);
  if (passwordError) {
    return {
      success: false,
      data: null,
      error: { code: 'VALIDATION_ERROR', message: passwordError },
    };
  }

  try {
    if (oobCode) {
      await confirmPasswordReset(auth, oobCode, newPassword);
    } else if (auth.currentUser) {
      await updatePassword(auth.currentUser, newPassword);
    } else {
      return {
        success: false,
        data: null,
        error: { code: 'UNAUTHORIZED', message: 'No active session to update password.' },
      };
    }
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: err instanceof Error ? err.message : 'Failed to update password.',
      },
    };
  }
}

export async function signOutUser(): Promise<ApiResponse<null>> {
  if (!isFirebaseConfigured) return unconfiguredError();

  try {
    await signOut(auth);
    return { success: true, data: null, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Sign out failed.',
      },
    };
  }
}

export async function sendVerificationCodeEmail(): Promise<
  ApiResponse<{ sent?: boolean; alreadyVerified?: boolean; mode?: 'otp' | 'link' }>
> {
  if (!isFirebaseConfigured) return unconfiguredError();

  try {
    const fn = httpsCallable<unknown, { sent?: boolean; alreadyVerified?: boolean }>(
      functions,
      'sendVerificationEmail'
    );
    const result = await fn({});
    return { success: true, data: { ...result.data, mode: 'otp' }, error: null };
  } catch {
    if (auth.currentUser) {
      if (auth.currentUser.emailVerified) {
        return { success: true, data: { alreadyVerified: true }, error: null };
      }
      try {
        await sendEmailVerification(auth.currentUser);
        return { success: true, data: { sent: true, mode: 'link' }, error: null };
      } catch (fallbackErr) {
        return {
          success: false,
          data: null,
          error: {
            code: 'INTERNAL_ERROR',
            message:
              fallbackErr instanceof Error
                ? fallbackErr.message
                : 'Failed to send verification email.',
          },
        };
      }
    }
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: 'Failed to send verification email.',
      },
    };
  }
}

export async function refreshEmailVerificationStatus(): Promise<
  ApiResponse<{ verified: boolean }>
> {
  if (!isFirebaseConfigured || !auth.currentUser) return unconfiguredError();
  try {
    await auth.currentUser.reload();
    await auth.currentUser.getIdToken(true);
    return {
      success: true,
      data: { verified: Boolean(auth.currentUser.emailVerified) },
      error: null,
    };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'INTERNAL_ERROR',
        message: err instanceof Error ? err.message : 'Unable to check verification status.',
      },
    };
  }
}

export async function verifyEmailOtp(code: string): Promise<ApiResponse<{ verified: boolean }>> {
  if (!isFirebaseConfigured) return unconfiguredError();

  try {
    const fn = httpsCallable<{ code: string }, { verified: boolean }>(
      functions,
      'verifyEmailCode'
    );
    const result = await fn({ code: code.trim() });
    if (result.data.verified && auth.currentUser) {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true);
    }
    return { success: true, data: result.data, error: null };
  } catch (err) {
    return {
      success: false,
      data: null,
      error: {
        code: 'VALIDATION_ERROR',
        message: err instanceof Error ? err.message : 'Verification failed.',
      },
    };
  }
}
