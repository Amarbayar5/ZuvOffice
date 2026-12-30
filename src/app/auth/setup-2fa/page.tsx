import type { Metadata } from "next";
import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { readTwoFactorEnroll } from "@/lib/auth/session";
import { decryptSecret } from "@/lib/security/crypto";
import { buildTotpUri } from "@/lib/security/totp";
import { SetupTwoFactorForm } from "./setup-form";

export const metadata: Metadata = { title: "2FA тохируулах" };

export default async function SetupTwoFactorPage() {
  const enroll = await readTwoFactorEnroll();
  if (!enroll) redirect("/auth/login");
  const db = await getDb();
  const [user] = await db.select().from(s.users).where(eq(s.users.id, enroll.uid)).limit(1);
  if (!user || user.status !== "ACTIVE" || !user.twoFactorSecret) redirect("/auth/login");
  let secret: string;
  try {
    secret = decryptSecret(user.twoFactorSecret);
  } catch {
    redirect("/auth/login");
  }
  const uri = buildTotpUri(secret, user.email);
  const qrDataUrl = await QRCode.toDataURL(uri, { margin: 1, width: 300, errorCorrectionLevel: "M" });
  return <SetupTwoFactorForm email={user.email} qrDataUrl={qrDataUrl} secret={secret} />;
}
