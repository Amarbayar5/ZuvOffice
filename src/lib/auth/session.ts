import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, isNull, ne } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import type { RoleCode } from "@/lib/db/schema";
import { ROLE_HOME } from "@/lib/constants";
import { randomToken, sha256, signPayload, verifySignedPayload } from "@/lib/security/crypto";
import { getSettings } from "@/lib/settings";

export const SESSION_COOKIE = "zuv_session";
export const TWO_FA_PENDING_COOKIE = "zuv_2fa_pending";
export const TWO_FA_ENROLL_COOKIE = "zuv_2fa_enroll";
export const ANON_COOKIE = "zuv_anon";

const isProd = process.env.NODE_ENV === "production";

export type SessionUser = {
  sessionId: string;
  userId: string;
  role: RoleCode;
  email: string;
  firstName: string;
  lastName: string;
  phone: string | null;
  mustChangePassword: boolean;
  twoFactorEnabled: boolean;
};

export type TeacherProfile = typeof s.teachers.$inferSelect;
export type StudentProfile = typeof s.students.$inferSelect;

function baseCookieOptions(maxAgeSeconds: number) {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProd,
    path: "/",
    maxAge: maxAgeSeconds,
  };
}

export async function requestMeta(): Promise<{ ip: string | null; userAgent: string | null }> {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || null;
    return { ip, userAgent: h.get("user-agent")?.slice(0, 300) ?? null };
  } catch {
    return { ip: null, userAgent: null };
  }
}

export async function createSession(userId: string): Promise<void> {
  const db = await getDb();
  const settings = await getSettings();
  const hoursRaw = Number(settings["security.sessionHours"] ?? 12);
  const hours = Number.isFinite(hoursRaw) && hoursRaw > 0 && hoursRaw <= 24 * 30 ? hoursRaw : 12;
  const expiresAt = new Date(Date.now() + hours * 3600 * 1000);
  const token = randomToken(32);
  const meta = await requestMeta();
  await db.insert(s.sessions).values({
    userId,
    tokenHash: sha256(token),
    expiresAt,
    ipAddress: meta.ip,
    userAgent: meta.userAgent,
  });
  await db
    .update(s.users)
    .set({ lastLoginAt: new Date(), failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
    .where(eq(s.users.id, userId));
  const store = await cookies();
  store.set(SESSION_COOKIE, token, baseCookieOptions(hours * 3600));
}

export async function destroyCurrentSession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    try {
      const db = await getDb();
      await db
        .update(s.sessions)
        .set({ revokedAt: new Date() })
        .where(eq(s.sessions.tokenHash, sha256(token)));
    } catch {
      // ignore; cookie is still cleared
    }
  }
  store.delete(SESSION_COOKIE);
  store.delete(TWO_FA_PENDING_COOKIE);
  store.delete(TWO_FA_ENROLL_COOKIE);
}

/** Revoke every active session for a user (used on password reset, deactivation, etc.). */
export async function revokeUserSessions(userId: string, exceptSessionId?: string): Promise<void> {
  const db = await getDb();
  if (exceptSessionId) {
    await db
      .update(s.sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(s.sessions.userId, userId), isNull(s.sessions.revokedAt), ne(s.sessions.id, exceptSessionId)));
  } else {
    await db
      .update(s.sessions)
      .set({ revokedAt: new Date() })
      .where(and(eq(s.sessions.userId, userId), isNull(s.sessions.revokedAt)));
  }
}

export const getSession = cache(async (): Promise<SessionUser | null> => {
  try {
    const store = await cookies();
    const token = store.get(SESSION_COOKIE)?.value;
    if (!token) return null;
    const db = await getDb();
    const [row] = await db
      .select({
        sessionId: s.sessions.id,
        expiresAt: s.sessions.expiresAt,
        revokedAt: s.sessions.revokedAt,
        userId: s.users.id,
        role: s.roles.code,
        email: s.users.email,
        firstName: s.users.firstName,
        lastName: s.users.lastName,
        phone: s.users.phone,
        mustChangePassword: s.users.mustChangePassword,
        twoFactorEnabled: s.users.twoFactorEnabled,
        status: s.users.status,
      })
      .from(s.sessions)
      .innerJoin(s.users, eq(s.sessions.userId, s.users.id))
      .innerJoin(s.roles, eq(s.users.roleId, s.roles.id))
      .where(eq(s.sessions.tokenHash, sha256(token)))
      .limit(1);
    if (!row) return null;
    if (row.revokedAt) return null;
    if (new Date(row.expiresAt).getTime() <= Date.now()) return null;
    if (row.status !== "ACTIVE") return null;
    return {
      sessionId: row.sessionId,
      userId: row.userId,
      role: row.role,
      email: row.email,
      firstName: row.firstName,
      lastName: row.lastName,
      phone: row.phone,
      mustChangePassword: row.mustChangePassword,
      twoFactorEnabled: row.twoFactorEnabled,
    };
  } catch {
    return null;
  }
});

export async function requirePageUser(): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/auth/login");
  return user;
}

export async function requireRolePage(role: RoleCode): Promise<SessionUser> {
  const user = await getSession();
  if (!user) redirect("/auth/login");
  if (user.role !== role) redirect(ROLE_HOME[user.role] ?? "/");
  return user;
}

export async function getTeacherContext(userId: string): Promise<TeacherProfile | null> {
  const db = await getDb();
  const [t] = await db
    .select()
    .from(s.teachers)
    .where(and(eq(s.teachers.userId, userId), isNull(s.teachers.deletedAt)))
    .limit(1);
  return t ?? null;
}

export async function getStudentContext(userId: string): Promise<StudentProfile | null> {
  const db = await getDb();
  const [st] = await db
    .select()
    .from(s.students)
    .where(and(eq(s.students.userId, userId), isNull(s.students.deletedAt)))
    .limit(1);
  return st ?? null;
}

export async function requireTeacherPage(): Promise<{ user: SessionUser; teacher: TeacherProfile }> {
  const user = await requireRolePage("TEACHER");
  const teacher = await getTeacherContext(user.userId);
  if (!teacher) redirect("/auth/login?error=profile");
  return { user, teacher };
}

export async function requireStudentPage(): Promise<{ user: SessionUser; student: StudentProfile }> {
  const user = await requireRolePage("STUDENT");
  const student = await getStudentContext(user.userId);
  if (!student || student.deletedAt) redirect("/auth/login?error=profile");
  return { user, student };
}

/** Non-redirecting guard for server actions / route handlers. */
export async function requireActionUser(roles?: RoleCode[]): Promise<SessionUser | null> {
  const user = await getSession();
  if (!user) return null;
  if (roles && !roles.includes(user.role)) return null;
  return user;
}

/* ───────────── signed short-lived cookies for 2FA ───────────── */

export async function setTwoFactorPending(userId: string): Promise<void> {
  const store = await cookies();
  const token = signPayload({ uid: userId, kind: "2fa" }, 10 * 60 * 1000);
  store.set(TWO_FA_PENDING_COOKIE, token, baseCookieOptions(10 * 60));
}

export async function readTwoFactorPending(): Promise<{ uid: string } | null> {
  const store = await cookies();
  const data = verifySignedPayload<{ uid: string; kind: string }>(store.get(TWO_FA_PENDING_COOKIE)?.value);
  if (!data || data.kind !== "2fa") return null;
  return { uid: String(data.uid) };
}

export async function clearTwoFactorPending(): Promise<void> {
  const store = await cookies();
  store.delete(TWO_FA_PENDING_COOKIE);
}

export async function setTwoFactorEnroll(userId: string): Promise<void> {
  const store = await cookies();
  const token = signPayload({ uid: userId, kind: "2fa_enroll" }, 15 * 60 * 1000);
  store.set(TWO_FA_ENROLL_COOKIE, token, baseCookieOptions(15 * 60));
}

export async function readTwoFactorEnroll(): Promise<{ uid: string } | null> {
  const store = await cookies();
  const data = verifySignedPayload<{ uid: string; kind: string }>(store.get(TWO_FA_ENROLL_COOKIE)?.value);
  if (!data || data.kind !== "2fa_enroll") return null;
  return { uid: String(data.uid) };
}

export async function clearTwoFactorEnroll(): Promise<void> {
  const store = await cookies();
  store.delete(TWO_FA_ENROLL_COOKIE);
}

export async function ensureAnonId(): Promise<string> {
  const store = await cookies();
  const existing = store.get(ANON_COOKIE)?.value;
  if (existing && /^[a-f0-9-]{36}$/i.test(existing)) return existing;
  const id = crypto.randomUUID();
  store.set(ANON_COOKIE, id, baseCookieOptions(365 * 24 * 3600));
  return id;
}
