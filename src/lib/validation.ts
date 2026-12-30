import { z } from "zod";

/* ───────────── helpers ───────────── */

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "form");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}

const emptyToNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);

export const zEmail = z
  .string()
  .trim()
  .toLowerCase()
  .email("Зөв имэйл хаяг оруулна уу.")
  .max(160, "Имэйл хэт урт байна.");

export const zOptionalEmail = z.preprocess(
  emptyToNull,
  z.string().trim().toLowerCase().email("Зөв имэйл хаяг оруулна уу.").max(160).nullable().optional(),
);

export const zPassword = z
  .string()
  .min(8, "Нууц үг дор хаяж 8 тэмдэгт байх ёстой.")
  .max(72, "Нууц үг 72 тэмдэгтээс хэтрэхгүй байна.")
  .regex(/[A-Za-zА-Яа-яӨөҮү]/, "Нууц үг дор хаяж нэг үсэг агуулна.")
  .regex(/\d/, "Нууц үг дор хаяж нэг тоо агуулна.");

export const zPhone = z
  .string()
  .trim()
  .regex(/^[0-9+\-\s()]{8,18}$/, "Утасны дугаараа зөв оруулна уу.")
  .refine((v) => v.replace(/\D/g, "").length >= 8, "Утасны дугаар дор хаяж 8 оронтой байна.");

export const zOptionalPhone = z.preprocess(
  emptyToNull,
  z
    .string()
    .trim()
    .regex(/^[0-9+\-\s()]{8,18}$/, "Утасны дугаараа зөв оруулна уу.")
    .nullable()
    .optional(),
);

export const zName = z.string().trim().min(1, "Нэрээ оруулна уу.").max(60, "Хэт урт байна.");
export const zShortText = (label: string, max = 200) =>
  z.string().trim().min(1, `${label} оруулна уу.`).max(max, `${max} тэмдэгтээс хэтрэхгүй.`);
export const zLongText = (label: string, max = 5000) =>
  z.string().trim().min(2, `${label} оруулна уу.`).max(max, `${max} тэмдэгтээс хэтрэхгүй.`);

export const zDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Огноог YYYY-MM-DD хэлбэрээр оруулна уу.")
  .refine((v) => !Number.isNaN(new Date(`${v}T00:00:00Z`).getTime()), "Огноо буруу байна.");

export const zTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Цагийг HH:MM хэлбэрээр оруулна уу.");
export const zUuid = z.string().uuid("Буруу сонголт.");
export const zOptionalUuid = z.preprocess(
  emptyToNull,
  z.string().uuid("Буруу сонголт.").nullable().optional(),
);
export const zCheckbox = z.preprocess(
  (v) => v === true || v === "on" || v === "true" || v === "1" || v === "yes",
  z.boolean(),
);
export const zOptionalDate = z.preprocess(
  emptyToNull,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Огноо буруу байна.")
    .nullable()
    .optional(),
);

/* ───────────── auth ───────────── */

export const loginSchema = z.object({
  email: zEmail,
  password: z.string().min(1, "Нууц үгээ оруулна уу.").max(200),
  next: z.string().optional(),
});

export const forgotPasswordSchema = z.object({ email: zEmail });

export const resetPasswordSchema = z
  .object({
    token: z.string().min(20, "Токен буруу байна."),
    password: zPassword,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    message: "Нууц үгүүд таарахгүй байна.",
    path: ["confirmPassword"],
  });

export const totpCodeSchema = z.object({
  code: z.string().trim().regex(/^\d{6}$/, "6 оронтой кодыг оруулна уу."),
});

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Одоогийн нууц үгээ оруулна уу."),
    newPassword: zPassword,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    message: "Шинэ нууц үгүүд таарахгүй байна.",
    path: ["confirmPassword"],
  });

/* ───────────── public ───────────── */

export const applySchema = z.object({
  studentFullName: z.string().trim().min(3, "Сурагчийн бүтэн нэрийг оруулна уу.").max(100),
  dateOfBirth: zDate,
  grade: z.string().trim().min(1, "Ангиа сонгоно уу.").max(40),
  guardianName: z.string().trim().min(3, "Эцэг эх / асран хамгаалагчийн нэрийг оруулна уу.").max(100),
  guardianPhone: zPhone,
  email: zOptionalEmail,
  courseId: zOptionalUuid,
  message: z.string().trim().max(1000, "Мессеж 1000 тэмдэгтээс хэтрэхгүй.").optional().default(""),
  privacyConsent: z.literal(true, { errorMap: () => ({ message: "Нууцлалын журмыг зөвшөөрнө үү." }) }),
  website: z.string().max(0, "Spam илэрлээ.").optional().default(""),
});

export const contactSchema = z.object({
  fullName: z.string().trim().min(2, "Нэрээ оруулна уу.").max(100),
  email: zOptionalEmail,
  phone: zPhone,
  subject: z.string().trim().min(2, "Сэдвээ оруулна уу.").max(120),
  message: z.string().trim().min(10, "Мессеж дор хаяж 10 тэмдэгт байна.").max(1500),
  website: z.string().max(0, "Spam илэрлээ.").optional().default(""),
});

/* ───────────── admin: people ───────────── */

export const studentCreateSchema = z.object({
  firstName: zName,
  lastName: zName,
  email: zEmail,
  phone: zOptionalPhone,
  dateOfBirth: zDate,
  grade: zShortText("Анги", 40),
  guardianName: zShortText("Асран хамгаалагчийн нэр", 100),
  guardianRelationship: zShortText("Хамаарал", 40),
  guardianPhone: zPhone,
  password: zPassword,
});

export const studentUpdateSchema = z.object({
  id: zUuid,
  firstName: zName,
  lastName: zName,
  email: zEmail,
  phone: zOptionalPhone,
  dateOfBirth: zDate,
  grade: zShortText("Анги", 40),
  guardianName: zShortText("Асран хамгаалагчийн нэр", 100),
  guardianRelationship: zShortText("Хамаарал", 40),
  guardianPhone: zPhone,
  enrollmentStatus: z.enum(["ACTIVE", "PAUSED", "GRADUATED", "ARCHIVED"]),
});

export const teacherCreateSchema = z.object({
  firstName: zName,
  lastName: zName,
  email: zEmail,
  phone: zOptionalPhone,
  specialization: z.string().trim().max(120).optional().default(""),
  bio: z.string().trim().max(1500).optional().default(""),
  qualifications: z.string().trim().max(300).optional().default(""),
  password: zPassword,
});

export const teacherUpdateSchema = z.object({
  id: zUuid,
  firstName: zName,
  lastName: zName,
  email: zEmail,
  phone: zOptionalPhone,
  specialization: z.string().trim().max(120).optional().default(""),
  bio: z.string().trim().max(1500).optional().default(""),
  qualifications: z.string().trim().max(300).optional().default(""),
  isPublic: zCheckbox,
});

/* ───────────── admin: academics ───────────── */

export const courseSchema = z.object({
  title: zShortText("Сургалтын нэр", 120),
  slug: z
    .string()
    .trim()
    .max(90)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug нь жижиг латин үсэг, тоо, зураасаас бүрдэнэ.")
    .optional()
    .or(z.literal("")),
  summary: zShortText("Товч тайлбар", 300),
  description: zLongText("Дэлгэрэнгүй тайлбар", 5000),
  category: zShortText("Ангилал", 60),
  targetAge: z.string().trim().max(60).optional().default(""),
  duration: z.string().trim().max(80).optional().default(""),
  scheduleText: z.string().trim().max(120).optional().default(""),
  monthlyFee: z.coerce.number().min(0, "Төлбөр 0-ээс бага байж болохгүй.").max(100000000),
  capacity: z.coerce.number().int("Бүхэл тоо оруулна уу.").min(1).max(200),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  isFeatured: zCheckbox,
  teacherId: zOptionalUuid,
  imageUrl: z.string().trim().max(500).optional().default(""),
});

export const classSchema = z.object({
  name: zShortText("Ангийн нэр", 120),
  code: z
    .string()
    .trim()
    .min(2, "Ангийн код оруулна уу.")
    .max(30)
    .regex(/^[A-Za-z0-9_-]+$/, "Код нь латин үсэг, тоо, зураас, доогуур зураас агуулна."),
  courseId: zUuid,
  teacherId: zOptionalUuid,
  academicYearId: zOptionalUuid,
  room: z.string().trim().max(80).optional().default(""),
  capacity: z.coerce.number().int().min(1).max(100),
  scheduleNote: z.string().trim().max(160).optional().default(""),
  status: z.enum(["UPCOMING", "ACTIVE", "COMPLETED", "ARCHIVED"]),
  startDate: zOptionalDate,
  endDate: zOptionalDate,
});

export const scheduleSchema = z.object({
  classId: zUuid,
  dayOfWeek: z.coerce.number().int().min(1).max(7),
  startTime: zTime,
  endTime: zTime,
  room: z.string().trim().max(80).optional().default(""),
}).refine((d) => d.startTime < d.endTime, { message: "Дуусах цаг эхлэх цагаас хойш байх ёстой.", path: ["endTime"] });

/* ───────────── teacher: attendance, grades, homework, notes ───────────── */

export const attendanceStatusSchema = z.enum(["PRESENT", "ABSENT", "LATE", "EXCUSED"]);

export const attendanceSaveSchema = z.object({
  classId: zUuid,
  date: zDate,
  topic: z.string().trim().max(200).optional().default(""),
  entries: z
    .array(
      z.object({
        studentId: zUuid,
        status: attendanceStatusSchema,
        note: z.string().trim().max(300).optional().default(""),
        noteVisible: z.boolean().optional().default(false),
      }),
    )
    .min(1, "Сурагчдын ирцийг бөглөнө үү."),
});

const gradeFieldsSchema = z.object({
  studentId: zUuid,
  classId: zUuid,
  assessmentTitle: zShortText("Үнэлгээний нэр", 120),
  assessmentType: z.enum(["QUIZ", "HOMEWORK", "EXAMINATION", "PROJECT", "PARTICIPATION", "OTHER"]),
  score: z.coerce.number().min(0, "Оноо 0-ээс бага байж болохгүй."),
  maxScore: z.coerce.number().positive("Дээд оноо 0-ээс их байна.").max(1000),
  weight: z.coerce.number().positive().max(100).optional().default(100),
  feedback: z.string().trim().max(1000).optional().default(""),
  assessedAt: zDate,
});
const scoreWithinMax = (d: { score: number; maxScore: number }) => d.score <= d.maxScore;
const scoreWithinMaxIssue = { message: "Оноо дээд онооноос хэтрэхгүй.", path: ["score"] };

export const gradeCreateSchema = gradeFieldsSchema.refine(scoreWithinMax, scoreWithinMaxIssue);

export const gradeUpdateSchema = gradeFieldsSchema
  .extend({
    id: zUuid,
    reason: z.string().trim().max(300).optional().default(""),
  })
  .refine(scoreWithinMax, scoreWithinMaxIssue);

export const assignmentSchema = z.object({
  title: zShortText("Даалгаврын нэр", 150),
  instructions: zLongText("Даалгаврын заавар", 5000),
  category: z.string().trim().min(1).max(60).default("Даалгавар"),
  dueAt: z.string().min(10, "Хугацаа оруулна уу."),
  maxScore: z.coerce.number().positive().max(1000).default(100),
  allowLate: zCheckbox,
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  classIds: z.array(zUuid).min(1, "Дор хаяж нэг анги сонгоно уу."),
});

export const submissionReviewSchema = z.object({
  submissionId: zUuid,
  score: z.preprocess(emptyToNull, z.coerce.number().min(0).max(100).nullable().optional()),
  feedback: z.string().trim().max(1500).optional().default(""),
  status: z.enum(["UNDER_REVIEW", "REVIEWED"]),
});

export const studentSubmissionSchema = z.object({
  assignmentId: zUuid,
  textAnswer: z.string().trim().max(4000).optional().default(""),
});

export const teacherNoteSchema = z.object({
  studentId: zUuid,
  category: z.string().trim().min(1, "Ангилал оруулна уу.").max(60),
  description: z.string().trim().min(3, "Тэмдэглэлээ бичнэ үү.").max(2000),
  visibility: z.enum(["PRIVATE", "ADMIN", "STUDENT_VISIBLE"]),
});

export const announcementSchema = z.object({
  title: zShortText("Гарчиг", 160),
  body: zLongText("Зарлын агуулга", 4000),
  audienceType: z.enum(["ALL", "ROLE", "CLASS", "COURSE"]).default("ALL"),
  targetRole: z.enum(["ADMIN", "TEACHER", "STUDENT"]).optional().or(z.literal("")),
  classId: zOptionalUuid,
  courseId: zOptionalUuid,
  isPinned: zCheckbox,
  publish: zCheckbox,
});

/* ───────────── admin: applications, CMS, finance ───────────── */

export const applicationUpdateSchema = z.object({
  id: zUuid,
  status: z.enum(["NEW", "PENDING", "CONTACTED", "APPROVED", "REJECTED"]),
  note: z.string().trim().max(1000).optional().default(""),
});

export const newsSchema = z.object({
  title: zShortText("Гарчиг", 180),
  slug: z
    .string()
    .trim()
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug нь жижиг латин үсэг, тоо, зураасаас бүрдэнэ.")
    .optional()
    .or(z.literal("")),
  excerpt: zShortText("Товч агуулга", 400),
  content: zLongText("Агуулга", 20000),
  categoryId: zOptionalUuid,
  imageUrl: z.string().trim().max(500).optional().default(""),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]),
  isFeatured: zCheckbox,
});

export const categorySchema = z.object({
  name: zShortText("Ангиллын нэр", 60),
});

export const gallerySchema = z.object({
  title: zShortText("Зургийн гарчиг", 120),
  description: z.string().trim().max(300).optional().default(""),
  imageUrl: z.string().trim().min(1, "Зураг сонгоно уу.").max(500),
  isPublished: zCheckbox,
  sortOrder: z.coerce.number().int().min(0).max(999).optional().default(0),
});

export const invoiceSchema = z.object({
  studentId: zUuid,
  title: zShortText("Төлбөрийн нэр", 160),
  amount: z.coerce.number().positive("Дүн 0-ээс их байна.").max(100000000),
  dueDate: zDate,
});

export const paymentSchema = z.object({
  invoiceId: zUuid,
  amount: z.coerce.number().positive("Дүн 0-ээс их байна.").max(100000000),
  method: z.enum(["CASH", "BANK", "CARD", "OTHER"]),
  reference: z.string().trim().max(100).optional().default(""),
  note: z.string().trim().max(300).optional().default(""),
  paidAt: zDate,
});

export const certificateSchema = z.object({
  studentId: zUuid,
  courseId: zOptionalUuid,
  title: zShortText("Сертификатын нэр", 180),
  description: z.string().trim().max(500).optional().default(""),
});

/* ───────────── student profile ───────────── */

export const studentProfileSchema = z.object({
  phone: zOptionalPhone,
  notificationPrefs: z.object({
    email: z.boolean(),
    inApp: z.boolean(),
    deadlines: z.boolean(),
    grades: z.boolean(),
  }),
});

export const profileSchema = z.object({
  firstName: zName,
  lastName: zName,
  phone: zOptionalPhone,
  notificationPrefs: z.object({
    email: z.boolean(),
    inApp: z.boolean(),
    deadlines: z.boolean(),
    grades: z.boolean(),
  }),
});
