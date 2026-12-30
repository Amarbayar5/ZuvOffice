import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";

/** Classes the student is an active member of (excluding soft-deleted classes). */
export async function getStudentClassIds(studentId: string): Promise<string[]> {
  const db = await getDb();
  const rows = await db
    .select({ id: s.classStudents.classId })
    .from(s.classStudents)
    .innerJoin(s.classes, eq(s.classStudents.classId, s.classes.id))
    .where(and(eq(s.classStudents.studentId, studentId), eq(s.classStudents.status, "ACTIVE"), isNull(s.classes.deletedAt)));
  return rows.map((r) => r.id);
}

export async function getStudentClasses(studentId: string) {
  const ids = await getStudentClassIds(studentId);
  if (ids.length === 0) return [];
  const db = await getDb();
  return db
    .select({
      id: s.classes.id,
      name: s.classes.name,
      code: s.classes.code,
      room: s.classes.room,
      status: s.classes.status,
      scheduleNote: s.classes.scheduleNote,
      startDate: s.classes.startDate,
      endDate: s.classes.endDate,
      courseId: s.courses.id,
      courseTitle: s.courses.title,
      courseCategory: s.courses.category,
      courseDuration: s.courses.duration,
      teacherLast: s.users.lastName,
      teacherFirst: s.users.firstName,
      teacherSpecialization: s.teachers.specialization,
    })
    .from(s.classes)
    .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
    .leftJoin(s.teachers, eq(s.classes.teacherId, s.teachers.id))
    .leftJoin(s.users, eq(s.teachers.userId, s.users.id))
    .where(inArray(s.classes.id, ids))
    .orderBy(sql`case when ${s.classes.status} = 'ACTIVE' then 0 when ${s.classes.status} = 'UPCOMING' then 1 else 2 end`, asc(s.classes.name));
}
