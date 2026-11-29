<div align="center">

# CareerPilot AI

### *Turn Career Ambitions Into Measurable Progress.*

An AI-powered career development platform that evaluates your actual technical skills, uncovers role-specific competency gaps, and transforms your goals into personalized learning journeys and practical portfolio projects.

<p>
  <a href="https://github.com/Next-Gen-Coder-2007/Career-Pilot-AI">
    <img src="https://img.shields.io/badge/GitHub-Career--Pilot--AI-18181B?style=flat-square&logo=github" alt="GitHub Repository" />
  </a>
  <img src="https://img.shields.io/badge/React-18-635BFF?style=flat-square&logo=react&logoColor=white" alt="React 18" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178C6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Firebase-Native-FFCA28?style=flat-square&logo=firebase&logoColor=18181B" alt="Firebase Native" />
  <img src="https://img.shields.io/badge/AI-Gemini_3.5_Flash--Lite-4285F4?style=flat-square&logo=google&logoColor=white" alt="Gemini 3.5 Flash-Lite" />
</p>

<p>
  <a href="#-installation--setup">Quick Start</a> ·
  <a href="#-demo-video">Demo Video</a> ·
  <a href="#-screenshots">Screenshots</a> ·
  <a href="#-ai-architecture">AI Design</a>
</p>

> **Live Demo**: [https://career-pilot-ai-pink.vercel.app/](https://career-pilot-ai-pink.vercel.app/)  
> **YouTube Demo Video**: [https://youtu.be/PhGoXW1Q9Gc](https://youtu.be/PhGoXW1Q9Gc)

</div>

---

## Tech Stack & Libraries Used

<div align="center">
  <img src="https://skillicons.dev/icons?i=react,ts,vite,tailwind,firebase,nodejs" alt="CareerPilot AI Tech Stack" />
</div>

| Category | Technologies & Packages | Purpose |
| :--- | :--- | :--- |
| **Core Frontend** | React 18, TypeScript (strict), Vite | Component architecture, strict type safety, code-split bundling |
| **Routing & State** | React Router DOM v7, TanStack Query, React Context | Public/protected routing, caching, journey state hydration |
| **Styling & Design** | Tailwind CSS, PostCSS, Autoprefixer, `clsx`, `tailwind-merge` | Editorial SaaS design tokens, responsive layouts, utility merging |
| **Motion & Scroll** | `motion` (Motion for React), `lenis` | Scroll-triggered reveals, spring nav indicators, smooth wheel/anchor scrolling |
| **Data Visualization & Icons** | Recharts, Lucide React | Interactive Bar/Radar skill-gap charts, assessment trend line charts, UI icons |
| **Feedback & Error Handling** | Sonner, React ErrorBoundary, Global Window Listeners | Universal toast notifications, Firebase error normalization, crash recovery |
| **Authentication** | Firebase Authentication | Email/Password, Google OAuth, password reset, local session persistence |
| **Email Verification** | Nodemailer + Firebase Cloud Functions v2 (`node:crypto`) | Server-side 6-digit OTP generation, SHA-256 hashing, SMTP email delivery |
| **Database & Storage** | Cloud Firestore, Firebase Cloud Storage | User-scoped subcollections, composite indexes, 10 MB deliverable uploads |
| **AI Inference** | Firebase AI Logic (`firebase/ai`, Gemini 3.5 Flash-Lite & 3.8 Flash) | Structured JSON outputs (`Schema`) with runtime TypeScript validation |
| **Backend & Security** | Firebase Cloud Functions (2nd Gen), Security Rules, App Check | Server-side readiness triggers, strict `auth.uid` rules, reCAPTCHA v3 |
| **Hosting** | Firebase Hosting (`firebase.json`) | Global CDN with SPA fallback rewrites |

---

## Overview

**CareerPilot AI** is designed for computer science students, self-taught developers, and early-career engineers preparing for technical roles. Instead of giving every learner the same static checklist, CareerPilot AI connects **skill assessment**, **role competency modeling**, **adaptive curriculum design**, and **portfolio verification** into a single evidence-backed system.

### The Problem

Students preparing for software and data roles face six recurring obstacles:
- **Pathway uncertainty**: Difficulty comparing overlapping roles (e.g., Full-Stack vs. Backend vs. DevOps) against their current background.
- **Opaque expectations**: Job descriptions list tools without clarifying required proficiency levels or relative importance.
- **Lack of objective verification**: Self-rating skills on a resume or checklist does not measure real problem-solving ability.
- **Disconnected learning**: Generic tutorials rarely map to a student's actual skill gaps or weekly time budget.
- **Weak portfolio signals**: Generic CRUD, weather, or to-do apps fail to demonstrate production engineering rigor.
- **Unmeasurable progress**: No clear way to track whether study hours and completed work actually move readiness forward.

### The Solution

CareerPilot AI replaces guesswork with a closed-loop career development pipeline:

```text
Student Profile → Skill Assessment → Career Intelligence → Skill Gap Analysis → Personalized Roadmap → Practical Projects → Progress Tracking → Career Readiness
```

Every stage feeds verified evidence into the next, strictly separating **self-reported** skills (weighted at `0.5x`) from **demonstrated** skills verified through diagnostic assessments and completed builds (`1.0x`).

---

## Key Features

### 1. Personalized Student Onboarding & Auth
- **What it does**: Authenticates students via Firebase Auth (Email/Password, Google OAuth, password recovery) and guides them through a 4-step validated onboarding flow.
- **How it works**: Captures 12 profile attributes (university, academic year, domain, target role or custom role, experience level, languages, skills, weekly hours, timeline, and preferences) with `localStorage` draft preservation and persists to `users/{userId}` without overwriting existing profiles.
- **Value**: Establishes an accurate baseline before any AI recommendation is generated.

### 2. Adaptive Technical Skill Assessment
- **What it does**: Evaluates actual technical competence across programming fundamentals, DSA, databases, backend/frontend, system design, and role-specific technologies.
- **How it works**: Generates 8–10 tailored questions (`multiple_choice`, `conceptual`, `short_answer`, `scenario`) via Firebase AI Logic, auto-saves progress per question to Firestore, and evaluates each answer individually—explicitly distinguishing `[UNANSWERED]` items from incorrect attempts.
- **Value**: Upgrades verified competencies to `demonstrated` in `users/{userId}/skills/{skillId}`.

### 3. Career Intelligence & Explainable Skill-Gap Analysis
- **What it does**: Benchmarks the student against structured role competency models (`Frontend`, `Backend`, `Full Stack`, `Software Engineer`, `AI/ML`, `Data Analyst`, `Data Scientist`, `Data Engineer`, `Cloud`, `DevOps`, `Cybersecurity`).
- **How it works**: Combines deterministic competency math (`src/lib/career-data.ts`) with AI-synthesized strengths, critical weaknesses, and a prioritized preparation sequence—visualized via interactive Bar/Radar charts and dual proficiency bars.
- **Value**: Every gap explains *why the skill matters*, *what evidence backs the current rating*, and *the exact next action*.

### 4. Personalized Learning Roadmap Generator
- **What it does**: Converts skill gaps, weekly study hours, and learning preferences into a 3-phase, week-by-week curriculum.
- **How it works**: Balances `theory`, `coding`, `practice`, `revision`, and `project` tasks inside expandable milestones persisted in `users/{userId}/roadmaps/{roadmapId}`. Checking off tasks updates milestone status and recalculates remaining hours.
- **Value**: Produces realistic, achievable schedules that adapt when goals change.

### 5. Gap-Targeted Portfolio Project Recommendations
- **What it does**: Recommends 3–5 progressive engineering builds (`starter`, `intermediate`, `capstone`) aligned with missing competencies.
- **How it works**: Enforces anti-CRUD prompt rules, provides core/advanced feature plans and evaluation criteria, and supports uploading deliverable artifacts (PDF/images/docs) to Firebase Cloud Storage alongside GitHub links.
- **Value**: Marking a project complete verifies its `targetSkills` as `demonstrated` in the student's profile.

### 6. Career Readiness Dashboard & Interview Prep
- **What it does**: Answers *Where am I now?*, *How far am I from my target?*, and *What should I do next?* while tracking real `study_logs` and assessment score trends.
- **How it works**: Aggregates persisted Firestore collections alongside a role-tailored `technical` / `system_design` / `behavioral` interview simulator.
- **Value**: Keeps students focused on high-leverage actions without arbitrary streaks or misleading employability promises.

---

## Product Workflow

```mermaid
flowchart LR
  A["1. Student Onboarding<br/>(Profile & Self-Report)"] --> B["2. Target Role Selection<br/>(11 Tech Roles / Custom)"]
  B --> C["3. AI Assessment Generation<br/>(8-10 Mixed Questions)"]
  C --> D["4. Answer Evaluation<br/>(Unanswered vs Incorrect)"]
  D --> E["5. Competency & Gap Analysis<br/>(Demonstrated vs Self-Reported)"]
  E --> F["6. Personalized Roadmap<br/>(3-Phase Weekly Milestones)"]
  F --> G["7. Portfolio Projects<br/>(Deliverables & Cloud Storage)"]
  G --> H["8. Progress & Readiness<br/>(Updated Score & Next Action)"]
  H -. "Retake / Re-evaluate" .-> C
```

Students start by establishing their profile and target role, then verify their actual baseline through an adaptive assessment. Those verified competencies drive explainable skill-gap analysis, a realistic weekly roadmap, and gap-closing portfolio projects—feeding back into updated assessments and measurable readiness over time.

---

## System Architecture

```mermaid
flowchart TB
  subgraph Client["Frontend SPA (React 18 + TypeScript + Vite + Tailwind)"]
    UI["Pages & Motion UI<br/>(Landing, Dashboard, Assessment, Roadmap, Projects)"]
    Services["Typed Service Layer<br/>(auth, profile, assessment, roadmap, project, readiness, storage)"]
    Feedback["Universal Toast & Error Catcher<br/>(Sonner + ErrorBoundary + Global Listeners)"]
  end

  subgraph Firebase["Firebase Platform"]
    Auth["Firebase Authentication<br/>(Email/Password + Google OAuth)"]
    AppCheck["Firebase App Check<br/>(reCAPTCHA v3)"]
    Firestore["Cloud Firestore<br/>(users/{uid}/* + Security Rules)"]
    Storage["Firebase Cloud Storage<br/>(users/{uid}/projects/* + 10MB Rules)"]
    AILogic["Firebase AI Logic<br/>(Gemini 3.5 Flash-Lite + Schema)"]
    Functions["Cloud Functions 2nd Gen<br/>(recalculateReadiness, onProfileUpdated)"]
    Hosting["Firebase Hosting<br/>(SPA Rewrites)"]
  end

  UI --> Services
  UI --> Feedback
  Services --> Auth
  Services --> Firestore
  Services --> Storage
  Services --> AILogic
  Services --> Functions
  AppCheck --> Firestore
  AppCheck --> AILogic
  Functions --> Firestore
  Hosting --> Client
```

---

## AI Architecture

CareerPilot AI invokes **Gemini 3.5 Flash-Lite** (with automatic fallback to **Gemini 3.8 Flash**) through **Firebase AI Logic** (`src/lib/ai.ts`) using `responseMimeType: 'application/json'`, strict `Schema` definitions from `firebase/ai`, and runtime TypeScript validators.

```mermaid
sequenceDiagram
  autonumber
  participant U as Student (React UI)
  participant S as Domain Service (src/services/*)
  participant AI as Firebase AI Logic (src/lib/ai.ts)
  participant G as Gemini 3.5 Flash-Lite
  participant DB as Cloud Firestore (users/{uid}/*)

  U->>S: Trigger AI Workflow (Assessment / Roadmap / Projects / Insights)
  S->>DB: Load grounded context (profile, skills, assessments)
  S->>AI: generateStructuredAI(systemInstruction, prompt, Schema, validator)
  AI->>G: Generate structured JSON response
  G-->>AI: Raw JSON payload
  AI->>AI: Parse JSON + Run TypeScript runtime validator
  alt Validation Succeeds
    AI-->>S: Typed, validated DTO
    S->>DB: Persist validated artifact under users/{uid}
    S-->>U: ApiResponse (success: true)
  else Validation or Network Error
    AI-->>S: Structured error message
    S-->>U: ApiResponse (success: false) -> Universal Error Toast / Banner
  end
```

### Separation of Responsibilities
- **AI-Generated Content**: Diagnostic questions, qualitative answer feedback, narrative career insights, weekly curriculum tasks, project concepts, and interview evaluations.
- **Deterministic Application Logic**: Competency weights, skill-gap severity rules (`none` / `minor` / `moderate` / `critical`), evidence multipliers (`demonstrated` = `1.0x`, `self_reported` = `0.5x`), and *Today's Recommended Action* routing.
- **Persisted User Data**: All profiles, skills, assessment answers, roadmap task checkboxes, project statuses, and study logs live in Cloud Firestore under `users/{userId}`.
- **Security**: `firestore.rules` and `storage.rules` enforce strict `request.auth.uid == userId` isolation, App Check protects backend resources when configured, and malformed AI outputs are rejected before persistence.

---

## Demo Video

<div align="center">

[![Watch CareerPilot AI Demo on YouTube](docs/youtube-thumbnail.png)](https://youtu.be/PhGoXW1Q9Gc)

**[Watch Full Narrated Demo on YouTube (3:14)](https://youtu.be/PhGoXW1Q9Gc)** · **[Download / Play Local MP4](docs/CareerPilot-AI-YouTube-Demo.mp4)**

*Full walkthrough: Landing Page → Sign-In → Fullscreen Technical Assessment & Diagnostic Scorecard → 3-Phase Roadmap → Portfolio Workspace → Skill Gap & Progress Analytics.*

</div>

---

## Screenshots

| Landing Page & Interactive Preview | Career Command Center Dashboard |
| :--- | :--- |
| ![Landing Page](docs/screenshots/landing.jpg) | ![Career Command Center Dashboard](docs/screenshots/dashboard.jpg) |

| Fullscreen Technical Assessment | Personalized Learning Roadmap |
| :--- | :--- |
| ![Fullscreen Technical Assessment](docs/screenshots/assessment.jpg) | ![Personalized Learning Roadmap](docs/screenshots/roadmap.jpg) |

---

## Installation & Setup

### Prerequisites
- **Node.js** `20+`
- **Firebase CLI**: `npm install -g firebase-tools`
- A **Firebase project** with **Authentication** (Email/Password + Google), **Cloud Firestore**, **Cloud Storage**, and **Firebase AI Logic** enabled.

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/Next-Gen-Coder-2007/Career-Pilot-AI.git
cd Career-Pilot-AI
npm install
```

### 2. Configure Environment Variables
```bash
cp .env.example .env.local
```
Update `.env.local` with your Firebase Web SDK credentials:
```env
VITE_FIREBASE_API_KEY=your-firebase-api-key
VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your-project-id
VITE_FIREBASE_STORAGE_BUCKET=your-project.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=your-messaging-sender-id
VITE_FIREBASE_APP_ID=your-firebase-app-id
```

### 3. Deploy Firestore Rules, Indexes, Storage & Cloud Functions
```bash
firebase login
firebase use your-project-id
firebase deploy --only firestore:rules,firestore:indexes,storage

# Configure Nodemailer SMTP secrets for email verification
firebase functions:secrets:set SMTP_HOST
firebase functions:secrets:set SMTP_PORT
firebase functions:secrets:set SMTP_USER
firebase functions:secrets:set SMTP_PASS
firebase functions:secrets:set SMTP_FROM

cd functions && npm install && npm run build && cd ..
firebase deploy --only functions
```

### 4. Run Locally or Deploy to Firebase Hosting
```bash
# Local development server
npm run dev

# Typecheck, production build, and deploy to Firebase Hosting
npm run typecheck && npm run build
firebase deploy --only hosting
```

---

## Documentation

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — Firebase-native architecture and module boundaries.
- [`docs/DATABASE_SCHEMA.md`](docs/DATABASE_SCHEMA.md) — Cloud Firestore collections, subcollections, and security rules.
- [`docs/API_AND_AI_WORKFLOWS.md`](docs/API_AND_AI_WORKFLOWS.md) — Firebase AI Logic schemas and Cloud Functions v2.

---

<div align="center">
  <p>Built with React, TypeScript, Tailwind CSS, Motion, Recharts, and Firebase.</p>
</div>
