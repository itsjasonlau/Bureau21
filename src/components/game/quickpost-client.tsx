"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { QuickPostForm } from "@/components/game/comms/quickpost-form";
import { PostList, ReceivedItem, SubmittedItem, type ReceivedPost, type SubmittedPost } from "@/components/game/comms/quickpost-list";
import { BlockedPilots } from "@/components/game/player-block";
import { ActionButton } from "@/components/ui/action-button";
import { cx } from "@/components/ui/cx";
import { Paper } from "@/components/ui/paper";

type Tab = "inbox" | "sent" | "compose";

const TAB_CLASS = "min-h-[44px] border-b-2 px-4 text-[15px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent";

interface Props {
  initialReceived: ReceivedPost[];
  initialSent: SubmittedPost[];
}

export function QuickPostClient({ initialReceived, initialSent }: Props) {
  const router = useRouter();
  const [received, setReceived] = useState<ReceivedPost[]>(initialReceived);
  const [sent, setSent] = useState<SubmittedPost[]>(initialSent);
  const [tab, setTab] = useState<Tab>("inbox");
  const [replyTo, setReplyTo] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [justBlocked, setJustBlocked] = useState<string | null>(null);
  const unread = received.filter((p) => !p.read).length;

  // Opening the inbox marks everything in it as read.
  async function markAllRead() {
    if (unread === 0) return;
    try {
      const res = await fetch("/api/game/quickpost", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      if (res.ok) setReceived((prev) => prev.map((p) => ({ ...p, read: true })));
    } catch (err) {
      console.warn("[quickposts] could not mark the inbox read, they stay new", err);
    }
  }

  function open(next: Tab, to = "") {
    setTab(next);
    setReplyTo(to);
    setNotice(null);
    setError(null);
    if (next === "inbox") void markAllRead();
  }

  function handleBlocked(from: ReceivedPost["from"]) {
    setReceived((prev) => prev.filter((p) => p.from.id !== from.id));
    setJustBlocked(from.name ?? "this pilot");
    router.refresh();
  }

  /** Bring an unblocked pilot's posts back. */
  async function reloadInbox() {
    setJustBlocked(null);
    setError(null);
    try {
      const res = await fetch("/api/game/quickpost", { cache: "no-store" });
      if (!res.ok) throw new Error(`inbox reload failed: ${res.status}`);
      const data = (await res.json()) as { received: ReceivedPost[] };
      setReceived(data.received);
      router.refresh();
    } catch {
      setError("Unblocked. Reload the page to see their posts.");
    }
  }

  function handleSubmitted(post: SubmittedPost, message: string) {
    setSent((prev) => [post, ...prev]);
    open("sent");
    setNotice(message);
  }

  const write = <ActionButton variant="primary" onClick={() => open("compose")}>Write a post</ActionButton>;
  const tabs: readonly { id: Tab; label: string }[] = [
    { id: "inbox", label: unread > 0 ? `Inbox, ${unread} new` : "Inbox" },
    { id: "sent", label: "Submitted" },
    { id: "compose", label: "Write" },
  ];

  return (
    <div className="space-y-4">
      <div role="group" aria-label="QuickPosts" className="flex border-b border-edge">
        {tabs.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => open(id)} className={cx(TAB_CLASS, tab === id ? "border-accent text-ink" : "border-transparent text-ink-muted hover:text-ink")}>
            {label}
          </button>
        ))}
      </div>

      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}
      {notice ? <p role="status" className="text-[14px] text-success">{notice}</p> : null}

      {tab === "inbox" ? (
        <>
          {received.length === 0 ? <Empty title="Your inbox is empty." text="Posts other pilots write to you land here.">{write}</Empty> : (
            <PostList>
              {received.map((p) => <ReceivedItem key={p.id} post={p} onReply={() => open("compose", p.from.name ?? "")} onBlocked={() => handleBlocked(p.from)} />)}
            </PostList>
          )}
          <BlockedPilots key={justBlocked} justBlocked={justBlocked} onUnblocked={() => void reloadInbox()} />
        </>
      ) : null}

      {tab === "sent" ? (
        sent.length === 0 ? <Empty title="You have not written to anyone yet." text="Your own posts are listed here.">{write}</Empty> : (
          <PostList>{sent.map((p) => <SubmittedItem key={p.id} post={p} />)}</PostList>
        )
      ) : null}

      {tab === "compose" ? <QuickPostForm to={replyTo} onSubmitted={handleSubmitted} /> : null}
    </div>
  );
}

function Empty({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <Paper form="Notice 23" subject="No mail">
      <p className="text-[18px] font-semibold">{title}</p>
      <p className="mb-4 mt-1 text-[15px]">{text}</p>
      {children}
    </Paper>
  );
}
