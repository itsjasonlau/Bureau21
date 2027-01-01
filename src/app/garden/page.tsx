import { authOptions } from "@/auth";
import { GardenGame } from "@/components/game/garden/garden-game";
import type { Metadata } from "next";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Garden | Bureau 21" };

export default async function GardenPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const { preview } = await searchParams;
  return <GardenGame isDecorPreview={preview === "decorate"} />;
}
