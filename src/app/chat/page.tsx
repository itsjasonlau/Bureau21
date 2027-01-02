import { authOptions } from "@/auth";
import { ChatClient } from "@/components/game/chat-client";
import styles from "@/components/game/comms/chat.module.css";
import { PAGE_EDGE, PAGE_WIDTH } from "@/components/layout/page-frame";
import { TopBar } from "@/components/layout/top-bar";
import { cx } from "@/components/ui/cx";
import { PageHeader } from "@/components/ui/page-header";
import { loadChatFeed } from "@/lib/chat-feed";
import { NAV_LABELS } from "@/lib/navigation";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function ChatPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const { messages, cursor } = await loadChatFeed(session.user.id, null);

  return (
    <>
      <TopBar session={session} />
      <main className={cx(styles.page, PAGE_EDGE, "pb-3 pt-2 sm:py-4")}>
        <div className={cx(styles.column, PAGE_WIDTH)}>
          <PageHeader title={NAV_LABELS.chat} description="Talk with every pilot on the station." trail={[{ label: "Bridge", href: "/lobby" }]} />
          <ChatClient
            initialMessages={messages.map((m) => ({
              id: m.id,
              body: m.body,
              authorId: m.author.id,
              authorName: m.author.name ?? "Unknown",
              authorSlug: m.author.pilotState?.characterSlug ?? null,
              createdAt: m.createdAt.toISOString(),
            }))}
            initialCursor={cursor}
            currentUser={session.user.name ?? "Pilot"}
            currentUserId={session.user.id}
          />
        </div>
      </main>
    </>
  );
}
