import { toast } from 'sonner';
import type { ApiError, ApiResponse } from '@/types/api';

const FIREBASE_ERROR_MAP: Record<string, string> = {
  'auth/invalid-credential': 'Incorrect email or password. Please check and try again.',
  'auth/user-not-found': 'No account found with this email address.',
  'auth/wrong-password': 'Incorrect password. Try again or reset your password.',
  'auth/email-already-in-use': 'An account with this email already exists.',
  'auth/weak-password': 'Password is too weak. Use at least 8 characters with mixed case and a number.',
  'auth/too-many-requests': 'Too many attempts. Please wait a moment before trying again.',
  'auth/popup-closed-by-user': 'Google sign-in was cancelled before completion.',
  'permission-denied': 'You do not have permission to access this resource.',
  'unavailable': 'Service is temporarily unavailable. Check your connection and retry.',
  'requires an index': 'Database index is not ready yet. Please try again shortly.',
  'failed-precondition': 'Required service configuration is pending.',
  'Firebase App Check token is invalid': 'App Check verification failed. Ensure App Check is unenforced or configured for this domain.',
  'AI/fetch-error': 'AI service request failed. Check Firebase AI Logic configuration and retry.',
};

function sanitizeErrorText(raw: string): string {
  return raw
    .replace(/AIza[0-9A-Za-z_-]{15,}/g, '[REDACTED_KEY]')
    .replace(/([?&](?:key|token|apiKey|secret)=)[^&\s]+/gi, '$1[REDACTED]')
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/https?:\/\/[^\s]+/gi, '[link removed]')
    .trim();
}

export function normalizeErrorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (!error) return fallback;
  const raw =
    typeof error === 'string'
      ? error
      : error instanceof Error
        ? error.message
        : typeof error === 'object' && 'message' in error
          ? String((error as { message: unknown }).message)
          : fallback;

  for (const [code, friendly] of Object.entries(FIREBASE_ERROR_MAP)) {
    if (raw.includes(code)) return friendly;
  }
  const sanitized = sanitizeErrorText(raw);
  return sanitized || fallback;
}

const TOAST_DURATION_MS = 5000;

export const notify = {
  success(message: string, description?: string) {
    toast.success(message, {
      description,
      duration: TOAST_DURATION_MS,
      id: `success:${message}`,
    });
  },
  info(message: string, description?: string) {
    toast.info(message, {
      description,
      duration: TOAST_DURATION_MS,
      id: `info:${message}`,
    });
  },
  warning(message: string, description?: string) {
    toast.warning(message, {
      description,
      duration: TOAST_DURATION_MS,
      id: `warn:${message}`,
    });
  },
  error(error: unknown, fallback = 'Action failed. Please try again.') {
    const message = normalizeErrorMessage(error, fallback);
    toast.error(message, {
      duration: TOAST_DURATION_MS,
      id: `err:${message}`,
    });
    return message;
  },
};

export function handleApiResponse<T>(
  res: ApiResponse<T>,
  options?: { successMessage?: string; errorFallback?: string }
): T | null {
  if (!res.success || res.error) {
    const errObj: ApiError | null = res.error;
    notify.error(errObj?.message, options?.errorFallback);
    return null;
  }
  if (options?.successMessage) {
    notify.success(options.successMessage);
  }
  return res.data;
}
