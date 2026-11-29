# CareerPilot AI — Cloud Firestore Data Model

## Collections & Subcollections

- `careerRoles/{roleId}` — Publicly readable canonical role catalog.
- `careerCompetencies/{competencyId}` — Publicly readable competency definitions.
- `resources/{resourceId}` — Publicly readable curated resources.
- `users/{userId}` — Student profile (`uid`, `full_name`, `education_level`, `college_university`, `academic_year`, `career_domain`, `target_role_slug`, `weekly_hours`, `readiness_score`, `onboarding_completed`, timestamps).
  - `users/{userId}/skills/{skillId}` — Self-reported and demonstrated skills (`level`, `source`, `confidenceScore`, `lastVerifiedAt`).
  - `users/{userId}/assessments/{assessmentId}` — Adaptive assessment questions, answers, `overallScore`, `proficiencyLevel`, and `questionEvaluations`.
  - `users/{userId}/roadmaps/{roadmapId}` — Active/archived 3-phase learning roadmaps and ordered `milestones`.
  - `users/{userId}/projects/{projectId}` — Portfolio project recommendations, status, `repo_url`, and `attachment_url`.
  - `users/{userId}/progress/{progressId}` — Real study hour logs (`hours_logged`, `activity_type`, `logged_at`).
  - `users/{userId}/interviewSessions/{sessionId}` — Role-tailored interview questions and AI evaluations.
  - `users/{userId}/notifications/{notificationId}` — System notifications written by Cloud Functions v2.

## Security Rules & Indexes

- `firestore.rules`: Enforces `request.auth != null && request.auth.uid == userId` on `users/{userId}` and all allowed subcollections.
- `firestore.indexes.json`: Composite indexes for `assessments`, `roadmaps`, `projects`, and `progress` queries.
- `storage.rules`: Restricts `users/{userId}/**` reads/writes to the authenticated owner with a 10 MB size cap.
