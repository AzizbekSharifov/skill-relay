"use client";

import { useCallback, useEffect, useState } from "react";
import { supabase } from "./supabase";
import type { Profile } from "./types";

export type SetupProblem = "config" | "anon-disabled" | "schema" | "other";

export type SessionState =
  | { phase: "loading" }
  | { phase: "error"; problem: SetupProblem; message: string }
  | { phase: "ready"; userId: string; profile: Profile | null };

type BootResult = { userId: string; profile: Profile | null };

// Module-level so React strict-mode double effects don't create two anonymous users.
let bootPromise: Promise<BootResult> | null = null;

async function boot(): Promise<BootResult> {
  if (!supabase) throw Object.assign(new Error("Supabase is not configured."), { problem: "config" });
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;

  let userId = sessionData.session?.user.id;
  if (!userId) {
    const { data, error } = await supabase.auth.signInAnonymously();
    if (error) throw error;
    userId = data.user?.id;
    if (!userId) throw new Error("Anonymous sign-in returned no user.");
  }

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("id, display_name")
    .eq("id", userId)
    .maybeSingle();
  if (error) throw error;
  return { userId, profile };
}

function classify(err: unknown): { problem: SetupProblem; message: string } {
  const e = (err ?? {}) as { problem?: SetupProblem; code?: string; message?: string };
  const message = e.message ?? "Unknown error";
  if (e.problem) return { problem: e.problem, message };
  if (e.code === "anonymous_provider_disabled" || /anonymous sign-ins are disabled/i.test(message))
    return { problem: "anon-disabled", message };
  if (e.code === "PGRST205" || e.code === "42P01" || /could not find the table/i.test(message))
    return { problem: "schema", message };
  return { problem: "other", message };
}

export function useSession() {
  const [state, setState] = useState<SessionState>({ phase: "loading" });

  useEffect(() => {
    let active = true;
    bootPromise ??= boot();
    bootPromise.then(
      (r) => active && setState({ phase: "ready", ...r }),
      (err) => {
        bootPromise = null;
        if (active) setState({ phase: "error", ...classify(err) });
      },
    );
    return () => {
      active = false;
    };
  }, []);

  const saveName = useCallback(
    async (displayName: string) => {
      if (state.phase !== "ready" || !supabase) throw new Error("Session not ready.");
      const query = state.profile
        ? supabase.from("profiles").update({ display_name: displayName }).eq("id", state.userId)
        : supabase.from("profiles").insert({ id: state.userId, display_name: displayName });
      const { data, error } = await query.select("id, display_name").single();
      if (error) throw error;
      setState({ phase: "ready", userId: state.userId, profile: data as Profile });
    },
    [state],
  );

  const resetSession = useCallback(async () => {
    await supabase?.auth.signOut();
    window.location.reload();
  }, []);

  return { state, saveName, resetSession };
}
