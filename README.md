# Career-Pilot-AI

AI-powered career development platform that helps students discover suitable technology career paths, assess existing technical knowledge, identify skill gaps, generate personalized learning roadmaps, discover practical portfolio projects, track readiness, and prepare for technical interviews.

## Tech Stack

- **Frontend**: React, TypeScript, Vite, Tailwind CSS, shadcn/ui, React Router, Recharts, Lucide React
- **Backend & Database**: Supabase (PostgreSQL, Auth, Row Level Security, Edge Functions)
- **AI**: Google Gemini API (invoked server-side via Supabase Edge Functions with structured JSON validation)
- **Deployment**: Vercel & Supabase Cloud

## Project Structure

```text
├── src/
│   ├── types/          # Shared TypeScript contracts
│   ├── lib/            # Supabase client & utilities
│   ├── hooks/          # Reusable React hooks
│   ├── services/       # Typed Supabase & Edge Function wrappers
│   ├── components/     # UI primitives, layout, charts, and feature components
│   └── pages/          # Route-level pages
└── supabase/
    ├── config.toml
    ├── migrations/     # PostgreSQL schema, indexes, triggers, and RLS policies
    └── functions/      # Server-side Edge Functions for Gemini AI workflows
```

## Local Setup

1. **Install dependencies**:
   ```bash
   npm install
   ```

2. **Configure environment variables**:
   Copy `.env.example` to `.env.local` and fill in your Supabase project credentials:
   ```bash
   cp .env.example .env.local
   ```

3. **Run the frontend dev server**:
   ```bash
   npm run dev
   ```

4. **Database & Edge Functions (Supabase)**:
   - Apply migrations in `supabase/migrations/` using the Supabase CLI (`supabase db push` or `supabase start`).
   - Set `GEMINI_API_KEY` as a Supabase Edge Function secret (`supabase secrets set GEMINI_API_KEY=...`). Never expose `GEMINI_API_KEY` or `SUPABASE_SERVICE_ROLE_KEY` in client `.env` files.
