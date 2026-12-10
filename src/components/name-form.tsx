"use client";

import { useState, type FormEvent } from "react";
import { ArrowRight, LoaderCircle } from "lucide-react";
import { LIMITS } from "@/lib/constants";
import { errorMessage } from "@/lib/format";
import { btn, cx, field, label } from "./ui";

export function NameForm({
  initial = "",
  submitLabel,
  onSave,
}: {
  initial?: string;
  submitLabel: string;
  onSave: (name: string) => Promise<void>;
}) {
  const [name, setName] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const trimmed = name.trim();

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!trimmed) return setError("Enter a name people can call you by.");
    setBusy(true);
    setError(null);
    try {
      await onSave(trimmed);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <label className="block space-y-1.5">
        <span className={label}>Display name</span>
        <input
          autoFocus
          className={field}
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={LIMITS.name}
          placeholder="e.g. Minji, frontend"
          autoComplete="nickname"
        />
      </label>
      {error && <p className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={busy || !trimmed} className={cx(btn.base, btn.md, btn.ink, "w-full")}>
        {busy ? <LoaderCircle className="size-4 animate-spin" /> : <ArrowRight className="size-4" />}
        {submitLabel}
      </button>
    </form>
  );
}
