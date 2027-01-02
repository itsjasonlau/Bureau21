import { authOptions } from "@/auth";
import { BoardsClient } from "@/components/game/boards-client";
import { findBoard } from "@/components/game/comms/board-list";
import { TopBar } from "@/components/layout/top-bar";
import { PageHeader } from "@/components/ui/page-header";
import { ADMIN_ROLE } from "@/lib/access";
import { getBlockedUserIds, visibleAuthors } from "@/lib/comms-block";
import { prisma } from "@/lib/prisma";
import { getServerSession } from "next-auth";
import { notFound, redirect } from "next/navigation";

export default async function BoardCategoryPage({ params }: { params: Promise<{ category: string }> }) {
  const { category } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const board = findBoard(category);
  if (!board) notFound();

  const blocked = await getBlockedUserIds(session.user.id);
  const where = { category, ...visibleAuthors(blocked) };
  const [posts, postCount] = await Promise.all([
    prisma.boardPost.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { author: { select: { id: true, name: true, pilotState: { select: { characterSlug: true } } } } },
    }),
    prisma.boardPost.count({ where }),
  ]);

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title={board.name} description={`${board.about}.`} trail={[{ label: "Bridge", href: "/lobby" }, { label: "Boards", href: "/boards" }]} />
          <BoardsClient
            initialPosts={posts.map((p) => ({
              id: p.id,
              title: p.title,
              body: p.body,
              category: p.category,
              karma: p.karma,
              authorId: p.author.id,
              authorName: p.author.name ?? "Unknown Pilot",
              authorSlug: p.author.pilotState?.characterSlug ?? null,
              createdAt: p.createdAt.toISOString(),
            }))}
            currentUser={session.user.name ?? "Pilot"}
            currentUserId={session.user.id}
            boardCategory={category}
            total={postCount}
            canPost={category !== "announcements" || session.user.role === ADMIN_ROLE}
          />
        </div>
      </main>
    </>
  );
}
