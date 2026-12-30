# Аюулгүй байдал — ZUV OFFICE EMS

## 1. Нэвтрэх ба session

- Нууц үг: **bcryptjs**, cost 12. Харьцуулалт үргэлж hash-тай; хэрэглэгч олдоогүй үед ч dummy hash-тай харьцуулж timing leak-ийг бууруулна (`src/app/actions/auth.ts`).
- Нэвтрэх оролдлого: `login_attempts` хүснэгтэд бүртгэж, **5 удаа буруу → 15 минут түгжинэ**; нэмээд IP+имэйлээр in-memory rate limit (`src/lib/security/rate-limit.ts`).
- Session token: `randomBytes(32)` → cookie-д түүхий утга, DB-д `sha256(token)` хадгална. DB алдагдсан ч token-оос session үүсгэх боломжгүй.
- Cookie: `zuv_session` — `httpOnly`, `sameSite: "lax"`, `secure` (production), `path: "/"`, 12 цаг. Logout, нууц үг солих, reset хийхэд session revoke хийнэ.
- 2FA:
  - TOTP (SHA1, 6 digit, 30s, ±1 цонх) `otpauth`.
  - Secret нь **AES-256-GCM** (`ENCRYPTION_KEY`) шифрлэгдэж `users.twoFactorSecret`-д хадгалагдана; key буруу/байхгүй бол production-д алдаа шиднэ.
  - Админд заавал: нэвтэрсний дараа 2FA-гүй бол `/auth/setup-2fa` руу, бусад portal руу нэвтрэх боломжгүй (`requireAdminPage` / `requireAdminAction`).
  - 2FA pending/enroll үе шатууд нь **HMAC-SHA256-аар гарын үсэг зурсан, 10–15 минутын хугацаатай, HttpOnly cookie** (`zuv_2fa_pending`, `zuv_2fa_enroll`) — DB-д хагас session үүсгэхгүй.
  - 2FA код буруу оролдвол rate limit + cookie-ийн богино хугацаа хамгаална; амжилттай болсны дараа pending cookie устгагдана.
- Нууц үг сэргээх: 32-byte token, DB-д SHA-256, 1 цаг, нэг удаа; хүсэлт бүрт хуучин ашиглагдаагүй token-уудыг хүчингүй болгоно; амжилттай бол дахин бүх session-ийг revoke. Хариулт нь имэйл байгаа эсэхийг илчилэхгүй (generic message).
- Login дараах redirect нь `safeNextPath`-аар зөвхөн дотоод зам (`/`-ээр эхэлж, `//`, `\`, protocol агуулаагүй) байхыг шаардана.

## 2. Эрхийн хяналт (RBAC) ба IDOR

- Бүх server action эхэнд `requireActionUser([...roles])`, `requireTeacher()`, `requireStudent()` — session-ийг DB-ээс шалгаж, `status === ACTIVE` эсэх, 2FA шаардлагатай бол хийнэ.
- Нөөцийн эзэмшил:
  - Багш: `teacherOwnedClassIds(teacher.id)` дотор байхгүй `classId`-тай ямар ч үйлдэл `DENIED`. Сурагчийн тэмдэглэл, дүн, ирц, даалгавар, зарлал бүгд энэ шалгалтаар дамжина.
  - Сурагч: `submitAssignmentAction` нь assignment-ийн `assignmentClasses` нь сурагчийн идэвхтэй бүлэгтэй огтлолцож байгаа эсэхийг шалгана; бусад бүх query `studentId = session.student.id`.
  - Файл: `/api/files/[id]` нь `isPublic` эсвэл admin, эсвэл тухайн файлыг өөрийн илгээлт/мэдээлэлд холбосон эзэмшигч/багш эсэхийг шалгана.
  - CSV export: `type` бүр role-оор хязгаарлагдана; багш зөвхөн өөрийн бүлгүүд; `classId`/огноо UUID/форматаар шалгагдана.
- UI дээр товч нуух нь хамгаалалт биш — бүх шалгалт сервер талд давхардсан.

## 3. Оролтын шалгалт ба injection

- Бүх form/action оролт **Zod** schema-гаар (`src/lib/validation.ts`): урт, формат, имэйл, утас, UUID, огноо, enum.
- SQL: Drizzle parameterized query; `sql` template-д хэрэглэгчийн утгыг шууд залгахгүй.
- XSS: React автоматаар escape хийнэ; `dangerouslySetInnerHTML` ашиглаагүй. Хэрэглэгчийн текст (зарлал, тайлбар, мэдээ) plain text хэлбэрээр `whitespace-pre-line`-ээр харуулна.
- CSRF: Next.js server actions нь Origin/Host шалгалттай; cookie нь `SameSite=Lax`; mutating route handler байхгүй (`/api/consent` нь JSON + same-origin).
- Open redirect: `safeNextPath`.

## 4. Upload файл

`src/lib/security/files.ts`:
- Зөвшөөрөгдөх: PDF, DOCX, PPTX, XLSX, TXT, JPG/JPEG, PNG, WEBP (10MB).
- Шалгалт: хоосон биш, хэмжээ, файлын нэр (control char, `..`), **давхар өргөтгөл хориглоно** (`invoice.pdf.exe`), өргөтгөл ↔ зарласан MIME ↔ **magic bytes** нийцэх, EICAR тест string.
- Хадгалалт: `storage/private/<random-key>` (эх нэр биш); `files` хүснэгтэд metadata (`isPublic`, `uploadedById`, MIME, хэмжээ, hash). Файлыг шууд `public/` руу бичихгүй.
- Татах: `/api/files/[id]` — `Content-Type` нь DB дээрх MIME, `X-Content-Type-Options: nosniff`, `Content-Disposition` (PDF/зураг/TXT inline, бусад attachment), `Content-Security-Policy: default-src 'none'; sandbox`, `Cache-Control: private, no-store` (public файлд `public, max-age=3600`). Файл байхгүй/эрхгүй тохиолдолд ижил 404 буцаана.
- Зураг upload (мэдээ/цомог) нь тусад нь шалгагдаж, `isPublic=true` болно.

## 5. Аудит ба бүртгэл

- `audit_logs`: хэн, ямар роль, ямар үйлдэл, аль entity, metadata (хуучин/шинэ утга, шалтгаан), IP hash, user agent, цаг.
- Ирцийн засвар: `attendance_history` + `audit_logs` (шалтгаантай).
- Дүнгийн засвар/устгал: `grade_history` + `audit_logs` (багш, админ хоёулаа шалтгаан заавал; сервер талд `< 2` тэмдэгт бол хориглоно).
- Нэвтрэх, failed login, lockout, 2FA, password reset үйлдлүүд audit/security event-д бичигдэнэ.

## 6. HTTP хамгаалалт (`next.config.ts`)

- `Content-Security-Policy`: `default-src 'self'`; script `'self' 'unsafe-inline'` (production-д eval-гүй); style `'self' 'unsafe-inline'`; img `'self' data: blob:`; font `'self' data:`; connect `'self'`; frame зөвхөн Google Maps; `object-src 'none'`; `base-uri 'self'`; `form-action 'self'`; `frame-ancestors 'none'`; production-д `upgrade-insecure-requests`.
- `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, `Cross-Origin-Opener-Policy`, HSTS (production).
- `poweredByHeader: false`.
- `/admin|teacher|student|auth|api|notifications` замд `X-Robots-Tag: noindex, nofollow, noarchive`; portal layout-д `robots: { index: false }`.
- Server actions body limit 15MB (10MB файл + form overlay).

## 7. Нууц мэдээлэл ба тохиргоо

- `AUTH_SECRET` (≥32 тэмдэгт), `ENCRYPTION_KEY` (64 hex) зөвхөн сервер талд; `NEXT_PUBLIC_*`-д нууц утга байхгүй.
- `.env` gitignore-д; `.env.example`-д зөвхөн placeholder. Production-д `.env`-ийг commit хийхгүй.
- Алдааны мессеж хэрэглэгчид ерөнхий (internal detail, stack trace, SQL алдаа харуулахгүй).
- `SEED_DEMO_MODE=true` нь production-д тохиромжгүй; seed нь `NODE_ENV=production` үед `SEED_ADMIN_PASSWORD` заавал шаардана.

## 8. Үлдэгдэл эрсдэл ба анхаарах зүйл

| Зүйл | Төлөв / зөвлөмж |
| --- | --- |
| Имэйл илгээлт | Одоогоор placeholder (сервер лог). Нууц үг сэргээх, мэдэгдлийн имэйлийг бодит SMTP/Resend-ээр холбох шаардлагатай. |
| Rate limit | In-memory (instance тус бүр); олон instance-тэй production-д Redis/Upstash эсвэл DB-д суурилсан limiter нэмэх. DB-д суурилсан login lockout аль хэдийн бий. |
| Файлын сан | Локал диск (`storage/private`); Vercel serverless дээр тэсвэрлэхгүй → S3/R2/Vercel Blob. |
| Backup | Апп дотор автомат backup runner байхгүй; managed Postgres-ийн PITR/автомат backup болон `pg_dump` ашиглана (`docs/DEPLOYMENT.md`). |
| 2FA | Зөвхөн админд заавал; багш/сурагчид сонголтоор (одоогоор UI-аас идэвхжүүлэх урсгал зөвхөн админд). |
| Вирус сканер | Magic/extension/EICAR шалгалт байгаа ч бодит antivirus сканер (ClamAV/VirusTotal) байхгүй. |
| Хууль | Privacy/Cookie бодлого нь жишээ; хуульчаар хянуулна. |
| Тохиргооны нууц | Settings-ийн түлхүүрүүд whitelist-тэй; нууц мэдээлэл (SMTP password г.м.) settings-д биш env-д байна. |

## 9. Халдлагад өртсөн/алдагдсан үеийн арга хэмжээ

1. Бүх хэрэглэгчийн session-ийг устгах (`sessions` хүснэгтийг цэвэрлэх эсвэл `AUTH_SECRET`-ыг сольж restart — бүх cookie хүчингүй болно).
2. Нууц үг + 2FA secret-ийг солих; `ENCRYPTION_KEY`-г сольвол бүх TOTP secret дахин enroll хийгдэнэ.
3. `audit_logs`, `login_attempts`-ийг шалгах.
4. Managed Postgres-ийн backup-аас сэргээх.
