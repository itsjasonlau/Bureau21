"use client";

import type { RefObject } from "react";
import Link from "next/link";
import { formatGameShortDate, formatGameTime } from "@/components/format";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { BlockButton } from "@/components/game/player-block";
import { ReportButton } from "@/components/game/report-button";

export interface ChatMsg {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  authorSlug: string | null;
  createdAt: string;
}

interface ChatMessageProps {
  message: ChatMsg;
  startsDay: boolean;
  startsRun: boolean;
  isMine: boolean;
  isMenuOpen: boolean;
  /** Set on the open menu, so the feed can scroll to it. */
  menuRef: RefObject<HTMLDivElement>;
  onMenu: () => void;
  onBlocked: () => void;
}

export function ChatMessage({ message, startsDay, startsRun, isMine, isMenuOpen, menuRef, onMenu, onBlocked }: ChatMessageProps) {
  return (
    <div className={startsRun ? "mt-3 first:mt-0" : "mt-1"}>
      {startsDay ? <p className="pb-3 pt-1 text-center text-[13px] text-ink-muted">{formatGameShortDate(message.createdAt)}</p> : null}
      {isMine ? <OwnBubble message={message} /> : (
        <div className="flex gap-2">
          {startsRun ? <PilotAvatar slug={message.authorSlug} size={36} decorative /> : <span aria-hidden="true" className="w-9 shrink-0" />}
          <div className="min-w-0 max-w-[min(65ch,100%)] rounded-panel border border-edge bg-surface-raised px-3 py-2">
            {startsRun ? (
              <Link href={`/pilot/${message.authorId}`} className="block text-[14px] font-semibold text-accent underline-offset-4 [overflow-wrap:anywhere] hover:underline">
                {message.authorName}
              </Link>
            ) : null}
            <p className="text-[16px] leading-snug text-ink [overflow-wrap:anywhere]">{message.body}</p>
            <p className="mt-0.5 text-[12px] tabular-nums text-ink-muted">{formatGameTime(message.createdAt)}</p>
          </div>
          {message.authorId ? (
            <button
              type="button"
              aria-label={`Safety options for ${message.authorName}`}
              aria-expanded={isMenuOpen}
              onClick={onMenu}
              className="inline-flex h-11 w-11 shrink-0 items-center justify-center self-end rounded-control text-[18px] text-ink-muted transition-colors hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
            >
              ⋯
            </button>
          ) : null}
        </div>
      )}
      {isMenuOpen ? (
        <div ref={menuRef} className="ml-11 mt-2 flex flex-wrap items-center gap-2">
          <BlockButton userId={message.authorId} name={message.authorName} onChange={onBlocked} />
          <ReportButton contentType="chat" contentId={message.id} name={message.authorName} />
        </div>
      ) : null}
    </div>
  );
}

function OwnBubble({ message }: { message: ChatMsg }) {
  return (
    <div className="flex justify-end pl-12">
      <div className="min-w-0 max-w-[65ch] rounded-panel bg-accent px-3 py-2 text-accent-ink">
        <span className="sr-only">You: </span>
        <p className="text-[16px] leading-snug [overflow-wrap:anywhere]">{message.body}</p>
        <p className="mt-0.5 text-right text-[12px] tabular-nums">{formatGameTime(message.createdAt)}</p>
      </div>
    </div>
  );
}
