"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { logAudit } from "@/lib/audit";
import { requireActionUser } from "@/lib/auth/session";
import { fieldErrors, profileSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { ROLE_HOME } from "@/lib/constants";

const DENIED: ActionState = { ok: false, error: "Энэ үйлдлийг хийх эрх хүрэхгүй байна." };

/** Update the signed-in user's own basic profile and notification preferences. */
export async function updateOwnProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN", "TEACHER", "STUDENT"]);
  if (!actor) return DENIED;
  const parsed = profileSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    phone: formData.get("phone") ?? "",
    notificationPrefs: {
      email: formData.get("prefEmail") === "on",
      inApp: formData.get("prefInApp") === "on",
      deadlines: formData.get("prefDeadlines") === "on",
      grades: formData.get("prefGrades") === "on",
    },
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [current] = await db.select().from(s.users).where(eq(s.users.id, actor.userId)).limit(1);
  if (!current) return { ok: false, error: "Хэрэглэгч олдсонгүй." };
  await db
    .update(s.users)
    .set({
      firstName: d.firstName,
      lastName: d.lastName,
      phone: d.phone || null,
      notificationPrefs: d.notificationPrefs,
      updatedAt: new Date(),
    })
    .where(eq(s.users.id, actor.userId));
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "profile.updated",
    entityType: "user",
    entityId: actor.userId,
    metadata: { changedFields: ["firstName", "lastName", "phone", "notificationPrefs"] },
  });
  revalidatePath(ROLE_HOME[actor.role] ?? "/");
  revalidatePath("/admin/settings");
  revalidatePath("/teacher/profile");
  revalidatePath("/student/profile");
  return { ok: true, message: "Профайлын мэдээлэл хадгалагдлаа." };
}
