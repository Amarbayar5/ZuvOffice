"use server";

import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { requestMeta } from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { notifyAdmins } from "@/lib/notifications";
import { rateLimit } from "@/lib/security/rate-limit";
import { applySchema, contactSchema, fieldErrors } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";

function newApplicationCode(): string {
  const year = new Date().getFullYear();
  const random = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `ZUV-APP-${year}-${random}`;
}

export async function submitApplicationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const raw = {
    studentFullName: formData.get("studentFullName"),
    dateOfBirth: formData.get("dateOfBirth"),
    grade: formData.get("grade"),
    guardianName: formData.get("guardianName"),
    guardianPhone: formData.get("guardianPhone"),
    email: formData.get("email"),
    courseId: formData.get("courseId"),
    message: formData.get("message") ?? "",
    privacyConsent: formData.get("privacyConsent") === "on",
    website: formData.get("website") ?? "",
  };
  const parsed = applySchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Мэдээллээ бүрэн, зөв бөглөнө үү.", fieldErrors: fieldErrors(parsed.error) };
  }
  const data = parsed.data;
  const db = await getDb();
  const meta = await requestMeta();

  // Honeypot: bots fill hidden inputs; respond with a soft success without storing.
  if (data.website) {
    return { ok: true, message: "Хүсэлт хүлээн авлаа.", data: { applicationCode: "—" } };
  }

  const limiter = rateLimit(`apply:${meta.ip ?? "unknown"}`, 5, 10 * 60 * 1000);
  if (!limiter.allowed) {
    return { ok: false, error: "Хэт олон хүсэлт илгээсэн байна. Хэсэг хугацааны дараа дахин оролдоно уу." };
  }

  // DOB sanity: 4–70 years old and not in the future
  const dob = new Date(`${data.dateOfBirth}T00:00:00Z`);
  const ageMs = Date.now() - dob.getTime();
  const years = ageMs / (365.25 * 24 * 3600 * 1000);
  if (years < 4 || years > 70) {
    return { ok: false, error: "Төрсөн огноог шалгана уу.", fieldErrors: { dateOfBirth: "Төрсөн огноо буруу байна." } };
  }

  let courseId: string | null = null;
  if (data.courseId) {
    const [course] = await db
      .select({ id: s.courses.id })
      .from(s.courses)
      .where(and(eq(s.courses.id, data.courseId), eq(s.courses.status, "PUBLISHED"), sql`${s.courses.deletedAt} is null`))
      .limit(1);
    if (!course) {
      return { ok: false, error: "Сонгосон сургалт олдсонгүй.", fieldErrors: { courseId: "Сургалтаа дахин сонгоно уу." } };
    }
    courseId = course.id;
  }

  try {
    const applicationCode = newApplicationCode();
    const app = await db.transaction(async (tx) => {
      const [created] = await tx
        .insert(s.applications)
        .values({
          applicationCode,
          studentFullName: data.studentFullName,
          dateOfBirth: data.dateOfBirth,
          grade: data.grade,
          guardianName: data.guardianName,
          guardianPhone: data.guardianPhone,
          email: data.email ?? null,
          courseId,
          message: data.message || null,
          status: "NEW",
          privacyConsent: true,
          consentAt: new Date(),
        })
        .returning();
      await tx.insert(s.applicationStatusHistory).values({
        applicationId: created.id,
        fromStatus: null,
        toStatus: "NEW",
        note: "Хүсэлт цахим хуудсаар ирсэн.",
        changedById: null,
      });
      await tx.insert(s.consentRecords).values({
        applicationId: created.id,
        type: "PRIVACY",
        granted: true,
        policyVersion: "2026-01",
        userAgent: meta.userAgent,
      });
      return created;
    });

    await notifyAdmins(db, {
      type: "APPLICATION",
      title: "Шинэ бүртгэлийн хүсэлт",
      body: `${data.studentFullName} — ${data.grade}. Холбоо барих: ${data.guardianPhone}`,
      link: "/admin/applications",
    });
    await logAudit(db, {
      actorId: null,
      actorRole: "PUBLIC",
      action: "application.submitted",
      entityType: "application",
      entityId: app.id,
      metadata: { applicationCode: app.applicationCode },
    });

    return {
      ok: true,
      message: "Хүсэлт амжилттай илгээгдлээ.",
      data: { applicationCode: app.applicationCode },
    };
  } catch (err) {
    console.error("Application submission failed", err);
    return { ok: false, error: "Хүсэлт илгээхэд алдаа гарлаа. Дахин оролдоно уу." };
  }
}

export async function submitContactAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = contactSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    phone: formData.get("phone"),
    subject: formData.get("subject"),
    message: formData.get("message"),
    website: formData.get("website") ?? "",
  });
  if (!parsed.success) {
    return { ok: false, error: "Мэдээллээ бүрэн, зөв бөглөнө үү.", fieldErrors: fieldErrors(parsed.error) };
  }
  const data = parsed.data;
  if (data.website) return { ok: true, message: "Мессеж хүлээн авлаа." };
  const meta = await requestMeta();
  const limiter = rateLimit(`contact:${meta.ip ?? "unknown"}`, 5, 10 * 60 * 1000);
  if (!limiter.allowed) {
    return { ok: false, error: "Хэт олон мессеж илгээсэн байна. Хэсэг хугацааны дараа дахин оролдоно уу." };
  }
  try {
    const db = await getDb();
    const [msg] = await db
      .insert(s.contactMessages)
      .values({
        fullName: data.fullName,
        email: data.email ?? null,
        phone: data.phone,
        subject: data.subject,
        message: data.message,
      })
      .returning();
    await notifyAdmins(db, {
      type: "SYSTEM",
      title: "Шинэ холбоо барих мессеж",
      body: `${data.fullName}: ${data.subject}`,
      link: "/admin/applications?tab=contact",
    });
    await logAudit(db, {
      actorId: null,
      actorRole: "PUBLIC",
      action: "contact.message_received",
      entityType: "contact_message",
      entityId: msg.id,
    });
    return { ok: true, message: "Мессеж амжилттай илгээгдлээ. Бид тантай удахгүй холбогдох болно." };
  } catch (err) {
    console.error("Contact message failed", err);
    return { ok: false, error: "Мессеж илгээхэд алдаа гарлаа. Дахин оролдоно уу." };
  }
}
