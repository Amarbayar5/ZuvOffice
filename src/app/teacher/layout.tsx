import type { Metadata } from "next";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireTeacherPage } from "@/lib/auth/session";
import { PortalShell } from "@/components/portal/portal-shell";

export const metadata: Metadata = {
  title: { default: "Багш", template: "%s | ЗӨВ ОФФИС Багш" },
  robots: { index: false, follow: false },
};

export default async function TeacherLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireTeacherPage();
  const db = await getDb();
  const [unreadRow] = await db
    .select({ value: count() })
    .from(s.notifications)
    .where(and(eq(s.notifications.userId, user.userId), eq(s.notifications.isRead, false)));
  return (
    <PortalShell role="TEACHER" user={{ firstName: user.firstName, lastName: user.lastName, email: user.email }} unread={Number(unreadRow?.value ?? 0)}>
      {children}
    </PortalShell>
  );
}
