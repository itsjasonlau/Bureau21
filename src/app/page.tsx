import { authOptions } from "@/auth";
import { LoginPanel } from "@/components/auth/login-panel";
import { getServerSession } from "next-auth";
import { redirect } from "next/navigation";

interface HomeProps {
  searchParams: Promise<{ error?: string | string[] }>;
}

export default async function Home({ searchParams }: HomeProps) {
  const session = await getServerSession(authOptions);

  if (session?.user) {
    redirect("/lobby");
  }

  // NextAuth sends a refused sign-in back here with ?error=
  const { error } = await searchParams;
  return <LoginPanel errorCode={typeof error === "string" ? error : null} />;
}
