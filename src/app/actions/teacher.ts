"use server";

import { and, eq, inArray, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { logAudit } from "@/lib/audit";
import { getTeacherContext, requireActionUser } from "@/lib/auth/session";
import { notifyUsers } from "@/lib/notifications";
import {
  assignmentSchema,
  attendanceSaveSchema,
  fieldErrors,
  gradeCreateSchema,
  gradeUpdateSchema,
  studentSubmissionSchema,
  submissionReviewSchema,
  teacherNoteSchema,
  zUuid,
} from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { z } from "zod";

const DENIED: ActionState = { ok: false, error: "Энэ үйлдлийг хийх эрх хүрэхгүй байна." };

async function teacherOwnedClassIds(teacherId: string): Promise<string[]> {
  const db = await getDb();
  const direct = await db
    .select({ id: s.classes.id })
    .from(s.classes)
    .where(and(eq(s.classes.teacherId, teacherId), isNull(s.classes.deletedAt)));
  const via = await db.select({ id: s.teacherClasses.classId }).from(s.teacherClasses).where(eq(s.teacherClasses.teacherId, teacherId));
  return [...new Set([...direct.map((r) => r.id), ...via.map((r) => r.id)])];
}

async function requireTeacher() {
  const user = await requireActionUser(["TEACHER"]);
  if (!user) return null;
  const teacher = await getTeacherContext(user.userId);
  if (!teacher) return null;
  return { user, teacher };
}

async function assertClassMembership(classId: string, studentIds: string[]): Promise<boolean> {
  if (studentIds.length === 0) return false;
  const db = await getDb();
  const rows = await db
    .select({ studentId: s.classStudents.studentId })
    .from(s.classStudents)
    .where(and(eq(s.classStudents.classId, classId), eq(s.classStudents.status, "ACTIVE"), inArray(s.classStudents.studentId, studentIds)));
  const found = new Set(rows.map((r) => r.studentId));
  return studentIds.every((id) => found.has(id));
}

/* ───────────── Attendance ───────────── */

export async function saveAttendanceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  let rawEntries: unknown = [];
  try {
    rawEntries = JSON.parse(String(formData.get("entries") ?? "[]"));
  } catch {
    return { ok: false, error: "Ирцийн мэдээлэл буруу байна." };
  }
  const parsed = attendanceSaveSchema.safeParse({
    classId: formData.get("classId"),
    date: formData.get("date"),
    topic: formData.get("topic") ?? "",
    entries: rawEntries,
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  if (!owned.includes(d.classId)) return DENIED;

  const studentIds = [...new Set(d.entries.map((e) => e.studentId))];
  if (!(await assertClassMembership(d.classId, studentIds))) {
    return { ok: false, error: "Сонгосон сурагч энэ бүлгийн идэвхтэй гишүүн биш байна." };
  }

  const db = await getDb();
  const [cls] = await db.select({ id: s.classes.id, name: s.classes.name }).from(s.classes).where(eq(s.classes.id, d.classId)).limit(1);
  if (!cls) return { ok: false, error: "Бүлэг олдсонгүй." };

  const existingSession = await db
    .select()
    .from(s.attendanceSessions)
    .where(and(eq(s.attendanceSessions.classId, d.classId), eq(s.attendanceSessions.date, d.date)))
    .limit(1);
  let sessionId = existingSession[0]?.id ?? "";
  let created = 0;
  let updated = 0;
  const changed: { studentId: string; oldStatus: string; newStatus: string }[] = [];
  const recipients: string[] = [];

  await db.transaction(async (tx) => {
    if (!sessionId) {
      const [session] = await tx
        .insert(s.attendanceSessions)
        .values({ classId: d.classId, date: d.date, topic: d.topic || null, takenById: ctx.user.userId })
        .returning();
      sessionId = session.id;
    } else {
      await tx.update(s.attendanceSessions).set({ topic: d.topic || null, updatedAt: new Date() }).where(eq(s.attendanceSessions.id, sessionId));
    }
    const existingRows = await tx.select().from(s.attendance).where(eq(s.attendance.sessionId, sessionId));
    const existingMap = new Map(existingRows.map((r) => [r.studentId, r]));
    const students = await tx
      .select({ id: s.students.id, userId: s.students.userId })
      .from(s.students)
      .where(inArray(s.students.id, studentIds));
    const userMap = new Map(students.map((st) => [st.id, st.userId]));

    for (const e of d.entries) {
      const old = existingMap.get(e.studentId);
      if (!old) {
        await tx.insert(s.attendance).values({
          sessionId,
          studentId: e.studentId,
          status: e.status,
          note: e.note || null,
          noteVisibleToStudent: e.noteVisible,
          markedById: ctx.user.userId,
        });
        created++;
      } else if (old.status !== e.status || (old.note ?? "") !== e.note || old.noteVisibleToStudent !== e.noteVisible) {
        await tx
          .update(s.attendance)
          .set({ status: e.status, note: e.note || null, noteVisibleToStudent: e.noteVisible, markedById: ctx.user.userId, updatedAt: new Date() })
          .where(eq(s.attendance.id, old.id));
        await tx.insert(s.attendanceHistory).values({
          attendanceId: old.id,
          changedById: ctx.user.userId,
          oldStatus: old.status,
          newStatus: e.status,
          oldNote: old.note,
          newNote: e.note || null,
          reason: "Багш ирцийн бүртгэлийг зассан",
        });
        updated++;
        changed.push({ studentId: e.studentId, oldStatus: old.status, newStatus: e.status });
        const uid = userMap.get(e.studentId);
        if (uid && old.status !== e.status) recipients.push(uid);
      }
    }
  });

  await logAudit(db, {
    actorId: ctx.user.userId,
    actorRole: "TEACHER",
    action: existingSession[0] ? "attendance.updated" : "attendance.created",
    entityType: "attendance_session",
    entityId: sessionId,
    metadata: { classId: d.classId, date: d.date, created, updated, changed },
  });
  if (recipients.length > 0) {
    await notifyUsers(db, recipients, {
      type: "ATTENDANCE",
      title: "Ирцийн бүртгэл шинэчлэгдлээ",
      body: `${d.date} өдрийн «${cls.name}» хичээлийн ирцийн мэдээлэл шинэчлэгдсэн.`,
      link: "/student/attendance",
    });
  }
  revalidatePath("/teacher/attendance");
  revalidatePath("/teacher/dashboard");
  revalidatePath("/admin/attendance");
  revalidatePath("/student/attendance");
  return {
    ok: true,
    message: `Ирц хадгалагдлаа. Шинэ: ${created}, зассан: ${updated}.`,
    data: { created, updated },
  };
}

/* ───────────── Grades ───────────── */

export async function createGradeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const parsed = gradeCreateSchema.safeParse({
    studentId: formData.get("studentId"),
    classId: formData.get("classId"),
    assessmentTitle: formData.get("assessmentTitle"),
    assessmentType: formData.get("assessmentType"),
    score: formData.get("score"),
    maxScore: formData.get("maxScore"),
    weight: formData.get("weight") ?? 100,
    feedback: formData.get("feedback") ?? "",
    assessedAt: formData.get("assessedAt"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  if (!owned.includes(d.classId)) return DENIED;
  if (!(await assertClassMembership(d.classId, [d.studentId]))) {
    return { ok: false, error: "Сурагч энэ бүлгийн идэвхтэй гишүүн биш байна." };
  }
  const db = await getDb();
  try {
    const [grade] = await db
      .insert(s.grades)
      .values({
        studentId: d.studentId,
        classId: d.classId,
        assessmentTitle: d.assessmentTitle,
        assessmentType: d.assessmentType,
        score: d.score,
        maxScore: d.maxScore,
        weight: d.weight,
        feedback: d.feedback || null,
        gradedById: ctx.user.userId,
        assessedAt: d.assessedAt,
        publishedAt: new Date(),
      })
      .returning();
    await logAudit(db, {
      actorId: ctx.user.userId,
      actorRole: "TEACHER",
      action: "grade.created",
      entityType: "grade",
      entityId: grade.id,
      metadata: { studentId: d.studentId, classId: d.classId, score: d.score, maxScore: d.maxScore, assessmentTitle: d.assessmentTitle },
    });
    const [st] = await db
      .select({ userId: s.students.userId, className: s.classes.name })
      .from(s.students)
      .innerJoin(s.classes, eq(s.classes.id, d.classId))
      .where(eq(s.students.id, d.studentId))
      .limit(1);
    if (st) {
      await notifyUsers(db, [st.userId], {
        type: "GRADE",
        title: "Шинэ үнэлгээ",
        body: `${st.className} — «${d.assessmentTitle}»: ${d.score}/${d.maxScore}`,
        link: "/student/grades",
      });
    }
    for (const p of ["/teacher/grades", "/teacher/dashboard", "/admin/grades", "/student/grades"]) revalidatePath(p);
    return { ok: true, message: "Дүн бүртгэгдлээ." };
  } catch (err) {
    console.error("createGradeAction", err);
    return { ok: false, error: "Дүн бүртгэхэд алдаа гарлаа. Дахин оролдоно уу." };
  }
}

export async function updateGradeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const parsed = gradeUpdateSchema.safeParse({
    id: formData.get("id"),
    studentId: formData.get("studentId"),
    classId: formData.get("classId"),
    assessmentTitle: formData.get("assessmentTitle"),
    assessmentType: formData.get("assessmentType"),
    score: formData.get("score"),
    maxScore: formData.get("maxScore"),
    weight: formData.get("weight") ?? 100,
    feedback: formData.get("feedback") ?? "",
    assessedAt: formData.get("assessedAt"),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.reason.trim().length < 2) {
    return { ok: false, error: "Засварын шалтгааныг бичнэ үү.", fieldErrors: { reason: "Шалтгаанаа бичнэ үү." } };
  }
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  if (!owned.includes(d.classId)) return DENIED;
  const db = await getDb();
  const [row] = await db
    .select({ grade: s.grades, studentUserId: s.students.userId, className: s.classes.name })
    .from(s.grades)
    .innerJoin(s.students, eq(s.grades.studentId, s.students.id))
    .innerJoin(s.classes, eq(s.grades.classId, s.classes.id))
    .where(eq(s.grades.id, d.id))
    .limit(1);
  if (!row) return { ok: false, error: "Дүн олдсонгүй." };
  if (row.grade.classId !== d.classId || row.grade.studentId !== d.studentId) {
    return { ok: false, error: "Сурагч эсвэл бүлгийн мэдээлэл тохирохгүй байна." };
  }
  const changed =
    row.grade.score !== d.score ||
    row.grade.maxScore !== d.maxScore ||
    row.grade.weight !== d.weight ||
    row.grade.assessmentTitle !== d.assessmentTitle ||
    row.grade.assessmentType !== d.assessmentType ||
    row.grade.assessedAt !== d.assessedAt ||
    (row.grade.feedback ?? "") !== d.feedback;
  if (!changed) return { ok: false, error: "Ямар нэг өөрчлөлт хийгээгүй байна." };
  await db.transaction(async (tx) => {
    await tx
      .update(s.grades)
      .set({
        assessmentTitle: d.assessmentTitle,
        assessmentType: d.assessmentType,
        score: d.score,
        maxScore: d.maxScore,
        weight: d.weight,
        feedback: d.feedback || null,
        assessedAt: d.assessedAt,
        gradedById: ctx.user.userId,
        updatedAt: new Date(),
      })
      .where(eq(s.grades.id, row.grade.id));
    await tx.insert(s.gradeHistory).values({
      gradeId: row.grade.id,
      changedById: ctx.user.userId,
      oldScore: row.grade.score,
      newScore: d.score,
      oldFeedback: row.grade.feedback,
      newFeedback: d.feedback || null,
      reason: d.reason,
    });
  });
  await logAudit(db, {
    actorId: ctx.user.userId,
    actorRole: "TEACHER",
    action: "grade.teacher_edited",
    entityType: "grade",
    entityId: row.grade.id,
    metadata: {
      studentId: d.studentId,
      classId: d.classId,
      oldScore: row.grade.score,
      newScore: d.score,
      oldMaxScore: row.grade.maxScore,
      newMaxScore: d.maxScore,
      reason: d.reason,
    },
  });
  await notifyUsers(db, [row.studentUserId], {
    type: "GRADE",
    title: "Дүн шинэчлэгдлээ",
    body: `${row.className} — «${d.assessmentTitle}» үнэлгээний дүн шинэчлэгдсэн.`,
    link: "/student/grades",
  });
  for (const p of ["/teacher/grades", "/teacher/dashboard", "/admin/grades", "/student/grades", "/admin/audit-logs"]) revalidatePath(p);
  return { ok: true, message: "Дүн засаж, түүхэнд хадгаллаа." };
}

export async function deleteGradeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const parsed = z.object({ id: zUuid, reason: z.string().trim().min(2, "Устгах шалтгааныг бичнэ үү.").max(300) }).safeParse({
    id: formData.get("id"),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  const db = await getDb();
  const [row] = await db.select().from(s.grades).where(eq(s.grades.id, parsed.data.id)).limit(1);
  if (!row) return { ok: false, error: "Дүн олдсонгүй." };
  if (!owned.includes(row.classId)) return DENIED;
  await db.delete(s.grades).where(eq(s.grades.id, row.id));
  await logAudit(db, {
    actorId: ctx.user.userId,
    actorRole: "TEACHER",
    action: "grade.deleted",
    entityType: "grade",
    entityId: row.id,
    metadata: { studentId: row.studentId, classId: row.classId, score: row.score, maxScore: row.maxScore, reason: parsed.data.reason },
  });
  for (const p of ["/teacher/grades", "/admin/grades", "/student/grades", "/admin/audit-logs"]) revalidatePath(p);
  return { ok: true, message: "Дүн устгагдаж, аудит бүртгэлд хадгаллаа." };
}

/* ───────────── Student notes ───────────── */

export async function saveTeacherNoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const parsed = teacherNoteSchema.safeParse({
    studentId: formData.get("studentId"),
    category: formData.get("category") || "Ерөнхий",
    description: formData.get("description"),
    visibility: formData.get("visibility"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  const db = await getDb();
  const member = await db
    .select({ id: s.classStudents.id })
    .from(s.classStudents)
    .where(and(eq(s.classStudents.studentId, d.studentId), eq(s.classStudents.status, "ACTIVE"), owned.length ? inArray(s.classStudents.classId, owned) : eq(s.classStudents.classId, "00000000-0000-0000-0000-000000000000")))
    .limit(1);
  if (member.length === 0) return DENIED;
  const [note] = await db
    .insert(s.teacherNotes)
    .values({
      studentId: d.studentId,
      teacherId: ctx.teacher.id,
      category: d.category,
      description: d.description,
      visibility: d.visibility,
    })
    .returning();
  await logAudit(db, {
    actorId: ctx.user.userId,
    actorRole: "TEACHER",
    action: "teacher_note.created",
    entityType: "teacher_note",
    entityId: note.id,
    metadata: { studentId: d.studentId, visibility: d.visibility },
  });
  revalidatePath("/teacher/students");
  return { ok: true, message: "Тэмдэглэл хадгалагдлаа." };
}

/* ───────────── Homework ───────────── */

export async function saveTeacherAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const id = formData.get("id")?.toString() || "";
  const classIds = formData.getAll("classIds").map(String).filter(Boolean);
  const dueRaw = formData.get("dueAt")?.toString() ?? "";
  const dueNorm = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dueRaw) ? `${dueRaw}:00+08:00` : dueRaw;
  const dueDate = new Date(dueNorm);
  if (!dueRaw || Number.isNaN(dueDate.getTime())) {
    return { ok: false, error: "Хугацааг зөв оруулна уу.", fieldErrors: { dueAt: "Хугацаа буруу байна." } };
  }
  const parsed = assignmentSchema.safeParse({
    title: formData.get("title"),
    instructions: formData.get("instructions"),
    category: formData.get("category") || "Даалгавар",
    dueAt: dueDate.toISOString(),
    maxScore: formData.get("maxScore") ?? 100,
    allowLate: formData.get("allowLate"),
    status: formData.get("status"),
    classIds,
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  if (d.classIds.some((cid) => !owned.includes(cid))) return DENIED;
  const db = await getDb();
  try {
    if (id) {
      const [existing] = await db.select().from(s.assignments).where(eq(s.assignments.id, id)).limit(1);
      if (!existing) return { ok: false, error: "Даалгавар олдсонгүй." };
      const currentClasses = await db
        .select({ classId: s.assignmentClasses.classId })
        .from(s.assignmentClasses)
        .where(eq(s.assignmentClasses.assignmentId, id));
      if (!currentClasses.some((c) => owned.includes(c.classId))) return DENIED;
      await db.transaction(async (tx) => {
        await tx
          .update(s.assignments)
          .set({
            title: d.title,
            instructions: d.instructions,
            category: d.category || "Даалгавар",
            dueAt: new Date(d.dueAt),
            maxScore: d.maxScore,
            allowLate: d.allowLate,
            status: d.status,
            updatedAt: new Date(),
          })
          .where(eq(s.assignments.id, id));
        await tx.delete(s.assignmentClasses).where(eq(s.assignmentClasses.assignmentId, id));
        await tx.insert(s.assignmentClasses).values(d.classIds.map((classId) => ({ assignmentId: id, classId })));
      });
    } else {
      const [created] = await db
        .insert(s.assignments)
        .values({
          title: d.title,
          instructions: d.instructions,
          category: d.category || "Даалгавар",
          dueAt: new Date(d.dueAt),
          maxScore: d.maxScore,
          allowLate: d.allowLate,
          status: d.status,
          createdById: ctx.user.userId,
        })
        .returning();
      await db.insert(s.assignmentClasses).values(d.classIds.map((classId) => ({ assignmentId: created.id, classId })));
      if (d.status === "PUBLISHED") {
        const enrolled = await db
          .select({ userId: s.students.userId })
          .from(s.classStudents)
          .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
          .where(and(inArray(s.classStudents.classId, d.classIds), eq(s.classStudents.status, "ACTIVE")));
        await notifyUsers(
          db,
          enrolled.map((e) => e.userId),
          {
            type: "ASSIGNMENT",
            title: "Шинэ даалгавар",
            body: `«${d.title}» даалгавар нийтлэгдлээ. Хугацаа: ${d.dueAt.slice(0, 16).replace("T", " ")}`,
            link: "/student/homework",
          },
        );
      }
    }
    await logAudit(db, {
      actorId: ctx.user.userId,
      actorRole: "TEACHER",
      action: id ? "assignment.teacher_updated" : "assignment.teacher_created",
      entityType: "assignment",
      entityId: id || null,
      metadata: { title: d.title, status: d.status, classIds: d.classIds },
    });
    revalidatePath("/teacher/homework");
    revalidatePath("/admin/homework");
    revalidatePath("/student/homework");
    return { ok: true, message: id ? "Даалгавар шинэчлэгдлээ." : "Даалгавар үүслээ." };
  } catch (err) {
    console.error("saveTeacherAssignmentAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа." };
  }
}

export async function archiveTeacherAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  const db = await getDb();
  const rows = await db
    .select({ classId: s.assignmentClasses.classId })
    .from(s.assignmentClasses)
    .where(eq(s.assignmentClasses.assignmentId, id.data));
  if (!rows.some((r) => owned.includes(r.classId))) return DENIED;
  await db.update(s.assignments).set({ status: "ARCHIVED", updatedAt: new Date() }).where(eq(s.assignments.id, id.data));
  await logAudit(db, { actorId: ctx.user.userId, actorRole: "TEACHER", action: "assignment.archived", entityType: "assignment", entityId: id.data });
  revalidatePath("/teacher/homework");
  revalidatePath("/admin/homework");
  return { ok: true, message: "Даалгавар архивлагдлаа." };
}

export async function reviewSubmissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const parsed = submissionReviewSchema.safeParse({
    submissionId: formData.get("submissionId"),
    score: formData.get("score") ?? "",
    feedback: formData.get("feedback") ?? "",
    status: formData.get("status"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [row] = await db
    .select({
      sub: s.submissions,
      assignmentTitle: s.assignments.title,
      maxScore: s.assignments.maxScore,
      studentUserId: s.students.userId,
      classIds: s.assignmentClasses.classId,
    })
    .from(s.submissions)
    .innerJoin(s.assignments, eq(s.submissions.assignmentId, s.assignments.id))
    .innerJoin(s.students, eq(s.submissions.studentId, s.students.id))
    .innerJoin(s.assignmentClasses, eq(s.assignmentClasses.assignmentId, s.assignments.id))
    .where(eq(s.submissions.id, d.submissionId))
    .limit(1);
  if (!row) return { ok: false, error: "Илгээлт олдсонгүй." };
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  const allowed = await db
    .select({ classId: s.assignmentClasses.classId })
    .from(s.assignmentClasses)
    .where(eq(s.assignmentClasses.assignmentId, row.sub.assignmentId));
  if (!allowed.some((a) => owned.includes(a.classId))) return DENIED;
  const max = Math.min(row.maxScore || 100, 100);
  if (d.score != null && d.score > max) {
    return { ok: false, error: `Оноо дээд оноо (${max})-аас хэтрэхгүй.`, fieldErrors: { score: "Оноо хэтэрсэн." } };
  }
  await db
    .update(s.submissions)
    .set({
      score: d.score ?? null,
      feedback: d.feedback || null,
      status: d.status,
      reviewedAt: new Date(),
      reviewedById: ctx.user.userId,
      updatedAt: new Date(),
    })
    .where(eq(s.submissions.id, row.sub.id));
  await logAudit(db, {
    actorId: ctx.user.userId,
    actorRole: "TEACHER",
    action: "submission.reviewed",
    entityType: "submission",
    entityId: row.sub.id,
    metadata: { assignmentId: row.sub.assignmentId, score: d.score ?? null, status: d.status },
  });
  await notifyUsers(db, [row.studentUserId], {
    type: "FEEDBACK",
    title: "Даалгаврын үнэлгээ",
    body: `«${row.assignmentTitle}» даалгаврын илгээлт шалгагдлаа.${d.score != null ? ` Оноо: ${d.score}/${max}` : ""}`,
    link: "/student/homework",
  });
  revalidatePath("/teacher/homework");
  revalidatePath("/student/homework");
  return { ok: true, message: "Илгээлтийн үнэлгээ хадгалагдлаа." };
}

/* ───────────── Teacher announcements (own classes) ───────────── */

export async function saveTeacherAnnouncementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const parsed = z
    .object({
      title: z.string().trim().min(2, "Гарчиг оруулна уу.").max(160),
      body: z.string().trim().min(4, "Агуулгаа бичнэ үү.").max(4000),
      classId: zUuid,
      isPinned: z.boolean().default(false),
    })
    .safeParse({
      title: formData.get("title"),
      body: formData.get("body"),
      classId: formData.get("classId"),
      isPinned: formData.get("isPinned") === "on",
    });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const owned = await teacherOwnedClassIds(ctx.teacher.id);
  if (!owned.includes(d.classId)) return DENIED;
  const db = await getDb();
  const [created] = await db
    .insert(s.announcements)
    .values({
      title: d.title,
      body: d.body,
      audienceType: "CLASS",
      classId: d.classId,
      authorId: ctx.user.userId,
      isPinned: d.isPinned,
      publishedAt: new Date(),
    })
    .returning();
  const recipients = await db
    .select({ userId: s.students.userId })
    .from(s.classStudents)
    .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
    .innerJoin(s.users, eq(s.students.userId, s.users.id))
    .where(and(eq(s.classStudents.classId, d.classId), eq(s.classStudents.status, "ACTIVE"), eq(s.users.status, "ACTIVE")));
  await notifyUsers(
    db,
    recipients.map((r) => r.userId),
    { type: "ANNOUNCEMENT", title: d.title, body: d.body.slice(0, 180), link: "/student/announcements" },
  );
  await logAudit(db, {
    actorId: ctx.user.userId,
    actorRole: "TEACHER",
    action: "announcement.teacher_created",
    entityType: "announcement",
    entityId: created.id,
    metadata: { classId: d.classId, title: d.title },
  });
  revalidatePath("/teacher/announcements");
  revalidatePath("/student/announcements");
  revalidatePath("/admin/announcements");
  return { ok: true, message: "Зарлал нийтлэгдлээ." };
}

export async function deleteTeacherAnnouncementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ctx = await requireTeacher();
  if (!ctx) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  const [ann] = await db.select().from(s.announcements).where(eq(s.announcements.id, id.data)).limit(1);
  if (!ann) return { ok: false, error: "Зарлал олдсонгүй." };
  if (ann.authorId !== ctx.user.userId) return DENIED;
  if (ann.classId) {
    const owned = await teacherOwnedClassIds(ctx.teacher.id);
    if (!owned.includes(ann.classId)) return DENIED;
  }
  await db.delete(s.announcements).where(eq(s.announcements.id, ann.id));
  await logAudit(db, { actorId: ctx.user.userId, actorRole: "TEACHER", action: "announcement.deleted", entityType: "announcement", entityId: ann.id });
  revalidatePath("/teacher/announcements");
  revalidatePath("/admin/announcements");
  return { ok: true, message: "Зарлал устгагдлаа." };
}
