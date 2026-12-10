"use client";

import type { SetupProblem } from "@/lib/session";
import { btn, cx } from "./ui";

const COPY: Record<SetupProblem, { title: string; steps: string[] }> = {
  config: {
    title: "Supabase is not configured",
    steps: [
      "Create .env.local with NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY (or the legacy NEXT_PUBLIC_SUPABASE_ANON_KEY).",
      "On Vercel, add the same variables under Project Settings > Environment Variables and redeploy.",
    ],
  },
  "anon-disabled": {
    title: "Anonymous sign-ins are disabled",
    steps: [
      "Supabase Dashboard > Authentication > Sign In / Providers.",
      "Turn on \"Allow anonymous sign-ins\" and save, then reload this page.",
    ],
  },
  schema: {
    title: "Database tables are missing",
    steps: ["Run the SQL files in supabase/migrations, in order, in the Supabase SQL Editor, then reload."],
  },
  other: { title: "Could not start your session", steps: ["Check your connection and reload the page."] },
};

export function SetupScreen({ problem, message, onReset }: { problem: SetupProblem; message: string; onReset: () => void }) {
  const copy = COPY[problem];
  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-center px-5 py-12">
      <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-danger">Setup required</p>
      <h1 className="mt-2 text-2xl font-semibold tracking-tight">{copy.title}</h1>
      <ol className="mt-5 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
        {copy.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <pre className="mt-5 overflow-x-auto rounded-md border border-line bg-surface p-3 font-mono text-[12px] text-muted">{message}</pre>
      <div className="mt-5 flex gap-2">
        <button className={cx(btn.base, btn.md, btn.ink)} onClick={() => window.location.reload()}>
          Reload
        </button>
        {problem === "other" && (
          <button className={cx(btn.base, btn.md, btn.outline)} onClick={onReset}>
            Start a new session
          </button>
        )}
      </div>
    </div>
  );
}
