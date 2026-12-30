import { test, expect, type Page } from "@playwright/test";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { TOTP, Secret } from "otpauth";

const DEMO_PASSWORD = process.env.SEED_ADMIN_PASSWORD ?? "ZuvOffice#2026";
const STATE_FILE = path.join(process.cwd(), "tests", "e2e", ".state.json");

type E2EState = { adminTotpSecret?: string };

function readState(): E2EState {
  try {
    return existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, "utf8")) as E2EState) : {};
  } catch {
    return {};
  }
}

function writeState(state: E2EState) {
  mkdirSync(path.dirname(STATE_FILE), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(state, null, 2));
}

function totpCode(secret: string): string {
  return new TOTP({
    issuer: "ZUV OFFICE",
    label: "e2e",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  }).generate();
}

async function submitLogin(page: Page, email: string, password: string) {
  await page.goto("/auth/login");
  await page.locator("#email").fill(email);
  await page.locator("#password").fill(password);
  await page.locator('button[type="submit"]').click();
}

async function loginRegular(page: Page, email: string, home: RegExp) {
  await submitLogin(page, email, DEMO_PASSWORD);
  await page.waitForURL(home, { timeout: 30_000 });
}

async function visitAll(page: Page, routes: string[]) {
  for (const route of routes) {
    const res = await page.goto(route, { waitUntil: "domcontentloaded" });
    if (res) expect(res.status(), `GET ${route}`).toBeLessThan(400);
    await page.waitForLoadState("domcontentloaded");
    await expect(page, `${route} should not redirect to login`).not.toHaveURL(/\/auth\/login/);
    const bodyText = await page.locator("body").innerText();
    expect(bodyText.length, `${route} has content`).toBeGreaterThan(200);
    // No Next.js error overlay / runtime error page
    expect(bodyText).not.toContain("Application error");
    expect(bodyText).not.toContain("Unhandled Runtime Error");
  }
}

test.describe("public website", () => {
  test("home page and public sections render", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveTitle(/ЗӨВ ОФФИС/);
    await expect(page.locator("body")).toContainText("ЗӨВ ОФФИС");
    await expect(page.locator("body")).toContainText("8806 2134");
    await visitAll(page, [
      "/about",
      "/courses",
      "/programs",
      "/teachers",
      "/news",
      "/gallery",
      "/contact",
      "/apply",
      "/privacy",
      "/cookies",
      "/verify/ZUV-NOT-REAL",
    ]);
  });

  test("news article opens from list", async ({ page }) => {
    await page.goto("/news");
    const first = page.locator('a[href^="/news/"]').first();
    await expect(first).toBeVisible();
    await first.click();
    await page.waitForURL(/\/news\/[a-z0-9-]+/);
    await expect(page.locator("h1")).toBeVisible();
  });

  test("portal routes redirect anonymous visitors to login", async ({ page }) => {
    for (const route of ["/admin/dashboard", "/teacher/dashboard", "/student/dashboard"]) {
      await page.goto(route);
      await expect(page).toHaveURL(/\/auth\/login\?next=/);
    }
  });
});

test.describe("student portal", () => {
  test("student can sign in and browse all portal pages", async ({ page }) => {
    await loginRegular(page, "student@zuvoffice.mn", /\/student\/dashboard/);
    await expect(page.locator("body")).toContainText("Сайн байна уу");
    await visitAll(page, [
      "/student/my-classes",
      "/student/attendance",
      "/student/grades",
      "/student/homework",
      "/student/schedule",
      "/student/announcements",
      "/student/profile",
    ]);
    // Student must not be able to open admin pages
    await page.goto("/admin/dashboard");
    await expect(page).not.toHaveURL(/\/admin\/dashboard/);
  });
});

test.describe("teacher portal", () => {
  test("teacher can sign in and browse all portal pages", async ({ page }) => {
    await loginRegular(page, "teacher@zuvoffice.mn", /\/teacher\/dashboard/);
    await visitAll(page, [
      "/teacher/my-classes",
      "/teacher/students",
      "/teacher/attendance",
      "/teacher/grades",
      "/teacher/homework",
      "/teacher/announcements",
      "/teacher/profile",
    ]);
    // Teacher must not be able to open admin pages
    await page.goto("/admin/dashboard");
    await expect(page).not.toHaveURL(/\/admin\/dashboard/);
  });
});

test.describe("admin portal", () => {
  test("admin enrolls 2FA (first run) and browses all admin pages", async ({ page }) => {
    test.setTimeout(300_000);
    const state = readState();
    await submitLogin(page, "admin@zuvoffice.mn", DEMO_PASSWORD);

    // Either we land on the 2FA setup page (fresh database) or the 2FA verify step appears.
    await expect(async () => {
      const url = page.url();
      const hasCode = await page.locator("#code").count();
      expect(url.includes("/auth/setup-2fa") || hasCode === 1).toBeTruthy();
    }).toPass({ timeout: 30_000 });

    if (page.url().includes("/auth/setup-2fa")) {
      // Fresh seed: read the manually-enterable secret, compute a code and enroll.
      const secretEl = page.locator("p.font-mono");
      await expect(secretEl).toBeVisible();
      const secret = (await secretEl.innerText()).replace(/\s+/g, "");
      writeState({ ...state, adminTotpSecret: secret });
      await page.locator("#code").fill(totpCode(secret));
      await page.locator('button[type="submit"]').click();
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 30_000 });
    } else {
      const secret = state.adminTotpSecret;
      if (!secret) {
        test.skip(true, "Admin already has 2FA enabled and no saved e2e secret — run `npm run db:reset` first.");
      }
      await page.locator("#code").fill(totpCode(secret!));
      await page.locator('button[type="submit"]').click();
      await page.waitForURL(/\/admin\/dashboard/, { timeout: 30_000 });
    }

    await visitAll(page, [
      "/admin/students",
      "/admin/teachers",
      "/admin/applications",
      "/admin/courses",
      "/admin/classes",
      "/admin/attendance",
      "/admin/grades",
      "/admin/homework",
      "/admin/announcements",
      "/admin/news",
      "/admin/gallery",
      "/admin/payments",
      "/admin/certificates",
      "/admin/reports",
      "/admin/notifications",
      "/admin/audit-logs",
      "/admin/settings",
    ]);

    // Admin must not be able to open the teacher/student portals
    await page.goto("/student/dashboard");
    await expect(page).not.toHaveURL(/\/student\/dashboard/);
    await page.goto("/teacher/dashboard");
    await expect(page).not.toHaveURL(/\/teacher\/dashboard/);
  });
});
