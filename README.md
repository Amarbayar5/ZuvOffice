# ЗӨВ ОФФИС — Education Management System (EMS)

**ZUV OFFICE EDUCATION CENTER**-ийн албан ёсны вэбсайт болон сургалтын удирдлагын систем (Admin / Багш / Сурагч портал) нэг Next.js аппликейшн, нэг PostgreSQL өгөгдлийн сан дээр.

> Байгууллага: ЗӨВ ОФФИС / ZUV OFFICE EDUCATION CENTER · 2023 оноос · Цэцэрлэг сум, Архангай
> Утас: 8806 2134 · Имэйл: zuvoffice@gmail.com · Facebook: https://www.facebook.com/ZUVOffice
> Уриа: «Хүүхэд, залуусын ирээдүйн төлөө хамтдаа хичээцгээе.»

---

## 1. Технологи

| Давхарга | Технологи |
| --- | --- |
| Framework | Next.js 15.5.31 (App Router, Server Actions), React 19.1, TypeScript 5.9 |
| Загвар | Tailwind CSS 3.4, Radix primitives, Lucide icons, Sonner, Recharts |
| Фонт | `@fontsource-variable/manrope`, `@fontsource-variable/onest` (локал, гадаад CDN-гүй) |
| Өгөгдлийн сан | PostgreSQL (`pg`) — production; PGlite (суулгасан PostgreSQL) — локал хөгжүүлэлт |
| ORM | Drizzle ORM 0.45 + drizzle-kit migration (`drizzle/0000_init.sql`, 40 хүснэгт) |
| Баталгаажуулалт | Өөрийн DB-д суурилсан session (HttpOnly cookie), bcryptjs, TOTP 2FA (`otpauth`), AES-256-GCM |
| Валидаци | Zod |
| Тест | Vitest (нэгж), Playwright (e2e smoke) |

## 2. Гол боломжууд

### Нийтийн вэбсайт (`/`)
- Нүүр хуудас, Бидний тухай (`/about`), Сургалтууд (`/courses`), Хөтөлбөрүүд (`/programs`), Багш нар (`/teachers`), Мэдээ (`/news`, `/news/[slug]`), Зургийн цомог (`/gallery`), Холбоо барих (`/contact`), Онлайн бүртгэл (`/apply`).
- Сертификат баталгаажуулах (`/verify/[number]`) — хэвлэх боломжтой.
- Хувийн мэдээллийн бодлого (`/privacy`), Cookie бодлого (`/cookies`), cookie consent баннер (`/api/consent`).
- Дизайн: гүн маргад ногоон + mint, цэвэр нэгдмэл SaaS хэв маяг, бүрэн responsive, кирилл фонт.

### Нэвтрэх / Аюулгүй байдал (`/auth/*`)
- `/auth/login` — имэйл + нууц үг; 5 удаа буруу оролдвол 15 минутын турш түгжинэ (DB + rate limit).
- `/auth/setup-2fa` — **Админ хэрэглэгчид 2FA заавал** (QR + гараар оруулах secret, TOTP 6 оронтой код).
- `/auth/forgot-password`, `/auth/reset-password?token=...` — нэг удаагийн, 1 цагийн хүчинтэй token (SHA-256 хэлбэрээр хадгална).
- Session: 32-byte санамсаргүй token → SHA-256 → `sessions` хүснэгт; cookie `zuv_session` (HttpOnly, SameSite=Lax, production-д Secure), 12 цаг; нууц үг солиход бүх session хүчингүй болно.
- `/admin/*`, `/teacher/*`, `/student/*` нь `noindex` бөгөөд middleware + layout + action бүр дээр эрхийг шалгана.

### Админ портал (`/admin`)
`dashboard`, `students`, `teachers`, `applications`, `courses`, `classes`, `classes/[id]`, `attendance`, `grades`, `homework`, `announcements`, `news`, `gallery`, `payments`, `certificates`, `reports`, `notifications`, `audit-logs`, `settings`.

- Сурагч / багш бүртгэх, CSV-ээр олноор нэмэх, архивт оруулах/сэргээх, нууц үг reset.
- Сургалт, бүлэг, багш оноох, сурагч бүлэгт нэмэх/хасах, хичээлийн хуваарь (давхцал шалгах).
- Ирц, дүн засахдаа **шалтгаан заавал** + өөрчлөлтийн түүх (`grade_history`, `audit_logs`).
- Даалгавар нийтлэх, илгээлт үнэлэх; зарлал (ALL / ROLE / CLASS / COURSE) нийтлэх.
- Мэдээ, зургийн цомог (файл upload эсвэл URL), бүртгэлийн хүсэлтүүд, холбоо барих хүсэлтүүд.
- Нэхэмжлэл үүсгэх, төлбөр бүртгэх, сертификат олгох/устгах, тайлан + CSV экспорт.
- Тохиргоо ( whitelisted түлхүүрүүд), audit log, мэдэгдэл.

### Багшийн портал (`/teacher`)
`dashboard`, `my-classes`, `students`, `attendance`, `grades`, `homework`, `announcements`, `profile`.

- Зөвхөн өөрийн хариуцсан бүлгүүд (шууд `classes.teacherId` + `teacher_classes`) — хуудас болон server action хоёулаа сервер талд хязгаарлана.
- Ирц авах/засах (нэг өдөрт нэг session, өөрчлөлт бүр audit-д), дүн нэмэх/засах/устгах (засах, устгахад шалтгаан заавал), сурагчийн тэмдэглэл.
- Даалгавар өгөх/архивлах, илгээлт үнэлэх (оноо, тайлбар), ангийн зарлал нийтлэх/устгах.

### Сурагчийн портал (`/student`)
`dashboard`, `my-classes`, `attendance`, `grades`, `homework`, `schedule`, `announcements`, `profile`.

- Зөвхөн өөрийн идэвхтэй бүлгүүд, ирц, дүн, даалгавар, зарлал, хуваарь.
- Даалгавар илгээх: текст + файл (сонголтоор, 10MB хүртэл); багш үнэлсний дараа засах боломжгүй; хоцролтын бодлого.
- Профайл: нэр/утас/мэдэгдлийн тохиргоо, нууц үг солих, нэхэмжлэл/төлбөр, сертификат (verify link), асран хамгаалагч.

### Файл, экспорт
- Хувийн файлын сан (`storage/private`, `STORAGE_DIR`-ээр өөрчилнө) — санамсаргүй түлхүүрээр хадгалж, зөвхөн нэвтэрсэн эрх бүхий хэрэглэгчид `/api/files/[id]`-ээр олгоно.
- Upload шалгалт: өргөтгөл, MIME, magic bytes, хэмжээ (10MB), давхар өргөтгөл, EICAR, файлын нэр цэвэрлэх.
- CSV экспорт: `/api/export?type=students|grades|attendance|finance` (role scoped, formula injection хамгаалалт, audit log).

## 3. Локал суулгалт

Шаардлага: **Node.js 20+** (24 дээр туршсан), npm. Docker/PostgreSQL шаардлагагүй — анхдагчаар PGlite ашиглана.

```bash
npm install
cp .env.example .env        # Windows: copy .env.example .env
npm run db:reset            # PGlite (.data/pglite) үүсгэж, schema + demo seed хийнэ
npm run dev                 # http://localhost:3000
```

`.env` (локал жишээ):

```env
NEXT_PUBLIC_APP_URL="http://localhost:3000"
AUTH_SECRET="<32+ тэмдэгтийн санамсаргүй string>"
ENCRYPTION_KEY="<64 hex тэмдэгт>"
SEED_ADMIN_EMAIL="admin@zuvoffice.mn"
SEED_ADMIN_PASSWORD="ZuvOffice#2026"
SEED_DEMO_MODE="true"
```

> `DATABASE_URL` тохируулбал PGlite-ийн оронд жинхэнэ PostgreSQL ашиглана. `npm run db:push`, `npm run db:seed` нь тухайн сан руу ажиллана.

### Демо бүртгэлүүд (зөвхөн хөгжүүлэлт / demo)

| Роль | Имэйл | Нууц үг |
| --- | --- | --- |
| Админ | `admin@zuvoffice.mn` | `ZuvOffice#2026` |
| Багш | `teacher@zuvoffice.mn` (мөн `temuulen@`, `nomin@`) | `ZuvOffice#2026` |
| Сурагч | `student@zuvoffice.mn` (`student2@` … `student10@`) | `ZuvOffice#2026` |

- **Админ анх нэвтрэхэдээ 2FA-г заавал тохируулна.** Дараа нь локал код авахдаа:
  `npm run totp:admin` (сервер ажиллахгүй үед ажиллуулна — PGlite нэг процесс).
- ⚠️ **Production-д эдгээр нууц үгийг ЗААВАЛ солино.** `SEED_DEMO_MODE=true`-г production-д бүү үлдээ; `SEED_ADMIN_PASSWORD`-ыг хүчтэй, санамсаргүй утгаар өгнө.
- Seed-ийн мэдээлэл (сургалт, багш, сурагч, мэдээ г.м.) нь **зохиомол демо** өгөгдөл юм.

## 4. Скриптүүд

| Команд | Тайлбар |
| --- | --- |
| `npm run dev` | Хөгжүүлэлтийн сервер |
| `npm run build` / `npm start` | Production build / сервер |
| `npm run typecheck` | TypeScript шалгалт |
| `npm run lint` | ESLint |
| `npm test` | Vitest нэгж тест (`tests/unit`) |
| `npm run test:e2e` | Playwright smoke тест (`tests/e2e`) — эхлээд `npm run db:reset` |
| `npm run db:reset` | PGlite өгөгдлийг устгаж, schema + seed дахин хийнэ (`DATABASE_URL` үед `ALLOW_DB_RESET=true` шаардана) |
| `npm run db:push` | Migration-уудыг хэрэглэнэ (Drizzle) |
| `npm run db:seed` | Seed ажиллуулна |
| `npm run totp:admin` | Админы одоогийн TOTP кодыг хэвлэнэ (2FA идэвхжсэний дараа) |
| `npm run brand:prepare` | Брэнд зургуудыг `public/brand/` руу бэлтгэнэ |

## 5. Тест

```bash
npm test               # 36 нэгж тест: crypto, TOTP, bcrypt, upload, CSV, validation, format, rate limit
npm run test:e2e       # Playwright: нийтийн хуудсууд + student/teacher/admin бүх портал хуудас
```

- E2E нь Playwright Chromium шаардана: `npx playwright install chromium`.
- E2E-г анх удаа ажиллуулахын өмнө `npm run db:reset` хийнэ (админ 2FA-гүй шинэ seed). Тест админы 2FA-г бүртгэж, secret-ийг `tests/e2e/.state.json` (gitignore-д орсон) хадгалж дараагийн удаад ашиглана.
- E2E сервер: `playwright.config.ts` нь 3100 порт дээр `next dev`-ийг автоматаар асаана (аль хэдийн ажиллаж байвал reuse хийнэ). `E2E_BASE_URL`-ээр өөр хаяг өгч болно. `E2E_NO_SERVER=1` үед сервер асаахгүй.

## 6. Production Deployment (Vercel + Managed PostgreSQL)

Дэлгэрэнгүй: [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md).

**Чухал:** Vercel-ийн файлын систем түр зуурын (ephemeral) бөгөөд `DATABASE_URL`-гүй үед апп in-memory PGlite (демо) руу шилждэг — өгөгдөл restart бүрт устана. Жинхэнэ production-д:
1. Managed PostgreSQL (Neon, Supabase, Vercel Postgres, Railway г.м.) үүсгэж `DATABASE_URL` тавина.
2. `AUTH_SECRET`, `ENCRYPTION_KEY` (64 hex), `NEXT_PUBLIC_APP_URL`-г тохируулна.
3. `SEED_DEMO_MODE`-ийг унтраа (эсвэл эхний seed-ийн дараа `false` болго), `SEED_ADMIN_PASSWORD`-ыг хүчтэй утгаар өгнө.
4. Файл хадгалалтыг байнгын объект сан (S3/R2/Vercel Blob) руу шилжүүлэх шаардлагатай — одоогийн `storage/private` дискэн дээрх сан Vercel дээр тэсвэрлэхгүй. (`src/lib/storage.ts` дээр нэг цэгээс солино.)
5. Имэйл илгээлт (нууц үг сэргээх) одоогоор зөвхөн сервер лог руу бичдэг placeholder — SMTP/Resend зэрэг үйлчилгээг холбох шаардлагатай (`src/app/actions/auth.ts`).

## 7. Баримт бичиг

- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — архитектур, хавтасны бүтэц, өгөгдлийн загвар, RBAC scope.
- [`docs/SECURITY.md`](docs/SECURITY.md) — аюулгүй байдлын хяналт, загвар, үлдэгдэл эрсдэл.
- [`docs/API.md`](docs/API.md) — server actions, route handlers, өгөгдлийн урсгал.
- [`docs/DEPLOYMENT.md`](docs/DEPLOYMENT.md) — Vercel/Postgres deployment, backup/restore, checklist.
- [`docs/TESTING.md`](docs/TESTING.md) — тестийн стратеги, гар аргаар шалгах жагсаалт.

## 8. Хууль эрх зүйн тэмдэглэл

`/privacy`, `/cookies` хуудсууд болон бүртгэлийн маягтын зөвшөөрөл нь **жишээ загвар** бөгөөд Монгол Улсын холбогдох хууль (Хувийн мэдээллийн хамгаалалтын тухай хууль г.м.)-д нийцэж буй эсэхийг мэргэжлийн хуульчаар **заавал хянуулна**. Энэ нь хууль зүйн зөвлөгөө биш.
