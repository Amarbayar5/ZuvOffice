import { relations, sql } from "drizzle-orm";
import {
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* ─────────────────────────── ENUMS ─────────────────────────── */

export const roleCodeEnum = pgEnum("role_code", ["ADMIN", "TEACHER", "STUDENT"]);
export const userStatusEnum = pgEnum("user_status", ["ACTIVE", "INACTIVE", "SUSPENDED", "PENDING"]);
export const studentEnrollmentEnum = pgEnum("student_enrollment", ["ACTIVE", "PAUSED", "GRADUATED", "ARCHIVED"]);
export const classStudentStatusEnum = pgEnum("class_student_status", ["ACTIVE", "COMPLETED", "TRANSFERRED", "DROPPED"]);
export const classStatusEnum = pgEnum("class_status", ["UPCOMING", "ACTIVE", "COMPLETED", "ARCHIVED"]);
export const courseStatusEnum = pgEnum("course_status", ["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const attendanceStatusEnum = pgEnum("attendance_status", ["PRESENT", "ABSENT", "LATE", "EXCUSED"]);
export const assessmentTypeEnum = pgEnum("assessment_type", [
  "QUIZ",
  "HOMEWORK",
  "EXAMINATION",
  "PROJECT",
  "PARTICIPATION",
  "OTHER",
]);
export const assignmentStatusEnum = pgEnum("assignment_status", ["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const submissionStatusEnum = pgEnum("submission_status", [
  "SUBMITTED",
  "UNDER_REVIEW",
  "REVIEWED",
  "LATE",
]);
export const noteVisibilityEnum = pgEnum("note_visibility", ["PRIVATE", "ADMIN", "STUDENT_VISIBLE"]);
export const announcementAudienceEnum = pgEnum("announcement_audience", ["ALL", "ROLE", "CLASS", "COURSE"]);
export const notificationTypeEnum = pgEnum("notification_type", [
  "ASSIGNMENT",
  "DEADLINE",
  "GRADE",
  "ATTENDANCE",
  "FEEDBACK",
  "ANNOUNCEMENT",
  "SCHEDULE",
  "APPLICATION",
  "PAYMENT",
  "SYSTEM",
]);
export const applicationStatusEnum = pgEnum("application_status", [
  "NEW",
  "PENDING",
  "CONTACTED",
  "APPROVED",
  "REJECTED",
]);
export const publishStatusEnum = pgEnum("publish_status", ["DRAFT", "PUBLISHED", "ARCHIVED"]);
export const invoiceStatusEnum = pgEnum("invoice_status", ["UNPAID", "PARTIAL", "PAID", "VOID"]);
export const paymentMethodEnum = pgEnum("payment_method", ["CASH", "BANK", "CARD", "OTHER"]);
export const contactStatusEnum = pgEnum("contact_status", ["NEW", "HANDLED"]);
export const consentTypeEnum = pgEnum("consent_type", [
  "PRIVACY",
  "COOKIES_NECESSARY",
  "COOKIES_ALL",
  "COOKIES_ANALYTICS",
]);

/* ─────────────────────────── AUTH & IDENTITY ─────────────────────────── */

export const roles = pgTable("roles", {
  id: uuid("id").defaultRandom().primaryKey(),
  code: roleCodeEnum("code").notNull().unique(),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    roleId: uuid("role_id")
      .notNull()
      .references(() => roles.id, { onDelete: "restrict" }),
    email: text("email").notNull(),
    passwordHash: text("password_hash").notNull(),
    firstName: text("first_name").notNull(),
    lastName: text("last_name").notNull(),
    phone: text("phone"),
    status: userStatusEnum("status").default("ACTIVE").notNull(),
    mustChangePassword: boolean("must_change_password").default(false).notNull(),
    failedLoginAttempts: integer("failed_login_attempts").default(0).notNull(),
    lockedUntil: timestamp("locked_until", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    twoFactorEnabled: boolean("two_factor_enabled").default(false).notNull(),
    twoFactorSecret: text("two_factor_secret"),
    twoFactorConfirmedAt: timestamp("two_factor_confirmed_at", { withTimezone: true }),
    notificationPrefs: jsonb("notification_prefs")
      .$type<{ email: boolean; inApp: boolean; deadlines: boolean; grades: boolean }>()
      .default({ email: false, inApp: true, deadlines: true, grades: true })
      .notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("users_email_unique").on(sql`lower(${t.email})`),
    index("users_role_idx").on(t.roleId),
    index("users_status_idx").on(t.status),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp("last_seen_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expires_idx").on(t.expiresAt)],
);

export const passwordResetTokens = pgTable(
  "password_reset_tokens",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    requestedIp: text("requested_ip"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("password_reset_user_idx").on(t.userId)],
);

export const loginAttempts = pgTable(
  "login_attempts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: text("email").notNull(),
    ipAddress: text("ip_address"),
    success: boolean("success").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("login_attempts_email_idx").on(t.email, t.createdAt)],
);

/* ─────────────────────────── ACADEMIC STRUCTURE ─────────────────────────── */

export const academicYears = pgTable("academic_years", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  startDate: date("start_date", { mode: "string" }).notNull(),
  endDate: date("end_date", { mode: "string" }).notNull(),
  isCurrent: boolean("is_current").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const teachers = pgTable(
  "teachers",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "restrict" }),
    teacherCode: text("teacher_code").notNull().unique(),
    specialization: text("specialization"),
    bio: text("bio"),
    qualifications: text("qualifications"),
    hiredAt: date("hired_at", { mode: "string" }),
    isPublic: boolean("is_public").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("teachers_deleted_idx").on(t.deletedAt)],
);

export const students = pgTable(
  "students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .unique()
      .references(() => users.id, { onDelete: "restrict" }),
    studentCode: text("student_code").notNull().unique(),
    dateOfBirth: date("date_of_birth", { mode: "string" }).notNull(),
    grade: text("grade").notNull(),
    enrollmentStatus: studentEnrollmentEnum("enrollment_status").default("ACTIVE").notNull(),
    enrolledAt: date("enrolled_at", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [index("students_deleted_idx").on(t.deletedAt), index("students_grade_idx").on(t.grade)],
);

export const guardians = pgTable(
  "guardians",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    fullName: text("full_name").notNull(),
    relationship: text("relationship").notNull(),
    phone: text("phone").notNull(),
    email: text("email"),
    isPrimary: boolean("is_primary").default(true).notNull(),
    isEmergencyContact: boolean("is_emergency_contact").default(false).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("guardians_student_idx").on(t.studentId)],
);

export const courses = pgTable(
  "courses",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    description: text("description").notNull(),
    category: text("category").notNull(),
    targetAge: text("target_age"),
    duration: text("duration"),
    scheduleText: text("schedule_text"),
    imageUrl: text("image_url"),
    monthlyFee: doublePrecision("monthly_fee").default(0).notNull(),
    capacity: integer("capacity").default(12).notNull(),
    status: courseStatusEnum("status").default("DRAFT").notNull(),
    isFeatured: boolean("is_featured").default(false).notNull(),
    teacherId: uuid("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
    createdById: uuid("created_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("courses_status_idx").on(t.status),
    index("courses_category_idx").on(t.category),
    check("courses_capacity_positive", sql`${t.capacity} > 0`),
    check("courses_fee_nonnegative", sql`${t.monthlyFee} >= 0`),
  ],
);

export const classes = pgTable(
  "classes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    code: text("code").notNull().unique(),
    name: text("name").notNull(),
    courseId: uuid("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "restrict" }),
    teacherId: uuid("teacher_id").references(() => teachers.id, { onDelete: "set null" }),
    academicYearId: uuid("academic_year_id").references(() => academicYears.id, { onDelete: "set null" }),
    room: text("room"),
    capacity: integer("capacity").default(12).notNull(),
    scheduleNote: text("schedule_note"),
    status: classStatusEnum("status").default("ACTIVE").notNull(),
    startDate: date("start_date", { mode: "string" }),
    endDate: date("end_date", { mode: "string" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => [
    index("classes_course_idx").on(t.courseId),
    index("classes_teacher_idx").on(t.teacherId),
    index("classes_status_idx").on(t.status),
    check("classes_capacity_positive", sql`${t.capacity} > 0`),
  ],
);

export const classStudents = pgTable(
  "class_students",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: classStudentStatusEnum("status").default("ACTIVE").notNull(),
    enrolledAt: date("enrolled_at", { mode: "string" }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("class_students_unique").on(t.classId, t.studentId),
    index("class_students_student_idx").on(t.studentId),
  ],
);

export const teacherClasses = pgTable(
  "teacher_classes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    role: text("role").default("HOMEROOM").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("teacher_classes_unique").on(t.teacherId, t.classId),
    index("teacher_classes_class_idx").on(t.classId),
  ],
);

export const schedules = pgTable(
  "schedules",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    dayOfWeek: integer("day_of_week").notNull(),
    startTime: text("start_time").notNull(),
    endTime: text("end_time").notNull(),
    room: text("room"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("schedules_class_idx").on(t.classId),
    index("schedules_day_idx").on(t.dayOfWeek),
    check("schedules_day_valid", sql`${t.dayOfWeek} BETWEEN 1 AND 7`),
    check("schedules_time_order", sql`${t.startTime} < ${t.endTime}`),
  ],
);

/* ─────────────────────────── ATTENDANCE ─────────────────────────── */

export const attendanceSessions = pgTable(
  "attendance_sessions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    date: date("date", { mode: "string" }).notNull(),
    topic: text("topic"),
    takenById: uuid("taken_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("attendance_sessions_class_date_unique").on(t.classId, t.date),
    index("attendance_sessions_date_idx").on(t.date),
  ],
);

export const attendance = pgTable(
  "attendance",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    sessionId: uuid("session_id")
      .notNull()
      .references(() => attendanceSessions.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: attendanceStatusEnum("status").notNull(),
    note: text("note"),
    noteVisibleToStudent: boolean("note_visible_to_student").default(false).notNull(),
    markedById: uuid("marked_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("attendance_session_student_unique").on(t.sessionId, t.studentId),
    index("attendance_student_idx").on(t.studentId),
    index("attendance_status_idx").on(t.status),
  ],
);

export const attendanceHistory = pgTable(
  "attendance_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    attendanceId: uuid("attendance_id")
      .notNull()
      .references(() => attendance.id, { onDelete: "cascade" }),
    changedById: uuid("changed_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    oldStatus: attendanceStatusEnum("old_status").notNull(),
    newStatus: attendanceStatusEnum("new_status").notNull(),
    oldNote: text("old_note"),
    newNote: text("new_note"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("attendance_history_attendance_idx").on(t.attendanceId)],
);

/* ─────────────────────────── GRADES ─────────────────────────── */

export const grades = pgTable(
  "grades",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
    assessmentTitle: text("assessment_title").notNull(),
    assessmentType: assessmentTypeEnum("assessment_type").notNull(),
    score: doublePrecision("score").notNull(),
    maxScore: doublePrecision("max_score").default(100).notNull(),
    weight: doublePrecision("weight").default(100).notNull(),
    feedback: text("feedback"),
    gradedById: uuid("graded_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    assessedAt: date("assessed_at", { mode: "string" }).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("grades_student_idx").on(t.studentId),
    index("grades_class_idx").on(t.classId),
    check("grades_score_range", sql`${t.score} >= 0 AND ${t.score} <= ${t.maxScore}`),
    check("grades_max_positive", sql`${t.maxScore} > 0`),
    check("grades_weight_positive", sql`${t.weight} > 0 AND ${t.weight} <= 100`),
  ],
);

export const gradeHistory = pgTable(
  "grade_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    gradeId: uuid("grade_id")
      .notNull()
      .references(() => grades.id, { onDelete: "cascade" }),
    changedById: uuid("changed_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    oldScore: doublePrecision("old_score").notNull(),
    newScore: doublePrecision("new_score").notNull(),
    oldFeedback: text("old_feedback"),
    newFeedback: text("new_feedback"),
    reason: text("reason"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("grade_history_grade_idx").on(t.gradeId)],
);

/* ─────────────────────────── FILES & MATERIALS ─────────────────────────── */

export const files = pgTable(
  "files",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    originalName: text("original_name").notNull(),
    storageKey: text("storage_key").notNull().unique(),
    mimeType: text("mime_type").notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    sha256: text("sha256").notNull(),
    isPublic: boolean("is_public").default(false).notNull(),
    uploadedById: uuid("uploaded_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [check("files_size_positive", sql`${t.sizeBytes} > 0`)],
);

/* ─────────────────────────── HOMEWORK ─────────────────────────── */

export const assignments = pgTable(
  "assignments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    instructions: text("instructions").notNull(),
    category: text("category").default("Даалгавар").notNull(),
    dueAt: timestamp("due_at", { withTimezone: true }).notNull(),
    maxScore: doublePrecision("max_score").default(100).notNull(),
    allowLate: boolean("allow_late").default(true).notNull(),
    status: assignmentStatusEnum("status").default("DRAFT").notNull(),
    createdById: uuid("created_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("assignments_due_idx").on(t.dueAt),
    index("assignments_status_idx").on(t.status),
    check("assignments_max_positive", sql`${t.maxScore} > 0`),
  ],
);

export const assignmentClasses = pgTable(
  "assignment_classes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    classId: uuid("class_id")
      .notNull()
      .references(() => classes.id, { onDelete: "cascade" }),
  },
  (t) => [
    uniqueIndex("assignment_classes_unique").on(t.assignmentId, t.classId),
    index("assignment_classes_class_idx").on(t.classId),
  ],
);

export const learningMaterials = pgTable(
  "learning_materials",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    description: text("description"),
    fileId: uuid("file_id").references(() => files.id, { onDelete: "set null" }),
    externalUrl: text("external_url"),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "cascade" }),
    assignmentId: uuid("assignment_id").references(() => assignments.id, { onDelete: "cascade" }),
    uploadedById: uuid("uploaded_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    visibleToStudents: boolean("visible_to_students").default(true).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("learning_materials_class_idx").on(t.classId),
    index("learning_materials_assignment_idx").on(t.assignmentId),
  ],
);

export const submissions = pgTable(
  "submissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    assignmentId: uuid("assignment_id")
      .notNull()
      .references(() => assignments.id, { onDelete: "cascade" }),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    status: submissionStatusEnum("status").default("SUBMITTED").notNull(),
    textAnswer: text("text_answer"),
    fileId: uuid("file_id").references(() => files.id, { onDelete: "set null" }),
    submittedAt: timestamp("submitted_at", { withTimezone: true }).defaultNow().notNull(),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    reviewedById: uuid("reviewed_by_id").references(() => users.id, { onDelete: "set null" }),
    score: doublePrecision("score"),
    feedback: text("feedback"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    uniqueIndex("submissions_assignment_student_unique").on(t.assignmentId, t.studentId),
    index("submissions_student_idx").on(t.studentId),
    index("submissions_status_idx").on(t.status),
    check(
      "submissions_score_valid",
      sql`${t.score} IS NULL OR (${t.score} >= 0 AND ${t.score} <= 100)`,
    ),
  ],
);

/* ─────────────────────────── NOTES & COMMUNICATION ─────────────────────────── */

export const teacherNotes = pgTable(
  "teacher_notes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "cascade" }),
    teacherId: uuid("teacher_id")
      .notNull()
      .references(() => teachers.id, { onDelete: "cascade" }),
    category: text("category").default("Ерөнхий").notNull(),
    description: text("description").notNull(),
    visibility: noteVisibilityEnum("visibility").default("PRIVATE").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("teacher_notes_student_idx").on(t.studentId),
    index("teacher_notes_teacher_idx").on(t.teacherId),
  ],
);

export const announcements = pgTable(
  "announcements",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    audienceType: announcementAudienceEnum("audience_type").default("ALL").notNull(),
    targetRole: roleCodeEnum("target_role"),
    classId: uuid("class_id").references(() => classes.id, { onDelete: "cascade" }),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    isPinned: boolean("is_pinned").default(false).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("announcements_published_idx").on(t.publishedAt), index("announcements_class_idx").on(t.classId)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: notificationTypeEnum("type").default("SYSTEM").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    link: text("link"),
    isRead: boolean("is_read").default(false).notNull(),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.isRead)],
);

/* ─────────────────────────── APPLICATIONS & CRM ─────────────────────────── */

export const applications = pgTable(
  "applications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationCode: text("application_code").notNull().unique(),
    studentFullName: text("student_full_name").notNull(),
    dateOfBirth: date("date_of_birth", { mode: "string" }).notNull(),
    grade: text("grade").notNull(),
    guardianName: text("guardian_name").notNull(),
    guardianPhone: text("guardian_phone").notNull(),
    email: text("email"),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "set null" }),
    message: text("message"),
    status: applicationStatusEnum("status").default("NEW").notNull(),
    privacyConsent: boolean("privacy_consent").default(false).notNull(),
    consentAt: timestamp("consent_at", { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("applications_status_idx").on(t.status),
    index("applications_created_idx").on(t.createdAt),
  ],
);

export const applicationStatusHistory = pgTable(
  "application_status_history",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    applicationId: uuid("application_id")
      .notNull()
      .references(() => applications.id, { onDelete: "cascade" }),
    fromStatus: applicationStatusEnum("from_status"),
    toStatus: applicationStatusEnum("to_status").notNull(),
    note: text("note"),
    changedById: uuid("changed_by_id").references(() => users.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("application_history_application_idx").on(t.applicationId)],
);

export const contactMessages = pgTable(
  "contact_messages",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    fullName: text("full_name").notNull(),
    email: text("email"),
    phone: text("phone").notNull(),
    subject: text("subject").notNull(),
    message: text("message").notNull(),
    status: contactStatusEnum("status").default("NEW").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    handledAt: timestamp("handled_at", { withTimezone: true }),
  },
  (t) => [index("contact_messages_status_idx").on(t.status)],
);

/* ─────────────────────────── CMS ─────────────────────────── */

export const newsCategories = pgTable("news_categories", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  slug: text("slug").notNull().unique(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const news = pgTable(
  "news",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    slug: text("slug").notNull().unique(),
    title: text("title").notNull(),
    excerpt: text("excerpt").notNull(),
    content: text("content").notNull(),
    categoryId: uuid("category_id").references(() => newsCategories.id, { onDelete: "set null" }),
    imageUrl: text("image_url"),
    authorId: uuid("author_id").references(() => users.id, { onDelete: "set null" }),
    status: publishStatusEnum("status").default("DRAFT").notNull(),
    isFeatured: boolean("is_featured").default(false).notNull(),
    publishedAt: timestamp("published_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("news_status_idx").on(t.status), index("news_published_idx").on(t.publishedAt)],
);

export const galleryItems = pgTable("gallery_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: text("title").notNull(),
  description: text("description"),
  imageUrl: text("image_url").notNull(),
  isPublished: boolean("is_published").default(true).notNull(),
  sortOrder: integer("sort_order").default(0).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

/* ─────────────────────────── FINANCE & CERTIFICATES ─────────────────────────── */

export const invoices = pgTable(
  "invoices",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    title: text("title").notNull(),
    amount: doublePrecision("amount").notNull(),
    dueDate: date("due_date", { mode: "string" }).notNull(),
    status: invoiceStatusEnum("status").default("UNPAID").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("invoices_student_idx").on(t.studentId),
    check("invoices_amount_positive", sql`${t.amount} > 0`),
  ],
);

export const payments = pgTable(
  "payments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    invoiceId: uuid("invoice_id")
      .notNull()
      .references(() => invoices.id, { onDelete: "cascade" }),
    amount: doublePrecision("amount").notNull(),
    method: paymentMethodEnum("method").default("CASH").notNull(),
    reference: text("reference"),
    note: text("note"),
    paidAt: date("paid_at", { mode: "string" }).notNull(),
    recordedById: uuid("recorded_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("payments_invoice_idx").on(t.invoiceId),
    check("payments_amount_positive", sql`${t.amount} > 0`),
  ],
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    certificateNumber: text("certificate_number").notNull().unique(),
    studentId: uuid("student_id")
      .notNull()
      .references(() => students.id, { onDelete: "restrict" }),
    courseId: uuid("course_id").references(() => courses.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description"),
    issuedAt: date("issued_at", { mode: "string" }).notNull(),
    issuedById: uuid("issued_by_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("certificates_student_idx").on(t.studentId)],
);

/* ─────────────────────────── SYSTEM & AUDIT ─────────────────────────── */

export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }),
    actorRole: text("actor_role").notNull(),
    action: text("action").notNull(),
    entityType: text("entity_type").notNull(),
    entityId: text("entity_id"),
    metadata: jsonb("metadata").$type<Record<string, unknown>>(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [
    index("audit_logs_created_idx").on(t.createdAt),
    index("audit_logs_actor_idx").on(t.actorId),
    index("audit_logs_entity_idx").on(t.entityType, t.entityId),
  ],
);

export const consentRecords = pgTable(
  "consent_records",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id").references(() => users.id, { onDelete: "set null" }),
    applicationId: uuid("application_id").references(() => applications.id, { onDelete: "set null" }),
    anonymousId: text("anonymous_id"),
    type: consentTypeEnum("type").notNull(),
    granted: boolean("granted").notNull(),
    policyVersion: text("policy_version").notNull(),
    ipHash: text("ip_hash"),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  },
  (t) => [index("consent_records_user_idx").on(t.userId), index("consent_records_created_idx").on(t.createdAt)],
);

export const systemSettings = pgTable("system_settings", {
  key: text("key").primaryKey(),
  value: jsonb("value").$type<unknown>().notNull(),
  group: text("group").default("general").notNull(),
  label: text("label").notNull(),
  updatedById: uuid("updated_by_id").references(() => users.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

export const gradingScales = pgTable("grading_scales", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  minPercent: doublePrecision("min_percent").notNull(),
  maxPercent: doublePrecision("max_percent").notNull(),
  gradeLabel: text("grade_label").notNull(),
  gpa: doublePrecision("gpa"),
  sortOrder: integer("sort_order").default(0).notNull(),
});

/* ─────────────────────────── RELATIONS (for typed joins where useful) ─────────────────────────── */

export const usersRelations = relations(users, ({ one }) => ({
  role: one(roles, { fields: [users.roleId], references: [roles.id] }),
}));

export const studentsRelations = relations(students, ({ one }) => ({
  user: one(users, { fields: [students.userId], references: [users.id] }),
}));

export const teachersRelations = relations(teachers, ({ one }) => ({
  user: one(users, { fields: [teachers.userId], references: [users.id] }),
}));

export type RoleCode = (typeof roleCodeEnum.enumValues)[number];
export type UserStatus = (typeof userStatusEnum.enumValues)[number];
export type AttendanceStatus = (typeof attendanceStatusEnum.enumValues)[number];
export type AssessmentType = (typeof assessmentTypeEnum.enumValues)[number];
export type ApplicationStatus = (typeof applicationStatusEnum.enumValues)[number];
export type SubmissionStatus = (typeof submissionStatusEnum.enumValues)[number];
export type NoteVisibility = (typeof noteVisibilityEnum.enumValues)[number];
export type AnnouncementAudience = (typeof announcementAudienceEnum.enumValues)[number];
export type NotificationType = (typeof notificationTypeEnum.enumValues)[number];
export type PublishStatus = (typeof publishStatusEnum.enumValues)[number];
