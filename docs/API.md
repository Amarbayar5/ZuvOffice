# API ба Server Actions — ZUV OFFICE EMS

Гадаад REST API байхгүй. Апп нь **Next.js Server Actions** (`"use server"`) болон цөөн **Route Handler**-аар ажиллана. Бүх action `ActionState` буцаана:

```ts
type ActionState = {
  ok: boolean;
  message?: string;                  // амжилттай үед toast/feedback
  error?: string;                    // ерөнхий алдаа
  fieldErrors?: Record<string, string>;
  data?: Record<string, unknown>;    // жишээ нь redirect, step, devResetUrl
} | null;
```

Бүх action:
1. `requireActionUser([roles])` / `requireTeacher()` / `requireStudent()` эсвэл нийтийн үед rate limit шалгана.
2. Zod-оор `formData`-г шалгана (`fieldErrors` буцаана).
3. Нөөцийн эзэмшил/role scope-ийг шалгана (`DENIED` = "Энэ үйлдлийг хийх эрх хүрэхгүй байна.").
4. DB transaction (шаардлагатай бол) → `logAudit` → `notifyUsers` → `revalidatePath`.

## 1. Нийтийн route handlers

| Method | Path | Тайлбар |
| --- | --- | --- |
| `GET` | `/api/files/[id]` | Хувийн/public файл татах. UUID шалгана; эрхгүй бол 401 (нэвтрээгүй) эсвэл 404. `Content-Disposition`, `nosniff`, sandbox CSP. |
| `GET` | `/api/export?type=...` | CSV экспорт. `type`: `students` \| `grades` \| `attendance` \| `finance`. Admin бүгдийг, багш зөвхөн өөрийн бүлгүүд (`type=students` admin-only). Нэмэлт параметр: `classId`, `from`, `to` (YYYY-MM-DD). Audit log бичнэ. |
| `POST` | `/api/consent` | Cookie consent бүртгэх (`{ necessary: true, analytics?: boolean, marketing?: boolean }`). Cookie `zuv_anon`-оор танигдана; `consent_records`-д хадгална. |

## 2. Auth actions (`src/app/actions/auth.ts`)

| Action | Оролт (FormData) | Зарчим |
| --- | --- | --- |
| `loginAction` | `email`, `password`, `next?` | Rate limit (IP+имэйл) + DB lockout (5 буруу → 15 мин). Амжилттай: `data.step = "setup2fa"` (админ, 2FA-гүй) / `"2fa"` (код шаардана) / `"done"` + `redirect`. |
| `verifyTwoFactorLoginAction` | `code`, `next?` | `zuv_2fa_pending` cookie-г шалгаж TOTP код баталгаажуулна; амжилттай бол session үүсгэнэ. |
| `setupTwoFactorAction` | `code` | `zuv_2fa_enroll` cookie + TOTP secret шифрлэж `twoFactorEnabled=true`; session үүсгэнэ. |
| `logoutAction` | — | Session revoke + cookie устгана. |
| `forgotPasswordAction` | `email` | Rate limit (4 / 15 мин). Token үүсгэж DB-д hash хадгална. Имэйл илгээлт одоогоор placeholder; dev орчинд `data.devResetUrl` буцаана. |
| `resetPasswordAction` | `token`, `password`, `confirmPassword` | Token шалгаж (hash, expiry, unused) нууц үг солино; бүх session revoke. |
| `changeOwnPasswordAction` | `currentPassword`, `newPassword`, `confirmPassword` | Одоогийн нууц үг шалгаж солино; бусад session revoke (одоогийнхыг шинэчилнэ). |

## 3. Profile (`profile.ts`)

| Action | Оролт | Тайлбар |
| --- | --- | --- |
| `updateOwnProfileAction` | `firstName`, `lastName`, `phone?`, `prefEmail?`, `prefInApp?`, `prefDeadlines?`, `prefGrades?` | Зөвхөн өөрийн профайл; имэйл/роль өөрчлөх боломжгүй. |

## 4. Нийтийн (`public.ts`)

| Action | Оролт | Тайлбар |
| --- | --- | --- |
| `submitApplicationAction` | `studentFullName`, `studentDob?`, `grade?`, `parentFullName`, `phone`, `email?`, `courseId?`, `preferredSchedule?`, `message?`, `consent` | `applications` + `application_status_history`; админуудад мэдэгдэл; rate limit. |
| `submitContactAction` | `name`, `phone`, `email?`, `subject`, `message`, `consent` | `contact_messages`; rate limit. |

## 5. Admin — хүмүүс (`admin-people.ts`, ADMIN)

`createStudentAction`, `updateStudentAction`, `archiveStudentAction`, `restoreStudentAction`, `importStudentsCsvAction`, `createTeacherAction`, `updateTeacherAction`, `archiveTeacherAction`, `restoreTeacherAction`, `adminResetPasswordAction`.

- Сурагч үүсгэхэд `users` + `students` (нэг transaction), анхны нууц үг bcrypt-ээр; бүртгэл давхардахад ойлгомжтой алдаа.
- CSV импорт: `parseCsv` + мөр бүрийн Zod шалгалт; алдаатай мөрүүдийг тайлан болгон буцаана.
- `archiveStudentAction`: soft-delete (`students.deletedAt`, `users.status = INACTIVE`) — түүх хадгалагдана; `restoreStudentAction` эргүүлнэ.
- `adminResetPasswordAction`: түр нууц үг эсвэл тогтоосон нууц үг; тухайн хэрэглэгчийн бүх session revoke.

## 6. Admin — академик (`admin-academics.ts`, ADMIN)

`saveCourseAction`, `archiveCourseAction`, `saveClassAction`, `archiveClassAction`, `addClassStudentAction`, `removeClassStudentAction`, `addScheduleAction`, `deleteScheduleAction`, `adminUpdateAttendanceAction`, `adminUpdateGradeAction`, `saveAssignmentAction`, `archiveAssignmentAction`, `adminReviewSubmissionAction`, `saveAnnouncementAction`, `deleteAnnouncementAction`.

- `addScheduleAction`: ижил бүлэг/багш/танхимын цагийн давхцлыг шалгана.
- `adminUpdateAttendanceAction`: `reason` (≥2) заавал; `attendance_history` + audit + сурагчид мэдэгдэл.
- `adminUpdateGradeAction`: `reason` (≥2) заавал; `grade_history` + audit + мэдэгдэл. `score <= maxScore` Zod-оор шалгана.
- `saveAssignmentAction`: `classIds` (checkbox), `dueAt` нь `datetime-local` утгыг **Asia/Ulaanbaatar (+08:00)** гэж тайлбарлаж ISO болгоно.

## 7. Admin — контент (`admin-content.ts`, ADMIN)

`updateApplicationAction`, `markContactHandledAction`, `saveNewsAction`, `deleteNewsAction`, `createCategoryAction`, `saveGalleryAction`, `deleteGalleryAction`, `markNotificationReadAction`, `markAllNotificationsReadAction`, `deleteAllReadNotificationsAction`, `cleanupOldUploadsPlaceholder` (одоогоор no-op).

- Мэдээ/цомгийн зураг: файл upload (validateUpload, `files` + public) эсвэл гадаад URL.
- Мэдээний slug давхцлыг шалгана; нийтлэх үед `publishedAt`.

## 8. Admin — санхүү/тохиргоо (`admin-finance.ts`, ADMIN)

`createInvoiceAction`, `voidInvoiceAction`, `recordPaymentAction`, `issueCertificateAction`, `deleteCertificateAction`, `updateSettingsAction`.

- `recordPaymentAction`: нэхэмжлэлийн төлөвийг автоматаар `PARTIAL`/`PAID` болгож шинэчилнэ; хэт төлөлт хориглоно.
- `issueCertificateAction`: давтагдахгүй сертификатын дугаар үүсгэнэ (`/verify/[number]`).
- `updateSettingsAction`: зөвхөн whitelisted түлхүүрүүд; audit log + `revalidatePath`.

## 9. Багш (`teacher.ts`, TEACHER — зөвхөн өөрийн бүлэг)

| Action | Оролт | Тайлбар |
| --- | --- | --- |
| `saveAttendanceAction` | `classId`, `date`, `topic?`, `entries` (JSON `[{studentId,status,note?,noteVisible}]`) | Session upsert; өөрчлөгдсөн мөрүүд `attendance_history` + audit; сурагчид мэдэгдэл. |
| `createGradeAction` | `studentId`, `classId`, `assessmentTitle`, `assessmentType`, `score`, `maxScore`, `weight?`, `feedback?`, `assessedAt` | Сурагч тухайн бүлгийн гишүүн эсэх; `score <= maxScore`. |
| `updateGradeAction` | дээрх + `id`, `reason` (≥2) | Заавал шалтгаан; `gradeHistory` + audit + мэдэгдэл. |
| `deleteGradeAction` | `id`, `reason` (≥2) | Audit-тай устгал. |
| `saveTeacherNoteAction` | `studentId`, `category`, `description`, `visibility` (PRIVATE/ADMIN/STUDENT_VISIBLE) | Зөвхөн өөрийн бүлгийн сурагч. |
| `saveTeacherAssignmentAction` | `id?`, `title`, `instructions`, `category`, `dueAt`, `maxScore`, `allowLate`, `status`, `classIds[]` | Бүх `classIds` өөрийн бүлэг байх ёстой; dueAt +08:00. |
| `archiveTeacherAssignmentAction` | `id` | Status ARCHIVED. |
| `reviewSubmissionAction` | `submissionId`, `score?`, `feedback?`, `status` (UNDER_REVIEW/REVIEWED) | Оноо 0..min(100, maxScore); сурагчид мэдэгдэл. |
| `saveTeacherAnnouncementAction` | `title`, `body`, `classId`, `isPinned?` | Зөвхөн өөрийн бүлэг; тухайн бүлгийн сурагчдад мэдэгдэл. |
| `deleteTeacherAnnouncementAction` | `id` | Зөвхөн өөрийн нийтэлсэн. |

## 10. Сурагч (`student.ts`, STUDENT)

| Action | Оролт | Тайлбар |
| --- | --- | --- |
| `submitAssignmentAction` | `assignmentId`, `textAnswer?`, `file?` | PUBLISHED + өөрийн идэвхтэй бүлэг; REVIEWED бол хаалттай; хугацаа хэтэрсэн бол `allowLate`; текст эсвэл файлын аль нэг заавал; файл `validateUpload` (10MB) → `savePrivateFile`; status `SUBMITTED`/`LATE`; багшид мэдэгдэл; audit. |

## 11. Клиент туслах компонентууд

- `ModalForm` (`src/components/portal/action-form.tsx`) — Radix Dialog дотор server action; амжилттай бол хааж, reset хийж, toast харуулна.
- `InlineAction` — confirm-той жижиг form (архивлах, устгах г.м.).
- `StandaloneForm` — хуудас доторх шууд form (профайл, нууц үг).
- `AttendanceForm` (`src/components/teacher/attendance-form.tsx`) — ирцийн roster + JSON `entries`.
