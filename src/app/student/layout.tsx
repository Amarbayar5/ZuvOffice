import type { Metadata } from "next";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireStudentPage } from "@/lib/auth/session";
import { PortalShell } from "@/components/portal/portal-shell";

export const metadata: Metadata = {
  title: { default: "Сурагч", template: "%s | ЗӨВ ОФФИС Сурагч" },
  robots: { index: false, follow: false },
};

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireStudentPage();
  const db = await getDb();
  const [unreadRow] = await db
    .select({ value: count() })
    .from(s.notifications)
    .where(and(eq(s.notifications.userId, user.userId), eq(s.notifications.isRead, false)));
  return (
    <PortalShell role="STUDENT" user={{ firstName: user.firstName, lastName: user.lastName, email: user.email }} unread={Number(unreadRow?.value ?? 0)}>
      {children}
    </PortalShell>
  );
}
