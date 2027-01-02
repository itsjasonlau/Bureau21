"use client";

import type { ReactNode, RefObject } from "react";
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
  startsRun: boolean;
  isMine: boolean;
  isMenuOpen: boolean;
  /** Set on the open menu, so the feed can scroll to it. */
  menuRef: RefObject<HTMLDivElement>;
  onMenu: () => void;
  onBlocked: () => void;
}

/** One game day. Its date stays at the top of the chat while its messages are in view. */
export function ChatDay({ date, children }: { date: string; children: ReactNode }) {
  return (
    <section className="mt-2 first:mt-0">
      <p className="sticky -top-3 z-10 -mx-3 -mb-2 bg-surface py-1.5 text-center text-[14px] text-ink-muted sm:-mx-4">{formatGameShortDate(date)}</p>
      {children}
    </section>
  );
}

export function ChatMessage({ message, startsRun, isMine, isMenuOpen, menuRef, onMenu, onBlocked }: ChatMessageProps) {
  return (
    <div className={startsRun ? "mt-3" : "mt-1"}>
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
            <div className="flex items-center justify-between gap-3">
              <p className="text-[14px] tabular-nums text-ink-muted">{formatGameTime(message.createdAt)}</p>
              {message.authorId ? (
                <button
                  type="button"
                  aria-label={`Safety options for ${message.authorName}`}
                  aria-expanded={isMenuOpen}
                  onClick={onMenu}
                  className="-my-2.5 -mr-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-control text-[18px] text-ink-muted transition-colors hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-accent"
                >
                  ⋯
                </button>
              ) : null}
            </div>
          </div>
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
        <p className="mt-0.5 text-right text-[14px] tabular-nums">{formatGameTime(message.createdAt)}</p>
      </div>
    </div>
  );
}
