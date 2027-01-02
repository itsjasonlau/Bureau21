import { authOptions } from "@/auth";
import { TopBar } from "@/components/layout/top-bar";
import { QuickPostClient } from "@/components/game/quickpost-client";
import { PageFrame } from "@/components/layout/page-frame";
import { NearbyPlaces } from "@/components/ui/nearby-places";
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
      <PageFrame
        title="QuickPosts"
        description="Write to one pilot in private."
        aside={<NearbyPlaces href="/quickposts" />}
      >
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
      </PageFrame>
    </>
  );
}
