import type { Metadata } from "next";
import { and, count, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requireRolePage } from "@/lib/auth/session";
import { PortalShell } from "@/components/portal/portal-shell";

export const metadata: Metadata = {
  title: { default: "Админ", template: "%s | ЗӨВ ОФФИС Админ" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRolePage("ADMIN");
  const db = await getDb();
  const [unreadRow] = await db
    .select({ value: count() })
    .from(s.notifications)
    .where(and(eq(s.notifications.userId, user.userId), eq(s.notifications.isRead, false)));
  return (
    <PortalShell role="ADMIN" user={{ firstName: user.firstName, lastName: user.lastName, email: user.email }} unread={Number(unreadRow?.value ?? 0)}>
      {children}
    </PortalShell>
  );
}
