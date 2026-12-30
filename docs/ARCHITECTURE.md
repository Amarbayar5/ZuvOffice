# Архитектур — ZUV OFFICE EMS

## 1. Ерөнхий зураглал

```
Browser (React 19 / Next.js App Router)
   │  HTML (Server Components) + Server Actions + /api routes
   ▼
Next.js 15 (Node runtime)
   ├── src/middleware.ts         — portal cookie gate (redirect → /auth/login?next=…)
   ├── src/app/(public)/*        — нийтийн вэбсайт (SSR, dynamic)
   ├── src/app/auth/*            — нэвтрэх, 2FA, нууц үг сэргээх
   ├── src/app/admin|teacher|student/* — эрхээр хамгаалагдсан порталууд
   ├── src/app/actions/*         — "use server" server actions (бизнес логик + RBAC)
   └── src/app/api/*             — files/[id], export, consent
   ▼
Drizzle ORM ──► PostgreSQL (DATABASE_URL)  эсвэл  PGlite (.data/pglite эсвэл Vercel дээр memory)
   +
storage/private (эсвэл STORAGE_DIR) — хувийн upload файлууд
```

- Бүх хуудас `src/app/layout.tsx` дээр `dynamic = "force-dynamic"` — DB-ээс шууд уншина, build үед DB шаардахгүй.
- Server actions нь `ActionState = { ok, message?, error?, fieldErrors?, data? } | null` буцаана. Бүх action эхэндээ `requireActionUser([roles])` / `requireTeacher()` / `requireStudent()`-ээр session шалгаж, дараа нь Zod-оор входыг шалгаж, дараа нь **тухайн рольд хамаарах scope**-оор (жишээ нь багшийн өөрийн бүлэг, сурагчийн өөрийн ID) query хийнэ.
- `"use server"` файлууд зөвхөн async функц экспортолно. Route handlers зөвхөн HTTP method/config экспортолно.

## 2. Хавтасны бүтэц

```
drizzle/                     SQL migration (0000_init.sql) + meta
scripts/                     db-push, db-seed, db-reset, totp-admin, prepare-brand, load-env
src/
  middleware.ts              portal redirect (cookie байхгүй бол login)
  app/
    layout.tsx, globals.css, not-found.tsx
    (public)/                layout + home, about, courses, programs, teachers, news,
                             news/[slug], gallery, contact, apply, privacy, cookies, verify/[number]
    auth/                    layout, login, setup-2fa, forgot-password, reset-password
    admin/                   layout + 19 sections
    teacher/                 layout + 8 sections
    student/                 layout + 8 sections
    actions/                 auth, public, profile, admin-people, admin-academics,
                             admin-content, admin-finance, teacher, student
    api/                     files/[id], export, consent
  components/
    public/                  header, footer, cookie-consent, gallery-grid, forms, print-button…
    portal/                  portal-shell (sidebar/topbar), ui (StatCard, SectionCard…),
                             charts (Recharts wrappers), action-form (ModalForm, InlineAction…)
    teacher/attendance-form.tsx
    ui/                      button, badge, form, dialog, tabs, action-feedback, submit-button…
  lib/
    db/                      index.ts (getDb), schema.ts (40 table), seed.ts, types.ts
    auth/session.ts          session cookie, require* helpers, contexts
    security/                crypto (AES-GCM, HMAC, sha256), totp, files (upload validation), rate-limit
    storage.ts               private file save/read/delete
    teacher-scope.ts         getTeacherClassIds / getTeacherClasses
    student-scope.ts         getStudentClassIds / getStudentClasses
    validation.ts            Zod schemas
    audit.ts, notifications.ts, settings.ts, constants.ts, format.ts, csv.ts, utils.ts, action-state.ts
public/brand/                cover.jpg, logo.png, logo-mark.png
tests/                       unit/*.test.ts, e2e/smoke.spec.ts
```

## 3. Өгөгдлийн загвар (40 хүснэгт)

Бүрэн тодорхойлолт: `src/lib/db/schema.ts`, SQL: `drizzle/0000_init.sql`.

| Домэйн | Хүснэгтүүд |
| --- | --- |
| Хэрэглэгч / эрх | `roles`, `users`, `sessions`, `password_reset_tokens`, `login_attempts`, `consent_records` |
| Хүмүүс | `students`, `guardians`, `teachers`, `teacher_classes`, `teacher_notes` |
| Сургалт | `academic_years`, `courses`, `classes`, `class_students`, `schedules`, `learning_materials`, `grading_scales` |
| Ирц / дүн | `attendance_sessions`, `attendance`, `attendance_history`, `grades`, `grade_history` |
| Даалгавар | `assignments`, `assignment_classes`, `submissions` |
| Харилцаа | `announcements`, `notifications`, `contact_messages`, `applications`, `application_status_history` |
| Контент | `news_categories`, `news`, `gallery_items`, `files` |
| Санхүү / сертификат | `invoices`, `payments`, `certificates` |
| Систем | `system_settings`, `audit_logs` |

Нийт 40 хүснэгт; бүх гадаад түлхүүр, index, check constraint migration-д тодорхойлогдсон. Settings нь `system_settings` (key/value) хүснэгтэд хадгалагдана.

Гол харилцаанууд:
- `users 1—1 students | teachers` (role-оор тодорхойлогдоно)
- `courses 1—N classes`; `classes N—N students` (`class_students`, status ACTIVE/…); `classes N—N teachers` (`teacher_classes`) + үндсэн багш `classes.teacherId`
- `attendance_sessions 1—N attendance` (UNIQUE session+student), `attendance_history` (хуучин/шинэ утга, шалтгаан, өөрчилсөн хүн)
- `grades 1—N grade_history`
- `assignments N—N classes`; `submissions` UNIQUE (assignment, student)
- `invoices 1—N payments`; `certificates` → `verify/[number]`
- `announcements` → `audienceType` ALL | ROLE (targetRole) | CLASS (classId) | COURSE (courseId), `publishedAt`, `expiresAt`
- `files` ← upload metadata (storage key, MIME, size, `isPublic`, `uploadedById`); `submissions.fileId`, `learning_materials.fileId`, мэдээ/цомгийн зураг үүнтэй холбогдоно.

## 4. RBAC ба scoping

| Роль | Хандах боломж | Серверийн хязгаарлалт |
| --- | --- | --- |
| `ADMIN` | Бүх `/admin/*`, бүх нийтийн хуудас | 2FA заавал (layout + action шалгана) |
| `TEACHER` | `/teacher/*` | Зөвхөн `classes.teacherId = teacher.id` эсвэл `teacher_classes`-д байгаа (soft-deleted бус) бүлгүүд; сурагч нь тэдгээр бүлгийн идэвхтэй гишүүн байх ёстой |
| `STUDENT` | `/student/*` | Зөвхөн өөрийн `student.id`-тэй холбоотой мөрүүд; зөвхөн өөрийн идэвхтэй бүлгийн даалгавар/зарлал; `noteVisibleToStudent` тайлбар л харагдана |

- `middleware.ts` нь зөвхөн cookie байгаа эсэхийг шалгаж, portal руу хурдан чиглүүлнэ (UX). Бодит эрхийн шалгалт нь **layout (`requireAdminPage`/`requireTeacherPage`/`requireStudentPage`) болон action/route бүр** дээр хийгдэнэ. Эсрэг рольтой хэрэглэгч portal руу орвол өөрийн нүүр хуудас руу redirect хийнэ.
- `getTeacherClassIds` (хуудас) болон `teacherOwnedClassIds` (action) ижил логиктой: `classes.teacherId` ∪ `teacherClasses`, soft-deleted бус.
- `getStudentClassIds` нь `classStudents.status = 'ACTIVE'` ба `classes.deletedAt IS NULL`.
- `safeNextPath` нь login дараах redirect-ийг зөвхөн дотоод зам руу хязгаарлана (open redirect хамгаалалт).

## 5. Дата урсгалын жишээ

1. **Багш ирц авах**: `/teacher/attendance` (Server Component) → `getTeacherClasses` → roster → `AttendanceForm` (client) → `saveAttendanceAction` → session шалгах → Zod → тухайн бүлэг өөрийн эсэх → session upsert (`attendance_sessions`) → мөр бүрийг `attendance`-д upsert, өөрчлөгдсөн бол `attendance_history` + `audit_logs` → сурагчдад `notifications` → `revalidatePath`.
2. **Сурагч даалгавар илгээх**: `ModalForm` → `submitAssignmentAction` → assignment PUBLISHED эсэх + сурагчийн идэвхтэй бүлэгт хамаарах эсэх → REVIEWED бол хаах → хугацаа хэтэрсэн бол `allowLate` шалгах → текст/файлын аль нэг байх → файл бол `validateUpload` + `savePrivateFile` → `submissions` upsert (status SUBMITTED/LATE) → багшид мэдэгдэл + audit.
3. **Файл татах**: `/api/files/[id]` → session → `isPublic` эсвэл админ / `uploadedById` / өөрийн илгээлтийн хавсралт (сурагч) / өөрийн бүлгийн сурагчийн илгээлт эсвэл материал (багш) эсэхийг шалгах → эрхгүй бол 404 (файл байгаа эсэхийг задруулахгүй) → дискээс унших → `Content-Type`, `Content-Disposition`, `X-Content-Type-Options: nosniff`, `Content-Security-Policy: default-src 'none'; sandbox`, `Cache-Control`.

## 6. Өгөгдлийн сангийн горимууд

| Орчин | `DATABASE_URL` | Ажиллах горим |
| --- | --- | --- |
| Локал хөгжүүлэлт | хоосон | PGlite, `.data/pglite` (эсвэл `PGLITE_DATA_DIR`) |
| Локал / CI тест | хоосон | `npm run db:reset` → цэвэр PGlite + seed |
| Production (Vercel г.м.) | **заавал** | `pg` Pool + PostgreSQL, автомат migration (`DB_AUTO_MIGRATE !== "false"`) |
| Vercel, `DATABASE_URL`-гүй | хоосон | In-memory PGlite — **зөвхөн демо**, restart бүрт устана |

PGlite нь нэг процесс дээр ажилладаг тул dev сервер ажиллаж байхад `npm run db:reset` / `npm run totp:admin`-г зэрэг ажиллуулж болохгүй (эхлээд серверээ зогсооно).
