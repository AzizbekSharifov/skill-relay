"use client";

import { Check, Clock, MapPin } from "lucide-react";
import { AVAILABILITY_LABEL, categoryLabel } from "@/lib/constants";
import type { Connection } from "@/lib/types";
import { KindTag, label } from "./ui";

export function ConnectionDetail({ connection, userId }: { connection: Connection; userId: string }) {
  const iAmOwner = connection.post_owner_id === userId;
  const ownerName = connection.owner?.display_name ?? "Post owner";
  const initiatorName = connection.initiator?.display_name ?? "Participant";
  const otherName = iAmOwner ? initiatorName : ownerName;
  const post = connection.post;

  return (
    <div className="space-y-5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-live text-white">
          <Check className="size-4" />
        </span>
        <div>
          <p className="text-lg font-semibold tracking-tight">Go find {otherName}.</p>
          <p className="mt-0.5 text-sm text-muted">You&apos;re both in the room. Say hi, and keep it to 10-15 minutes so everyone gets unblocked.</p>
        </div>
      </div>

      <div className="grid grid-cols-2 overflow-hidden rounded-md border border-line">
        <div className="border-r border-line p-3">
          <p className={label}>{post?.kind === "need" ? "Needs help" : "Offering"}</p>
          <p className="mt-1 truncate font-medium">
            {ownerName}
            {iAmOwner && <span className="font-normal text-muted"> (you)</span>}
          </p>
        </div>
        <div className="p-3">
          <p className={label}>{post?.kind === "need" ? "Helping" : "Asking"}</p>
          <p className="mt-1 truncate font-medium">
            {initiatorName}
            {!iAmOwner && <span className="font-normal text-muted"> (you)</span>}
          </p>
        </div>
      </div>

      {post && (
        <div className="rounded-md border border-line bg-bg p-4">
          <div className="flex items-center gap-2">
            <KindTag kind={post.kind} />
            <span className="font-mono text-[11px] uppercase tracking-[0.06em] text-muted">{categoryLabel(post.category)}</span>
          </div>
          <p className="mt-2 font-semibold [overflow-wrap:anywhere]">{post.title}</p>
          {post.description && <p className="mt-1 whitespace-pre-line text-sm text-muted [overflow-wrap:anywhere]">{post.description}</p>}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted">
            <span className="flex items-center gap-1.5">
              <Clock className="size-3.5" />
              {AVAILABILITY_LABEL[post.availability]}
            </span>
            {post.meetup_hint && (
              <span className="flex items-center gap-1.5">
                <MapPin className="size-3.5" />
                {post.meetup_hint}
              </span>
            )}
          </div>
        </div>
      )}

      <p className="text-[13px] text-muted">
        {post?.meetup_hint
          ? `Meeting spot suggested by ${ownerName}: ${post.meetup_hint}.`
          : `No meeting spot was set. Ask around for ${ownerName}, or agree on a spot when you find each other.`}
      </p>
    </div>
  );
}
