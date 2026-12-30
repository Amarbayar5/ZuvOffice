"use server";

import bcrypt from "bcryptjs";
import { and, eq, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { logAudit } from "@/lib/audit";
import { revokeUserSessions, requireActionUser } from "@/lib/auth/session";
import { notifyUsers } from "@/lib/notifications";
import { parseCsv } from "@/lib/csv";
import {
  fieldErrors,
  studentCreateSchema,
  studentUpdateSchema,
  teacherCreateSchema,
  teacherUpdateSchema,
  zEmail,
  zPassword,
  zDate,
  zName,
  zOptionalPhone,
  zPhone,
} from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { z } from "zod";

const DENIED: ActionState = { ok: false, error: "Энэ үйлдлийг хийх эрх хүрэхгүй байна." };

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

async function roleId(code: "STUDENT" | "TEACHER" | "ADMIN"): Promise<string> {
  const db = await getDb();
  const [r] = await db.select({ id: s.roles.id }).from(s.roles).where(eq(s.roles.code, code)).limit(1);
  if (!r) throw new Error("Role missing");
  return r.id;
}

function dob(v: string): Date {
  return new Date(`${v}T00:00:00Z`);
}

export async function createStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = studentCreateSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    dateOfBirth: formData.get("dateOfBirth"),
    grade: formData.get("grade"),
    guardianName: formData.get("guardianName"),
    guardianRelationship: formData.get("guardianRelationship"),
    guardianPhone: formData.get("guardianPhone"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  try {
    const existing = await db.select({ id: s.users.id }).from(s.users).where(sql`lower(${s.users.email}) = ${d.email}`).limit(1);
    if (existing.length > 0) return { ok: false, error: "Энэ имэйл хаягаар бүртгэл үүссэн байна.", fieldErrors: { email: "Имэйл давхардсан байна." } };
    const passwordHash = await bcrypt.hash(d.password, 12);
    const rid = await roleId("STUDENT");
    const created = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(s.users)
        .values({
          roleId: rid,
          email: d.email,
          passwordHash,
          firstName: d.firstName,
          lastName: d.lastName,
          phone: d.phone || null,
          status: "ACTIVE",
          mustChangePassword: true,
        })
        .returning();
      const year = new Date().getFullYear();
      const code = `ZUV-S-${year}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
      const [student] = await tx
        .insert(s.students)
        .values({
          userId: user.id,
          studentCode: code,
          dateOfBirth: d.dateOfBirth,
          grade: d.grade,
          enrollmentStatus: "ACTIVE",
          enrolledAt: new Date().toISOString().slice(0, 10),
        })
        .returning();
      await tx.insert(s.guardians).values({
        studentId: student.id,
        fullName: d.guardianName,
        relationship: d.guardianRelationship,
        phone: d.guardianPhone,
        isPrimary: true,
        isEmergencyContact: true,
      });
      return { user, student };
    });
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "student.created",
      entityType: "student",
      entityId: created.student.id,
      metadata: { email: d.email, code: created.student.studentCode },
    });
    revalidatePath("/admin/students");
    revalidatePath("/admin/dashboard");
    return { ok: true, message: "Сурагч амжилттай бүртгэгдлээ. Нэвтрэх мэдээллийг сурагч / эцэг эхэд хүргэнэ үү." };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "Имэйл эсвэл код давхардсан байна. Дахин оролдоно уу." };
    console.error("createStudentAction", err);
    return { ok: false, error: "Сурагч бүртгэхэд алдаа гарлаа. Дахин оролдоно уу." };
  }
}

export async function updateStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = studentUpdateSchema.safeParse({
    id: formData.get("id"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    dateOfBirth: formData.get("dateOfBirth"),
    grade: formData.get("grade"),
    guardianName: formData.get("guardianName"),
    guardianRelationship: formData.get("guardianRelationship"),
    guardianPhone: formData.get("guardianPhone"),
    enrollmentStatus: formData.get("enrollmentStatus"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  try {
    const [student] = await db.select().from(s.students).where(and(eq(s.students.id, d.id), sql`${s.students.deletedAt} is null`)).limit(1);
    if (!student) return { ok: false, error: "Сурагч олдсонгүй." };
    const dup = await db
      .select({ id: s.users.id })
      .from(s.users)
      .where(and(sql`lower(${s.users.email}) = ${d.email}`, sql`${s.users.id} <> ${student.userId}`))
      .limit(1);
    if (dup.length > 0) return { ok: false, error: "Энэ имэйл өөр бүртгэлд ашиглагдсан байна.", fieldErrors: { email: "Имэйл давхардсан байна." } };

    await db.transaction(async (tx) => {
      await tx
        .update(s.users)
        .set({ firstName: d.firstName, lastName: d.lastName, email: d.email, phone: d.phone || null, updatedAt: new Date() })
        .where(eq(s.users.id, student.userId));
      await tx
        .update(s.students)
        .set({
          dateOfBirth: d.dateOfBirth,
          grade: d.grade,
          enrollmentStatus: d.enrollmentStatus,
          updatedAt: new Date(),
        })
        .where(eq(s.students.id, student.id));
      const [g] = await tx.select().from(s.guardians).where(eq(s.guardians.studentId, student.id)).limit(1);
      if (g) {
        await tx
          .update(s.guardians)
          .set({ fullName: d.guardianName, relationship: d.guardianRelationship, phone: d.guardianPhone, updatedAt: new Date() })
          .where(eq(s.guardians.id, g.id));
      } else {
        await tx.insert(s.guardians).values({
          studentId: student.id,
          fullName: d.guardianName,
          relationship: d.guardianRelationship,
          phone: d.guardianPhone,
        });
      }
    });
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "student.updated",
      entityType: "student",
      entityId: student.id,
      metadata: { grade: d.grade, enrollmentStatus: d.enrollmentStatus },
    });
    revalidatePath("/admin/students");
    revalidatePath(`/admin/students/${student.id}`);
    return { ok: true, message: "Сурагчийн мэдээлэл шинэчлэгдлээ." };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "Имэйл давхардсан байна." };
    console.error("updateStudentAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа. Дахин оролдоно уу." };
  }
}

export async function archiveStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  const [student] = await db.select().from(s.students).where(eq(s.students.id, id.data)).limit(1);
  if (!student) return { ok: false, error: "Сурагч олдсонгүй." };
  await db.transaction(async (tx) => {
    await tx
      .update(s.students)
      .set({ enrollmentStatus: "ARCHIVED", deletedAt: new Date(), updatedAt: new Date() })
      .where(eq(s.students.id, student.id));
    await tx.update(s.users).set({ status: "INACTIVE", updatedAt: new Date() }).where(eq(s.users.id, student.userId));
  });
  await revokeUserSessions(student.userId);
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "student.archived", entityType: "student", entityId: student.id });
  revalidatePath("/admin/students");
  return { ok: true, message: "Сурагч архивлаж, нэвтрэх эрх хаагдлаа." };
}

export async function restoreStudentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  const [student] = await db.select().from(s.students).where(eq(s.students.id, id.data)).limit(1);
  if (!student) return { ok: false, error: "Сурагч олдсонгүй." };
  await db.transaction(async (tx) => {
    await tx
      .update(s.students)
      .set({ enrollmentStatus: "ACTIVE", deletedAt: null, updatedAt: new Date() })
      .where(eq(s.students.id, student.id));
    await tx.update(s.users).set({ status: "ACTIVE", updatedAt: new Date() }).where(eq(s.users.id, student.userId));
  });
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "student.restored", entityType: "student", entityId: student.id });
  revalidatePath("/admin/students");
  return { ok: true, message: "Сурагч сэргээгдлээ." };
}

const importRowSchema = z.object({
  lastName: zName,
  firstName: zName,
  email: zEmail,
  phone: zOptionalPhone,
  dateOfBirth: zDate,
  grade: z.string().trim().min(1).max(40),
  guardianName: z.string().trim().min(1).max(100),
  guardianRelationship: z.string().trim().min(1).max(40).default("Асран хамгаалагч"),
  guardianPhone: zPhone,
  password: z.union([z.string().length(0), zPassword]).optional(),
});

const CSV_HEADERS = [
  "lastName", "firstName", "email", "phone", "dateOfBirth", "grade", "guardianName", "guardianRelationship", "guardianPhone", "password",
];

/** Bulk student import from CSV. Each row is validated and created atomically per row; errors are reported with row numbers. */
export async function importStudentsCsvAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const file = formData.get("file");
  if (!(file instanceof File) || file.size === 0) return { ok: false, error: "CSV файл сонгоно уу." };
  if (file.size > 2 * 1024 * 1024) return { ok: false, error: "CSV файл 2 MB-аас бага байх ёстой." };
  const text = await file.text();
  const rows = parseCsv(text);
  if (rows.length < 2) return { ok: false, error: "CSV файл хоосон эсвэл зөвхөн гарчгийн мөртэй байна." };
  const headers = rows[0].map((h) => h.trim());
  const missing = CSV_HEADERS.filter((h) => h !== "password" && !headers.includes(h));
  if (missing.length > 0) return { ok: false, error: `CSV гарчиг дутуу байна: ${missing.join(", ")}` };
  if (rows.length - 1 > 300) return { ok: false, error: "Нэг удаад 300 хүртэл сурагч импортолно." };

  const db = await getDb();
  const rid = await roleId("STUDENT");
  const year = new Date().getFullYear();
  let imported = 0;
  const errors: string[] = [];

  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      obj[h] = r[idx] ?? "";
    });
    const parsed = importRowSchema.safeParse(obj);
    if (!parsed.success) {
      errors.push(`${i + 1}-р мөр: ${parsed.error.issues[0]?.message ?? "буруу өгөгдөл"}`);
      continue;
    }
    const d = parsed.data;
    try {
      const existing = await db.select({ id: s.users.id }).from(s.users).where(sql`lower(${s.users.email}) = ${d.email}`).limit(1);
      if (existing.length > 0) {
        errors.push(`${i + 1}-р мөр: ${d.email} имэйл аль хэдийн бүртгэлтэй байна`);
        continue;
      }
      const plain = d.password && d.password.length >= 8 ? d.password : `Zuv${Math.floor(100000 + Math.random() * 899999)}!`;
      const passwordHash = await bcrypt.hash(plain, 12);
      await db.transaction(async (tx) => {
        const [user] = await tx
          .insert(s.users)
          .values({
            roleId: rid,
            email: d.email,
            passwordHash,
            firstName: d.firstName,
            lastName: d.lastName,
            phone: d.phone || null,
            status: "ACTIVE",
            mustChangePassword: true,
          })
          .returning();
        const code = `ZUV-S-${year}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
        const [student] = await tx
          .insert(s.students)
          .values({
            userId: user.id,
            studentCode: code,
            dateOfBirth: d.dateOfBirth,
            grade: d.grade,
            enrollmentStatus: "ACTIVE",
            enrolledAt: new Date().toISOString().slice(0, 10),
          })
          .returning();
        await tx.insert(s.guardians).values({
          studentId: student.id,
          fullName: d.guardianName,
          relationship: d.guardianRelationship,
          phone: d.guardianPhone,
          isPrimary: true,
        });
      });
      imported++;
    } catch (err) {
      if (isUniqueViolation(err)) errors.push(`${i + 1}-р мөр: давхардсан мэдээлэл`);
      else console.error("CSV row error", err);
    }
  }

  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "student.csv_imported",
    entityType: "student",
    metadata: { imported, failed: errors.length },
  });
  revalidatePath("/admin/students");
  if (imported === 0) {
    return { ok: false, error: `Ямар ч сурагч импортлогдсонгүй. ${errors.slice(0, 5).join(" · ")}`, data: { errors } };
  }
  return {
    ok: true,
    message: `${imported} сурагч амжилттай импортлогдлоо.${errors.length ? ` ${errors.length} мөр алгасагдсан.` : ""} Анхны нэвтрэхэд нууц үг солихыг шаардана.`,
    data: { imported, errors: errors.slice(0, 20) },
  };
}

export async function createTeacherAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = teacherCreateSchema.safeParse({
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    specialization: formData.get("specialization") ?? "",
    bio: formData.get("bio") ?? "",
    qualifications: formData.get("qualifications") ?? "",
    password: formData.get("password"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  try {
    const existing = await db.select({ id: s.users.id }).from(s.users).where(sql`lower(${s.users.email}) = ${d.email}`).limit(1);
    if (existing.length > 0) return { ok: false, error: "Энэ имэйл хаягаар бүртгэл үүссэн байна.", fieldErrors: { email: "Имэйл давхардсан байна." } };
    const passwordHash = await bcrypt.hash(d.password, 12);
    const rid = await roleId("TEACHER");
    const created = await db.transaction(async (tx) => {
      const [user] = await tx
        .insert(s.users)
        .values({
          roleId: rid,
          email: d.email,
          passwordHash,
          firstName: d.firstName,
          lastName: d.lastName,
          phone: d.phone || null,
          status: "ACTIVE",
          mustChangePassword: true,
        })
        .returning();
      const [teacher] = await tx
        .insert(s.teachers)
        .values({
          userId: user.id,
          teacherCode: `ZUV-T-${new Date().getFullYear()}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`,
          specialization: d.specialization || null,
          bio: d.bio || null,
          qualifications: d.qualifications || null,
          isPublic: true,
        })
        .returning();
      return { user, teacher };
    });
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: "teacher.created",
      entityType: "teacher",
      entityId: created.teacher.id,
      metadata: { email: d.email },
    });
    revalidatePath("/admin/teachers");
    return { ok: true, message: "Багшийн бүртгэл үүслээ. Нэвтрэх мэдээллийг багшид хүргэнэ үү." };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "Имэйл давхардсан байна." };
    console.error("createTeacherAction", err);
    return { ok: false, error: "Багш бүртгэхэд алдаа гарлаа." };
  }
}

export async function updateTeacherAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = teacherUpdateSchema.safeParse({
    id: formData.get("id"),
    firstName: formData.get("firstName"),
    lastName: formData.get("lastName"),
    email: formData.get("email"),
    phone: formData.get("phone") ?? "",
    specialization: formData.get("specialization") ?? "",
    bio: formData.get("bio") ?? "",
    qualifications: formData.get("qualifications") ?? "",
    isPublic: formData.get("isPublic"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  try {
    const [teacher] = await db.select().from(s.teachers).where(eq(s.teachers.id, d.id)).limit(1);
    if (!teacher) return { ok: false, error: "Багш олдсонгүй." };
    const dup = await db
      .select({ id: s.users.id })
      .from(s.users)
      .where(and(sql`lower(${s.users.email}) = ${d.email}`, sql`${s.users.id} <> ${teacher.userId}`))
      .limit(1);
    if (dup.length > 0) return { ok: false, error: "Энэ имэйл өөр бүртгэлд ашиглагдсан байна.", fieldErrors: { email: "Имэйл давхардсан байна." } };
    await db.transaction(async (tx) => {
      await tx
        .update(s.users)
        .set({ firstName: d.firstName, lastName: d.lastName, email: d.email, phone: d.phone || null, updatedAt: new Date() })
        .where(eq(s.users.id, teacher.userId));
      await tx
        .update(s.teachers)
        .set({
          specialization: d.specialization || null,
          bio: d.bio || null,
          qualifications: d.qualifications || null,
          isPublic: d.isPublic,
          updatedAt: new Date(),
        })
        .where(eq(s.teachers.id, teacher.id));
    });
    await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "teacher.updated", entityType: "teacher", entityId: teacher.id });
    revalidatePath("/admin/teachers");
    return { ok: true, message: "Багшийн мэдээлэл шинэчлэгдлээ." };
  } catch (err) {
    if (isUniqueViolation(err)) return { ok: false, error: "Имэйл давхардсан байна." };
    console.error("updateTeacherAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа." };
  }
}

export async function archiveTeacherAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  const [teacher] = await db.select().from(s.teachers).where(eq(s.teachers.id, id.data)).limit(1);
  if (!teacher) return { ok: false, error: "Багш олдсонгүй." };
  await db.transaction(async (tx) => {
    await tx.update(s.teachers).set({ deletedAt: new Date(), isPublic: false, updatedAt: new Date() }).where(eq(s.teachers.id, teacher.id));
    await tx.update(s.users).set({ status: "INACTIVE", updatedAt: new Date() }).where(eq(s.users.id, teacher.userId));
  });
  await revokeUserSessions(teacher.userId);
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "teacher.archived", entityType: "teacher", entityId: teacher.id });
  revalidatePath("/admin/teachers");
  return { ok: true, message: "Багш архивлаж, нэвтрэх эрх хаагдлаа." };
}

export async function restoreTeacherAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = z.string().uuid().safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  const [teacher] = await db.select().from(s.teachers).where(eq(s.teachers.id, id.data)).limit(1);
  if (!teacher) return { ok: false, error: "Багш олдсонгүй." };
  await db.transaction(async (tx) => {
    await tx.update(s.teachers).set({ deletedAt: null, isPublic: true, updatedAt: new Date() }).where(eq(s.teachers.id, teacher.id));
    await tx.update(s.users).set({ status: "ACTIVE", updatedAt: new Date() }).where(eq(s.users.id, teacher.userId));
  });
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "teacher.restored", entityType: "teacher", entityId: teacher.id });
  revalidatePath("/admin/teachers");
  return { ok: true, message: "Багш сэргээгдлээ." };
}

/** Admin-initiated password reset for any non-admin or admin account. Revokes sessions and forces change on next login. */
export async function adminResetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = z.object({ userId: z.string().uuid(), newPassword: zPassword }).safeParse({
    userId: formData.get("userId"),
    newPassword: formData.get("newPassword"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const db = await getDb();
  const [target] = await db.select().from(s.users).where(eq(s.users.id, parsed.data.userId)).limit(1);
  if (!target) return { ok: false, error: "Хэрэглэгч олдсонгүй." };
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db.update(s.users).set({ passwordHash, mustChangePassword: true, updatedAt: new Date() }).where(eq(s.users.id, target.id));
  await revokeUserSessions(target.id);
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "user.password_reset_by_admin",
    entityType: "user",
    entityId: target.id,
  });
  await notifyUsers(db, [target.id], {
    type: "SYSTEM",
    title: "Нууц үг шинэчлэгдлээ",
    body: "Захиргаа таны нууц үгийг шинэчилсэн. Шинэ нууц үгээрээ нэвтэрч, дараа нь солино уу.",
    link: "/auth/login",
  });
  return { ok: true, message: "Нууц үг шинэчлэгдэж, хэрэглэгчийн сесссүүд хаагдлаа." };
}
