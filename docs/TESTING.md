# Тест — ZUV OFFICE EMS

## 1. Нэгж тест (Vitest)

```bash
npm test
```

`tests/unit/` (36 тест):

| Файл | Хамрах хүрээ |
| --- | --- |
| `security.test.ts` | AES-256-GCM encrypt/decrypt + tamper илрүүлэлт, HMAC signed payload + expiry, constant-time compare, bcrypt hash/verify, TOTP generate/verify/URI, rate limit sliding window + expiry |
| `files-csv.test.ts` | Upload validation: PDF/PNG/JPEG/DOCX magic, хоосон/хэт том, буруу өргөтгөл, double extension, MIME mismatch, allowImages, EICAR, path sanitize; CSV parse (quotes, BOM, CRLF), formula injection, BOM CSV |
| `validation-format.test.ts` | Zod: login, password strength, confirm match, phone, UUID, submission, grade bounds/id, teacherNote, profile; Ulaanbaatar time helpers (`todayISO`, `formatTime`, `addDaysISO`, `isoWeekday`), MNT/percent/mask, `safeNextPath` open-redirect |

Шинэ тест нэмэхдээ `tests/unit/*.test.ts` нэрээр `vitest.config.ts`-ийн alias (`@/` → `src/`) ашиглана. Тестийн env (`AUTH_SECRET`, `ENCRYPTION_KEY`) нь `vitest.config.ts`-д тодорхойлогдсон.

## 2. E2E smoke (Playwright)

```bash
npm run db:reset                 # цэвэр PGlite + seed (admin 2FA-гүй)
npx playwright install chromium  # нэг удаа
npm run test:e2e
```

`tests/e2e/smoke.spec.ts`:

1. **Нийтийн сайт** — нүүр хуудас (гарчиг, утас), бүх нийтийн хуудсууд 200, контенттой, runtime error-гүй; мэдээний жагсаалтаас нийтлэл нээх; портал руу нэвтрээгүй үед `/auth/login?next=…` руу redirect.
2. **Сурагч** — `student@zuvoffice.mn` нэвтэрч `/student/dashboard` болон 7 дэд хуудсыг үзнэ; `/admin/dashboard` руу орж чадахгүй.
3. **Багш** — `teacher@zuvoffice.mn` нэвтэрч `/teacher/dashboard` болон 7 дэд хуудсыг үзнэ; `/admin/dashboard` руу орж чадахгүй.
4. **Админ** — `admin@zuvoffice.mn` нэвтэрч:
   - Шинэ DB бол `/auth/setup-2fa` дээр гараар оруулах secret-ийг уншиж, `otpauth`-аар код гаргаж enroll хийнэ; secret-ийг `tests/e2e/.state.json`-д хадгална (gitignore).
   - Дараагийн удаад нэвтрэхэд 2FA код шаардахад хадгалсан secret-ээр код гаргана.
   - 17 админ хуудсыг үзнэ; `/student/*`, `/teacher/*` руу орж чадахгүй.

Тэмдэглэл:
- `playwright.config.ts` нь 3100 порт дээр `next dev`-ийг асаана (`reuseExistingServer: true`). Аль хэдийн сервер ажиллаж байвал түүнийг ашиглана.
- `E2E_BASE_URL` — өөр хаяг (жишээ нь deployed preview); `E2E_NO_SERVER=1` — сервер асаахгүй.
- PGlite дээр `db:reset` хийхийн өмнө ажиллаж буй серверээ зогсооно.
- E2E-д зориулж demo DB-г өөрчилнө (admin 2FA идэвхжинэ). Дараа нь `npm run db:reset` хийвэл цэвэр болно.

## 3. Build / статик шалгалт

```bash
npm run typecheck
npm run lint
npm run build        # бүх route compile + prerender шалгана
```

## 4. Гараар шалгах жагсаалт (гол урсгалууд)

### Нийтийн
- [ ] `/apply` — маягт бөглөж илгээх → амжилт toast; admin `/admin/applications`-д харагдана; consent checkbox-гүй бол илгээхгүй.
- [ ] `/contact` — мессеж илгээх → `/admin/applications` (Холбоо барих) хэсэгт.
- [ ] Cookie consent баннер → сонголт хадгалагдаж, дахин асуухгүй.
- [ ] `/verify/<certificate number>` — хүчинтэй сертификат харагдаж, хэвлэх товч ажиллана; буруу дугаар «олдсонгүй».

### Auth
- [ ] 5 удаа буруу нууц үг → түгжигдэж, 15 минутын дараа дахин оролдох боломжтой.
- [ ] Admin эхний нэвтрэлт → `/auth/setup-2fa` → код → dashboard; дараагийн нэвтрэлтэд 2FA код шаардана.
- [ ] Нууц үг сэргээх (dev): `/auth/forgot-password` → сервер лог дахь `[dev] Password reset link` → шинэ нууц үг → бүх хуучин session гарна.
- [ ] Профайлаас нууц үг солих → бусад төхөөрөмжийн session хүчингүй.

### Admin
- [ ] Сурагч нэмэх / CSV import / архив / сэргээх; давхар имэйл алдаа.
- [ ] Багш нэмэх; бүлэг үүсгэж багш, сурагч оноох; хуваарь нэмэхэд давхцал шалгах.
- [ ] Ирц засах — шалтгаангүй бол сервер талд алдаа; audit log + attendance history.
- [ ] Дүн засах — шалтгаан заавал; 100-аас дээш оноо хориглох; grade history + audit.
- [ ] Даалгавар нийтлэх → сурагчид харагдах; илгээлт үнэлэх → сурагчид оноо/feedback.
- [ ] Зарлал (ALL / ROLE / CLASS) → зөв сурагчид харагдах.
- [ ] Нэхэмжлэл + төлбөр → статус PARTIAL/PAID; сертификат олгох → verify.
- [ ] CSV export (`/api/export?type=…`) — багш зөвхөн өөрийн бүлэг; students export admin-only.
- [ ] Settings хадгалах → audit + сайт дээр тусгал.

### Багш
- [ ] Зөвхөн өөрийн бүлгүүд харагдах; өөр бүлгийн ID-тай action (жишээ нь өөр classId) → DENIED.
- [ ] Ирц авах/засах; сурагчийн «Сурагчид харагдуулах» тайлбар л сурагчид харагдах.
- [ ] Дүн нэмэх/засах (шалтгаан)/устгах (шалтгаан); сурагчийн тэмдэглэл.
- [ ] Даалгавар өгөх (зөвхөн өөрийн бүлэг), архивлах, илгээлт үнэлэх.
- [ ] Ангийн зарлал нийтлэх/устгах.

### Сурагч
- [ ] Зөвхөн өөрийн бүлэг/ирц/дүн/даалгавар/зарлал.
- [ ] Даалгавар текстээр илгээх; файлтай илгээх; 10MB-аас том/буруу төрлийн файл алдаа; өөр сурагчийн файл `/api/files/<id>` → 404.
- [ ] Үнэлэгдсэн даалгаврыг дахин илгээх боломжгүй.
- [ ] Өөр сурагчийн `classId` query parameter-ээр шүүх оролдлого → үл хайхарна.
