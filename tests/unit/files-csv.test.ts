import { describe, expect, it } from "vitest";
import { csvSafeCell, validateUpload } from "@/lib/security/files";
import { parseCsv, toCsv } from "@/lib/csv";

const buf = (...bytes: number[]) => Buffer.from(bytes);
const text = (s: string) => Buffer.from(s, "utf8");

describe("validateUpload", () => {
  it("accepts a valid PDF", () => {
    const r = validateUpload({
      name: "essay.pdf",
      type: "application/pdf",
      size: 12,
      buffer: text("%PDF-1.7 test"),
    });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.ext).toBe("pdf");
      expect(r.mime).toBe("application/pdf");
    }
  });

  it("rejects empty files and oversized files", () => {
    expect(validateUpload({ name: "a.pdf", type: "application/pdf", size: 0, buffer: Buffer.alloc(0) }).ok).toBe(false);
    const big = Buffer.alloc(10 * 1024 * 1024 + 1, 0x25);
    big.write("%PDF-", 0);
    expect(validateUpload({ name: "big.pdf", type: "application/pdf", size: big.length, buffer: big }).ok).toBe(false);
  });

  it("rejects disallowed extensions and double extensions", () => {
    expect(validateUpload({ name: "run.exe", type: "application/octet-stream", size: 4, buffer: text("MZ") }).ok).toBe(false);
    expect(validateUpload({ name: "invoice.pdf.exe", type: "application/pdf", size: 12, buffer: text("%PDF-1.7 abc") }).ok).toBe(false);
    expect(validateUpload({ name: "script.html", type: "text/html", size: 12, buffer: text("<script></script>") }).ok).toBe(false);
  });

  it("rejects MIME / extension / content mismatches", () => {
    // .pdf extension with an image declared type
    expect(validateUpload({ name: "fake.pdf", type: "image/png", size: 12, buffer: text("%PDF-1.7 abc") }).ok).toBe(false);
    // .pdf extension with wrong magic bytes
    expect(validateUpload({ name: "fake.pdf", type: "application/pdf", size: 4, buffer: buf(0x4d, 0x5a, 0x90, 0x00) }).ok).toBe(false);
    // .png extension with wrong magic
    expect(validateUpload({ name: "fake.png", type: "image/png", size: 4, buffer: text("abcd") }).ok).toBe(false);
  });

  it("accepts valid PNG / JPEG / WEBP / DOCX signatures", () => {
    const png = buf(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00);
    expect(validateUpload({ name: "photo.png", type: "image/png", size: png.length, buffer: png }).ok).toBe(true);
    const jpg = buf(0xff, 0xd8, 0xff, 0xe0, 0x00);
    expect(validateUpload({ name: "photo.jpg", type: "image/jpeg", size: jpg.length, buffer: jpg }).ok).toBe(true);
    const zip = buf(0x50, 0x4b, 0x03, 0x04, 0x14, 0x00);
    expect(
      validateUpload({
        name: "doc.docx",
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        size: zip.length,
        buffer: zip,
      }).ok,
    ).toBe(true);
  });

  it("rejects images when allowImages is false", () => {
    const png = buf(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    expect(validateUpload({ name: "photo.png", type: "image/png", size: png.length, buffer: png, allowImages: false }).ok).toBe(false);
  });

  it("rejects EICAR test string and binary content in txt", () => {
    const eicar = text("X5O!P%@AP[4\\PZX54(P^)7CC)7}$EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*");
    expect(validateUpload({ name: "note.txt", type: "text/plain", size: eicar.length, buffer: eicar }).ok).toBe(false);
    const binary = buf(0x41, 0x00, 0x42);
    expect(validateUpload({ name: "note.txt", type: "text/plain", size: binary.length, buffer: binary }).ok).toBe(false);
  });

  it("sanitizes dangerous file names and rejects traversal", () => {
    const ok = validateUpload({ name: 'my "notes" <1>.txt', type: "text/plain", size: 5, buffer: text("hello") });
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.safeName).not.toMatch(/[<>"]/);
    // Path components are stripped — only the sanitized basename is ever stored.
    const trav = validateUpload({ name: "../evil.txt", type: "text/plain", size: 5, buffer: text("hello") });
    expect(trav.ok).toBe(true);
    if (trav.ok) expect(trav.safeName).toBe("evil.txt");
  });
});

describe("CSV", () => {
  it("parses quoted fields, embedded commas, quotes, CRLF and BOM", () => {
    const rows = parseCsv('\uFEFFname,note\r\n"Dorj, B","He said ""hi"""\n"Multi\nline",plain\n');
    expect(rows).toEqual([
      ["name", "note"],
      ["Dorj, B", 'He said "hi"'],
      ["Multi\nline", "plain"],
    ]);
  });

  it("neutralises spreadsheet formula injection", () => {
    expect(csvSafeCell("=1+1")).toBe("'=1+1");
    expect(csvSafeCell("+SUM(A1)")).toBe("'+SUM(A1)");
    expect(csvSafeCell("-2+3")).toBe("'-2+3");
    expect(csvSafeCell("@cmd")).toBe("'@cmd");
    expect(csvSafeCell("normal")).toBe("normal");
  });

  it("produces an Excel-friendly BOM-prefixed CSV with escaped quotes", () => {
    const csv = toCsv(["Нэр", "Тайлбар"], [['Bat "B"', "=SUM(A1)"], ["Dorz", "a,b"]]);
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('\uFEFFНэр,Тайлбар');
    expect(csv).toContain('"Bat ""B"""');
    expect(csv).toContain("'=SUM(A1)");
  });
});
