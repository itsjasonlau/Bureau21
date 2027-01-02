"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { ChatComposer } from "@/components/game/comms/chat-composer";
import { groupByDay } from "@/components/game/comms/chat-layout";
import { ChatDay, ChatMessage, type ChatMsg } from "@/components/game/comms/chat-message";
import styles from "@/components/game/comms/chat.module.css";
import { BlockedPilots } from "@/components/game/player-block";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";

const CHAT_WINDOW = 60;
const ACTIVE_POLL_MS = 5_000;
const IDLE_POLL_MS = 15_000;
const IDLE_AFTER_MS = 2 * 60_000;
/** Every Nth poll is a full refetch (about once a minute when active). */
const FULL_RESYNC_EVERY_POLLS = 12;

interface Props {
  initialMessages: ChatMsg[];
  initialCursor: string | null;
  currentUser: string;
  currentUserId: string;
}

export function ChatClient({ initialMessages, initialCursor, currentUser, currentUserId }: Props) {
  const [messages, setMessages] = useState<ChatMsg[]>(initialMessages);
  const [onlineCount, setOnlineCount] = useState<number | null>(null);
  const feedRef = useRef<HTMLDivElement>(null);
  const [atBottom, setAtBottom] = useState(true);
  // Mirror of atBottom for the poller, so scrolling does not restart the interval.
  const atBottomRef = useRef(true);
  /** Every message already shown, so the "new messages" count never counts one twice. */
  const seenRef = useRef(new Set(initialMessages.map((m) => m.id)));
  const [unread, setUnread] = useState(0);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [isSafetyOpen, setIsSafetyOpen] = useState(false);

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

  // Keep the newest message in view while the reader is at the bottom.
  useEffect(() => {
    // Do not scroll away from an open safety menu.
    if (atBottom && !messages.some((m) => m.id === menuFor)) {
      feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
      setUnread(0);
    }
  }, [messages, atBottom, menuFor]);

  // Opening the safety notes or the phone keyboard makes the feed shorter.
  useEffect(() => {
    const feed = feedRef.current;
    if (!feed) return;
    const observer = new ResizeObserver(() => {
      if (atBottomRef.current) feed.scrollTo({ top: feed.scrollHeight });
    });
    observer.observe(feed);
    return () => observer.disconnect();
  }, []);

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

      const unseen = fetched.filter((m) => !seenRef.current.has(m.id));
      unseen.forEach((m) => seenRef.current.add(m.id));
      if (unseen.length > 0 && !atBottomRef.current) setUnread((u) => u + unseen.length);

      setMessages((prev) => {
        const known = new Set(prev.map((m) => m.id));
        const fresh = fetched.filter((m) => !known.has(m.id));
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
    setIsSafetyOpen(true); // where the block is confirmed and can be undone
  }

  function handleUnblocked(authorId: string) {
    blockedRef.current = new Set([...blockedRef.current].filter((id) => id !== authorId));
    setJustBlocked(null);
    resyncRef.current = true;
  }

  /** Resolves to what went wrong, or null when the message is up. */
  async function send(text: string): Promise<string | null> {
    try {
      const res = await fetch("/api/game/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: text }),
      });
      const data = await res.json();
      if (!res.ok) return data.error ?? "Your message was not sent.";
      const sent: ChatMsg = {
        id: data.message.id,
        body: data.message.body,
        authorId: data.message.author?.id ?? "",
        authorName: currentUser,
        authorSlug: data.message.author?.pilotState?.characterSlug ?? null,
        createdAt: new Date().toISOString(),
      };
      seenRef.current.add(sent.id);
      setMessages((prev) => [...prev, sent]);
      setAtBottom(true);
      return null;
    } catch {
      return "Connection error. Try again.";
    }
  }

  function scrollToBottom() {
    feedRef.current?.scrollTo({ top: feedRef.current.scrollHeight });
    setAtBottom(true);
    setUnread(0);
  }

  return (
    <div className={styles.room}>
      <Panel padding="none" aria-label="Messages" className={styles.chat}>
        <div className="flex min-h-[52px] items-center justify-between gap-3 border-b border-edge px-4 lg:min-h-[44px]">
          <p className="text-[14px] text-ink-muted">{!onlineCount ? "Newest at the bottom" : `${onlineCount} ${onlineCount === 1 ? "pilot" : "pilots"} active now`}</p>
          <ActionButton size="sm" className="lg:hidden" onClick={() => setIsSafetyOpen(!isSafetyOpen)} aria-expanded={isSafetyOpen} aria-controls="chat-safety">
            {isSafetyOpen ? "Close" : "Stay safe"}
          </ActionButton>
        </div>

        <div ref={feedRef} onScroll={handleScroll} tabIndex={0} role="region" aria-label="Chat messages" className={`${styles.feed} px-3 py-3 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent sm:px-4`}>
          {messages.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center text-center">
              <p className="text-[18px] font-semibold text-ink">It is quiet in here.</p>
              <p className="mt-1 text-[15px] text-ink-muted">Say hello to get it started.</p>
            </div>
          ) : (
            <div className="flex min-h-full flex-col justify-end">
              {groupByDay(messages).map((rows) => (
                <ChatDay key={rows[0].message.id} date={rows[0].message.createdAt}>
                  {rows.map(({ message, startsRun }) => (
                    <ChatMessage
                      key={message.id}
                      message={message}
                      startsRun={startsRun}
                      isMine={message.authorId === currentUserId}
                      isMenuOpen={menuFor === message.id}
                      menuRef={menuRef}
                      onMenu={() => setMenuFor(menuFor === message.id ? null : message.id)}
                      onBlocked={() => handleBlocked(message.authorId, message.authorName)}
                    />
                  ))}
                </ChatDay>
              ))}
            </div>
          )}
          {unread > 0 && !atBottom ? (
            <div className="sticky bottom-0 flex justify-center">
              <ActionButton size="sm" className="!border-accent !bg-surface-raised !text-accent" onClick={scrollToBottom}>{unread} new {unread === 1 ? "message" : "messages"}</ActionButton>
            </div>
          ) : null}
        </div>

        <ChatComposer onSend={send} />
      </Panel>

      <aside id="chat-safety" aria-label="Staying safe" className={`${styles.safety} space-y-3`} data-open={isSafetyOpen}>
        <Panel as="div">
          <h2 className="text-[16px] font-semibold text-ink">Stay safe</h2>
          <ul className="mt-2 space-y-2 text-[14px] leading-relaxed text-ink-muted">
            <li>Do not share your real name, address or password.</li>
            <li>Press the three dots beside a message to report it or block the pilot.</li>
          </ul>
        </Panel>
        <BlockedPilots key={justBlocked} justBlocked={justBlocked} onUnblocked={handleUnblocked} />
      </aside>
    </div>
  );
}
