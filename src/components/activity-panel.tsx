"use client";

import type { ReactNode } from "react";
import { ArrowRight, Check, LoaderCircle, X } from "lucide-react";
import { categoryLabel } from "@/lib/constants";
import { relativeTime } from "@/lib/format";
import type { Connection, Post } from "@/lib/types";
import { btn, cx, KindTag } from "./ui";

function Section({ title, count, children }: { title: string; count: number; children: ReactNode }) {
  return (
    <section className="border-b border-line px-4 py-4 last:border-b-0">
      <h2 className="flex items-center justify-between font-mono text-[11px] font-medium uppercase tracking-[0.08em] text-muted">
        {title}
        <span className="tabular-nums">{count}</span>
      </h2>
      <div className="mt-3 space-y-2">{children}</div>
    </section>
  );
}

const Empty = ({ children }: { children: ReactNode }) => <p className="text-[13px] leading-relaxed text-muted">{children}</p>;

export function ActivityPanel({
  userId,
  now,
  connections,
  loading,
  error,
  myPosts,
  matches,
  busy,
  onRespond,
  onOpenConnection,
  onJumpToPost,
}: {
  userId: string;
  now: number;
  connections: Connection[];
  loading: boolean;
  error: string | null;
  myPosts: Post[];
  matches: Post[];
  busy: Set<string>;
  onRespond: (c: Connection, status: "accepted" | "declined") => void;
  onOpenConnection: (c: Connection) => void;
  onJumpToPost: (p: Post) => void;
}) {
  const incoming = connections.filter((c) => c.post_owner_id === userId && c.status === "pending");
  const outgoing = connections.filter((c) => c.initiator_id === userId && c.status !== "accepted");
  const accepted = connections.filter((c) => c.status === "accepted");

  if (loading)
    return (
      <div className="space-y-3 p-4">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-14 animate-pulse rounded-md bg-[#efefea]" />
        ))}
      </div>
    );

  return (
    <div>
      {error && <p className="border-b border-line px-4 py-3 text-[13px] text-danger">Could not load connections: {error}</p>}

      <Section title="Incoming requests" count={incoming.length}>
        {incoming.length === 0 ? (
          <Empty>When someone responds to one of your posts, it shows up here instantly.</Empty>
        ) : (
          incoming.map((c) => (
            <div key={c.id} className="rounded-md border border-accent/30 bg-accent-soft/60 p-3">
              <p className="text-sm">
                <span className="font-semibold">{c.initiator?.display_name ?? "A participant"}</span>{" "}
                <span className="text-muted">{c.post?.kind === "offer" ? "needs your help with" : "can help with"}</span>{" "}
                <span className="font-medium [overflow-wrap:anywhere]">{c.post?.title ?? "your post"}</span>
              </p>
              <p className="mt-1 font-mono text-[11px] text-muted">{relativeTime(c.created_at, now)}</p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <button className={cx(btn.base, btn.md, btn.outline, btn.sm)} disabled={busy.has(c.id)} onClick={() => onRespond(c, "declined")}>
                  <X className="size-4" />
                  Decline
                </button>
                <button className={cx(btn.base, btn.md, btn.accent, btn.sm)} disabled={busy.has(c.id)} onClick={() => onRespond(c, "accepted")}>
                  {busy.has(c.id) ? <LoaderCircle className="size-4 animate-spin" /> : <Check className="size-4" />}
                  Accept
                </button>
              </div>
            </div>
          ))
        )}
      </Section>

      <Section title="Connected" count={accepted.length}>
        {accepted.length === 0 ? (
          <Empty>Accepted connections appear here with who to look for.</Empty>
        ) : (
          accepted.map((c) => {
            const other = c.initiator_id === userId ? c.owner?.display_name : c.initiator?.display_name;
            return (
              <button
                key={c.id}
                onClick={() => onOpenConnection(c)}
                className="flex w-full items-center gap-3 rounded-md border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong"
              >
                <span className="size-2 shrink-0 rounded-full bg-live" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-medium">Meet {other ?? "your match"}</span>
                  <span className="block truncate text-[13px] text-muted">{c.post?.title}</span>
                </span>
                <ArrowRight className="size-4 shrink-0 text-muted" />
              </button>
            );
          })
        )}
      </Section>

      <Section title="My open posts" count={myPosts.length}>
        {myPosts.length === 0 ? (
          <Empty>Nothing posted yet. Ask for help or offer what you know.</Empty>
        ) : (
          myPosts.map((p) => (
            <button
              key={p.id}
              onClick={() => onJumpToPost(p)}
              className="flex w-full items-center gap-2.5 rounded-md border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong"
            >
              <KindTag kind={p.kind} />
              <span className="min-w-0 flex-1 truncate text-sm">{p.title}</span>
            </button>
          ))
        )}
      </Section>

      <Section title="Sent requests" count={outgoing.length}>
        {outgoing.length === 0 ? (
          <Empty>Requests you send are tracked here until the owner replies.</Empty>
        ) : (
          outgoing.map((c) => (
            <div key={c.id} className="flex items-center gap-3 rounded-md border border-line bg-surface p-3">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{c.post?.title ?? "Closed post"}</span>
                <span className="block truncate text-[13px] text-muted">to {c.owner?.display_name ?? "participant"}</span>
              </span>
              <span
                className={cx(
                  "shrink-0 font-mono text-[11px] uppercase tracking-[0.06em]",
                  c.status === "pending" ? "text-accent" : "text-danger",
                )}
              >
                {c.status}
              </span>
            </div>
          ))
        )}
      </Section>

      <Section title="Matches for your posts" count={matches.length}>
        {matches.length === 0 ? (
          <Empty>
            {myPosts.length === 0
              ? "Post a need or an offer to see people in the same topic."
              : "No one on the other side of your topics yet. New posts appear here live."}
          </Empty>
        ) : (
          matches.slice(0, 6).map((p) => (
            <button
              key={p.id}
              onClick={() => onJumpToPost(p)}
              className="w-full rounded-md border border-line bg-surface p-3 text-left transition-colors hover:border-line-strong"
            >
              <span className="flex items-center gap-2">
                <KindTag kind={p.kind} />
                <span className="truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted">{categoryLabel(p.category)}</span>
              </span>
              <span className="mt-1.5 block truncate text-sm font-medium">{p.title}</span>
              <span className="block truncate text-[13px] text-muted">{p.owner?.display_name}</span>
            </button>
          ))
        )}
      </Section>
    </div>
  );
}
