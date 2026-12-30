import { and, asc, eq, inArray, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";

/** Class IDs a teacher owns directly or via teacher_classes (excluding soft-deleted classes). */
export async function getTeacherClassIds(teacherId: string): Promise<string[]> {
  const db = await getDb();
  const direct = await db
    .select({ id: s.classes.id })
    .from(s.classes)
    .where(and(eq(s.classes.teacherId, teacherId), isNull(s.classes.deletedAt)));
  const via = await db.select({ id: s.teacherClasses.classId }).from(s.teacherClasses).where(eq(s.teacherClasses.teacherId, teacherId));
  const ids = [...new Set([...direct.map((r) => r.id), ...via.map((r) => r.id)])];
  if (ids.length === 0) return [];
  const valid = await db
    .select({ id: s.classes.id })
    .from(s.classes)
    .where(and(inArray(s.classes.id, ids), isNull(s.classes.deletedAt)));
  return valid.map((r) => r.id);
}

export async function getTeacherClasses(teacherId: string) {
  const ids = await getTeacherClassIds(teacherId);
  if (ids.length === 0) return [];
  const db = await getDb();
  return db
    .select({
      id: s.classes.id,
      name: s.classes.name,
      code: s.classes.code,
      room: s.classes.room,
      capacity: s.classes.capacity,
      status: s.classes.status,
      scheduleNote: s.classes.scheduleNote,
      startDate: s.classes.startDate,
      endDate: s.classes.endDate,
      courseTitle: s.courses.title,
      courseCategory: s.courses.category,
    })
    .from(s.classes)
    .innerJoin(s.courses, eq(s.classes.courseId, s.courses.id))
    .where(inArray(s.classes.id, ids))
    .orderBy(sql`case when ${s.classes.status} = 'ACTIVE' then 0 when ${s.classes.status} = 'UPCOMING' then 1 else 2 end`, asc(s.classes.name));
}
