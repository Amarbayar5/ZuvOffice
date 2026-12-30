export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export type AllowedUpload = {
  ext: string;
  mime: string;
  kind: "document" | "image";
  magic: (buf: Buffer) => boolean;
};

function startsWith(buf: Buffer, bytes: number[], offset = 0) {
  if (buf.length < offset + bytes.length) return false;
  return bytes.every((b, i) => buf[offset + i] === b);
}

const zipMagic = (buf: Buffer) => startsWith(buf, [0x50, 0x4b, 0x03, 0x04]);
const isPlainText = (buf: Buffer) => {
  if (buf.includes(0)) return false;
  // Reject control chars other than tab/newline/carriage return
  for (let i = 0; i < Math.min(buf.length, 4096); i++) {
    const c = buf[i];
    if (c < 9 || (c > 13 && c < 32)) return false;
  }
  return true;
};

export const ALLOWED_UPLOADS: AllowedUpload[] = [
  { ext: "pdf", mime: "application/pdf", kind: "document", magic: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d]) },
  {
    ext: "docx",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    kind: "document",
    magic: zipMagic,
  },
  {
    ext: "pptx",
    mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    kind: "document",
    magic: zipMagic,
  },
  {
    ext: "xlsx",
    mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    kind: "document",
    magic: zipMagic,
  },
  { ext: "txt", mime: "text/plain", kind: "document", magic: isPlainText },
  { ext: "jpg", mime: "image/jpeg", kind: "image", magic: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  { ext: "jpeg", mime: "image/jpeg", kind: "image", magic: (b) => startsWith(b, [0xff, 0xd8, 0xff]) },
  { ext: "png", mime: "image/png", kind: "image", magic: (b) => startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) },
  {
    ext: "webp",
    mime: "image/webp",
    kind: "image",
    magic: (b) => startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8),
  },
];

export type UploadValidation =
  | { ok: true; ext: string; mime: string; kind: "document" | "image"; safeName: string }
  | { ok: false; error: string };

/**
 * Validates extension, declared MIME type, size and file signature (magic bytes).
 * Rejects double extensions and executable/script content.
 */
export function validateUpload(input: {
  name: string;
  type: string;
  size: number;
  buffer: Buffer;
  allowImages?: boolean;
}): UploadValidation {
  const { name, type, size, buffer } = input;
  if (!Number.isFinite(size) || size <= 0 || buffer.length === 0) {
    return { ok: false, error: "Файл хоосон байна." };
  }
  if (size > MAX_UPLOAD_BYTES || buffer.length > MAX_UPLOAD_BYTES) {
    return { ok: false, error: "Файлын хэмжээ 10 MB-аас хэтрэхгүй байх ёстой." };
  }
  const base = name.replace(/\\/g, "/").split("/").pop() ?? "";
  if (!base || base.includes("..") || /[\u0000-\u001f]/.test(base)) {
    return { ok: false, error: "Файлын нэр буруу байна." };
  }
  // Reject double extensions like invoice.pdf.exe
  if ((base.match(/\./g) ?? []).length > 1) {
    return { ok: false, error: "Давхар өргөтгөлтэй файл хориглоно." };
  }
  const ext = base.split(".").pop()?.toLowerCase() ?? "";
  const allowed = ALLOWED_UPLOADS.find((a) => a.ext === ext);
  if (!allowed) {
    return { ok: false, error: "Зөвхөн PDF, DOCX, PPTX, XLSX, TXT, JPG, PNG, WEBP файл зөвшөөрнө." };
  }
  if (allowed.kind === "image" && input.allowImages === false) {
    return { ok: false, error: "Энэ хэсэгт зураг хавсаргахыг хориглоно." };
  }
  const declared = (type || "").toLowerCase();
  const acceptableMimes = [allowed.mime, "application/octet-stream", ""];
  if (allowed.ext === "jpg" || allowed.ext === "jpeg") acceptableMimes.push("image/jpg");
  if (allowed.ext === "txt") acceptableMimes.push("text/plain;charset=utf-8");
  if (!acceptableMimes.includes(declared.split(";")[0].trim())) {
    return { ok: false, error: "Файлын төрөл өргөтгөлтэй тохирохгүй байна." };
  }
  if (!allowed.magic(buffer)) {
    return { ok: false, error: "Файлын агуулга төрөлтэй тохирохгүй байна." };
  }
  // Basic malware marker check (EICAR standard test string)
  if (buffer.includes(Buffer.from("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR", "ascii"))) {
    return { ok: false, error: "Файл хортой гэж илэрлээ." };
  }
  return { ok: true, ext, mime: allowed.mime, kind: allowed.kind, safeName: base.replace(/[^\w.\-()\u0400-\u04FF ]+/g, "_").slice(0, 120) };
}

export function csvSafeCell(value: unknown): string {
  const s = String(value ?? "");
  // Protect against CSV/formula injection when exported files are opened in Excel.
  if (/^[=+\-@\t\r]/.test(s)) return `'${s}`;
  return s;
}
