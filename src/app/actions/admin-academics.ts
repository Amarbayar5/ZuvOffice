"use server";

import { and, eq, inArray, isNull, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { logAudit } from "@/lib/audit";
import { requireActionUser } from "@/lib/auth/session";
import { notifyUsers } from "@/lib/notifications";
import { saveUpload } from "@/lib/storage";
import { slugify } from "@/lib/utils";
import {
  announcementSchema,
  assignmentSchema,
  attendanceStatusSchema,
  classSchema,
  courseSchema,
  fieldErrors,
  gradeUpdateSchema,
  scheduleSchema,
  submissionReviewSchema,
  zUuid,
} from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { z } from "zod";

const DENIED: ActionState = { ok: false, error: "Энэ үйлдлийг хийх эрх хүрэхгүй байна." };

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

/* ───────────── Courses ───────────── */

export async function saveCourseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = formData.get("id")?.toString() || "";
  const parsed = courseSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug") ?? "",
    summary: formData.get("summary"),
    description: formData.get("description"),
    category: formData.get("category"),
    targetAge: formData.get("targetAge") ?? "",
    duration: formData.get("duration") ?? "",
    scheduleText: formData.get("scheduleText") ?? "",
    monthlyFee: formData.get("monthlyFee"),
    capacity: formData.get("capacity"),
    status: formData.get("status"),
    isFeatured: formData.get("isFeatured"),
    teacherId: formData.get("teacherId") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  try {
    let slug = d.slug || slugify(d.title);
    if (!slug) slug = `course-${Date.now()}`;
    const conflict = await db
      .select({ id: s.courses.id })
      .from(s.courses)
      .where(id ? and(eq(s.courses.slug, slug), ne(s.courses.id, id)) : eq(s.courses.slug, slug))
      .limit(1);
    if (conflict.length > 0) slug = `${slug}-${Math.random().toString(36).slice(2, 5)}`;

    const values = {
      slug,
      title: d.title,
      summary: d.summary,
      description: d.description,
      category: d.category,
      targetAge: d.targetAge || null,
      duration: d.duration || null,
      scheduleText: d.scheduleText || null,
      monthlyFee: d.monthlyFee,
      capacity: d.capacity,
      status: d.status,
      isFeatured: d.isFeatured,
      teacherId: d.teacherId || null,
      imageUrl: d.imageUrl || null,
      updatedAt: new Date(),
    };

    let courseId = id;
    if (id) {
      const [existing] = await db.select({ id: s.courses.id }).from(s.courses).where(eq(s.courses.id, id)).limit(1);
      if (!existing) return { ok: false, error: "Сургалт олдсонгүй." };
      await db.update(s.courses).set(values).where(eq(s.courses.id, id));
    } else {
      const [created] = await db.insert(s.courses).values({ ...values, createdById: actor.userId }).returning();
      courseId = created.id;
    }
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: id ? "course.updated" : "course.created",
      entityType: "course",
      entityId: courseId,
      metadata: { title: d.title, status: d.status },
    });
    revalidatePath("/admin/courses");
    revalidatePath("/courses");
    revalidatePath("/");
    return { ok: true, message: id ? "Сургалт шинэчлэгдлээ." : "Шинэ сургалт үүслээ.", data: { id: courseId, slug } };
  } catch (err) {
    console.error("saveCourseAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа. Дахин оролдоно уу." };
  }
}

export async function archiveCourseAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db
    .update(s.courses)
    .set({ status: "ARCHIVED", deletedAt: new Date(), isFeatured: false, updatedAt: new Date() })
    .where(eq(s.courses.id, id.data));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "course.archived", entityType: "course", entityId: id.data });
  revalidatePath("/admin/courses");
  revalidatePath("/courses");
  return { ok: true, message: "Сургалт архивлагдлаа." };
}

/* ───────────── Classes & schedules ───────────── */

export async function saveClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = formData.get("id")?.toString() || "";
  const raw = {
    name: formData.get("name"),
    code: formData.get("code")?.toString().trim().toUpperCase(),
    courseId: formData.get("courseId"),
    teacherId: formData.get("teacherId") ?? "",
    academicYearId: formData.get("academicYearId") ?? "",
    room: formData.get("room") ?? "",
    capacity: formData.get("capacity"),
    scheduleNote: formData.get("scheduleNote") ?? "",
    status: formData.get("status"),
    startDate: formData.get("startDate") ?? "",
    endDate: formData.get("endDate") ?? "",
  };
  const parsed = classSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.startDate && d.endDate && d.endDate < d.startDate) {
    return { ok: false, error: "Дуусах огноо эхлэх огнооноос хойш байх ёстой.", fieldErrors: { endDate: "Огноо буруу байна." } };
  }
  const db = await getDb();
  try {
    const dup = await db
      .select({ id: s.classes.id })
      .from(s.classes)
      .where(id ? and(eq(s.classes.code, d.code), ne(s.classes.id, id)) : eq(s.classes.code, d.code))
      .limit(1);
    if (dup.length > 0) return { ok: false, error: "Энэ кодтой бүлэг үүссэн байна.", fieldErrors: { code: "Код давхардсан байна." } };

    const values = {
      name: d.name,
      code: d.code,
      courseId: d.courseId,
      teacherId: d.teacherId || null,
      academicYearId: d.academicYearId || null,
      room: d.room || null,
      capacity: d.capacity,
      scheduleNote: d.scheduleNote || null,
      status: d.status,
      startDate: d.startDate ?? null,
      endDate: d.endDate ?? null,
      updatedAt: new Date(),
    };
    let classId = id;
    if (id) {
      await db.update(s.classes).set(values).where(eq(s.classes.id, id));
    } else {
      const [created] = await db.insert(s.classes).values(values).returning();
      classId = created.id;
    }
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: id ? "class.updated" : "class.created",
      entityType: "class",
      entityId: classId,
      metadata: { code: d.code, name: d.name },
    });
    revalidatePath("/admin/classes");
    revalidatePath(`/admin/classes/${classId}`);
    return { ok: true, message: id ? "Бүлэг шинэчлэгдлээ." : "Шинэ бүлэг үүслээ.", data: { id: classId } };
  } catch (err) {
    console.error("saveClassAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа." };
  }
}

export async function archiveClassAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db.update(s.classes).set({ status: "ARCHIVED", deletedAt: new Date(), updatedAt: new Date() }).where(eq(s.classes.id, id.data));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "class.archived", entityType: "class", entityId: id.data });
  revalidatePath("/admin/classes");
  return { ok: true, message: "Бүлэг архивлагдлаа." };
}

export async function addClassStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = z.object({ classId: zUuid, studentId: zUuid }).safeParse({
    classId: formData.get("classId"),
    studentId: formData.get("studentId"),
  });
  if (!parsed.success) return { ok: false, error: "Сурагчаа сонгоно уу." };
  const db = await getDb();
  const [cls] = await db.select().from(s.classes).where(eq(s.classes.id, parsed.data.classId)).limit(1);
  if (!cls) return { ok: false, error: "Бүлэг олдсонгүй." };
  const [student] = await db
    .select({ id: s.students.id, deletedAt: s.students.deletedAt, enrollmentStatus: s.students.enrollmentStatus })
    .from(s.students)
    .where(eq(s.students.id, parsed.data.studentId))
    .limit(1);
  if (!student || student.deletedAt) return { ok: false, error: "Сурагч олдсонгүй." };
  if (student.enrollmentStatus === "ARCHIVED") return { ok: false, error: "Архивласан сурагчийг бүлэгт нэмэх боломжгүй." };

  const members = await db
    .select({ id: s.classStudents.id, status: s.classStudents.status })
    .from(s.classStudents)
    .where(eq(s.classStudents.classId, cls.id));
  const activeCount = members.filter((m) => m.status === "ACTIVE").length;
  const already = members.find((m) => m.id && m.status === "ACTIVE" && false); // placeholder to keep structure simple
  void already;
  const existingRow = await db
    .select()
    .from(s.classStudents)
    .where(and(eq(s.classStudents.classId, cls.id), eq(s.classStudents.studentId, student.id)))
    .limit(1);
  if (existingRow[0]?.status === "ACTIVE") return { ok: false, error: "Сурагч энэ бүлэгт аль хэдийн байна." };
  if (activeCount >= cls.capacity) return { ok: false, error: `Бүлгийн багтаамж дүүрсэн байна (${cls.capacity}).` };

  if (existingRow[0]) {
    await db
      .update(s.classStudents)
      .set({ status: "ACTIVE", enrolledAt: new Date().toISOString().slice(0, 10), updatedAt: new Date() })
      .where(eq(s.classStudents.id, existingRow[0].id));
  } else {
    await db.insert(s.classStudents).values({ classId: cls.id, studentId: student.id, status: "ACTIVE" });
  }
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "class.student_added",
    entityType: "class",
    entityId: cls.id,
    metadata: { studentId: student.id },
  });
  revalidatePath(`/admin/classes/${cls.id}`);
  revalidatePath("/admin/classes");
  return { ok: true, message: "Сурагч бүлэгт нэмэгдлээ." };
}

export async function removeClassStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = z.object({ classId: zUuid, studentId: zUuid }).safeParse({
    classId: formData.get("classId"),
    studentId: formData.get("studentId"),
  });
  if (!parsed.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db
    .update(s.classStudents)
    .set({ status: "TRANSFERRED", updatedAt: new Date() })
    .where(and(eq(s.classStudents.classId, parsed.data.classId), eq(s.classStudents.studentId, parsed.data.studentId)));
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "class.student_removed",
    entityType: "class",
    entityId: parsed.data.classId,
    metadata: { studentId: parsed.data.studentId },
  });
  revalidatePath(`/admin/classes/${parsed.data.classId}`);
  return { ok: true, message: "Сурагч бүлгээс хасагдлаа." };
}

export async function addScheduleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = scheduleSchema.safeParse({
    classId: formData.get("classId"),
    dayOfWeek: formData.get("dayOfWeek"),
    startTime: formData.get("startTime"),
    endTime: formData.get("endTime"),
    room: formData.get("room") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [cls] = await db.select().from(s.classes).where(eq(s.classes.id, d.classId)).limit(1);
  if (!cls) return { ok: false, error: "Бүлэг олдсонгүй." };

  // Conflict detection: same class, same teacher, or same room with overlapping time on the same weekday.
  const overlapping = await db
    .select({
      id: s.schedules.id,
      classId: s.schedules.classId,
      className: s.classes.name,
      teacherId: s.classes.teacherId,
      room: s.schedules.room,
      classRoom: s.classes.room,
    })
    .from(s.schedules)
    .innerJoin(s.classes, eq(s.schedules.classId, s.classes.id))
    .where(
      and(
        eq(s.schedules.dayOfWeek, d.dayOfWeek),
        isNull(s.classes.deletedAt),
        ne(s.classes.status, "ARCHIVED"),
        sql`${s.schedules.startTime} < ${d.endTime}`,
        sql`${s.schedules.endTime} > ${d.startTime}`,
      ),
    );
  const classClash = overlapping.find((o) => o.classId === d.classId);
  if (classClash) return { ok: false, error: `Энэ бүлэгт сонгосон цагт хичээл байна (${classClash.className}).` };
  if (cls.teacherId) {
    const teacherClash = overlapping.find((o) => o.teacherId === cls.teacherId);
    if (teacherClash) return { ok: false, error: `Багш тухайн цагт «${teacherClash.className}» бүлэгт хичээл заана. Цаг давхцаж байна.` };
  }
  const roomConflict = overlapping.find((o) => {
    const a = (o.room || o.classRoom || "").trim().toLowerCase();
    const b = (d.room || cls.room || "").trim().toLowerCase();
    return a && b && a === b;
  });
  if (roomConflict) return { ok: false, error: `Танхим тухайн цагт «${roomConflict.className}» бүлэгт ашиглагдаж байна.` };

  await db.insert(s.schedules).values({
    classId: d.classId,
    dayOfWeek: d.dayOfWeek,
    startTime: d.startTime,
    endTime: d.endTime,
    room: d.room || cls.room || null,
  });
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "schedule.added",
    entityType: "class",
    entityId: d.classId,
    metadata: { dayOfWeek: d.dayOfWeek, startTime: d.startTime, endTime: d.endTime },
  });
  revalidatePath(`/admin/classes/${d.classId}`);
  revalidatePath("/admin/classes");
  return { ok: true, message: "Хичээлийн цаг нэмэгдлээ." };
}

export async function deleteScheduleAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = z.object({ id: zUuid, classId: zUuid }).safeParse({ id: formData.get("id"), classId: formData.get("classId") });
  if (!parsed.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db.delete(s.schedules).where(eq(s.schedules.id, parsed.data.id));
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "schedule.deleted",
    entityType: "class",
    entityId: parsed.data.classId,
    metadata: { scheduleId: parsed.data.id },
  });
  revalidatePath(`/admin/classes/${parsed.data.classId}`);
  return { ok: true, message: "Цаг хуваариас хасагдлаа." };
}

/* ───────────── Attendance & grade corrections (audited) ───────────── */

export async function adminUpdateAttendanceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = z
    .object({
      attendanceId: zUuid,
      status: attendanceStatusSchema,
      note: z.string().trim().max(300).optional().default(""),
      noteVisible: z.boolean().optional().default(false),
      reason: z.string().trim().min(2, "Засварын шалтгааныг бичнэ үү.").max(300),
    })
    .safeParse({
      attendanceId: formData.get("attendanceId"),
      status: formData.get("status"),
      note: formData.get("note") ?? "",
      noteVisible: formData.get("noteVisible") === "on" || formData.get("noteVisible") === "true",
      reason: formData.get("reason") ?? "",
    });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [row] = await db
    .select({
      att: s.attendance,
      session: s.attendanceSessions,
      cls: s.classes,
      studentUserId: s.students.userId,
    })
    .from(s.attendance)
    .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
    .innerJoin(s.classes, eq(s.attendanceSessions.classId, s.classes.id))
    .innerJoin(s.students, eq(s.attendance.studentId, s.students.id))
    .where(eq(s.attendance.id, d.attendanceId))
    .limit(1);
  if (!row) return { ok: false, error: "Ирцийн бүртгэл олдсонгүй." };
  if (row.att.status === d.status && (row.att.note ?? "") === d.note && row.att.noteVisibleToStudent === d.noteVisible) {
    return { ok: false, error: "Ямар нэг өөрчлөлт хийгээгүй байна." };
  }
  await db.transaction(async (tx) => {
    await tx
      .update(s.attendance)
      .set({
        status: d.status,
        note: d.note || null,
        noteVisibleToStudent: d.noteVisible,
        markedById: actor.userId,
        updatedAt: new Date(),
      })
      .where(eq(s.attendance.id, row.att.id));
    await tx.insert(s.attendanceHistory).values({
      attendanceId: row.att.id,
      changedById: actor.userId,
      oldStatus: row.att.status,
      newStatus: d.status,
      oldNote: row.att.note,
      newNote: d.note || null,
      reason: d.reason,
    });
  });
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "attendance.admin_edited",
    entityType: "attendance",
    entityId: row.att.id,
    metadata: {
      classId: row.cls.id,
      date: row.session.date,
      oldStatus: row.att.status,
      newStatus: d.status,
      reason: d.reason,
    },
  });
  await notifyUsers(db, [row.studentUserId], {
    type: "ATTENDANCE",
    title: "Ирцийн бүртгэл шинэчлэгдлээ",
    body: `${row.session.date} өдрийн ${row.cls.name} хичээлийн ирцийн мэдээлэл шинэчлэгдсэн.`,
    link: "/student/attendance",
  });
  revalidatePath("/admin/attendance");
  revalidatePath("/admin/audit-logs");
  return { ok: true, message: "Ирцийн бүртгэл засаж, түүхэнд хадгаллаа." };
}

export async function adminUpdateGradeAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = gradeUpdateSchema.safeParse({
    id: formData.get("id"),
    studentId: formData.get("studentId"),
    classId: formData.get("classId"),
    assessmentTitle: formData.get("assessmentTitle"),
    assessmentType: formData.get("assessmentType"),
    score: formData.get("score"),
    maxScore: formData.get("maxScore"),
    weight: formData.get("weight"),
    feedback: formData.get("feedback") ?? "",
    assessedAt: formData.get("assessedAt"),
    reason: formData.get("reason") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.reason.trim().length < 2) {
    return { ok: false, error: "Засварын шалтгааныг бичнэ үү.", fieldErrors: { reason: "Шалтгаанаа бичнэ үү." } };
  }
  const db = await getDb();
  const [row] = await db
    .select({ grade: s.grades, studentUserId: s.students.userId, className: s.classes.name })
    .from(s.grades)
    .innerJoin(s.students, eq(s.grades.studentId, s.students.id))
    .innerJoin(s.classes, eq(s.grades.classId, s.classes.id))
    .where(eq(s.grades.id, d.id))
    .limit(1);
  if (!row) return { ok: false, error: "Дүн олдсонгүй." };
  if (row.grade.studentId !== d.studentId || row.grade.classId !== d.classId) {
    return { ok: false, error: "Сурагч эсвэл бүлгийн мэдээлэл тохирохгүй байна." };
  }
  if (
    row.grade.score === d.score &&
    row.grade.maxScore === d.maxScore &&
    row.grade.assessmentTitle === d.assessmentTitle &&
    row.grade.assessmentType === d.assessmentType &&
    row.grade.weight === d.weight &&
    row.grade.assessedAt === d.assessedAt &&
    (row.grade.feedback || "") === (d.feedback || "")
  ) {
    return { ok: false, error: "Ямар нэг өөрчлөлт хийгээгүй байна." };
  }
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
        gradedById: actor.userId,
        publishedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(s.grades.id, row.grade.id));
    await tx.insert(s.gradeHistory).values({
      gradeId: row.grade.id,
      changedById: actor.userId,
      oldScore: row.grade.score,
      newScore: d.score,
      oldFeedback: row.grade.feedback,
      newFeedback: d.feedback || null,
      reason: d.reason || null,
    });
  });
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "grade.admin_edited",
    entityType: "grade",
    entityId: row.grade.id,
    metadata: {
      studentId: d.studentId,
      classId: d.classId,
      oldScore: row.grade.score,
      newScore: d.score,
      reason: d.reason,
    },
  });
  await notifyUsers(db, [row.studentUserId], {
    type: "GRADE",
    title: "Дүн шинэчлэгдлээ",
    body: `${row.className} — «${d.assessmentTitle}» үнэлгээний дүн шинэчлэгдсэн.`,
    link: "/student/grades",
  });
  revalidatePath("/admin/grades");
  revalidatePath("/admin/audit-logs");
  return { ok: true, message: "Дүн засаж, түүхэнд хадгаллаа." };
}

/* ───────────── Homework (assignments) ───────────── */

export async function saveAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = formData.get("id")?.toString() || "";
  const classIds = formData.getAll("classIds").map(String).filter(Boolean);
  let dueAtIso = formData.get("dueAt")?.toString() ?? "";
  // datetime-local inputs are interpreted in Asia/Ulaanbaatar (UTC+8, no DST)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(dueAtIso)) dueAtIso = `${dueAtIso}:00+08:00`;
  const dueDate = new Date(dueAtIso);
  if (!dueAtIso || Number.isNaN(dueDate.getTime())) return { ok: false, error: "Хугацааг зөв оруулна уу.", fieldErrors: { dueAt: "Хугацаа буруу байна." } };
  dueAtIso = dueDate.toISOString();
  const parsed = assignmentSchema.safeParse({
    title: formData.get("title"),
    instructions: formData.get("instructions"),
    category: formData.get("category") || "Даалгавар",
    dueAt: dueAtIso,
    maxScore: formData.get("maxScore") ?? 100,
    allowLate: formData.get("allowLate"),
    status: formData.get("status"),
    classIds,
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  try {
    const validClasses = await db
      .select({ id: s.classes.id })
      .from(s.classes)
      .where(and(inArray(s.classes.id, d.classIds), isNull(s.classes.deletedAt)));
    if (validClasses.length === 0) return { ok: false, error: "Сонгосон бүлэг олдсонгүй." };
    const cleanClassIds = validClasses.map((c) => c.id);
    let assignmentId = id;
    await db.transaction(async (tx) => {
      if (id) {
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
        await tx.insert(s.assignmentClasses).values(cleanClassIds.map((classId) => ({ assignmentId: id, classId })));
      } else {
        const [created] = await tx
          .insert(s.assignments)
          .values({
            title: d.title,
            instructions: d.instructions,
            category: d.category || "Даалгавар",
            dueAt: new Date(d.dueAt),
            maxScore: d.maxScore,
            allowLate: d.allowLate,
            status: d.status,
            createdById: actor.userId,
          })
          .returning();
        assignmentId = created.id;
        await tx.insert(s.assignmentClasses).values(cleanClassIds.map((classId) => ({ assignmentId: created.id, classId })));
      }
    });

    if (d.status === "PUBLISHED") {
      const enrolled = await db
        .select({ userId: s.students.userId })
        .from(s.classStudents)
        .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
        .where(and(inArray(s.classStudents.classId, cleanClassIds), eq(s.classStudents.status, "ACTIVE")));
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
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: id ? "assignment.updated" : "assignment.created",
      entityType: "assignment",
      entityId: assignmentId,
      metadata: { title: d.title, status: d.status, classIds: cleanClassIds },
    });
    revalidatePath("/admin/homework");
    return { ok: true, message: id ? "Даалгавар шинэчлэгдлээ." : "Даалгавар үүслээ." };
  } catch (err) {
    console.error("saveAssignmentAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа." };
  }
}

export async function archiveAssignmentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db.update(s.assignments).set({ status: "ARCHIVED", updatedAt: new Date() }).where(eq(s.assignments.id, id.data));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "assignment.archived", entityType: "assignment", entityId: id.data });
  revalidatePath("/admin/homework");
  return { ok: true, message: "Даалгавар архивлагдлаа." };
}

export async function adminReviewSubmissionAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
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
    .select({ sub: s.submissions, assignmentTitle: s.assignments.title, maxScore: s.assignments.maxScore, userId: s.students.userId })
    .from(s.submissions)
    .innerJoin(s.assignments, eq(s.submissions.assignmentId, s.assignments.id))
    .innerJoin(s.students, eq(s.submissions.studentId, s.students.id))
    .where(eq(s.submissions.id, d.submissionId))
    .limit(1);
  if (!row) return { ok: false, error: "Илгээлт олдсонгүй." };
  const max = row.maxScore || 100;
  if (d.score != null && d.score > max) return { ok: false, error: `Оноо дээд оноо (${max})-аас хэтрэхгүй.`, fieldErrors: { score: "Оноо хэтэрсэн." } };
  await db
    .update(s.submissions)
    .set({
      score: d.score ?? null,
      feedback: d.feedback || null,
      status: d.status,
      reviewedAt: new Date(),
      reviewedById: actor.userId,
      updatedAt: new Date(),
    })
    .where(eq(s.submissions.id, row.sub.id));
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "submission.reviewed",
    entityType: "submission",
    entityId: row.sub.id,
    metadata: { score: d.score, status: d.status },
  });
  await notifyUsers(db, [row.userId], {
    type: "FEEDBACK",
    title: "Даалгаврын үнэлгээ",
    body: `«${row.assignmentTitle}» даалгаврын илгээлт шалгагдлаа.${d.score != null ? ` Оноо: ${d.score}/${max}` : ""}`,
    link: "/student/homework",
  });
  revalidatePath("/admin/homework");
  return { ok: true, message: "Илгээлтийн үнэлгээ хадгалагдлаа." };
}

/* ───────────── Announcements ───────────── */

async function resolveAnnouncementRecipients(
  audienceType: "ALL" | "ROLE" | "CLASS" | "COURSE",
  targetRole: "ADMIN" | "TEACHER" | "STUDENT" | null,
  classId: string | null,
  courseId: string | null,
): Promise<string[]> {
  const db = await getDb();
  if (audienceType === "ALL") {
    const rows = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.status, "ACTIVE"));
    return rows.map((r) => r.id);
  }
  if (audienceType === "ROLE" && targetRole) {
    const rows = await db
      .select({ id: s.users.id })
      .from(s.users)
      .innerJoin(s.roles, eq(s.users.roleId, s.roles.id))
      .where(and(eq(s.roles.code, targetRole), eq(s.users.status, "ACTIVE")));
    return rows.map((r) => r.id);
  }
  if (audienceType === "CLASS" && classId) {
    const students = await db
      .select({ id: s.users.id })
      .from(s.classStudents)
      .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(and(eq(s.classStudents.classId, classId), eq(s.classStudents.status, "ACTIVE"), eq(s.users.status, "ACTIVE")));
    const teacherUsers = await db
      .select({ id: s.users.id })
      .from(s.classes)
      .innerJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
      .innerJoin(s.users, eq(s.teachers.userId, s.users.id))
      .where(eq(s.classes.id, classId));
    return [...students.map((r) => r.id), ...teacherUsers.map((r) => r.id)];
  }
  if (audienceType === "COURSE" && courseId) {
    const rows = await db
      .select({ id: s.users.id })
      .from(s.classes)
      .innerJoin(s.classStudents, eq(s.classStudents.classId, s.classes.id))
      .innerJoin(s.students, eq(s.classStudents.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(and(eq(s.classes.courseId, courseId), eq(s.classStudents.status, "ACTIVE"), eq(s.users.status, "ACTIVE")));
    return rows.map((r) => r.id);
  }
  return [];
}

export async function saveAnnouncementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = formData.get("id")?.toString() || "";
  const parsed = announcementSchema.safeParse({
    title: formData.get("title"),
    body: formData.get("body"),
    audienceType: formData.get("audienceType") || "ALL",
    targetRole: formData.get("targetRole") ?? "",
    classId: formData.get("classId") ?? "",
    courseId: formData.get("courseId") ?? "",
    isPinned: formData.get("isPinned"),
    publish: formData.get("publish"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  if (d.audienceType === "ROLE" && !d.targetRole) return { ok: false, error: "Хүлээн авагч эрхээ сонгоно уу.", fieldErrors: { targetRole: "Эрхээ сонгоно уу." } };
  if (d.audienceType === "CLASS" && !d.classId) return { ok: false, error: "Бүлгээ сонгоно уу.", fieldErrors: { classId: "Бүлгээ сонгоно уу." } };
  if (d.audienceType === "COURSE" && !d.courseId) return { ok: false, error: "Сургалтаа сонгоно уу.", fieldErrors: { courseId: "Сургалтаа сонгоно уу." } };
  const db = await getDb();
  const publish = d.publish;
  const values = {
    title: d.title,
    body: d.body,
    audienceType: d.audienceType,
    targetRole: d.audienceType === "ROLE" ? d.targetRole || null : null,
    classId: d.audienceType === "CLASS" ? d.classId || null : null,
    courseId: d.audienceType === "COURSE" ? d.courseId || null : null,
    isPinned: d.isPinned,
    publishedAt: publish ? new Date() : null,
    expiresAt: null as Date | null,
    updatedAt: new Date(),
  };
  let annId = id;
  if (id) {
    await db.update(s.announcements).set(values).where(eq(s.announcements.id, id));
  } else {
    const [created] = await db.insert(s.announcements).values({ ...values, authorId: actor.userId }).returning();
    annId = created.id;
  }
  if (publish) {
    const recipients = await resolveAnnouncementRecipients(d.audienceType, d.targetRole || null, values.classId, values.courseId);
    await notifyUsers(db, recipients, {
      type: "ANNOUNCEMENT",
      title: d.title,
      body: d.body.slice(0, 180),
      link: "/student/announcements",
    });
  }
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: id ? "announcement.updated" : "announcement.created",
    entityType: "announcement",
    entityId: annId,
    metadata: { title: d.title, audienceType: d.audienceType, published: publish },
  });
  revalidatePath("/admin/announcements");
  return { ok: true, message: publish ? "Зарлал нийтлэгдлээ." : "Зарлал ноорог хэлбэрээр хадгалагдлаа." };
}

export async function deleteAnnouncementAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db.delete(s.announcements).where(eq(s.announcements.id, id.data));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "announcement.deleted", entityType: "announcement", entityId: id.data });
  revalidatePath("/admin/announcements");
  return { ok: true, message: "Зарлал устгагдлаа." };
}
