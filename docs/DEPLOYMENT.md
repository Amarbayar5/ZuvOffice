# Deployment — ZUV OFFICE EMS

## 1. Хамгийн хурдан зам (Vercel + Managed PostgreSQL)

Vercel дээр ажиллуулахын тулд **заавал** managed PostgreSQL (Neon, Supabase, Vercel Marketplace Postgres, Railway г.м.) хэрэгтэй. `DATABASE_URL`-гүй Vercel deployment нь in-memory PGlite дээр ажиллаж, **бүх өгөгдөл restart/хүсэлт бүрт устана** (зөвхөн UI demo).

### 1.1 Өгөгдлийн сан бэлтгэх (жишээ: Neon)

1. https://neon.tech (эсвэл Vercel Dashboard → Storage → Postgres) дээр project үүсгэнэ.
2. Connection string (`postgresql://user:pass@host/db?sslmode=require`) хуулна.
3. Локалаас migration + seed ажиллуулна:

```bash
# .env дотор DATABASE_URL-г түр тавиад:
npx tsx scripts/db-push.ts     # Drizzle migration-уудыг хэрэглэнэ
npx tsx scripts/seed.ts        # Анхны admin + (сонголтоор) demo өгөгдөл
```

> `SEED_DEMO_MODE=true` үед seed нь демо сурагч/багш/сургалт үүсгэнэ. Жинхэнэ production-д:
> `SEED_DEMO_MODE=false`, зөвхөн `SEED_ADMIN_PASSWORD`-тай хүчтэй нууц үгээр эхний admin үүсгэнэ.
> Seed нь `NODE_ENV=production` үед `SEED_ADMIN_PASSWORD` заавал шаардана (hardcoded нууц үггүй).

### 1.2 Vercel project

```bash
npm i -g vercel        # эсвэл npx vercel
vercel login           # browser/device code
vercel link            # project үүсгэх/холбох
```

Environment Variables (Production + Preview):

| Нэр | Утга | Тайлбар |
| --- | --- | --- |
| `DATABASE_URL` | `postgresql://...` | **Заавал.** Managed Postgres. |
| `AUTH_SECRET` | `openssl rand -base64 48` | ≥32 тэмдэгт. Session/HMAC гарын үсэг. |
| `ENCRYPTION_KEY` | `openssl rand -hex 32` | 64 hex. TOTP secret AES-256-GCM. |
| `NEXT_PUBLIC_APP_URL` | `https://<domain>` | Trailing slash-гүй; reset link үүсгэхэд. |
| `SEED_DEMO_MODE` | `false` (production) | `true` үед хоосон DB-д demo seed автоматаар орно. |
| `SEED_ADMIN_EMAIL` | `admin@zuvoffice.mn` | Анхны admin имэйл. |
| `SEED_ADMIN_PASSWORD` | хүчтэй санамсаргүй нууц үг | Production-д заавал; deploy дараа админ 2FA тохируулна. |
| `DB_AUTO_MIGRATE` | `true` (default) | `false` үед migration-г гараар `scripts/db-push.ts`-ээр ажиллуулна. |

```bash
vercel --prod
```

Дараа нь `https://<project>.vercel.app` нээж, admin-аар нэвтэрч 2FA тохируулна (`/auth/setup-2fa`), нууц үгийг солино.

### 1.3 Домэйн холбох

Vercel → Project → Settings → Domains → `zuvoffice.mn` (эсвэл өөр домэйн) нэмж, DNS зааварчилгааг дагана. `NEXT_PUBLIC_APP_URL`-г домэйн болгож шинэчилнэ.

## 2. Production-ийн заавал анхаарах зүйлс

| Зүйл | Одоогийн байдал | Production-д хийх |
| --- | --- | --- |
| Өгөгдлийн сан | PGlite (локал) / memory (Vercel, URL-гүй) | Managed PostgreSQL + автомат backup/PITR |
| Файлын сан | Локал диск `storage/private` (`STORAGE_DIR`) | S3/R2/Vercel Blob (Vercel дээр диск ephemeral). `src/lib/storage.ts`-ийг солино; `files.storageKey`-т объектын түлхүүр хадгална. |
| Имэйл | Placeholder (сервер лог) | SMTP/Resend холбож `forgotPasswordAction`, мэдэгдлийн имэйлийг бодит болгоно. |
| Seed | Demo өгөгдөл `SEED_DEMO_MODE=true` | Production-д `false`; demo бүртгэлүүдийг устгах/нууц үг солих. |
| Admin 2FA | Эхний нэвтрэлтэд заавал enroll | `ENCRYPTION_KEY`-г аюулгүй хадгалах (соливол бүх TOTP дахин enroll). |
| Rate limit | In-memory + DB lockout | Олон instance-тэй бол Redis/Upstash limiter нэмэх. |
| Backup | Гарын ажиллагаа | Managed Postgres PITR + өдөр тутмын `pg_dump` (доор). |

## 3. Backup / Restore

### PostgreSQL (production)

```bash
# Backup (өдөр бүр cron/Windows Task Scheduler)
pg_dump "$DATABASE_URL" --format=custom --file="zuvoffice-$(date +%F).dump"

# Restore (шинэ/хоосон DB рүү)
pg_restore --clean --if-exists --no-owner --dbname="$DATABASE_URL" zuvoffice-YYYY-MM-DD.dump
```

- Managed Postgres (Neon/Supabase/Vercel) дээр PITR болон автомат backup-г асаана.
- Backup файлыг шифрлэж, өөр байршилд (S3 г.м.) хадгална; restore-г улиралд нэг удаа туршина.

### PGlite (локал)

- Бүх өгөгдөл `.data/pglite/` дотор. Серверийг зогсоож, тухайн хавтсыг хуулж backup хийнэ.
- Сэргээхдээ `.data/pglite/`-г буцааж тавиад серверээ асаана.
- `npm run db:reset` нь `.data/pglite/`-г бүрэн устгаж, шинэ schema + seed үүсгэнэ (сэргээх боломжгүй).

### Файлууд

- `storage/private/` (эсвэл `STORAGE_DIR`) хавтсыг `files` хүснэгтийн backup-тай хамт хадгална. Диск болон DB-г ижил цэгээс backup хийх ёстой.

## 4. Deployment checklist

- [ ] `DATABASE_URL` тохируулсан, SSL-тэй managed Postgres
- [ ] `AUTH_SECRET` ≥32 тэмдэгт, `ENCRYPTION_KEY` 64 hex (production-д өөр, санамсаргүй)
- [ ] `SEED_DEMO_MODE=false`, `SEED_ADMIN_PASSWORD` хүчтэй (эсвэл seed-ийг гараар ажиллуулж admin үүсгэсэн)
- [ ] Migration ажилласан (`scripts/db-push.ts` эсвэл `DB_AUTO_MIGRATE=true`)
- [ ] Admin нэвтэрч 2FA идэвхжүүлсэн; нууц үг сольсон
- [ ] `NEXT_PUBLIC_APP_URL` production домэйн
- [ ] Файлын байнгын сан (S3/R2/Blob) холбосон
- [ ] SMTP/имэйл холбосон (эсвэл forgot-password-ийг түр хаасан/гараар)
- [ ] Backup/PITR асаасан, restore туршсан
- [ ] `npm run typecheck && npm run lint && npm test && npm run build` ногоон
- [ ] `/privacy`, `/cookies` хуульчаар хянуулсан; холбоо барих мэдээлэл зөв
- [ ] Domain + HTTPS (Vercel автоматаар), HSTS/CSP header шалгасан
- [ ] `robots.txt`/`sitemap` шаардлагатай бол нэмсэн (портал хуудсууд noindex хэвээр)

## 5. Build ба ажиллагаа

```bash
npm ci
npm run build
npm run start        # production server, PORT env (default 3000)
```

- Vercel дээр `next build` автоматаар ажиллана; `serverExternalPackages`-д `@electric-sql/pglite`, `pg` орсон.
- `next.config.ts` нь production-д HSTS, CSP (eval-гүй), `upgrade-insecure-requests` нэмнэ.
- Server actions body limit 15MB (10MB файл + form).

## 6. Алдаа оношлох

| Шинж | Шалтгаан / шийдэл |
| --- | --- |
| Admin нэвтэрсний дараа `/auth/setup-2fa` руу шилждэг | Зөв — админд 2FA заавал. QR скан хийх эсвэл гараар secret оруулж код оруулна. |
| `AUTH_SECRET must be set...` | Production-д `AUTH_SECRET` ≥32 тэмдэгт тавиагүй. |
| `ENCRYPTION_KEY must be a 64-character hex string` | `ENCRYPTION_KEY` буруу/байхгүй. |
| Vercel дээр өгөгдөл алга болдог | `DATABASE_URL` байхгүй → in-memory PGlite. Managed Postgres холбоно. |
| Vercel дээр upload хийсэн файл 404 | Диск ephemeral. S3/R2/Blob руу шилжүүлнэ. |
| `npm run db:reset` "database is locked" / hangs | PGlite нэг процесс; dev server-ээ зогсооно. |
| Admin TOTP код хэрэгтэй | Сервер зогсоогоод `npm run totp:admin` (ижил `.env`, `ENCRYPTION_KEY`-тэй). |
| `SEED_ADMIN_PASSWORD is required...` | Production seed үед нууц үг заавал; env-д өгнө. |
