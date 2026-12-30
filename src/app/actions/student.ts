"use server";

import { and, eq, inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { logAudit } from "@/lib/audit";
import { getStudentContext, requireActionUser } from "@/lib/auth/session";
import { saveUpload } from "@/lib/storage";
import { notifyUsers } from "@/lib/notifications";
import { fieldErrors, studentSubmissionSchema } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";

const DENIED: ActionState = { ok: false, error: "Энэ үйлдлийг хийх эрх хүрэхгүй байна." };

/** Student submits (or re-submits before review) homework for an assignment targeted at their class. */
export async function submitAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireActionUser(["STUDENT"]);
  if (!user) return DENIED;
  const student = await getStudentContext(user.userId);
  if (!student) return DENIED;
  const parsed = studentSubmissionSchema.safeParse({
    assignmentId: formData.get("assignmentId"),
    textAnswer: formData.get("textAnswer") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();

  const [assignment] = await db
    .select()
    .from(s.assignments)
    .where(and(eq(s.assignments.id, d.assignmentId), eq(s.assignments.status, "PUBLISHED")))
    .limit(1);
  if (!assignment) return { ok: false, error: "Даалгавар олдсонгүй эсвэл нийтлэгдээгүй байна." };

  // Student must be an active member of a class the assignment targets.
  const myClassIds = await db
    .select({ classId: s.classStudents.classId })
    .from(s.classStudents)
    .where(and(eq(s.classStudents.studentId, student.id), eq(s.classStudents.status, "ACTIVE")));
  const myClassSet = new Set(myClassIds.map((c) => c.classId));
  const targets = await db
    .select({ classId: s.assignmentClasses.classId })
    .from(s.assignmentClasses)
    .where(eq(s.assignmentClasses.assignmentId, assignment.id));
  if (!targets.some((t) => myClassSet.has(t.classId))) return DENIED;

  const file = formData.get("file");
  const hasText = d.textAnswer.trim().length > 0;
  const hasFile = file instanceof File && file.size > 0;
  if (!hasText && !hasFile) {
    return { ok: false, error: "Хариултаа бичих эсвэл файл хавсаргана уу.", fieldErrors: { textAnswer: "Хариулт хоосон байна." } };
  }

  const existing = await db
    .select()
    .from(s.submissions)
    .where(and(eq(s.submissions.assignmentId, assignment.id), eq(s.submissions.studentId, student.id)))
    .limit(1);
  if (existing[0]?.status === "REVIEWED") {
    return { ok: false, error: "Шаллагдсан даалгаврыг дахин илгээх боломжгүй. Багштай холбогдоно уу." };
  }

  const late = Date.now() > new Date(assignment.dueAt).getTime();
  if (late && !assignment.allowLate) {
    return { ok: false, error: "Даалгаврын хугацаа дууссан бөгөөд хоцрогдсон илгээлт хүлээж авахгүй." };
  }

  let fileId: string | null = existing[0]?.fileId ?? null;
  if (hasFile) {
    const saved = await saveUpload(db, file as File, user.userId, { isPublic: false, allowImages: true });
    if (!saved.ok) return { ok: false, error: saved.error, fieldErrors: { file: saved.error } };
    fileId = saved.file.id;
  }

  const status = late ? ("LATE" as const) : ("SUBMITTED" as const);
  let submissionId = "";
  if (existing[0]) {
    await db
      .update(s.submissions)
      .set({
        textAnswer: d.textAnswer.trim() || null,
        fileId,
        status,
        submittedAt: new Date(),
        score: null,
        feedback: null,
        reviewedAt: null,
        reviewedById: null,
        updatedAt: new Date(),
      })
      .where(eq(s.submissions.id, existing[0].id));
    submissionId = existing[0].id;
  } else {
    const [created] = await db
      .insert(s.submissions)
      .values({
        assignmentId: assignment.id,
        studentId: student.id,
        status,
        textAnswer: d.textAnswer.trim() || null,
        fileId,
      })
      .returning();
    submissionId = created.id;
  }

  await logAudit(db, {
    actorId: user.userId,
    actorRole: "STUDENT",
    action: existing[0] ? "submission.resubmitted" : "submission.created",
    entityType: "submission",
    entityId: submissionId,
    metadata: { assignmentId: assignment.id, status, hasFile },
  });
  await notifyUsers(db, [assignment.createdById], {
    type: "ASSIGNMENT",
    title: "Шинэ илгээлт",
    body: `«${assignment.title}» даалгаварт сурагч илгээлт хийлээ.`,
    link: "/teacher/homework",
  });
  revalidatePath("/student/homework");
  revalidatePath("/student/dashboard");
  revalidatePath("/teacher/homework");
  revalidatePath("/admin/homework");
  return { ok: true, message: late ? "Хоцорсон илгээлт хүлээн авч, багшид мэдэгдлээ." : "Даалгавар амжилттай илгээгдлээ." };
}
