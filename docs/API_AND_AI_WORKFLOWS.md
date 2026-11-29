# CareerPilot AI — Firebase AI Logic & Cloud Functions v2

## Firebase AI Logic (`src/lib/ai.ts`)

Every AI workflow uses `getGenerativeModel(firebaseAI, { model: 'gemini-2.5-flash', ... })` with `responseMimeType: 'application/json'`, a typed `Schema` from `firebase/ai`, and runtime validation:

1. **Assessment Generation & Grading (`src/services/assessment.service.ts`)**: Generates 8–10 role-specific questions and grades answers individually, marking empty responses as `unanswered` (0 points).
2. **Career Intelligence (`src/services/career-intelligence.service.ts`)**: Synthesizes profile, skills, assessments, and projects into explainable strengths, gaps, and preparation sequence.
3. **Personalized Roadmap (`src/services/roadmap.service.ts`)**: Generates a 3-phase weekly curriculum calibrated to `weeklyHours` and `targetTimeline`.
4. **Portfolio Projects (`src/services/project.service.ts`)**: Recommends 3–5 gap-targeted engineering projects and verifies covered skills on completion.
5. **Interview Prep (`src/services/interview.service.ts`)**: Generates role-specific questions and evaluates candidate responses.

## Cloud Functions 2nd Gen (`functions/src/index.ts`)

- `sendVerificationEmail` (`onCall` + Nodemailer): Generates a 6-digit OTP, stores its SHA-256 hash (`15m` expiry) in server-only `emailVerifications/{uid}`, and emails it via Nodemailer using `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, and `SMTP_FROM` secrets.
- `verifyEmailCode` (`onCall`): Validates the 6-digit OTP (max 5 attempts), sets `emailVerified: true` in Firebase Auth and `users/{uid}`, and deletes the OTP record.
- `recalculateReadiness` (`onCall`): Verifies `request.auth`, aggregates `users/{uid}/skills` with evidence weighting (`demonstrated` = `1.0x`, `self_reported` = `0.5x`), and updates `users/{uid}.readiness_score`.
- `onProfileUpdated` (`onDocumentWritten`): Creates a welcome notification in `users/{uid}/notifications` when `onboarding_completed` transitions to `true`.
