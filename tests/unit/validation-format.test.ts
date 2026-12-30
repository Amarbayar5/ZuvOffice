import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  changePasswordSchema,
  loginSchema,
  profileSchema,
  zPassword,
  zPhone,
  zUuid,
  studentSubmissionSchema,
  gradeUpdateSchema,
  teacherNoteSchema,
} from "@/lib/validation";
import {
  addDaysISO,
  formatDateShort,
  formatMnt,
  formatPercent,
  formatTime,
  gradeBand,
  isoWeekday,
  maskEmail,
  maskPhone,
  todayISO,
} from "@/lib/format";
import { fullName, safeNextPath } from "@/lib/utils";

describe("validation schemas", () => {
  it("normalises e-mail in login schema", () => {
    const parsed = loginSchema.parse({ email: "  Admin@ZuvOffice.MN ", password: "secret" });
    expect(parsed.email).toBe("admin@zuvoffice.mn");
  });

  it("rejects invalid e-mails and empty passwords", () => {
    expect(loginSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "a@b.mn", password: "" }).success).toBe(false);
  });

  it("enforces password strength rules", () => {
    expect(zPassword.safeParse("short1").success).toBe(false);
    expect(zPassword.safeParse("alllettersonly").success).toBe(false);
    expect(zPassword.safeParse("12345678").success).toBe(false);
    expect(zPassword.safeParse("ZuvOffice2026").success).toBe(true);
    expect(zPassword.safeParse("ӨөрийнНууц1").success).toBe(true);
    expect(zPassword.safeParse("a1" + "x".repeat(72)).success).toBe(false);
  });

  it("requires matching password confirmation on change", () => {
    const base = { currentPassword: "old-password-1", newPassword: "NewPass123", confirmPassword: "NewPass123" };
    expect(changePasswordSchema.safeParse(base).success).toBe(true);
    const mismatch = changePasswordSchema.safeParse({ ...base, confirmPassword: "OtherPass123" });
    expect(mismatch.success).toBe(false);
    if (!mismatch.success) {
      expect(mismatch.error.issues[0].path).toContain("confirmPassword");
    }
  });

  it("accepts Mongolian phone formats and rejects short numbers", () => {
    expect(zPhone.safeParse("8806 2134").success).toBe(true);
    expect(zPhone.safeParse("+976 8806-2134").success).toBe(true);
    expect(zPhone.safeParse("12345").success).toBe(false);
    expect(zPhone.safeParse("abcdefgh").success).toBe(false);
  });

  it("validates UUIDs", () => {
    expect(zUuid.safeParse("3f0c8a2e-1b2c-4d5e-8f90-123456789abc").success).toBe(true);
    expect(zUuid.safeParse("1; DROP TABLE users").success).toBe(false);
  });

  it("accepts assignment submissions (content or attachment is enforced in the action)", () => {
    const parsed = studentSubmissionSchema.safeParse({
      assignmentId: "3f0c8a2e-1b2c-4d5e-8f90-123456789abc",
      textAnswer: "  Миний хариулт  ",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.textAnswer).toBe("Миний хариулт");
    expect(
      studentSubmissionSchema.safeParse({ assignmentId: "not-a-uuid", textAnswer: "x" }).success,
    ).toBe(false);
  });

  const gradeBase = {
    id: "3f0c8a2e-1b2c-4d5e-8f90-123456789abc",
    studentId: "3f0c8a2e-1b2c-4d5e-8f90-123456789abd",
    classId: "3f0c8a2e-1b2c-4d5e-8f90-123456789abe",
    assessmentTitle: "Шалгалт 1",
    assessmentType: "EXAMINATION" as const,
    score: 80,
    maxScore: 100,
    weight: 100,
    feedback: "",
    assessedAt: "2026-03-01",
  };

  it("validates grade edits and score bounds (reason is enforced by the actions)", () => {
    expect(gradeUpdateSchema.safeParse({ ...gradeBase, reason: "Дахин шалгасан" }).success).toBe(true);
    expect(gradeUpdateSchema.safeParse({ ...gradeBase, score: 120, reason: "Дахин шалгасан" }).success).toBe(false);
    expect(gradeUpdateSchema.safeParse({ ...gradeBase, score: -1, reason: "Дахин шалгасан" }).success).toBe(false);
    expect(gradeUpdateSchema.safeParse({ ...gradeBase, id: "bad", reason: "x" }).success).toBe(false);
  });

  it("validates teacher notes and profile payloads", () => {
    expect(teacherNoteSchema.safeParse({ studentId: "3f0c8a2e-1b2c-4d5e-8f90-123456789abc", note: "x" }).success).toBe(false);
    expect(
      teacherNoteSchema.safeParse({
        studentId: "3f0c8a2e-1b2c-4d5e-8f90-123456789abc",
        category: "Анхаарал",
        description: "Хичээлд идэвхтэй оролцдог",
        visibility: "PRIVATE",
      }).success,
    ).toBe(true);
    expect(
      teacherNoteSchema.safeParse({
        studentId: "3f0c8a2e-1b2c-4d5e-8f90-123456789abc",
        category: "Анхаарал",
        description: "x",
        visibility: "PRIVATE",
      }).success,
    ).toBe(false);
    const profile = profileSchema.safeParse({
      firstName: "Бат",
      lastName: "Дорж",
      phone: "8806 2134",
      notificationPrefs: { email: true, inApp: true, deadlines: true, grades: false },
    });
    expect(profile.success).toBe(true);
  });
});

describe("formatting helpers", () => {
  it("computes Ulaanbaatar dates regardless of UTC offset", () => {
    // 2026-01-01T18:30Z is already 2026-01-02 02:30 in Ulaanbaatar (UTC+8)
    const d = new Date("2026-01-01T18:30:00Z");
    expect(todayISO(d)).toBe("2026-01-02");
    expect(formatTime(d)).toBe("02:30");
    expect(formatDateShort(d)).toBe("2026.01.02");
  });

  it("adds days across month and year boundaries", () => {
    expect(addDaysISO("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDaysISO("2026-03-01", -1)).toBe("2026-02-28");
  });

  it("computes ISO weekday (Mon=1 … Sun=7)", () => {
    expect(isoWeekday("2026-01-05")).toBe(1); // Monday
    expect(isoWeekday("2026-01-11")).toBe(7); // Sunday
  });

  it("formats money, percent, masks and grade bands", () => {
    expect(formatMnt(1250000)).toBe("1,250,000₮");
    expect(formatPercent(87.345, 1)).toBe("87.3%");
    expect(maskPhone("88062134")).toBe("88••••34");
    expect(maskEmail("admin@zuvoffice.mn")).toBe("ad***@zuvoffice.mn");
    expect(gradeBand(95).label).toBeTruthy();
    expect(gradeBand(95).min).toBeGreaterThanOrEqual(gradeBand(55).min);
  });
});

describe("utils", () => {
  it("joins names safely", () => {
    expect(fullName("Дорж", "Бат")).toBe("Дорж Бат");
    expect(fullName(null, "Бат")).toBe("Бат");
  });

  it("sanitises next redirect paths", () => {
    expect(safeNextPath("/admin/students?x=1", "/")).toBe("/admin/students?x=1");
    expect(safeNextPath("https://evil.example", "/")).toBe("/");
    expect(safeNextPath("//evil.example", "/")).toBe("/");
    expect(safeNextPath("/\\evil.example", "/")).toBe("/");
    expect(safeNextPath(undefined, "/")).toBe("/");
  });
});
