# CareerPilot AI — Firebase Architecture Overview

## 1. Firebase-Native Design

1. **Client SPA (`src/`)**: React 18, TypeScript (`strict: true`), Vite, Tailwind CSS, TanStack Query, Recharts, Lucide React, Motion, and Sonner.
2. **Authentication (`src/services/auth.service.ts`, `src/hooks/useAuth.tsx`)**: Firebase Authentication with `browserLocalPersistence`, Email/Password, Google OAuth, and password reset.
3. **Database & Storage (`firestore.rules`, `storage.rules`)**: Cloud Firestore user-scoped collections and Firebase Cloud Storage for project deliverable uploads (10 MB limit, PDF/image/text validation).
4. **AI Inference (`src/lib/ai.ts`)**: Firebase AI Logic (`getAI` + `GoogleAIBackend` + `Schema`) invoking `gemini-2.5-flash` with strict runtime validation.
5. **Cloud Functions v2 (`functions/src/index.ts`)**: Server-side `recalculateReadiness` callable and `onProfileUpdated` Firestore trigger.
6. **Security & Hosting (`firebase.json`)**: Firebase App Check (`ReCaptchaV3Provider`), Security Rules, and Firebase Hosting SPA rewrites.
