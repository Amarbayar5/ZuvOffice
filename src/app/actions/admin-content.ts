"use server";

import { and, eq, ne, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { logAudit } from "@/lib/audit";
import { requireActionUser } from "@/lib/auth/session";
import { saveUpload } from "@/lib/storage";
import { slugify } from "@/lib/utils";
import {
  applicationUpdateSchema,
  categorySchema,
  fieldErrors,
  gallerySchema,
  newsSchema,
  zUuid,
} from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";
import { z } from "zod";

const DENIED: ActionState = { ok: false, error: "Энэ үйлдлийг хийх эрх хүрэхгүй байна." };

/* ───────────── Applications & messages ───────────── */

export async function updateApplicationAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = applicationUpdateSchema.safeParse({
    id: formData.get("id"),
    status: formData.get("status"),
    note: formData.get("note") ?? "",
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  const [app] = await db.select().from(s.applications).where(eq(s.applications.id, d.id)).limit(1);
  if (!app) return { ok: false, error: "Хүсэлт олдсонгүй." };
  if (app.status === d.status) return { ok: false, error: "Статус өөрчлөгдөөгүй байна." };
  await db.transaction(async (tx) => {
    await tx.update(s.applications).set({ status: d.status, updatedAt: new Date() }).where(eq(s.applications.id, app.id));
    await tx.insert(s.applicationStatusHistory).values({
      applicationId: app.id,
      fromStatus: app.status,
      toStatus: d.status,
      note: d.note || null,
      changedById: actor.userId,
    });
  });
  await logAudit(db, {
    actorId: actor.userId,
    actorRole: actor.role,
    action: "application.status_changed",
    entityType: "application",
    entityId: app.id,
    metadata: { from: app.status, to: d.status, code: app.applicationCode },
  });
  revalidatePath("/admin/applications");
  return { ok: true, message: "Хүсэлтийн төлөв шинэчлэгдлээ." };
}

export async function markContactHandledAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db
    .update(s.contactMessages)
    .set({ status: "HANDLED", handledAt: new Date() })
    .where(eq(s.contactMessages.id, id.data));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "contact.handled", entityType: "contact_message", entityId: id.data });
  revalidatePath("/admin/applications");
  return { ok: true, message: "Мессежийг шийдвэрлэсэн гэж тэмдэглэлээ." };
}

/* ───────────── Uploads ───────────── */

async function resolveImageUrl(formData: FormData, uploadedById: string): Promise<{ ok: true; url: string } | { ok: false; error: string }> {
  const file = formData.get("imageFile");
  if (file instanceof File && file.size > 0) {
    const db = await getDb();
    const saved = await saveUpload(db, file, uploadedById, { isPublic: true, allowImages: true });
    if (!saved.ok) return { ok: false, error: saved.error };
    return { ok: true, url: `/api/files/${saved.file.id}` };
  }
  const url = (formData.get("imageUrl")?.toString() ?? "").trim();
  if (url && !url.startsWith("/") && !/^https?:\/\//i.test(url)) {
    return { ok: false, error: "Зургийн холбоос / эсвэл http(s):// -ээр эхлэх ёстой." };
  }
  return { ok: true, url };
}

/* ───────────── News CMS ───────────── */

export async function saveNewsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = formData.get("id")?.toString() || "";
  const parsed = newsSchema.safeParse({
    title: formData.get("title"),
    slug: formData.get("slug") ?? "",
    excerpt: formData.get("excerpt"),
    content: formData.get("content"),
    categoryId: formData.get("categoryId") ?? "",
    imageUrl: formData.get("imageUrl") ?? "",
    status: formData.get("status"),
    isFeatured: formData.get("isFeatured"),
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const img = await resolveImageUrl(formData, actor.userId);
  if (!img.ok) return { ok: false, error: img.error, fieldErrors: { imageUrl: img.error } };
  const db = await getDb();
  try {
    let slug = d.slug || slugify(d.title);
    if (!slug) slug = `news-${Date.now()}`;
    const conflict = await db
      .select({ id: s.news.id })
      .from(s.news)
      .where(id ? and(eq(s.news.slug, slug), ne(s.news.id, id)) : eq(s.news.slug, slug))
      .limit(1);
    if (conflict.length > 0) return { ok: false, error: "Энэ slug-тай мэдээ байна.", fieldErrors: { slug: "Slug давхардсан байна." } };

    const [existing] = id ? await db.select().from(s.news).where(eq(s.news.id, id)).limit(1) : [];
    const values = {
      slug,
      title: d.title,
      excerpt: d.excerpt,
      content: d.content,
      categoryId: d.categoryId || null,
      imageUrl: img.url || existing?.imageUrl || null,
      status: d.status,
      isFeatured: d.isFeatured,
      publishedAt: d.status === "PUBLISHED" ? existing?.publishedAt ?? new Date() : existing?.publishedAt ?? null,
      updatedAt: new Date(),
    };
    let newsId = id;
    if (id) {
      if (!existing) return { ok: false, error: "Мэдээ олдсонгүй." };
      await db.update(s.news).set(values).where(eq(s.news.id, id));
    } else {
      const [created] = await db.insert(s.news).values({ ...values, authorId: actor.userId }).returning();
      newsId = created.id;
    }
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: id ? "news.updated" : "news.created",
      entityType: "news",
      entityId: newsId,
      metadata: { title: d.title, status: d.status },
    });
    revalidatePath("/admin/news");
    revalidatePath("/news");
    revalidatePath(`/news/${slug}`);
    revalidatePath("/");
    return { ok: true, message: id ? "Мэдээ шинэчлэгдлээ." : "Мэдээ үүслээ." };
  } catch (err) {
    console.error("saveNewsAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа." };
  }
}

export async function deleteNewsAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db.delete(s.news).where(eq(s.news.id, id.data));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "news.deleted", entityType: "news", entityId: id.data });
  revalidatePath("/admin/news");
  revalidatePath("/news");
  return { ok: true, message: "Мэдээ устгагдлаа." };
}

export async function createCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const parsed = categorySchema.safeParse({ name: formData.get("name") });
  if (!parsed.success) return { ok: false, error: "Ангиллын нэрээ оруулна уу.", fieldErrors: fieldErrors(parsed.error) };
  const db = await getDb();
  try {
    const [cat] = await db.insert(s.newsCategories).values({ name: parsed.data.name, slug: slugify(parsed.data.name) || `cat-${Date.now()}` }).returning();
    await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "news_category.created", entityType: "news_category", entityId: cat.id });
    revalidatePath("/admin/news");
    return { ok: true, message: "Ангилал нэмэгдлээ." };
  } catch {
    return { ok: false, error: "Ангилал үүсгэхэд алдаа гарлаа (нэр давхардсан байж болно)." };
  }
}

/* ───────────── Gallery CMS ───────────── */

export async function saveGalleryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = formData.get("id")?.toString() || "";
  const img = await resolveImageUrl(formData, actor.userId);
  if (!img.ok) return { ok: false, error: img.error, fieldErrors: { imageUrl: img.error } };
  const parsed = gallerySchema.safeParse({
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    imageUrl: img.url,
    isPublished: formData.get("isPublished"),
    sortOrder: formData.get("sortOrder") ?? 0,
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  const d = parsed.data;
  const db = await getDb();
  try {
    if (id) {
      await db
        .update(s.galleryItems)
        .set({
          title: d.title,
          description: d.description || null,
          imageUrl: d.imageUrl,
          isPublished: d.isPublished,
          sortOrder: d.sortOrder ?? 0,
          updatedAt: new Date(),
        })
        .where(eq(s.galleryItems.id, id));
    } else {
      await db.insert(s.galleryItems).values({
        title: d.title,
        description: d.description || null,
        imageUrl: d.imageUrl,
        isPublished: d.isPublished,
        sortOrder: d.sortOrder ?? 0,
      });
    }
    await logAudit(db, {
      actorId: actor.userId,
      actorRole: actor.role,
      action: id ? "gallery.updated" : "gallery.created",
      entityType: "gallery_item",
      entityId: id || null,
      metadata: { title: d.title },
    });
    revalidatePath("/admin/gallery");
    revalidatePath("/gallery");
    revalidatePath("/");
    return { ok: true, message: id ? "Зураг шинэчлэгдлээ." : "Зураг нэмэгдлээ." };
  } catch (err) {
    console.error("saveGalleryAction", err);
    return { ok: false, error: "Хадгалахад алдаа гарлаа." };
  }
}

export async function deleteGalleryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return DENIED;
  const id = zUuid.safeParse(formData.get("id"));
  if (!id.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  await db.delete(s.galleryItems).where(eq(s.galleryItems.id, id.data));
  await logAudit(db, { actorId: actor.userId, actorRole: actor.role, action: "gallery.deleted", entityType: "gallery_item", entityId: id.data });
  revalidatePath("/admin/gallery");
  revalidatePath("/gallery");
  return { ok: true, message: "Зураг устгагдлаа." };
}

/* ───────────── Notifications ───────────── */

export async function markNotificationReadAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const actor = await requireActionUser(["ADMIN", "TEACHER", "STUDENT"]);
  if (!actor) return DENIED;
  const parsed = z.object({ id: z.union([zUuid, z.literal("all")]) }).safeParse({ id: formData.get("id") });
  if (!parsed.success) return { ok: false, error: "Буруу хүсэлт." };
  const db = await getDb();
  if (parsed.data.id === "all") {
    await db
      .update(s.notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(s.notifications.userId, actor.userId), eq(s.notifications.isRead, false)));
  } else {
    await db
      .update(s.notifications)
      .set({ isRead: true, readAt: new Date() })
      .where(and(eq(s.notifications.id, parsed.data.id), eq(s.notifications.userId, actor.userId)));
  }
  revalidatePath("/admin/notifications");
  revalidatePath("/teacher/announcements");
  revalidatePath("/student/announcements");
  return { ok: true, message: "Уншсан гэж тэмдэглэлээ." };
}

export async function markAllNotificationsReadAction(): Promise<void> {
  const actor = await requireActionUser(["ADMIN", "TEACHER", "STUDENT"]);
  if (!actor) return;
  const db = await getDb();
  await db
    .update(s.notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(and(eq(s.notifications.userId, actor.userId), eq(s.notifications.isRead, false)));
  revalidatePath("/admin/notifications");
  revalidatePath("/student/announcements");
  revalidatePath("/teacher/announcements");
}

export async function deleteAllReadNotificationsAction(): Promise<void> {
  const actor = await requireActionUser(["ADMIN"]);
  if (!actor) return;
  const db = await getDb();
  await db.delete(s.notifications).where(and(eq(s.notifications.userId, actor.userId), eq(s.notifications.isRead, true)));
  revalidatePath("/admin/notifications");
}

export async function cleanupOldUploadsPlaceholder(): Promise<void> {
  // Reserved for scheduled retention jobs; intentionally no-op.
}
