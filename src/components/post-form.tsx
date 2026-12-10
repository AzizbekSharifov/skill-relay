"use client";

import { useState, type FormEvent } from "react";
import { LoaderCircle } from "lucide-react";
import { AVAILABILITY_LABEL, CATEGORIES, KIND_LABEL, LIMITS } from "@/lib/constants";
import { errorMessage } from "@/lib/format";
import type { Availability, PostDraft, PostKind } from "@/lib/types";
import { btn, cx, field, label } from "./ui";

const PLACEHOLDER: Record<PostKind, { title: string; description: string }> = {
  need: {
    title: "Need help with Supabase RLS policies",
    description: "What are you building, what have you tried, where are you stuck?",
  },
  offer: {
    title: "I can review React and Next.js code",
    description: "What do you know well, and what kind of help can you give in 10-15 minutes?",
  },
};

function Segmented<T extends string>({
  value,
  options,
  onChange,
  name,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  name: string;
}) {
  return (
    <div role="radiogroup" aria-label={name} className="grid grid-flow-col auto-cols-fr rounded-md border border-line bg-bg p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cx(
            "h-9 rounded-[5px] text-sm font-medium transition-colors",
            value === o.value ? "bg-surface text-ink shadow-[0_1px_2px_rgba(24,27,25,0.08)] ring-1 ring-line" : "text-muted hover:text-ink",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function PostForm({
  initial,
  postingAs,
  submitLabel,
  onSubmit,
}: {
  initial: PostDraft;
  postingAs: string;
  submitLabel: string;
  onSubmit: (draft: PostDraft) => Promise<void>;
}) {
  const [draft, setDraft] = useState<PostDraft>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = <K extends keyof PostDraft>(k: K, v: PostDraft[K]) => setDraft((d) => ({ ...d, [k]: v }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (draft.title.trim().length < 3) return setError("Give it a title of at least 3 characters.");
    setBusy(true);
    setError(null);
    try {
      await onSubmit({
        ...draft,
        title: draft.title.trim(),
        description: draft.description.trim(),
        meetup_hint: draft.meetup_hint.trim(),
      });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Segmented<PostKind>
        name="Post type"
        value={draft.kind}
        onChange={(v) => set("kind", v)}
        options={[
          { value: "need", label: KIND_LABEL.need },
          { value: "offer", label: KIND_LABEL.offer },
        ]}
      />

      <label className="block space-y-1.5">
        <span className={label}>Title</span>
        <input
          autoFocus
          required
          className={field}
          value={draft.title}
          onChange={(e) => set("title", e.target.value)}
          maxLength={LIMITS.title}
          placeholder={PLACEHOLDER[draft.kind].title}
        />
      </label>

      <label className="block space-y-1.5">
        <span className="flex items-baseline justify-between">
          <span className={label}>Details</span>
          <span className="font-mono text-[11px] text-muted">
            {draft.description.length}/{LIMITS.description}
          </span>
        </span>
        <textarea
          className={cx(field, "min-h-24 resize-y")}
          value={draft.description}
          onChange={(e) => set("description", e.target.value)}
          maxLength={LIMITS.description}
          placeholder={PLACEHOLDER[draft.kind].description}
        />
      </label>

      <label className="block space-y-1.5">
        <span className={label}>Topic</span>
        <select className={cx(field, "appearance-none")} value={draft.category} onChange={(e) => set("category", e.target.value as PostDraft["category"])}>
          {CATEGORIES.map((c) => (
            <option key={c.id} value={c.id}>
              {c.label}
            </option>
          ))}
        </select>
      </label>

      <div className="space-y-1.5">
        <span className={label}>Availability</span>
        <Segmented<Availability>
          name="Availability"
          value={draft.availability}
          onChange={(v) => set("availability", v)}
          options={[
            { value: "now", label: AVAILABILITY_LABEL.now },
            { value: "30min", label: AVAILABILITY_LABEL["30min"] },
          ]}
        />
      </div>

      <label className="block space-y-1.5">
        <span className={label}>Where to find you (optional)</span>
        <input
          className={field}
          value={draft.meetup_hint}
          onChange={(e) => set("meetup_hint", e.target.value)}
          maxLength={LIMITS.hint}
          placeholder="Near the coffee area, table 12"
        />
      </label>

      {error && <p className="text-sm text-danger">{error}</p>}

      <div className="flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[13px] text-muted">
          Posting as <span className="font-medium text-ink">{postingAs}</span>. Expires after 4 hours.
        </p>
        <button type="submit" disabled={busy} className={cx(btn.base, btn.md, draft.kind === "need" ? btn.ink : btn.accent, "w-full sm:w-auto")}>
          {busy && <LoaderCircle className="size-4 animate-spin" />}
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
