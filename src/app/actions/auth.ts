"use server";

import bcrypt from "bcryptjs";
import { and, eq, gt, isNull, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import {
  clearTwoFactorEnroll,
  clearTwoFactorPending,
  createSession,
  destroyCurrentSession,
  getSession,
  readTwoFactorEnroll,
  readTwoFactorPending,
  requestMeta,
  revokeUserSessions,
  setTwoFactorEnroll,
  setTwoFactorPending,
} from "@/lib/auth/session";
import { logAudit } from "@/lib/audit";
import { ROLE_HOME } from "@/lib/constants";
import { randomToken, decryptSecret, encryptSecret, sha256 } from "@/lib/security/crypto";
import { rateLimit } from "@/lib/security/rate-limit";
import { generateTotpSecret, verifyTotp } from "@/lib/security/totp";
import { safeNextPath } from "@/lib/utils";
import {
  changePasswordSchema,
  fieldErrors,
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  totpCodeSchema,
} from "@/lib/validation";
import type { ActionState } from "@/lib/action-state";

const DUMMY_HASH = "$2b$12$.fnpPSEdXm5hpjQnze.1cOpBs5miyOkTh8ZsDtTkcwzalDw/DIkMe";
const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

async function findUserByEmail(email: string) {
  const db = await getDb();
  const [row] = await db
    .select({
      user: s.users,
      role: s.roles.code,
    })
    .from(s.users)
    .innerJoin(s.roles, eq(s.users.roleId, s.roles.id))
    .where(sql`lower(${s.users.email}) = ${email}`)
    .limit(1);
  return row ?? null;
}

export async function loginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next")?.toString() || undefined,
  });
  if (!parsed.success) return { ok: false, error: "Мэдээллээ бүрэн бөглөнө үү.", fieldErrors: fieldErrors(parsed.error) };
  const { email, password, next } = parsed.data;
  const db = await getDb();
  const meta = await requestMeta();
  const ipKey = meta.ip ?? "unknown";

  const ipLimit = rateLimit(`login:ip:${ipKey}`, 25, 10 * 60 * 1000);
  if (!ipLimit.allowed) {
    return { ok: false, error: `Хэт олон оролдлого хийсэн байна. ${ipLimit.retryAfterSeconds} секундын дараа дахин оролдоно уу.` };
  }

  const found = await findUserByEmail(email);
  const now = new Date();

  if (!found) {
    await bcrypt.compare(password, DUMMY_HASH);
    await db.insert(s.loginAttempts).values({ email, ipAddress: meta.ip, success: false });
    return { ok: false, error: "Имэйл эсвэл нууц үг буруу байна." };
  }

  const { user, role } = found;

  if (user.lockedUntil && user.lockedUntil.getTime() > now.getTime()) {
    const mins = Math.max(1, Math.ceil((user.lockedUntil.getTime() - now.getTime()) / 60000));
    return { ok: false, error: `Бүртгэл түр түгжигдсэн. ${mins} минутын дараа дахин оролдоно уу.` };
  }

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) {
    const attempts = user.failedLoginAttempts + 1;
    const shouldLock = attempts >= MAX_FAILED;
    await db
      .update(s.users)
      .set({
        failedLoginAttempts: shouldLock ? 0 : attempts,
        lockedUntil: shouldLock ? new Date(Date.now() + LOCK_MINUTES * 60 * 1000) : user.lockedUntil,
        updatedAt: now,
      })
      .where(eq(s.users.id, user.id));
    await db.insert(s.loginAttempts).values({ email, ipAddress: meta.ip, success: false });
    await logAudit(db, {
      actorId: user.id,
      actorRole: role,
      action: "auth.login_failed",
      entityType: "user",
      entityId: user.id,
      metadata: { attempts, locked: shouldLock },
    });
    return {
      ok: false,
      error: shouldLock
        ? `Хэт олон буруу оролдлого. Бүртгэл ${LOCK_MINUTES} минутын хугацаагаар түр түгжигдлээ.`
        : "Имэйл эсвэл нууц үг буруу байна.",
    };
  }

  if (user.status !== "ACTIVE") {
    return {
      ok: false,
      error:
        user.status === "PENDING"
          ? "Таны бүртгэл баталгаажихыг хүлээж байна. Захиргаатай холбогдоно уу."
          : "Таны бүртгэл идэвхгүй байна. Захиргаатай холбогдоно уу.",
    };
  }

  await db.insert(s.loginAttempts).values({ email, ipAddress: meta.ip, success: true });

  // Mandatory TOTP enrollment for administrators, optional for others.
  if (role === "ADMIN" && !user.twoFactorEnabled) {
    const secret = generateTotpSecret();
    await db
      .update(s.users)
      .set({ twoFactorSecret: encryptSecret(secret), twoFactorEnabled: false, updatedAt: now })
      .where(eq(s.users.id, user.id));
    await setTwoFactorEnroll(user.id);
    await clearTwoFactorPending();
    return { ok: true, message: "Хоёр шатлалт баталгаажуулалтаа тохируулна уу.", data: { step: "setup2fa" } };
  }

  if (user.twoFactorEnabled && user.twoFactorSecret) {
    await setTwoFactorPending(user.id);
    return {
      ok: true,
      message: "Баталгаажуулах кодоо оруулна уу.",
      data: { step: "2fa", next: safeNextPath(next) },
    };
  }

  await createSession(user.id);
  await logAudit(db, {
    actorId: user.id,
    actorRole: role,
    action: "auth.login",
    entityType: "user",
    entityId: user.id,
  });
  return {
    ok: true,
    message: "Амжилттай нэвтэрлээ.",
    data: { step: "done", redirect: safeNextPath(next, ROLE_HOME[role] ?? "/") },
  };
}

export async function verifyTwoFactorLoginAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = totpCodeSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { ok: false, error: "6 оронтой кодыг зөв оруулна уу.", fieldErrors: fieldErrors(parsed.error) };
  const pending = await readTwoFactorPending();
  if (!pending) return { ok: false, error: "Хугацаа дууссан байна. Дахин нэвтэрнэ үү." };

  const limiter = rateLimit(`2fa:${pending.uid}`, 8, 10 * 60 * 1000);
  if (!limiter.allowed) return { ok: false, error: "Хэт олон оролдлого. Түр хүлээнэ үү." };

  const db = await getDb();
  const [row] = await db
    .select({ user: s.users, role: s.roles.code })
    .from(s.users)
    .innerJoin(s.roles, eq(s.users.roleId, s.roles.id))
    .where(eq(s.users.id, pending.uid))
    .limit(1);
  if (!row || row.user.status !== "ACTIVE" || !row.user.twoFactorEnabled || !row.user.twoFactorSecret) {
    return { ok: false, error: "Баталгаажуулалт амжилтгүй. Дахин нэвтэрнэ үү." };
  }
  let secret: string;
  try {
    secret = decryptSecret(row.user.twoFactorSecret);
  } catch {
    return { ok: false, error: "Баталгаажуулалтын тохиргоо буруу байна. Захиргаатай холбогдоно уу." };
  }
  if (!verifyTotp(secret, parsed.data.code)) {
    await logAudit(db, {
      actorId: row.user.id,
      actorRole: row.role,
      action: "auth.2fa_failed",
      entityType: "user",
      entityId: row.user.id,
    });
    return { ok: false, error: "Баталгаажуулах код буруу эсвэл хугацаа дууссан байна." };
  }

  await clearTwoFactorPending();
  await createSession(row.user.id);
  await logAudit(db, {
    actorId: row.user.id,
    actorRole: row.role,
    action: "auth.login_2fa",
    entityType: "user",
    entityId: row.user.id,
  });
  const next = safeNextPath(formData.get("next")?.toString(), ROLE_HOME[row.role] ?? "/");
  return { ok: true, message: "Амжилттай нэвтэрлээ.", data: { step: "done", redirect: next } };
}

export async function setupTwoFactorAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = totpCodeSchema.safeParse({ code: formData.get("code") });
  if (!parsed.success) return { ok: false, error: "6 оронтой кодыг зөв оруулна уу.", fieldErrors: fieldErrors(parsed.error) };
  const enroll = await readTwoFactorEnroll();
  if (!enroll) return { ok: false, error: "Хугацаа дууссан байна. Дахин нэвтэрч, 2FA тохируулна уу." };

  const limiter = rateLimit(`2fa-setup:${enroll.uid}`, 8, 10 * 60 * 1000);
  if (!limiter.allowed) return { ok: false, error: "Хэт олон оролдлого. Түр хүлээнэ үү." };

  const db = await getDb();
  const [row] = await db
    .select({ user: s.users, role: s.roles.code })
    .from(s.users)
    .innerJoin(s.roles, eq(s.users.roleId, s.roles.id))
    .where(eq(s.users.id, enroll.uid))
    .limit(1);
  if (!row || row.user.status !== "ACTIVE" || !row.user.twoFactorSecret) {
    return { ok: false, error: "Тохиргоо олдсонгүй. Дахин нэвтэрнэ үү." };
  }
  let secret: string;
  try {
    secret = decryptSecret(row.user.twoFactorSecret);
  } catch {
    return { ok: false, error: "Тохиргооны алдаа гарлаа. Дахин нэвтэрнэ үү." };
  }
  if (!verifyTotp(secret, parsed.data.code)) {
    return { ok: false, error: "Код буруу байна. Аппаас гарсан хамгийн сүүлийн кодыг оруулна уу." };
  }
  await db
    .update(s.users)
    .set({ twoFactorEnabled: true, twoFactorConfirmedAt: new Date(), updatedAt: new Date() })
    .where(eq(s.users.id, row.user.id));
  await clearTwoFactorEnroll();
  await createSession(row.user.id);
  await logAudit(db, {
    actorId: row.user.id,
    actorRole: row.role,
    action: "auth.2fa_enabled",
    entityType: "user",
    entityId: row.user.id,
  });
  return {
    ok: true,
    message: "Хоёр шатлалт баталгаажуулалт идэвхжлээ.",
    data: { step: "done", redirect: ROLE_HOME[row.role] ?? "/" },
  };
}

export async function logoutAction(): Promise<void> {
  const user = await getSession();
  if (user) {
    try {
      const db = await getDb();
      await logAudit(db, {
        actorId: user.userId,
        actorRole: user.role,
        action: "auth.logout",
        entityType: "user",
        entityId: user.userId,
      });
    } catch {
      // still log out
    }
  }
  await destroyCurrentSession();
}

export async function forgotPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = forgotPasswordSchema.safeParse({ email: formData.get("email") });
  if (!parsed.success) return { ok: false, error: "Зөв имэйл хаяг оруулна уу.", fieldErrors: fieldErrors(parsed.error) };
  const meta = await requestMeta();
  const limiter = rateLimit(`forgot:${meta.ip ?? "unknown"}:${parsed.data.email}`, 4, 15 * 60 * 1000);
  if (!limiter.allowed) {
    return { ok: false, error: "Хэт олон хүсэлт илгээсэн байна. Хэсэг хугацааны дараа дахин оролдоно уу." };
  }

  const db = await getDb();
  const found = await findUserByEmail(parsed.data.email);
  const genericMessage =
    "Хэрэв энэ имэйл бүртгэлтэй бол нууц үг сэргээх холбоосыг илгээсэн. Имэйлээ шалгана уу. Холбоос 1 цагийн хугацаанд хүчинтэй.";

  if (!found || found.user.status !== "ACTIVE") {
    return { ok: true, message: genericMessage };
  }

  const token = randomToken(32);
  await db
    .update(s.passwordResetTokens)
    .set({ usedAt: new Date() })
    .where(and(eq(s.passwordResetTokens.userId, found.user.id), isNull(s.passwordResetTokens.usedAt)));
  await db.insert(s.passwordResetTokens).values({
    userId: found.user.id,
    tokenHash: sha256(token),
    expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    requestedIp: meta.ip,
  });
  await logAudit(db, {
    actorId: found.user.id,
    actorRole: found.role,
    action: "auth.password_reset_requested",
    entityType: "user",
    entityId: found.user.id,
  });

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const resetUrl = `${baseUrl}/auth/reset-password?token=${token}`;

  // Email delivery is optional; until SMTP/provider is configured the link is
  // printed server-side and surfaced only in non-production environments.
  if (process.env.SMTP_HOST) {
    console.info(`[email] Password reset link generated for user ${found.user.id} (SMTP delivery placeholder)`);
  } else {
    console.info(`[dev] Password reset link for ${parsed.data.email}: ${resetUrl}`);
  }

  return {
    ok: true,
    message: genericMessage,
    data: process.env.NODE_ENV !== "production" ? { devResetUrl: resetUrl } : undefined,
  };
}

export async function resetPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const parsed = resetPasswordSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  }
  const db = await getDb();
  const tokenHash = sha256(parsed.data.token);
  const [row] = await db
    .select({ token: s.passwordResetTokens, user: s.users, role: s.roles.code })
    .from(s.passwordResetTokens)
    .innerJoin(s.users, eq(s.passwordResetTokens.userId, s.users.id))
    .innerJoin(s.roles, eq(s.users.roleId, s.roles.id))
    .where(and(eq(s.passwordResetTokens.tokenHash, tokenHash), isNull(s.passwordResetTokens.usedAt), gt(s.passwordResetTokens.expiresAt, new Date())))
    .limit(1);
  if (!row) {
    return { ok: false, error: "Сэргээх холбоос хүчингүй эсвэл хугацаа дууссан байна. Дахин хүсэлт илгээнэ үү." };
  }
  const passwordHash = await bcrypt.hash(parsed.data.password, 12);
  await db.transaction(async (tx) => {
    await tx
      .update(s.users)
      .set({ passwordHash, mustChangePassword: false, failedLoginAttempts: 0, lockedUntil: null, updatedAt: new Date() })
      .where(eq(s.users.id, row.user.id));
    await tx.update(s.passwordResetTokens).set({ usedAt: new Date() }).where(eq(s.passwordResetTokens.id, row.token.id));
  });
  await revokeUserSessions(row.user.id);
  await logAudit(db, {
    actorId: row.user.id,
    actorRole: row.role,
    action: "auth.password_reset_completed",
    entityType: "user",
    entityId: row.user.id,
  });
  return { ok: true, message: "Нууц үг амжилттай шинэчлэгдлээ. Шинэ нууц үгээрээ нэвтэрнэ үү." };
}

export async function changeOwnPasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const session = await getSession();
  if (!session) return { ok: false, error: "Нэвтрэх шаардлагатай." };
  const parsed = changePasswordSchema.safeParse({
    currentPassword: formData.get("currentPassword"),
    newPassword: formData.get("newPassword"),
    confirmPassword: formData.get("confirmPassword"),
  });
  if (!parsed.success) {
    return { ok: false, error: "Мэдээллээ шалгана уу.", fieldErrors: fieldErrors(parsed.error) };
  }
  const db = await getDb();
  const [user] = await db.select().from(s.users).where(eq(s.users.id, session.userId)).limit(1);
  if (!user) return { ok: false, error: "Хэрэглэгч олдсонгүй." };
  const ok = await bcrypt.compare(parsed.data.currentPassword, user.passwordHash);
  if (!ok) return { ok: false, error: "Одоогийн нууц үг буруу байна." };
  const passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  await db
    .update(s.users)
    .set({ passwordHash, mustChangePassword: false, updatedAt: new Date() })
    .where(eq(s.users.id, session.userId));
  await revokeUserSessions(session.userId, session.sessionId);
  await logAudit(db, {
    actorId: session.userId,
    actorRole: session.role,
    action: "auth.password_changed",
    entityType: "user",
    entityId: session.userId,
  });
  return { ok: true, message: "Нууц үг амжилттай солигдлоо. Бусад төхөөрөмжөөс автоматаар гарлаа." };
}
