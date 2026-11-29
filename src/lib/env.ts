/**
 * Single source of truth for browser-safe Firebase environment variables.
 */
interface FirebaseClientEnv {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
  appCheckSiteKey: string;
  enableAppCheck: boolean;
  useEmulators: boolean;
  isConfigured: boolean;
}

const apiKey = (import.meta.env.VITE_FIREBASE_API_KEY ?? '').trim();
const authDomain = (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? '').trim();
const projectId = (import.meta.env.VITE_FIREBASE_PROJECT_ID ?? '').trim();
const storageBucket = (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? '').trim();
const messagingSenderId = (import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '').trim();
const appId = (import.meta.env.VITE_FIREBASE_APP_ID ?? '').trim();
const appCheckSiteKey = (import.meta.env.VITE_FIREBASE_APP_CHECK_SITE_KEY ?? '').trim();
const enableAppCheck = (import.meta.env.VITE_ENABLE_APP_CHECK ?? '').trim() === 'true';
const useEmulators = (import.meta.env.VITE_USE_FIREBASE_EMULATORS ?? '').trim() === 'true';

export const env: FirebaseClientEnv = {
  apiKey: apiKey || 'placeholder-api-key',
  authDomain: authDomain || 'placeholder.firebaseapp.com',
  projectId: projectId || 'placeholder-project',
  storageBucket: storageBucket || 'placeholder.firebasestorage.app',
  messagingSenderId: messagingSenderId || '000000000000',
  appId: appId || '1:000000000000:web:placeholder',
  appCheckSiteKey,
  enableAppCheck,
  useEmulators,
  isConfigured: Boolean(apiKey && authDomain && projectId && appId),
};
