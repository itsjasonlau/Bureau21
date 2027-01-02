"use client";

import { useState } from "react";
import Link from "next/link";
import { formatGameDateTime } from "@/components/format";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { BlockButton } from "@/components/game/player-block";
import { ReportButton } from "@/components/game/report-button";
import { ActionButton } from "@/components/ui/action-button";

export interface BoardPost {
  id: string;
  title: string;
  body: string;
  category: string;
  karma: number;
  authorId: string;
  authorName: string;
  authorSlug: string | null;
  createdAt: string;
}

interface BoardTopicProps {
  post: BoardPost;
  isOpen: boolean;
  isMine: boolean;
  onToggle: () => void;
  /** Resolves to what went wrong, or null when the vote counted. */
  onVote: (direction: 1 | -1) => Promise<string | null>;
  onBlocked: () => void;
}

/** One post: who wrote it and when, with the message behind the title. */
export function BoardTopic({ post, isOpen, isMine, onToggle, onVote, onBlocked }: BoardTopicProps) {
  const bodyId = `post-${post.id}`;
  return (
    <article>
      <div className="relative flex items-start gap-3 px-4 py-3 transition-colors hover:bg-surface-raised">
        <PilotAvatar slug={post.authorSlug} size={44} decorative />
        <div className="min-w-0 flex-1">
          <h2 className="text-[16px] font-semibold leading-snug text-ink">
            {/* The button covers the whole row; the pilot link sits above it. */}
            <button
              type="button"
              onClick={onToggle}
              aria-expanded={isOpen}
              aria-controls={isOpen ? bodyId : undefined}
              className="text-left [overflow-wrap:anywhere] after:absolute after:inset-0 after:content-[''] focus-visible:outline-none focus-visible:after:outline focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-accent"
            >
              {post.title}
            </button>
          </h2>
          <p className="text-[14px] text-ink-muted">
            <Link href={`/pilot/${post.authorId}`} className="relative z-10 inline-flex min-h-[28px] items-center text-accent underline-offset-4 [overflow-wrap:anywhere] hover:underline">
              {post.authorName}
            </Link>
            <span className="ml-2 whitespace-nowrap">{formatGameDateTime(post.createdAt)}</span>
          </p>
        </div>
        <span aria-hidden="true" className="shrink-0 pt-0.5 text-[14px] text-ink-muted">{isOpen ? "Close" : "Read"}</span>
      </div>
      {isOpen ? (
        <div id={bodyId} className="px-4 pb-4 sm:pl-[4.5rem]">
          <p className="max-w-[65ch] whitespace-pre-wrap text-[16px] leading-relaxed text-ink [overflow-wrap:anywhere]">{post.body}</p>
          <Votes karma={post.karma} title={post.title} onVote={onVote} />
          {isMine ? null : (
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <BlockButton userId={post.authorId} name={post.authorName} onChange={onBlocked} />
              <ReportButton contentType="board" contentId={post.id} name={post.authorName} />
            </div>
          )}
        </div>
      ) : null}
    </article>
  );
}

function Votes({ karma, title, onVote }: { karma: number; title: string; onVote: BoardTopicProps["onVote"] }) {
  const [error, setError] = useState<string | null>(null);
  const vote = async (direction: 1 | -1) => {
    setError(null);
    setError(await onVote(direction));
  };
  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <ActionButton size="sm" onClick={() => vote(1)} aria-label={`Vote up: ${title}`}>Vote up</ActionButton>
      <ActionButton size="sm" onClick={() => vote(-1)} aria-label={`Vote down: ${title}`}>Vote down</ActionButton>
      <p role="status" className="ml-1 text-[14px] tabular-nums text-ink-muted">Score <strong className="text-ink">{karma}</strong></p>
      {error ? <p role="alert" className="basis-full text-[14px] text-danger">{error}</p> : null}
    </div>
  );
}
