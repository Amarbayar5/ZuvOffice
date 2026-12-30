import { and, asc, desc, eq, gte, inArray, isNull, lte, sql, type SQL } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { getSession, getTeacherContext } from "@/lib/auth/session";
import { csvResponse, toCsv } from "@/lib/csv";
import { logAudit } from "@/lib/audit";
import { todayISO, addDaysISO } from "@/lib/format";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

async function teacherClassIds(teacherId: string): Promise<string[]> {
  const db = await getDb();
  const direct = await db
    .select({ id: s.classes.id })
    .from(s.classes)
    .where(and(eq(s.classes.teacherId, teacherId), isNull(s.classes.deletedAt)));
  const via = await db.select({ id: s.teacherClasses.classId }).from(s.teacherClasses).where(eq(s.teacherClasses.teacherId, teacherId));
  return [...new Set([...direct.map((c) => c.id), ...via.map((c) => c.id)])];
}

export async function GET(request: Request) {
  const session = await getSession();
  if (!session) return new Response("Нэвтрэх шаардлагатай.", { status: 401 });
  const url = new URL(request.url);
  const type = url.searchParams.get("type") ?? "";
  const classId = url.searchParams.get("classId") ?? "";
  const from = url.searchParams.get("from") ?? "";
  const to = url.searchParams.get("to") ?? "";
  if (classId && !UUID_RE.test(classId)) return new Response("Буруу хүсэлт.", { status: 400 });
  if ((from && !DATE_RE.test(from)) || (to && !DATE_RE.test(to))) return new Response("Огноо буруу байна.", { status: 400 });

  const db = await getDb();
  let scopeClassIds: string[] | null = null;
  if (session.role === "TEACHER") {
    const teacher = await getTeacherContext(session.userId);
    if (!teacher) return new Response("Хандах эрхгүй.", { status: 403 });
    scopeClassIds = await teacherClassIds(teacher.id);
  } else if (session.role !== "ADMIN") {
    return new Response("Хандах эрхгүй.", { status: 403 });
  }

  if (type === "students") {
    if (session.role !== "ADMIN") return new Response("Хандах эрхгүй.", { status: 403 });
    const rows = await db
      .select({
        code: s.students.studentCode,
        lastName: s.users.lastName,
        firstName: s.users.firstName,
        email: s.users.email,
        phone: s.users.phone,
        dob: s.students.dateOfBirth,
        grade: s.students.grade,
        enrollment: s.students.enrollmentStatus,
        guardianName: s.guardians.fullName,
        guardianPhone: s.guardians.phone,
        guardianRel: s.guardians.relationship,
        createdAt: s.students.createdAt,
      })
      .from(s.students)
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .leftJoin(s.guardians, eq(s.guardians.studentId, s.students.id))
      .where(isNull(s.students.deletedAt))
      .orderBy(asc(s.users.lastName), asc(s.users.firstName));
    const csv = toCsv(
      ["studentCode", "lastName", "firstName", "email", "phone", "dateOfBirth", "grade", "enrollmentStatus", "guardianName", "guardianRelationship", "guardianPhone", "createdAt"],
      rows.map((r) => [r.code, r.lastName, r.firstName, r.email, r.phone ?? "", r.dob, r.grade, r.enrollment, r.guardianName ?? "", r.guardianRel ?? "", r.guardianPhone ?? "", r.createdAt.toISOString()]),
    );
    await logAudit(db, { actorId: session.userId, actorRole: session.role, action: "export.students", entityType: "student", metadata: { rows: rows.length } });
    return csvResponse(`zuv-students-${todayISO()}.csv`, csv);
  }

  if (type === "grades") {
    const conds: SQL[] = [];
    if (classId) conds.push(eq(s.grades.classId, classId));
    if (scopeClassIds) {
      if (scopeClassIds.length === 0) return new Response("Хандах эрхгүй.", { status: 403 });
      conds.push(inArray(s.grades.classId, scopeClassIds));
    }
    const rows = await db
      .select({
        studentCode: s.students.studentCode,
        lastName: s.users.lastName,
        firstName: s.users.firstName,
        className: s.classes.name,
        classCode: s.classes.code,
        assessmentTitle: s.grades.assessmentTitle,
        assessmentType: s.grades.assessmentType,
        score: s.grades.score,
        maxScore: s.grades.maxScore,
        weight: s.grades.weight,
        feedback: s.grades.feedback,
        assessedAt: s.grades.assessedAt,
      })
      .from(s.grades)
      .innerJoin(s.students, eq(s.grades.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .innerJoin(s.classes, eq(s.grades.classId, s.classes.id))
      .where(conds.length ? and(...conds) : undefined)
      .orderBy(asc(s.classes.name), asc(s.users.lastName), desc(s.grades.assessedAt));
    const csv = toCsv(
      ["studentCode", "lastName", "firstName", "className", "classCode", "assessmentTitle", "assessmentType", "score", "maxScore", "weight", "percent", "feedback", "assessedAt"],
      rows.map((r) => [r.studentCode, r.lastName, r.firstName, r.className, r.classCode, r.assessmentTitle, r.assessmentType, r.score, r.maxScore, r.weight, ((r.score / r.maxScore) * 100).toFixed(1), r.feedback ?? "", r.assessedAt]),
    );
    await logAudit(db, { actorId: session.userId, actorRole: session.role, action: "export.grades", entityType: "grade", metadata: { rows: rows.length, classId: classId || null } });
    return csvResponse(`zuv-grades-${todayISO()}.csv`, csv);
  }

  if (type === "attendance") {
    const conds: SQL[] = [];
    if (classId) conds.push(eq(s.attendanceSessions.classId, classId));
    if (scopeClassIds) {
      if (scopeClassIds.length === 0) return new Response("Хандах эрхгүй.", { status: 403 });
      conds.push(inArray(s.attendanceSessions.classId, scopeClassIds));
    }
    const end = to || todayISO();
    const start = from || addDaysISO(end, -60);
    conds.push(gte(s.attendanceSessions.date, start), lte(s.attendanceSessions.date, end));
    const rows = await db
      .select({
        date: s.attendanceSessions.date,
        className: s.classes.name,
        classCode: s.classes.code,
        studentCode: s.students.studentCode,
        lastName: s.users.lastName,
        firstName: s.users.firstName,
        status: s.attendance.status,
        note: s.attendance.note,
      })
      .from(s.attendance)
      .innerJoin(s.attendanceSessions, eq(s.attendance.sessionId, s.attendanceSessions.id))
      .innerJoin(s.classes, eq(s.attendanceSessions.classId, s.classes.id))
      .innerJoin(s.students, eq(s.attendance.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .where(and(...conds))
      .orderBy(desc(s.attendanceSessions.date), asc(s.classes.name), asc(s.users.lastName));
    const csv = toCsv(
      ["date", "className", "classCode", "studentCode", "lastName", "firstName", "status", "note"],
      rows.map((r) => [r.date, r.className, r.classCode, r.studentCode, r.lastName, r.firstName, r.status, r.note ?? ""]),
    );
    await logAudit(db, { actorId: session.userId, actorRole: session.role, action: "export.attendance", entityType: "attendance", metadata: { rows: rows.length, classId: classId || null, from: start, to: end } });
    return csvResponse(`zuv-attendance-${start}_${end}.csv`, csv);
  }

  if (type === "finance") {
    if (session.role !== "ADMIN") return new Response("Хандах эрхгүй.", { status: 403 });
    const rows = await db
      .select({
        invoiceTitle: s.invoices.title,
        studentCode: s.students.studentCode,
        lastName: s.users.lastName,
        firstName: s.users.firstName,
        amount: s.invoices.amount,
        dueDate: s.invoices.dueDate,
        status: s.invoices.status,
        paid: sql<string>`coalesce((select sum(${s.payments.amount}) from ${s.payments} where ${s.payments.invoiceId} = ${s.invoices.id}), 0)`,
        method: s.payments.method,
        paidAt: s.payments.paidAt,
        reference: s.payments.reference,
      })
      .from(s.invoices)
      .innerJoin(s.students, eq(s.invoices.studentId, s.students.id))
      .innerJoin(s.users, eq(s.students.userId, s.users.id))
      .leftJoin(s.payments, eq(s.payments.invoiceId, s.invoices.id))
      .orderBy(desc(s.invoices.createdAt));
    const csv = toCsv(
      ["invoiceTitle", "studentCode", "lastName", "firstName", "amount", "dueDate", "status", "paidTotal", "paymentMethod", "paymentDate", "reference"],
      rows.map((r) => [r.invoiceTitle, r.studentCode, r.lastName, r.firstName, r.amount, r.dueDate, r.status, r.paid, r.method ?? "", r.paidAt ?? "", r.reference ?? ""]),
    );
    await logAudit(db, { actorId: session.userId, actorRole: session.role, action: "export.finance", entityType: "invoice", metadata: { rows: rows.length } });
    return csvResponse(`zuv-finance-${todayISO()}.csv`, csv);
  }

  return new Response("Буруу төрөл.", { status: 400 });
}
