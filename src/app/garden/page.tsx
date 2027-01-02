import { authOptions } from "@/auth";
import { GardenGame } from "@/components/game/garden/garden-game";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { defaultStarterCharacter } from "@/lib/starter-characters";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Garden | Bureau 21" };

export default async function GardenPage({ searchParams }: { searchParams: Promise<{ preview?: string }> }) {
  const session = await getServerSession(authOptions);
  if (!session?.user) redirect("/");
  const pilot = await prisma.pilotState.findUnique({ where: { userId: session.user.id }, select: { characterSlug: true, inventory: { where: { equipped: true }, select: { name: true, type: true, equipped: true } } } });
  const { preview } = await searchParams;
  return <GardenGame pilot={pilot?.characterSlug ?? defaultStarterCharacter} worn={pilot?.inventory ?? []} isDecorPreview={preview === "decorate"} />;
}
