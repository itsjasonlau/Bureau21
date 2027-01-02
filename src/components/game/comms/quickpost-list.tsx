"use client";

import type { ReactNode } from "react";
import { formatGameDateTime } from "@/components/format";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { BlockButton } from "@/components/game/player-block";
import { ReportButton } from "@/components/game/report-button";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

interface PostPilot {
  id: string;
  name: string | null;
  pilotState: { characterSlug: string } | null;
}

export interface ReceivedPost {
  id: string;
  body: string;
  read: boolean;
  createdAt: string;
  from: PostPilot;
}

export interface SubmittedPost {
  id: string;
  body: string;
  createdAt: string;
  to: PostPilot;
}

export function PostList({ children }: { children: ReactNode }) {
  return <Panel padding="none"><ul className="divide-y divide-edge">{children}</ul></Panel>;
}

interface ReceivedItemProps {
  post: ReceivedPost;
  onReply: () => void;
  onBlocked: () => void;
}

export function ReceivedItem({ post, onReply, onBlocked }: ReceivedItemProps) {
  const name = post.from.name ?? "this pilot";
  return (
    <PostItem pilot={post.from} label={post.from.name ?? "Unknown"} isNew={!post.read} createdAt={post.createdAt} body={post.body}>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {post.from.name ? <ActionButton size="sm" onClick={onReply} aria-label={`Reply to ${name}`}>Reply</ActionButton> : null}
        <BlockButton userId={post.from.id} name={name} onChange={onBlocked} />
        <ReportButton contentType="quickpost" contentId={post.id} name={name} />
      </div>
    </PostItem>
  );
}

export function SubmittedItem({ post }: { post: SubmittedPost }) {
  return <PostItem pilot={post.to} label={`To ${post.to.name ?? "Unknown"}`} createdAt={post.createdAt} body={post.body} />;
}

interface PostItemProps {
  pilot: PostPilot;
  label: string;
  createdAt: string;
  body: string;
  isNew?: boolean;
  children?: ReactNode;
}

function PostItem({ pilot, label, createdAt, body, isNew = false, children }: PostItemProps) {
  return (
    <li className="flex gap-3 p-4">
      <PilotAvatar slug={pilot.pilotState?.characterSlug} size={44} decorative />
      <div className="min-w-0 flex-1">
        <p className="text-[16px] font-semibold text-ink [overflow-wrap:anywhere]">
          {label}
          {isNew ? <span className="ml-2 rounded-chip bg-accent px-1.5 py-0.5 text-[13px] text-accent-ink">New</span> : null}
        </p>
        <p className="text-[14px] text-ink-muted">{formatGameDateTime(createdAt)}</p>
        <p className="mt-2 max-w-[65ch] whitespace-pre-wrap text-[16px] leading-relaxed text-ink [overflow-wrap:anywhere]">{body}</p>
        {children}
      </div>
    </li>
  );
}
