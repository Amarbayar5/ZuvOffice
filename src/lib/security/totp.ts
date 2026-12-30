import { Secret, TOTP } from "otpauth";

const ISSUER = "ZUV OFFICE";

export function generateTotpSecret(): string {
  return new Secret({ size: 20 }).base32;
}

export function buildTotpUri(secret: string, email: string): string {
  return new TOTP({
    issuer: ISSUER,
    label: email,
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  }).toString();
}

export function currentTotp(secret: string, timestamp?: number): string {
  return new TOTP({
    issuer: ISSUER,
    label: "admin",
    algorithm: "SHA1",
    digits: 6,
    period: 30,
    secret: Secret.fromBase32(secret),
  }).generate({ timestamp });
}

export function verifyTotp(secret: string, token: string): boolean {
  const normalized = token.replace(/\s+/g, "");
  if (!/^\d{6}$/.test(normalized)) return false;
  try {
    const delta = new TOTP({
      issuer: ISSUER,
      label: "user",
      algorithm: "SHA1",
      digits: 6,
      period: 30,
      secret: Secret.fromBase32(secret),
    }).validate({ token: normalized, window: 1 });
    return delta !== null;
  } catch {
    return false;
  }
}
