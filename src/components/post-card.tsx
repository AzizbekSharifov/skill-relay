"use client";

import { useState } from "react";
import { Check, Clock, Hand, LifeBuoy, LoaderCircle, MapPin, Pencil, Users, XCircle } from "lucide-react";
import { AVAILABILITY_LABEL, categoryLabel } from "@/lib/constants";
import { relativeTime } from "@/lib/format";
import type { Connection, Post } from "@/lib/types";
import { btn, cx, KindTag } from "./ui";

export type PostActions = {
  onConnect: (post: Post) => void;
  onEdit: (post: Post) => void;
  onClose: (post: Post) => void;
  onOpenConnection: (connection: Connection) => void;
};

export function PostCard({
  post,
  now,
  isMine,
  myRequest,
  busy,
  actions,
}: {
  post: Post;
  now: number;
  isMine: boolean;
  myRequest?: Connection;
  busy: boolean;
  actions: PostActions;
}) {
  const [confirmClose, setConfirmClose] = useState(false);

  return (
    <article
      className={cx(
        "rounded-lg border border-line border-l-[3px] bg-surface p-4 transition-colors hover:border-line-strong sm:p-5",
        post.kind === "need" ? "border-l-ink hover:border-l-ink" : "border-l-accent hover:border-l-accent",
      )}
    >
      <div className="flex items-center gap-2">
        <KindTag kind={post.kind} />
        <span className="truncate font-mono text-[11px] uppercase tracking-[0.06em] text-muted">{categoryLabel(post.category)}</span>
        <time className="ml-auto shrink-0 font-mono text-[11px] text-muted" dateTime={post.created_at}>
          {relativeTime(post.created_at, now)}
        </time>
      </div>

      <h3 className="mt-3 text-[16px] font-semibold leading-snug tracking-[-0.01em] [overflow-wrap:anywhere]">{post.title}</h3>
      {post.description && (
        <p className="mt-1.5 line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-muted [overflow-wrap:anywhere]">
          {post.description}
        </p>
      )}

      <dl className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[13px] text-muted">
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Posted by</dt>
          <Users className="size-3.5" />
          <dd className="font-medium text-ink">
            {post.owner?.display_name ?? "Participant"}
            {isMine && <span className="ml-1 font-normal text-muted">(you)</span>}
          </dd>
        </div>
        <div className="flex items-center gap-1.5">
          <dt className="sr-only">Availability</dt>
          {post.availability === "now" ? <span className="size-1.5 rounded-full bg-live" /> : <Clock className="size-3.5" />}
          <dd className={post.availability === "now" ? "text-live" : undefined}>{AVAILABILITY_LABEL[post.availability]}</dd>
        </div>
        {post.meetup_hint && (
          <div className="flex min-w-0 items-center gap-1.5">
            <dt className="sr-only">Where</dt>
            <MapPin className="size-3.5 shrink-0" />
            <dd className="truncate">{post.meetup_hint}</dd>
          </div>
        )}
      </dl>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3.5">
        {isMine ? (
          confirmClose ? (
            <>
              <span className="mr-auto text-[13px] text-muted">Close this post? It leaves the feed.</span>
              <button className={cx(btn.base, btn.md, btn.ghost, btn.sm)} onClick={() => setConfirmClose(false)}>
                Cancel
              </button>
              <button className={cx(btn.base, btn.md, btn.danger, btn.sm)} disabled={busy} onClick={() => actions.onClose(post)}>
                {busy ? <LoaderCircle className="size-4 animate-spin" /> : <XCircle className="size-4" />}
                Close post
              </button>
            </>
          ) : (
            <>
              <span className="mr-auto font-mono text-[11px] uppercase tracking-[0.06em] text-muted">Your post</span>
              <button className={cx(btn.base, btn.md, btn.ghost, btn.sm)} onClick={() => actions.onEdit(post)}>
                <Pencil className="size-4" />
                Edit
              </button>
              <button className={cx(btn.base, btn.md, btn.outline, btn.sm)} onClick={() => setConfirmClose(true)}>
                Close
              </button>
            </>
          )
        ) : myRequest ? (
          <RequestState connection={myRequest} onOpen={actions.onOpenConnection} />
        ) : (
          <button
            className={cx(btn.base, btn.md, post.kind === "need" ? btn.accent : btn.ink, "w-full sm:ml-auto sm:w-auto")}
            disabled={busy}
            onClick={() => actions.onConnect(post)}
          >
            {busy ? (
              <LoaderCircle className="size-4 animate-spin" />
            ) : post.kind === "need" ? (
              <Hand className="size-4" />
            ) : (
              <LifeBuoy className="size-4" />
            )}
            {post.kind === "need" ? "I can help" : "I need this"}
          </button>
        )}
      </div>
    </article>
  );
}

function RequestState({ connection, onOpen }: { connection: Connection; onOpen: (c: Connection) => void }) {
  if (connection.status === "accepted")
    return (
      <button className={cx(btn.base, btn.sm, "w-full bg-live text-white hover:bg-[#127050] sm:ml-auto sm:w-auto")} onClick={() => onOpen(connection)}>
        <Check className="size-4" />
        Connected · view details
      </button>
    );
  return (
    <p className="flex w-full items-center gap-2 text-[13px] sm:ml-auto sm:w-auto">
      {connection.status === "pending" ? (
        <>
          <span className="live-dot size-1.5 rounded-full bg-accent" />
          <span className="text-muted">Request sent · waiting for {connection.owner?.display_name ?? "the owner"}</span>
        </>
      ) : (
        <span className="text-muted">Request declined</span>
      )}
    </p>
  );
}
