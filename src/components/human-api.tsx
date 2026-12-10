"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Activity, Hand, LayoutList, LifeBuoy, Plus, RefreshCw, Search, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useSession } from "@/lib/session";
import { useLiveData } from "@/lib/live-data";
import { CATEGORIES, categoryLabel } from "@/lib/constants";
import type { CategoryId } from "@/lib/constants";
import type { Connection, Post, PostDraft, PostKind, Profile } from "@/lib/types";
import { ActivityPanel } from "./activity-panel";
import { ConnectionDetail } from "./connection-detail";
import { NameForm } from "./name-form";
import { PostCard } from "./post-card";
import { PostForm } from "./post-form";
import { SetupScreen } from "./setup-screen";
import { btn, cx, field, LiveIndicator, Modal, Toaster, type Toast } from "./ui";

export function HumanApi() {
  const { state, saveName, resetSession } = useSession();

  if (state.phase === "loading") return <BootScreen />;
  if (state.phase === "error") return <SetupScreen problem={state.problem} message={state.message} onReset={resetSession} />;
  if (!state.profile) return <Welcome onSave={saveName} />;
  return <Board userId={state.userId} profile={state.profile} saveName={saveName} />;
}

function Logo() {
  return (
    <span className="flex size-7 items-center justify-center rounded-md bg-ink font-mono text-[12px] font-semibold text-white" aria-hidden>
      H/
    </span>
  );
}

function BootScreen() {
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Starting session…</span>
    </div>
  );
}

function Welcome({ onSave }: { onSave: (name: string) => Promise<void> }) {
  return (
    <div className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-5 py-12">
      <div className="flex items-center gap-2.5">
        <Logo />
        <span className="font-semibold tracking-tight">Human API</span>
        <span className="border-l border-line pl-2.5 font-mono text-[11px] uppercase tracking-[0.08em] text-muted">Seoul Builder Day</span>
      </div>
      <h1 className="mt-10 text-3xl font-semibold leading-tight tracking-[-0.03em]">
        The person who can unblock you is in this room.
      </h1>
      <p className="mt-3 text-[15px] leading-relaxed text-muted">
        Pick a name other participants will see. No email, no password: your session stays on this device.
      </p>
      <div className="mt-8">
        <NameForm submitLabel="Enter the room" onSave={onSave} />
      </div>
    </div>
  );
}

type FormState = { mode: "create"; kind: PostKind } | { mode: "edit"; post: Post } | null;
type KindFilter = "all" | PostKind;

const emptyDraft = (kind: PostKind): PostDraft => ({
  kind,
  category: "supabase",
  title: "",
  description: "",
  availability: "now",
  meetup_hint: "",
});

function Board({ userId, profile, saveName }: { userId: string; profile: Profile; saveName: (n: string) => Promise<void> }) {
  const [now, setNow] = useState(() => Date.now());
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [form, setForm] = useState<FormState>(null);
  const [editingName, setEditingName] = useState(false);
  const [openConnectionId, setOpenConnectionId] = useState<string | null>(null);
  const [view, setView] = useState<"feed" | "activity">("feed");
  const [kindFilter, setKindFilter] = useState<KindFilter>("all");
  const [category, setCategory] = useState<CategoryId | "all">("all");
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState<Set<string>>(() => new Set());
  const toastSeq = useRef(0);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  const pushToast = useCallback((t: Omit<Toast, "id">) => {
    const id = ++toastSeq.current;
    setToasts((ts) => [...ts.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((ts) => ts.filter((x) => x.id !== id)), 5000);
  }, []);

  const withBusy = useCallback(async (id: string, fn: () => Promise<void>) => {
    setBusy((b) => new Set(b).add(id));
    try {
      await fn();
    } finally {
      setBusy((b) => {
        const n = new Set(b);
        n.delete(id);
        return n;
      });
    }
  }, []);

  const { posts, connections, live, fetchPosts, fetchConnections } = useLiveData(true, {
    onConnectionInsert: (row) => {
      if (row.post_owner_id !== userId) return;
      pushToast({ tone: "info", title: "New connection request", body: "Someone responded to your post. Review it in Activity." });
    },
    onConnectionUpdate: (row) => {
      if (row.initiator_id !== userId) return;
      if (row.status === "accepted") {
        pushToast({ tone: "success", title: "Request accepted", body: "Open the details to see who to meet." });
        setOpenConnectionId(row.id);
      } else if (row.status === "declined") {
        pushToast({ tone: "info", title: "Request declined", body: "No worries. Try another match in the feed." });
      }
    },
  });

  const activePosts = useMemo(() => posts.data.filter((p) => Date.parse(p.expires_at) > now), [posts.data, now]);
  const myRequestByPost = useMemo(
    () => new Map(connections.data.filter((c) => c.initiator_id === userId).map((c) => [c.post_id, c])),
    [connections.data, userId],
  );
  const myPosts = useMemo(() => activePosts.filter((p) => p.owner_id === userId), [activePosts, userId]);
  const matches = useMemo(
    () =>
      activePosts.filter(
        (p) =>
          p.owner_id !== userId &&
          !myRequestByPost.has(p.id) &&
          myPosts.some((m) => m.category === p.category && m.kind !== p.kind),
      ),
    [activePosts, myPosts, myRequestByPost, userId],
  );
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return activePosts.filter(
      (p) =>
        (kindFilter === "all" || p.kind === kindFilter) &&
        (category === "all" || p.category === category) &&
        (!q ||
          [p.title, p.description, categoryLabel(p.category), p.owner?.display_name ?? ""].some((s) => s.toLowerCase().includes(q))),
    );
  }, [activePosts, kindFilter, category, query]);
  const incomingCount = connections.data.filter((c) => c.post_owner_id === userId && c.status === "pending").length;
  const openConnection = connections.data.find((c) => c.id === openConnectionId) ?? null;
  const filtersActive = kindFilter !== "all" || category !== "all" || query.trim() !== "";

  const clearFilters = () => {
    setKindFilter("all");
    setCategory("all");
    setQuery("");
  };

  async function submitPost(draft: PostDraft) {
    if (!supabase) return;
    const payload = {
      kind: draft.kind,
      category: draft.category,
      title: draft.title,
      description: draft.description,
      availability: draft.availability,
      meetup_hint: draft.meetup_hint || null,
    };
    const editing = form?.mode === "edit" ? form.post : null;
    const { error } = editing
      ? await supabase.from("posts").update(payload).eq("id", editing.id)
      : await supabase.from("posts").insert(payload);
    if (error) throw error;
    setForm(null);
    pushToast({ tone: "success", title: editing ? "Post updated" : "Posted to the room", body: editing ? undefined : "Everyone sees it now." });
    await fetchPosts();
  }

  const actions = {
    onConnect: (post: Post) =>
      withBusy(post.id, async () => {
        if (!supabase) return;
        const { error } = await supabase.from("connections").insert({ post_id: post.id });
        if (error) {
          pushToast({
            tone: "error",
            title: error.code === "23505" ? "Already requested" : "Could not send request",
            body: error.code === "23505" ? "You already responded to this post." : error.message,
          });
        } else {
          pushToast({
            tone: "success",
            title: `Request sent to ${post.owner?.display_name ?? "the owner"}`,
            body: "They're notified right now. You'll see their answer here.",
          });
        }
        await fetchConnections();
      }),
    onEdit: (post: Post) => setForm({ mode: "edit", post }),
    onClose: (post: Post) =>
      withBusy(post.id, async () => {
        if (!supabase) return;
        const { error } = await supabase.from("posts").update({ status: "closed" }).eq("id", post.id);
        if (error) pushToast({ tone: "error", title: "Could not close post", body: error.message });
        else pushToast({ tone: "success", title: "Post closed" });
        await fetchPosts();
      }),
    onOpenConnection: (c: Connection) => setOpenConnectionId(c.id),
  };

  const respond = (c: Connection, status: "accepted" | "declined") =>
    withBusy(c.id, async () => {
      if (!supabase) return;
      const { error } = await supabase.from("connections").update({ status }).eq("id", c.id);
      if (error) {
        pushToast({ tone: "error", title: "Could not update request", body: error.message });
      } else if (status === "accepted") {
        pushToast({ tone: "success", title: `Connected with ${c.initiator?.display_name ?? "participant"}` });
        setOpenConnectionId(c.id);
      } else {
        pushToast({ tone: "info", title: "Request declined" });
      }
      await fetchConnections();
    });

  const jumpToPost = (p: Post) => {
    clearFilters();
    setView("feed");
    requestAnimationFrame(() => document.getElementById(`post-${p.id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }));
  };

  return (
    <div className="min-h-dvh pb-24 lg:pb-12">
      <header className="sticky top-0 z-30 border-b border-line bg-bg">
        <div className="mx-auto flex h-14 max-w-[1200px] items-center gap-3 px-4 sm:px-6">
          <Logo />
          <span className="font-semibold tracking-tight">Human API</span>
          <span className="hidden border-l border-line pl-3 font-mono text-[11px] uppercase tracking-[0.08em] text-muted sm:inline">
            Seoul Builder Day
          </span>
          <div className="ml-auto flex items-center gap-3 sm:gap-4">
            <LiveIndicator status={live} />
            <button
              onClick={() => setEditingName(true)}
              className="max-w-[9rem] truncate rounded-md border border-line bg-surface px-2.5 py-1.5 text-[13px] font-medium hover:border-line-strong"
              title="Change display name"
            >
              {profile.display_name}
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1200px] px-4 sm:px-6">
        <section className="border-b border-line py-8 sm:py-12">
          <p className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
            <span className="sm:hidden">Seoul Builder Day · </span>People are the missing API
          </p>
          <h1 className="mt-3 max-w-[20ch] text-[32px] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-5xl">
            The person who can unblock you is in this room.
          </h1>
          <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-muted sm:text-base">
            Post what you&apos;re stuck on, or what you could help with in fifteen minutes. Requests and offers are matched by topic, and
            you meet in person.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2 sm:flex sm:gap-3">
            <button className={cx(btn.base, btn.md, btn.ink, btn.lg)} onClick={() => setForm({ mode: "create", kind: "need" })}>
              <LifeBuoy className="size-4" />I need help
            </button>
            <button className={cx(btn.base, btn.md, btn.accent, btn.lg)} onClick={() => setForm({ mode: "create", kind: "offer" })}>
              <Hand className="size-4" />I can help
            </button>
          </div>
        </section>

        <div className="grid gap-8 pt-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className={cx(view === "activity" && "hidden lg:block")} aria-label="Live feed">
            <div className="space-y-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search skills, problems, names"
                  className={cx(field, "pl-9")}
                  aria-label="Search posts"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-md border border-line bg-surface p-0.5" role="radiogroup" aria-label="Post type">
                  {(
                    [
                      ["all", "All"],
                      ["need", "Need help"],
                      ["offer", "Can help"],
                    ] as const
                  ).map(([v, l]) => (
                    <button
                      key={v}
                      role="radio"
                      aria-checked={kindFilter === v}
                      onClick={() => setKindFilter(v)}
                      className={cx(
                        "h-8 rounded-[5px] px-3 text-[13px] font-medium transition-colors",
                        kindFilter === v ? "bg-ink text-white" : "text-muted hover:text-ink",
                      )}
                    >
                      {l}
                    </button>
                  ))}
                </div>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as CategoryId | "all")}
                  className="h-9 min-w-0 flex-1 rounded-md border border-line bg-surface px-2.5 text-[13px] font-medium hover:border-line-strong sm:hidden"
                  aria-label="Topic"
                >
                  <option value="all">All topics</option>
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="hidden flex-wrap gap-1.5 sm:flex" role="radiogroup" aria-label="Topic">
                {[{ id: "all" as const, label: "All topics" }, ...CATEGORIES].map((c) => (
                  <button
                    key={c.id}
                    role="radio"
                    aria-checked={category === c.id}
                    onClick={() => setCategory(c.id)}
                    className={cx(
                      "h-8 rounded-md border px-2.5 text-[13px] transition-colors",
                      category === c.id
                        ? "border-ink bg-ink text-white"
                        : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink",
                    )}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-baseline justify-between border-b border-line pb-2">
              <h2 className="text-[15px] font-semibold tracking-tight">Live feed</h2>
              <span className="font-mono text-[11px] uppercase tracking-[0.08em] text-muted">
                {filtersActive ? `${filtered.length} of ${activePosts.length}` : activePosts.length} open
              </span>
            </div>

            <div className="mt-4 space-y-3">
              {posts.loading ? (
                [0, 1, 2].map((i) => (
                  <div key={i} className="rounded-lg border border-line bg-surface p-5">
                    <div className="h-4 w-32 animate-pulse rounded bg-[#efefea]" />
                    <div className="mt-4 h-5 w-3/4 animate-pulse rounded bg-[#efefea]" />
                    <div className="mt-2 h-4 w-full animate-pulse rounded bg-[#f2f2ee]" />
                    <div className="mt-6 h-9 w-full animate-pulse rounded bg-[#f2f2ee]" />
                  </div>
                ))
              ) : posts.error ? (
                <div className="rounded-lg border border-danger/30 bg-surface p-5">
                  <p className="text-sm font-medium text-danger">Could not load the feed</p>
                  <p className="mt-1 text-[13px] text-muted">{posts.error}</p>
                  <button className={cx(btn.base, btn.md, btn.outline, btn.sm, "mt-3")} onClick={() => fetchPosts()}>
                    <RefreshCw className="size-4" />
                    Retry
                  </button>
                </div>
              ) : activePosts.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line-strong p-8 text-center">
                  <p className="font-semibold">The board is empty right now.</p>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
                    Be the first. Post what you&apos;re stuck on, or a skill you could share for fifteen minutes.
                  </p>
                  <button className={cx(btn.base, btn.md, btn.outline, "mt-4")} onClick={() => setForm({ mode: "create", kind: "need" })}>
                    <Plus className="size-4" />
                    Create the first post
                  </button>
                </div>
              ) : filtered.length === 0 ? (
                <div className="rounded-lg border border-dashed border-line-strong p-8 text-center">
                  <p className="font-semibold">Nothing matches these filters.</p>
                  <p className="mx-auto mt-1.5 max-w-sm text-sm text-muted">
                    Post it yourself and the right person can find you when they arrive.
                  </p>
                  <div className="mt-4 flex justify-center gap-2">
                    <button className={cx(btn.base, btn.md, btn.ghost)} onClick={clearFilters}>
                      <X className="size-4" />
                      Clear filters
                    </button>
                    <button
                      className={cx(btn.base, btn.md, btn.outline)}
                      onClick={() => setForm({ mode: "create", kind: kindFilter === "offer" ? "offer" : "need" })}
                    >
                      <Plus className="size-4" />
                      New post
                    </button>
                  </div>
                </div>
              ) : (
                filtered.map((p) => (
                  <div key={p.id} id={`post-${p.id}`} className="scroll-mt-24">
                    <PostCard
                      post={p}
                      now={now}
                      isMine={p.owner_id === userId}
                      myRequest={myRequestByPost.get(p.id)}
                      busy={busy.has(p.id)}
                      actions={actions}
                    />
                  </div>
                ))
              )}
            </div>
          </section>

          <aside className={cx(view === "feed" && "hidden lg:block")} aria-label="My activity">
            <div className="overflow-hidden rounded-lg border border-line bg-surface lg:sticky lg:top-20 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto">
              <div className="flex items-center justify-between border-b border-line px-4 py-3">
                <h2 className="text-[15px] font-semibold tracking-tight">My activity</h2>
                {incomingCount > 0 && (
                  <span className="rounded-[4px] bg-accent px-1.5 py-0.5 font-mono text-[11px] font-semibold text-white">
                    {incomingCount} new
                  </span>
                )}
              </div>
              <ActivityPanel
                userId={userId}
                now={now}
                connections={connections.data}
                loading={connections.loading}
                error={connections.error}
                myPosts={myPosts}
                matches={matches}
                busy={busy}
                onRespond={respond}
                onOpenConnection={actions.onOpenConnection}
                onJumpToPost={jumpToPost}
              />
            </div>
          </aside>
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-40 grid grid-cols-2 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden">
        {(
          [
            ["feed", "Feed", LayoutList],
            ["activity", "Activity", Activity],
          ] as const
        ).map(([v, l, Icon]) => (
          <button
            key={v}
            onClick={() => {
              setView(v);
              window.scrollTo({ top: 0 });
            }}
            aria-current={view === v ? "page" : undefined}
            className={cx("relative flex h-14 items-center justify-center gap-2 text-sm font-medium", view === v ? "text-ink" : "text-muted")}
          >
            <Icon className="size-4" />
            {l}
            {v === "activity" && incomingCount > 0 && (
              <span className="rounded-[4px] bg-accent px-1.5 font-mono text-[11px] font-semibold text-white">{incomingCount}</span>
            )}
            {view === v && <span className="absolute inset-x-8 top-0 h-0.5 bg-ink" />}
          </button>
        ))}
      </nav>

      {form && (
        <Modal
          title={form.mode === "edit" ? "Edit post" : form.kind === "need" ? "Ask for help" : "Offer your skills"}
          onClose={() => setForm(null)}
        >
          <PostForm
            key={form.mode === "edit" ? form.post.id : form.kind}
            postingAs={profile.display_name}
            submitLabel={form.mode === "edit" ? "Save changes" : "Publish"}
            initial={
              form.mode === "edit"
                ? { ...form.post, meetup_hint: form.post.meetup_hint ?? "" }
                : emptyDraft(form.kind)
            }
            onSubmit={submitPost}
          />
        </Modal>
      )}

      {editingName && (
        <Modal title="Change display name" onClose={() => setEditingName(false)}>
          <NameForm
            initial={profile.display_name}
            submitLabel="Save name"
            onSave={async (n) => {
              await saveName(n);
              setEditingName(false);
              pushToast({ tone: "success", title: "Name updated" });
              fetchPosts();
            }}
          />
        </Modal>
      )}

      {openConnection && openConnection.status === "accepted" && (
        <Modal title="You're connected" onClose={() => setOpenConnectionId(null)}>
          <ConnectionDetail connection={openConnection} userId={userId} />
        </Modal>
      )}

      <Toaster toasts={toasts} onDismiss={(id) => setToasts((ts) => ts.filter((t) => t.id !== id))} />
    </div>
  );
}
