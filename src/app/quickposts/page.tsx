import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { QuickPostClient } from "@/components/game/quickpost-client";
import { loadQuickPosts } from "@/lib/quickposts";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";
import { PixelBanner } from "@/components/layout/pixel-banner";

export default async function QuickPostsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const { received, sent, unread } = await loadQuickPosts(session.user.id);

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen bg-black px-3 py-4">
        <div className="mx-auto max-w-3xl space-y-3">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 rounded-md border border-slate-800 bg-[#0a0d11] px-4 py-2.5">
            <Link href="/lobby" className="text-[11px] text-slate-500 hover:text-cyan-300">← Bridge</Link>
            <span className="text-slate-700">/</span>
            <span className="text-[11px] text-cyan-400">QuickPosts</span>
          </div>

          {/* Header */}
          <PixelBanner scene="chat" title="Quick Posts" subtitle="Private operator messages. 500 characters max.">
            {unread > 0 && (
              <span className="rounded border border-amber-700/50 bg-amber-900/20 px-2 py-1 text-[10px] text-amber-300">
                {unread} unread
              </span>
            )}
          </PixelBanner>

          <QuickPostClient
            initialReceived={received.map((p) => ({
              id: p.id,
              body: p.body,
              read: p.read,
              createdAt: p.createdAt.toISOString(),
              from: p.from,
            }))}
            initialSent={sent.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))}
          />
        </div>
      </main>
    </>
  );
}

