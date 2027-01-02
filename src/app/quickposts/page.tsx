import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { QuickPostClient } from "@/components/game/quickpost-client";
import { PageHeader } from "@/components/ui/page-header";
import { loadQuickPosts } from "@/lib/quickposts";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export default async function QuickPostsPage() {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");

  const { received, sent } = await loadQuickPosts(session.user.id);

  return (
    <>
      <TopBar session={session} />
      <main className="min-h-screen px-3 py-4">
        <div className="mx-auto max-w-4xl space-y-4">
          <PageHeader title="QuickPosts" description="Write to one pilot in private." trail={[{ label: "Bridge", href: "/lobby" }]} />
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
