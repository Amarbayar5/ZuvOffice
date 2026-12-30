"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { logAudit } from "@/lib/audit";
import { requireActionUser } from "@/lib/auth/session";
import { notifyUsers } from "@/lib/notifications";
import { getSettings } from "@/lib/settings";
import { certificateSchema, fieldErrors, invoiceSchema, paymentSchema, zUuid } from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { z } from "zod";

const DENIED: ActionState = { ok: false, error: "Энэ үйлдлийг хийх эрх хүрэхгүй байна." };

/* ───────────── Invoices & payments ───────────── */

export async function createInvoiceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = invoiceSchema.safeParse({
    studentId: formData.get("studentId"),
    title: formData.get("title"),
    amount: formData.get("amount"),
    dueDate: formData.get("dueDate"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [student] = await db
    .select({ id: s.students.id, userId: s.students.userId, deletedAt: s.students.deletedAt })
    .from(s.students)
    .where(eq(s.students.id, d.studentId))
    .limit(1);
  if (!student || student.deletedAt) return { ok: false, error: "Сурагч олдсонгүй." };
  const [inv] = await db
    .insert(s.invoices)
    .values({ studentId: d.studentId, title: d.title, amount: d.amount, dueDate: d.dueDate, status: "UNPAID" })
    .returning();
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "invoice.created",
    entityType: "invoice",
    entityId: inv.id,
    metadata: { studentId: d.studentId, amount: d.amount, title: d.title },
  });
  await notifyUsers(db, [student.userId], {
    type: "PAYMENT",
    title: "Шинэ төлбөрийн нэхэмжлэл",
    body: `«${d.title}» — ${d.amount.toLocaleString("en-US")}₮, төлөх хугацаа ${d.dueDate}.`,
    link: "/student/profile",
  });
  revalidatePath("/admin/payments");
  return { ok: true, message: "Нэхэмжлэл үүслээ." };
}

export async function voidInvoiceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.id, id.data)).limit(1);
  if (!inv) return { ok: false, error: "Нэхэмжлэл олдсонгүй." };
  if (inv.status === "VOID") return { ok: false, error: "Нэхэмжлэл аль хэдийн хүчингүй болсон." };
  await db.update(s.invoices).set({ status: "VOID", updatedAt: new Date() }).where(eq(s.invoices.id, inv.id));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "invoice.voided", entityType: "invoice", entityId: inv.id });
  revalidatePath("/admin/payments");
  return { ok: true, message: "Нэхэмжлэл хүчингүй боллоо." };
}

export async function recordPaymentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = paymentSchema.safeParse({
    invoiceId: formData.get("invoiceId"),
    amount: formData.get("amount"),
    method: formData.get("method"),
    reference: formData.get("reference") ?? "",
    note: formData.get("note") ?? "",
    paidAt: formData.get("paidAt"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [inv] = await db
    .select({ inv: s.invoices, userId: s.students.userId })
    .from(s.invoices)
    .innerJoin(s.students, eq(s.invoices.studentId, s.students.id))
    .where(eq(s.invoices.id, d.invoiceId))
    .limit(1);
  if (!inv) return { ok: false, error: "Нэхэмжлэл олдсонгүй." };
  if (inv.inv.status === "VOID") return { ok: false, error: "Хүчингүй нэхэмжлэлд төлбөр бүртгэх боломжгүй." };
  const [paidRow] = await db
    .select({ total: sql<string>`coalesce(sum(${s.payments.amount}), 0)` })
    .from(s.payments)
    .where(eq(s.payments.invoiceId, inv.inv.id));
  const already = Number(paidRow?.total ?? 0);
  const remaining = Math.max(0, inv.inv.amount - already);
  if (remaining <= 0.009) return { ok: false, error: "Энэ нэхэмжлэл бүрэн төлөгдсөн байна." };
  if (d.amount > remaining + 0.009) {
    return { ok: false, error: `Үлдэгдэл төлбөр ${Math.round(remaining).toLocaleString("en-US")}₮-өөс хэтрүүлж болохгүй.`, fieldErrors: { amount: "Дүн үлдэгдлээс их байна." } };
  }
  const newPaid = already + d.amount;
  const newStatus = newPaid >= inv.inv.amount - 0.009 ? "PAID" : "PARTIAL";
  await db.transaction(async (tx) => {
    await tx.insert(s.payments).values({
      invoiceId: inv.inv.id,
      amount: d.amount,
      method: d.method,
      reference: d.reference || null,
      note: d.note || null,
      paidAt: d.paidAt,
      recordedById: actor.userId,
    });
    await tx.update(s.invoices).set({ status: newStatus, updatedAt: new Date() }).where(eq(s.invoices.id, inv.inv.id));
  });
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "payment.recorded",
    entityType: "payment",
    entityId: inv.inv.id,
    metadata: { invoiceId: inv.inv.id, amount: d.amount, method: d.method, status: newStatus },
  });
  await notifyUsers(db, [inv.userId], {
    type: "PAYMENT",
    title: "Төлбөр баталгаажлаа",
    body: `«${inv.inv.title}» нэхэмжлэлд ${d.amount.toLocaleString("en-US")}₮ төлбөр бүртгэгдлээ.`,
    link: "/student/profile",
  });
  revalidatePath("/admin/payments");
  revalidatePath("/admin/dashboard");
  return { ok: true, message: newStatus === "PAID" ? "Төлбөр бүртгэгдэж, нэхэмжлэл бүрэн төлөгдлөө." : "Хэсэгчилсэн төлбөр бүртгэгдлээ." };
}

/* ───────────── Certificates ───────────── */

export async function issueCertificateAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = certificateSchema.safeParse({
    studentId: formData.get("studentId"),
    courseId: formData.get("courseId") ?? "",
    title: formData.get("title"),
    description: formData.get("description") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [student] = await db
    .select({ id: s.students.id, userId: s.students.userId, deletedAt: s.students.deletedAt })
    .from(s.students)
    .where(eq(s.students.id, d.studentId))
    .limit(1);
  if (!student || student.deletedAt) return { ok: false, error: "Сурагч олдсонгүй." };
  const year = new Date().getFullYear();
  let number = "";
  for (let i = 0; i < 5; i++) {
    const candidate = `ZUV-C-${year}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
    const [dup] = await db.select({ id: s.certificates.id }).from(s.certificates).where(eq(s.certificates.certificateNumber, candidate)).limit(1);
    if (!dup) {
      number = candidate;
      break;
    }
  }
  if (!number) return { ok: false, error: "Сертификатын дугаар үүсгэхэд алдаа гарлаа. Дахин оролдоно уу." };
  const [cert] = await db
    .insert(s.certificates)
    .values({
      certificateNumber: number,
      studentId: d.studentId,
      courseId: d.courseId || null,
      title: d.title,
      description: d.description || null,
      issuedAt: new Date().toISOString().slice(0, 10),
      issuedById: actor.userId,
    })
    .returning();
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "certificate.issued",
    entityType: "certificate",
    entityId: cert.id,
    metadata: { number, studentId: d.studentId, title: d.title },
  });
  await notifyUsers(db, [student.userId], {
    type: "SYSTEM",
    title: "Сертификат олгогдлоо",
    body: `«${d.title}» сертификат танд олгогдлоо. Дугаар: ${number}.`,
    link: "/student/profile",
  });
  revalidatePath("/admin/certificates");
  return { ok: true, message: `Сертификат олгогдлоо. Дугаар: ${number}`, data: { id: cert.id, number } };
}

export async function deleteCertificateAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  const [cert] = await db.select().from(s.certificates).where(eq(s.certificates.id, id.data)).limit(1);
  if (!cert) return { ok: false, error: "Сертификат олдсонгүй." };
  await db.delete(s.certificates).where(eq(s.certificates.id, cert.id));
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "certificate.deleted",
    entityType: "certificate",
    entityId: cert.id,
    metadata: { number: cert.certificateNumber },
  });
  revalidatePath("/admin/certificates");
  return { ok: true, message: "Сертификат устгагдлаа." };
}

/* ───────────── Settings ───────────── */

const settingsSchema = z.object({
  "org.name": z.string().trim().min(1).max(120),
  "org.nameEn": z.string().trim().max(160).optional().default(""),
  "org.slogan": z.string().trim().max(240).optional().default(""),
  "contact.phone": z.string().trim().min(6).max(40),
  "contact.email": z.string().trim().email("Зөв имэйл харуулна уу.").max(160),
  "contact.address": z.string().trim().max(240).optional().default(""),
  "contact.facebook": z.string().trim().url("Зөв холбоос оруулна уу.").or(z.literal("")).optional().default(""),
  "contact.mapQuery": z.string().trim().max(200).optional().default(""),
  "grading.passingPercent": z.coerce.number().min(0).max(100),
  "site.privacyVersion": z.string().trim().min(1).max(40),
});

const SETTING_META: Record<string, { group: string; label: string }> = {
  "org.name": { group: "organization", label: "Байгууллагын нэр" },
  "org.nameEn": { group: "organization", label: "Англи нэр" },
  "org.slogan": { group: "organization", label: "Уриа" },
  "contact.phone": { group: "contact", label: "Утас" },
  "contact.email": { group: "contact", label: "Имэйл" },
  "contact.address": { group: "contact", label: "Хаяг" },
  "contact.facebook": { group: "contact", label: "Facebook холбоос" },
  "contact.mapQuery": { group: "contact", label: "Газрын зургийн хайлт" },
  "grading.passingPercent": { group: "grading", label: "Тэнцэх хувь" },
  "site.privacyVersion": { group: "legal", label: "Нууцлалын журмын хувилбар" },
};

export async function updateSettingsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const raw: Record<string, unknown> = {};
  for (const key of Object.keys(settingsSchema.shape)) raw[key] = formData.get(key) ?? "";
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const before = await getSettings();
  const now = new Date();
  for (const [key, value] of Object.entries(d)) {
    const meta = SETTING_META[key];
    await db
      .insert(s.systemSettings)
      .values({ key, value, group: meta?.group ?? "general", label: meta?.label ?? key, updatedById: actor.userId, updatedAt: now })
      .onConflictDoUpdate({
        target: s.systemSettings.key,
        set: { value, updatedById: actor.userId, updatedAt: now },
      });
    if (before[key] !== value) {
      await logAudit(db, {
        actorId: actor.userId,
        actorRole: actor.role,
        action: "settings.updated",
        entityType: "system_setting",
        entityId: key,
        metadata: { key, oldValue: before[key] ?? null, newValue: value },
      });
    }
  }
  for (const p of ["/", "/about", "/contact", "/privacy", "/cookies", "/admin/settings"]) revalidatePath(p);
  revalidatePath("/", "layout");
  return { ok: true, message: "Тохиргоо хадгалагдлаа." };
}
