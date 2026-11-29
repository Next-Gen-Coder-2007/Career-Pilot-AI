import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { Compass, Layers, ShieldCheck } from 'lucide-react';
import { isSupabaseConfigured } from '@/lib/supabase';

function HomePage() {
  return (
    <div className="min-h-screen bg-[#F8F9FC] text-[#18181B]">
      <header className="border-b border-[#E8EAF0] bg-white">
        <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-6">
          <div className="flex items-center gap-2 font-semibold tracking-tight">
            <Compass className="h-5 w-5 text-[#635BFF]" strokeWidth={1.75} />
            <span>CareerPilot AI</span>
          </div>
          <span className="rounded-md border border-[#E8EAF0] bg-[#F8F9FC] px-2.5 py-1 text-xs font-medium text-[#71717A]">
            {isSupabaseConfigured ? 'Supabase Connected' : 'Setup Ready'}
          </span>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-12">
        <div className="rounded-xl border border-[#E8EAF0] bg-white p-6 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
          <h1 className="text-2xl font-semibold tracking-tight text-[#18181B]">
            CareerPilot AI Workspace
          </h1>
          <p className="mt-2 text-sm text-[#71717A]">
            Personalized tech career discovery, skill-gap diagnostics, adaptive learning roadmaps,
            and interview preparation.
          </p>

          <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
            <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[#18181B]">
                <Layers className="h-4 w-4 text-[#635BFF]" strokeWidth={1.75} />
                <span>Frontend Ready</span>
              </div>
              <p className="mt-1 text-xs text-[#71717A]">
                React, TypeScript, Vite, Tailwind CSS, React Router, and Recharts configured.
              </p>
            </div>

            <div className="rounded-lg border border-[#E8EAF0] bg-[#F8F9FC] p-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[#18181B]">
                <ShieldCheck className="h-4 w-4 text-[#16A34A]" strokeWidth={1.75} />
                <span>Backend &amp; RLS Ready</span>
              </div>
              <p className="mt-1 text-xs text-[#71717A]">
                Supabase PostgreSQL schema, Row Level Security, and Edge Function helpers initialized.
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="*" element={<HomePage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
