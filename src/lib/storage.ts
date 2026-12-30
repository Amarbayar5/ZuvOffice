import fs from "node:fs/promises";
import path from "node:path";
import { randomUUID, createHash } from "node:crypto";
import type { Database } from "./db/types";
import * as s from "./db/schema";
import { validateUpload } from "./security/files";

export function storageRoot(): string {
  return process.env.STORAGE_DIR || path.join(process.cwd(), "storage", "private");
}

function resolveInsideRoot(key: string): string {
  const root = path.resolve(storageRoot());
  const target = path.resolve(root, key);
  if (!target.startsWith(root + path.sep) && target !== root) {
    throw new Error("Invalid storage path");
  }
  return target;
}

export type SaveUploadResult =
  | { ok: true; file: typeof s.files.$inferSelect }
  | { ok: false; error: string };

/**
 * Validates and saves a private (or explicitly public) upload using a random
 * storage key. Files are never stored under public/ and are served only via
 * the authorized /api/files/[id] route.
 */
export async function saveUpload(
  db: Database,
  file: File,
  uploadedById: string | null,
  opts?: { isPublic?: boolean; allowImages?: boolean },
): Promise<SaveUploadResult> {
  const buffer = Buffer.from(await file.arrayBuffer());
  const validation = validateUpload({
    name: file.name,
    type: file.type,
    size: file.size,
    buffer,
    allowImages: opts?.allowImages,
  });
  if (!validation.ok) return { ok: false, error: validation.error };

  const now = new Date();
  const key = `uploads/${now.getUTCFullYear()}/${String(now.getUTCMonth() + 1).padStart(2, "0")}/${randomUUID()}.${validation.ext}`;
  const target = resolveInsideRoot(key);
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, buffer, { flag: "wx" });

  const sha256 = createHash("sha256").update(buffer).digest("hex");
  const [row] = await db
    .insert(s.files)
    .values({
      originalName: validation.safeName,
      storageKey: key,
      mimeType: validation.mime,
      sizeBytes: buffer.length,
      sha256,
      isPublic: opts?.isPublic === true,
      uploadedById,
    })
    .returning();
  return { ok: true, file: row };
}

export async function readStoredFile(storageKey: string): Promise<Buffer | null> {
  try {
    const target = resolveInsideRoot(storageKey);
    return await fs.readFile(target);
  } catch {
    return null;
  }
}

export async function deleteStoredFile(storageKey: string): Promise<void> {
  try {
    const target = resolveInsideRoot(storageKey);
    await fs.unlink(target);
  } catch {
    // best-effort cleanup
  }
}
