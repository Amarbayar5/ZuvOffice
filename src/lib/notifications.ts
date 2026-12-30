import { eq, inArray } from "drizzle-orm";
import type { Database } from "./db/types";
import * as s from "./db/schema";
import type { NotificationType } from "./db/schema";

type NotifyPayload = {
  type?: NotificationType;
  title: string;
  body: string;
  link?: string | null;
};

/** Create in-app notifications for users who have not disabled in-app alerts. */
export async function notifyUsers(db: Database, userIds: string[], payload: NotifyPayload): Promise<void> {
  const unique = [...new Set(userIds)].filter(Boolean);
  if (unique.length === 0) return;
  const recipients = await db
    .select({ id: s.users.id, prefs: s.users.notificationPrefs })
    .from(s.users)
    .where(inArray(s.users.id, unique));
  const rows = recipients
    .filter((u) => u.prefs?.inApp !== false)
    .map((u) => ({
      userId: u.id,
      type: payload.type ?? ("SYSTEM" as const),
      title: payload.title,
      body: payload.body,
      link: payload.link ?? null,
    }));
  if (rows.length > 0) await db.insert(s.notifications).values(rows);
}

export async function notifyAdmins(db: Database, payload: NotifyPayload): Promise<void> {
  const admins = await db
    .select({ id: s.users.id })
    .from(s.users)
    .innerJoin(s.roles, eq(s.users.roleId, s.roles.id))
    .where(eq(s.roles.code, "ADMIN"));
  await notifyUsers(
    db,
    admins.map((a) => a.id),
    payload,
  );
}
