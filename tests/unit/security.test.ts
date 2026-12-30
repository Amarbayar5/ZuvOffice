import { describe, expect, it } from "vitest";
import {
  constantTimeEqual,
  decryptSecret,
  encryptSecret,
  signPayload,
  verifySignedPayload,
} from "@/lib/security/crypto";
import {
  buildTotpUri,
  currentTotp,
  generateTotpSecret,
  verifyTotp,
} from "@/lib/security/totp";
import { resetRateLimit, rateLimit } from "@/lib/security/rate-limit";
import bcrypt from "bcryptjs";

describe("crypto helpers", () => {
  it("encrypts and decrypts TOTP secrets round-trip with random IVs", () => {
    const a = encryptSecret("JBSWY3DPEHPK3PXP");
    const b = encryptSecret("JBSWY3DPEHPK3PXP");
    expect(a).not.toBe(b);
    expect(a.startsWith("v1.")).toBe(true);
    expect(decryptSecret(a)).toBe("JBSWY3DPEHPK3PXP");
    expect(decryptSecret(b)).toBe("JBSWY3DPEHPK3PXP");
  });

  it("rejects tampered ciphertext", () => {
    const enc = encryptSecret("secret-value");
    const parts = enc.split(".");
    parts[3] = parts[3].slice(0, -2) + (parts[3].endsWith("AA") ? "BB" : "AA");
    expect(() => decryptSecret(parts.join("."))).toThrow();
  });

  it("signs and verifies short-lived payloads", () => {
    const token = signPayload({ uid: "user-1", purpose: "2fa" }, 60_000);
    const parsed = verifySignedPayload<{ uid: string; purpose: string }>(token);
    expect(parsed?.uid).toBe("user-1");
    expect(parsed?.purpose).toBe("2fa");
    expect(verifySignedPayload(`${token}x`)).toBeNull();
    expect(verifySignedPayload(undefined)).toBeNull();
  });

  it("rejects expired signed payloads", () => {
    const token = signPayload({ uid: "user-1" }, -10);
    expect(verifySignedPayload(token)).toBeNull();
  });

  it("compares strings in constant time", () => {
    expect(constantTimeEqual("abc", "abc")).toBe(true);
    expect(constantTimeEqual("abc", "abd")).toBe(false);
    expect(constantTimeEqual("abc", "abcd")).toBe(false);
  });
});

describe("password hashing (bcrypt)", () => {
  it("hashes with bcrypt and verifies", async () => {
    const hash = await bcrypt.hash("ZuvOffice#2026", 10);
    expect(hash).not.toContain("ZuvOffice#2026");
    expect(hash.startsWith("$2")).toBe(true);
    expect(await bcrypt.compare("ZuvOffice#2026", hash)).toBe(true);
    expect(await bcrypt.compare("wrong-password-1", hash)).toBe(false);
  });
});

describe("TOTP", () => {
  it("generates valid 6-digit codes accepted by verifyTotp", () => {
    const secret = generateTotpSecret();
    const code = currentTotp(secret);
    expect(code).toMatch(/^\d{6}$/);
    expect(verifyTotp(secret, code)).toBe(true);
    expect(verifyTotp(secret, "000000")).toBe(false);
    expect(verifyTotp(secret, "abc")).toBe(false);
  });

  it("accepts codes with whitespace and builds an otpauth URI", () => {
    const secret = generateTotpSecret();
    const code = currentTotp(secret);
    expect(verifyTotp(secret, `${code.slice(0, 3)} ${code.slice(3)}`)).toBe(true);
    const uri = buildTotpUri(secret, "admin@zuvoffice.mn");
    expect(uri.startsWith("otpauth://totp/")).toBe(true);
    expect(uri).toContain("issuer=ZUV%20OFFICE");
    expect(uri).toContain("admin%40zuvoffice.mn");
  });
});

describe("rate limiting", () => {
  it("allows up to the limit then blocks with retryAfter", () => {
    resetRateLimit("unit:test");
    const t0 = 1_000_000;
    expect(rateLimit("unit:test", 2, 60_000, t0).allowed).toBe(true);
    expect(rateLimit("unit:test", 2, 60_000, t0 + 1000).allowed).toBe(true);
    const blocked = rateLimit("unit:test", 2, 60_000, t0 + 2000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);
  });

  it("frees the window after it expires", () => {
    resetRateLimit("unit:window");
    const t0 = 5_000_000;
    expect(rateLimit("unit:window", 1, 10_000, t0).allowed).toBe(true);
    expect(rateLimit("unit:window", 1, 10_000, t0 + 5000).allowed).toBe(false);
    expect(rateLimit("unit:window", 1, 10_000, t0 + 10_001).allowed).toBe(true);
  });
});
