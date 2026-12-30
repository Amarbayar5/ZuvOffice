import { NextResponse } from "next/server";
import { and, eq, inArray, isNull } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { getSession, getStudentContext, getTeacherContext } from "@/lib/auth/session";
import { readStoredFile } from "@/lib/storage";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function canAccess(
  file: typeof s.files.$inferSelect,
  session: Awaited<ReturnType<typeof getSession>>,
): Promise<boolean> {
  if (file.isPublic) return true;
  if (!session) return false;
  if (session.role === "ADMIN") return true;
  if (file.uploadedById === session.userId) return true;
  const db = await getDb();

  if (session.role === "STUDENT") {
    const student = await getStudentContext(session.userId);
    if (!student) return false;
    // Own submission attachments
    const own = await db
      .select({ id: s.submissions.id })
      .from(s.submissions)
      .where(and(eq(s.submissions.fileId, file.id), eq(s.submissions.studentId, student.id)))
      .limit(1);
    if (own.length > 0) return true;
    // Learning materials visible to students for a class the student attends
    const mats = await db
      .select({ id: s.learningMaterials.id })
      .from(s.learningMaterials)
      .innerJoin(s.classStudents, eq(s.classStudents.classId, s.learningMaterials.classId))
      .where(
        and(
          eq(s.learningMaterials.fileId, file.id),
          eq(s.learningMaterials.visibleToStudents, true),
          eq(s.classStudents.studentId, student.id),
          eq(s.classStudents.status, "ACTIVE"),
        ),
      )
      .limit(1);
    return mats.length > 0;
  }

  if (session.role === "TEACHER") {
    const teacher = await getTeacherContext(session.userId);
    if (!teacher) return false;
    const ownClasses = await db
      .select({ id: s.classes.id })
      .from(s.classes)
      .where(and(eq(s.classes.teacherId, teacher.id), isNull(s.classes.deletedAt)));
    const viaLinks = await db
      .select({ id: s.teacherClasses.classId })
      .from(s.teacherClasses)
      .where(eq(s.teacherClasses.teacherId, teacher.id));
    const classIds = [...new Set([...ownClasses.map((c) => c.id), ...viaLinks.map((c) => c.id)])];
    if (classIds.length === 0) return false;
    // Submissions from students in teacher's classes
    const sub = await db
      .select({ id: s.submissions.id })
      .from(s.submissions)
      .innerJoin(s.classStudents, eq(s.classStudents.studentId, s.submissions.studentId))
      .where(
        and(
          eq(s.submissions.fileId, file.id),
          inArray(s.classStudents.classId, classIds),
          eq(s.classStudents.status, "ACTIVE"),
        ),
      )
      .limit(1);
    if (sub.length > 0) return true;
    // Learning materials for teacher's classes
    const mats = await db
      .select({ id: s.learningMaterials.id })
      .from(s.learningMaterials)
      .where(and(eq(s.learningMaterials.fileId, file.id), inArray(s.learningMaterials.classId, classIds)))
      .limit(1);
    return mats.length > 0;
  }
  return false;
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.string().uuid().safeParse(id).success) {
    return NextResponse.json({ error: "Файл олдсонгүй." }, { status: 404 });
  }
  const db = await getDb();
  const [file] = await db.select().from(s.files).where(eq(s.files.id, id)).limit(1);
  // Unknown and unauthorized both return 404 to avoid leaking file existence (IDOR protection).
  if (!file) return NextResponse.json({ error: "Файл олдсонгүй." }, { status: 404 });
  const session = await getSession();
  const allowed = await canAccess(file, session);
  if (!allowed) {
    if (!session) return NextResponse.json({ error: "Нэвтрэх шаардлагатай." }, { status: 401 });
    return NextResponse.json({ error: "Файл олдсонгүй." }, { status: 404 });
  }
  const buffer = await readStoredFile(file.storageKey);
  if (!buffer) return NextResponse.json({ error: "Файл олдсонгүй." }, { status: 404 });

  const inlineTypes = ["application/pdf", "image/jpeg", "image/png", "image/webp", "text/plain"];
  const disposition = inlineTypes.includes(file.mimeType) ? "inline" : "attachment";
  const encoded = encodeURIComponent(file.originalName).replace(/['()]/g, escape);
  return new NextResponse(new Uint8Array(buffer), {
    status: 200,
    headers: {
      "Content-Type": file.mimeType,
      "Content-Length": String(buffer.length),
      "Content-Disposition": `${disposition}; filename*=UTF-8''${encoded}`,
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cache-Control": file.isPublic ? "public, max-age=3600" : "private, no-store",
    },
  });
}
