"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { BoardForm } from "@/components/game/comms/board-form";
import { BoardTopic, type BoardPost } from "@/components/game/comms/board-topic";
import { BlockedPilots } from "@/components/game/player-block";
import { ActionButton } from "@/components/ui/action-button";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { focusSoon } from "@/components/focus-soon";

interface Props {
  initialPosts: BoardPost[];
  currentUser: string;
  currentUserId: string;
  boardCategory: string;
  /** Posts on this board, which can be more than the newest ones loaded. */
  total: number;
  canPost: boolean;
}

type LoadedPost = Omit<BoardPost, "authorName" | "authorSlug"> & {
  author: { name: string | null; pilotState: { characterSlug: string } | null };
};

const CONNECTION_ERROR = "Connection error. Try again.";

export function BoardsClient({ initialPosts, currentUser, currentUserId, boardCategory, total, canPost }: Props) {
  const router = useRouter(); // refresh() updates the total
  const [posts, setPosts] = useState<BoardPost[]>(initialPosts);
  const [isWriting, setIsWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [justBlocked, setJustBlocked] = useState<string | null>(null);

  function handleBlocked(post: BoardPost) {
    setPosts((prev) => prev.filter((p) => p.authorId !== post.authorId));
    setJustBlocked(post.authorName);
    router.refresh();
  }

  /** Bring an unblocked pilot's posts back. */
  async function reload() {
    setJustBlocked(null);
    setError(null);
    try {
      const res = await fetch(`/api/game/boards?category=${encodeURIComponent(boardCategory)}`, { cache: "no-store" });
      if (!res.ok) throw new Error(`boards reload failed: ${res.status}`);
      const data = (await res.json()) as { posts: LoadedPost[] };
      setPosts(data.posts.map((p) => ({
        ...p,
        authorName: p.author.name ?? "Unknown Pilot",
        authorSlug: p.author.pilotState?.characterSlug ?? null,
      })));
      router.refresh();
    } catch {
      setError("Unblocked. Reload the page to see their posts.");
    }
  }

  async function vote(postId: string, direction: 1 | -1): Promise<string | null> {
    try {
      const res = await fetch("/api/game/boards", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ postId, direction }),
      });
      const data = await res.json();
      if (!res.ok) return data.error ?? "Your vote was not counted.";
      setPosts((prev) => prev.map((p) => (p.id === postId ? { ...p, karma: data.karma } : p)));
      return null;
    } catch {
      return CONNECTION_ERROR;
    }
  }

  async function submit(title: string, body: string): Promise<string | null> {
    try {
      const res = await fetch("/api/game/boards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, body, category: boardCategory }),
      });
      const data = await res.json();
      if (!res.ok) return data.error ?? "Your post did not go up.";
      const post: BoardPost = {
        id: data.post.id,
        title: data.post.title,
        body: data.post.body,
        category: data.post.category,
        karma: 0,
        authorId: data.post.author?.id ?? "",
        authorName: currentUser,
        authorSlug: data.post.author?.pilotState?.characterSlug ?? null,
        createdAt: new Date().toISOString(),
      };
      setPosts((prev) => [post, ...prev]);
      setOpenId(post.id);
      setIsWriting(false);
      router.refresh();
      return null;
    } catch {
      return CONNECTION_ERROR;
    }
  }

  function cancelWriting() {
    setIsWriting(false);
    focusSoon("write-post");
  }

  const write = canPost ? <ActionButton id="write-post" variant="primary" onClick={() => setIsWriting(true)}>Write a post</ActionButton> : null;

  return (
    <div className="space-y-4">
      {isWriting ? <BoardForm onSubmit={submit} onCancel={cancelWriting} /> : null}
      {error ? <p role="alert" className="text-[14px] text-danger">{error}</p> : null}

      {posts.length > 0 ? (
        <Panel padding="none">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-edge px-4 py-3">
            <p className="text-[14px] text-ink-muted">{total > posts.length ? `Newest ${posts.length} of ${total.toLocaleString("en-US")} posts` : "Newest first"}</p>
            {isWriting ? null : write}
          </div>
          <ul className="divide-y divide-edge">
            {posts.map((post) => (
              <li key={post.id}>
                <BoardTopic
                  post={post}
                  isOpen={openId === post.id}
                  isMine={post.authorId === currentUserId}
                  onToggle={() => setOpenId(openId === post.id ? null : post.id)}
                  onVote={(direction) => vote(post.id, direction)}
                  onBlocked={() => handleBlocked(post)}
                />
              </li>
            ))}
          </ul>
        </Panel>
      ) : isWriting ? null : (
        <Paper form="Notice 22" subject="Empty board">
          <p className="text-[18px] font-semibold">Nobody has posted here yet.</p>
          <p className="mb-4 mt-1 text-[15px]">{canPost ? "Yours would be the first." : "The game team posts news here."}</p>
          {write}
        </Paper>
      )}

      <BlockedPilots key={justBlocked} justBlocked={justBlocked} onUnblocked={() => void reload()} />
    </div>
  );
}
