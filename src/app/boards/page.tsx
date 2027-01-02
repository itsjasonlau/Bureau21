import { authOptions } from "@/auth";
import { BOARD_SECTIONS, type Board } from "@/components/game/comms/board-list";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { Panel } from "@/components/ui/panel";
import { Paper } from "@/components/ui/paper";
import { getBlockedUserIds, visibleAuthors } from "@/lib/comms-block";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function BoardsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const blocked = await getBlockedUserIds(session.user.id);
  const counts = await prisma.boardPost.groupBy({
    by: ["category"],
    where: visibleAuthors(blocked),
    _count: { id: true },
  });
  const postsIn = new Map(counts.map((row) => [row.category, row._count.id]));

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-6xl space-y-4">
          <PageHeader title="Boards" description="Pick a board to read it or post on it." trail={[{ label: "Bridge", href: "/lobby" }]} />
          <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
            <div className="space-y-4">
              {BOARD_SECTIONS.map((section) => (
                <Panel key={section.title} padding="none">
                  <h2 className="px-4 pb-2 pt-4 text-[18px] font-semibold text-ink">{section.title}</h2>
                  <ul className="divide-y divide-edge">
                    {section.boards.map((board) => <BoardRow key={board.slug} board={board} posts={postsIn.get(board.slug) ?? 0} />)}
                  </ul>
                </Panel>
              ))}
            </div>
            <Paper form="Notice 21" subject="Pinned" className="lg:sticky lg:top-20">
              <h2 className="text-[18px] font-semibold">Before you post</h2>
              <ul className="mt-3 space-y-3 text-[15px] leading-relaxed">
                <li>Every player can read the boards. Do not share your real name, address or password.</li>
                <li>Seen something wrong? Open the post and press Report. Our admins will look at it.</li>
                <li>Press Block to hide a pilot&apos;s posts and messages. They are not told.</li>
              </ul>
            </Paper>
          </div>
        </div>
      </main>
    </>
  );
}

function BoardRow({ board, posts }: { board: Board; posts: number }) {
  return (
    <li>
      <Link
        href={`/boards/${board.slug}`}
        className="group flex min-h-[64px] items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-surface-raised focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
      >
        <span className="min-w-0">
          <span className="block text-[16px] font-semibold text-ink group-hover:text-accent">{board.name}</span>
          <span className="block text-[14px] text-ink-muted">{board.about}</span>
        </span>
        <span className={`shrink-0 text-[14px] tabular-nums ${posts > 0 ? "font-semibold text-ink" : "text-ink-faint"}`}>
          {posts === 0 ? "No posts" : `${posts.toLocaleString("en-US")} ${posts === 1 ? "post" : "posts"}`}
        </span>
      </Link>
    </li>
  );
}
