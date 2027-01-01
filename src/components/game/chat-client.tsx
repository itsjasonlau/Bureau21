"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatGameTime } from "@/components/format";
import { PilotAvatar } from "@/components/game/pilot/pilot-art";
import { BlockButton, BlockedPilots } from "@/components/game/player-block";
import { ReportButton } from "@/components/game/report-button";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

const CHAT_WINDOW = 60;
const ACTIVE_POLL_MS = 5_000;
const IDLE_POLL_MS = 15_000;
const IDLE_AFTER_MS = 2 * 60_000;
/** Every Nth poll is a full refetch (about once a minute when active). */
const FULL_RESYNC_EVERY_POLLS = 12;

interface ChatMsg {
  id: string;
  body: string;
  authorId: string;
  authorName: string;
  authorSlug: string | null;
  createdAt: string;
}

interface Props {
  initialMessages: ChatMsg[];
  initialCursor: string | null;
  currentUser: string;
  currentUserId: string;
}

export function ChatClient({ initialMessages, initialCursor, currentUser, currentUserId }: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  // Mirror of atBottom for the poller, so scrolling does not restart the interval.
  const atBottomRef = useRef(true);
  const [unread, setUnread] = useState(0);
  const [menuFor, setMenuFor] = useState<string | null>(null);

  // Track if the user is scrolled to bottom
  function handleScroll() {
    const el = feedRef.current;
    if (!el) return;
    const near = el.scrollHeight - el.scrollTop - el.clientHeight < 40;
    setAtBottom(near);
    if (near) setUnread(0);
  }

  useEffect(() => {
    atBottomRef.current = atBottom;
  }, [atBottom]);

  // Auto-scroll if at bottom
  useEffect(() => {
    // Do not scroll away from an open safety menu.
    if (atBottom && !messages.some((m) => m.id === menuFor)) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
      setUnread(0);
    }
  }, [messages, atBottom, menuFor]);

  // Newest message id the SERVER has examined for us, which may be one hidden
  // by a block. Locally appended sends do not move it, so a message posted by
  // someone else just before ours is not skipped.
  const cursorRef = useRef<string | null>(initialCursor);
  // Pilots blocked on this page. A poll already in flight when the block was
  // made can still carry their messages.
  const blockedRef = useRef<ReadonlySet<string>>(new Set());
  const [justBlocked, setJustBlocked] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const lastInputRef = useRef(Date.now());
  const pollsSinceFullRef = useRef(0);
  // Set after an unblock: the next poll must reload the history.
  const resyncRef = useRef(false);

  const fetchMessages = useCallback(async (signal: AbortSignal) => {
    // Incremental by default; a periodic full fetch re-syncs if the cursor
    // message was ever deleted (an unknown cursor returns nothing).
    const full = resyncRef.current || !cursorRef.current || pollsSinceFullRef.current >= FULL_RESYNC_EVERY_POLLS;
    resyncRef.current = false;
    const url = full ? "/api/game/chat" : `/api/game/chat?after=${encodeURIComponent(cursorRef.current!)}`;
    try {
      const res = await fetch(url, { cache: "no-store", signal });
      if (!res.ok) throw new Error(`chat poll failed: ${res.status}`);
      const data = await res.json();
      if (signal.aborted) return;
      const received: ChatMsg[] = data.messages.map(
        (m: { id: string; body: string; author: { id: string; name: string | null; pilotState: { characterSlug: string } | null }; createdAt: string }) => ({
          id: m.id,
          body: m.body,
          authorId: m.author?.id ?? "",
          authorName: m.author?.name ?? "Unknown",
          authorSlug: m.author?.pilotState?.characterSlug ?? null,
          createdAt: m.createdAt,
        })
      );
      const fetched = received.filter((m) => !blockedRef.current.has(m.authorId));
      pollsSinceFullRef.current = full ? 0 : pollsSinceFullRef.current + 1;
      cursorRef.current = data.cursor ?? null;

      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.id));
        const fresh = fetched.filter((m) => !known.has(m.id));
        if (fresh.length > 0 && !atBottomRef.current) {
          setUnread((u) => u + fresh.length);
        }
        if (full) return fetched;
        if (fresh.length === 0) return prev;
        return [...prev, ...fresh].slice(-CHAT_WINDOW);
      });
      if (data.onlineCount != null) setOnlineCount(data.onlineCount);
    } catch {
      // Aborted on unmount, or a transient failure: the next poll retries.
      if (full) resyncRef.current = true;
    }
  }, []);

  // Poll every 5s while the user is active, every 15s after 2 minutes with no
  // input, and not at all while the tab is hidden (catch up on return).
  // In-flight requests are aborted on unmount.
  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout> | undefined;
    let stopped = false;

    const schedule = () => {
      if (stopped || document.hidden) return;
      const idle = Date.now() - lastInputRef.current > IDLE_AFTER_MS;
      timer = setTimeout(tick, idle ? IDLE_POLL_MS : ACTIVE_POLL_MS);
    };
    const tick = async () => {
      await fetchMessages(controller.signal);
      schedule();
    };
    const onVisibility = () => {
      clearTimeout(timer);
      if (!document.hidden) void tick();
    };
    const onInput = () => {
      const wasIdle = Date.now() - lastInputRef.current > IDLE_AFTER_MS;
      lastInputRef.current = Date.now();
      // Leaving idle: don't make the user wait out a 15s timer.
      if (wasIdle && !document.hidden) {
        clearTimeout(timer);
        void tick();
      }
    };

    const inputEvents = ["keydown", "pointerdown", "wheel", "touchstart"] as const;
    inputEvents.forEach((e) => window.addEventListener(e, onInput, { passive: true }));
    document.addEventListener("visibilitychange", onVisibility);
    schedule();

    return () => {
      stopped = true;
      clearTimeout(timer);
      controller.abort();
      inputEvents.forEach((e) => window.removeEventListener(e, onInput));
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [fetchMessages]);

  useEffect(() => {
    if (menuFor) menuRef.current?.scrollIntoView({ block: "nearest" });
  }, [menuFor]);

  function handleBlocked(authorId: string, authorName: string) {
    blockedRef.current = new Set([...blockedRef.current, authorId]);
    setMessages((prev) => prev.filter((m) => m.authorId !== authorId));
    setMenuFor(null);
    setJustBlocked(authorName);
  }

  function handleUnblocked(authorId: string) {
    blockedRef.current = new Set([...blockedRef.current].filter((id) => id !== authorId));
    setJustBlocked(null);
    resyncRef.current = true;
  }

  async function send() {
    const text = input.trim();
    if (!text || sending) return;
    setSending(true);
    setError(null);

    try {
      const res = await fetch("/api/game/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error ?? "Send failed.");
        return;
      }
      setMessages((prev) => [
        ...prev,
        {
          id: data.message.id,
          body: data.message.body,
          authorId: data.message.author?.id ?? "",
          authorName: currentUser,
          authorSlug: data.message.author?.pilotState?.characterSlug ?? null,
          createdAt: new Date().toISOString(),
        },
      ]);
      setInput("");
      setAtBottom(true);
    } catch {
      setError("Connection error.");
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function scrollToBottom() {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    setAtBottom(true);
    setUnread(0);
  }

  const fmt = formatGameTime;

  return (
    <>
      <Panel as="div" padding="none" className="flex h-[70vh] flex-col overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-edge bg-surface-raised/60 px-3 py-2">
          <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-ink-muted">Station Chat</p>
          {onlineCount != null && (
            <div className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-success shadow-sm shadow-success/50" />
              <span className="text-[11px] font-semibold text-success">{onlineCount} online</span>
            </div>
          )}
        </div>

        {/* Message feed */}
        <div ref={feedRef} onScroll={handleScroll} className="relative flex-1 overflow-y-auto px-3 py-3 space-y-1.5">
          {messages.length === 0 && (
            <p className="py-8 text-center text-[12px] text-ink-muted">
              No messages yet. Start the conversation.
            </p>
          )}
          {messages.map((msg, index) => {
            const isMe = msg.authorId === currentUserId;
            const menuOpen = menuFor === msg.id;
            const startsRun = messages[index - 1]?.authorId !== msg.authorId;
            return (
              <div key={msg.id}>
                <div className={`flex gap-2 ${isMe ? "flex-row-reverse" : ""}`}>
                  {isMe ? null : startsRun ? (
                    <PilotAvatar slug={msg.authorSlug} size={40} className="max-sm:!h-8 max-sm:!w-8" />
                  ) : (
                    <span aria-hidden="true" className="w-8 shrink-0 sm:w-10" />
                  )}
                  <div
                    className={`min-w-0 max-w-[75%] max-sm:max-w-none break-words rounded-control border px-3 py-1.5 text-[13px] text-ink ${
                      isMe
                        ? "border-accent/30 bg-accent/10"
                        : "border-edge bg-surface-sunken"
                    }`}
                  >
                    {!isMe && (
                      <span className="mb-0.5 flex flex-wrap items-baseline gap-x-2">
                        <Link
                          href={`/pilot/${msg.authorId}`}
                          className="min-w-0 text-[12px] [overflow-wrap:anywhere] font-semibold text-accent underline decoration-accent/40 underline-offset-2 hover:decoration-accent"
                        >
                          {msg.authorName}
                        </Link>
                        <span className="text-[11px] tabular-nums text-ink-faint">{fmt(msg.createdAt)}</span>
                      </span>
                    )}
                    <span>{msg.body}</span>
                  </div>
                  {isMe && (
                    <span className="shrink-0 self-end whitespace-nowrap text-[11px] tabular-nums text-ink-faint">{fmt(msg.createdAt)}</span>
                  )}
                  {!isMe && msg.authorId && (
                    <button
                      type="button"
                      aria-label={`Safety options for ${msg.authorName}`}
                      aria-expanded={menuOpen}
                      onClick={() => setMenuFor(menuOpen ? null : msg.id)}
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center self-end rounded-control text-[16px] text-ink-muted transition-colors hover:text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
                    >
                      ⋯
                    </button>
                  )}
                </div>
                {menuOpen && (
                  <div ref={menuRef} className="mt-1 flex flex-wrap items-center gap-2">
                    <BlockButton
                      userId={msg.authorId}
                      name={msg.authorName}
                      onChange={() => handleBlocked(msg.authorId, msg.authorName)}
                    />
                    <ReportButton contentType="chat" contentId={msg.id} name={msg.authorName} />
                  </div>
                )}
              </div>
            );
          })}
          <div ref={bottomRef} />

          {/* Unread badge */}
          {unread > 0 && !atBottom && (
            <button
              onClick={scrollToBottom}
              className="sticky bottom-2 left-1/2 z-10 min-h-[44px] -translate-x-1/2 rounded-chip border border-accent/40 bg-surface-raised px-4 py-1 text-[12px] font-semibold text-accent shadow-lg transition-colors hover:bg-accent/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/60"
            >
              {unread} new message{unread > 1 ? "s" : ""} ↓
            </button>
          )}
        </div>

        {/* Input */}
        <div className="border-t border-edge bg-surface-raised/40 p-3">
          {error && (
            <p className="mb-1.5 text-[12px] text-danger">{error}</p>
          )}
          <div className="flex gap-2">
            <input aria-label="Chat message"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Type a message... (Enter to send)"
              maxLength={500}
              className="min-h-[44px] min-w-0 flex-1 rounded-control border border-edge bg-surface-sunken px-3 py-2 text-base text-ink placeholder:text-ink-faint focus:border-accent/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/60 sm:text-[13px]"
            />
            <ActionButton
              variant="primary"
              onClick={send}
              disabled={!input.trim() || sending}
            >
              {sending ? "..." : "Send"}
            </ActionButton>
          </div>
          <p className="mt-1.5 text-[11px] text-ink-faint">Auto-refreshes every 5s (15s when idle) · 3s cooldown between messages</p>
        </div>
      </Panel>
      <BlockedPilots key={justBlocked} justBlocked={justBlocked} onUnblocked={handleUnblocked} />
    </>
  );
}
