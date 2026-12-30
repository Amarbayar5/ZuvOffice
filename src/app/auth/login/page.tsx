import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth/session";
import { ROLE_HOME } from "@/lib/constants";
import { safeNextPath } from "@/lib/utils";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Нэвтрэх" };

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const session = await getSession();
  const sp = await searchParams;
  if (session) redirect(ROLE_HOME[session.role] ?? "/");
  const next = safeNextPath(sp.next, "");
  const demoMode = process.env.NODE_ENV !== "production" && process.env.SEED_DEMO_MODE === "true";
  return <LoginForm next={next || undefined} demoMode={demoMode} />;
}
