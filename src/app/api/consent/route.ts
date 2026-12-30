import { NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import * as s from "@/lib/db/schema";
import { ensureAnonId, requestMeta } from "@/lib/auth/session";
import { rateLimit } from "@/lib/security/rate-limit";

export async function POST(request: Request) {
  const meta = await requestMeta();
  const limiter = rateLimit(`consent:${meta.ip ?? "unknown"}`, 20, 60 * 1000);
  if (!limiter.allowed) {
    return NextResponse.json({ ok: false, error: "Хэт олон хүсэлт." }, { status: 429 });
  }
  let body: { analytics?: boolean; necessary?: boolean };
  try {
    body = (await request.json()) as { analytics?: boolean; necessary?: boolean };
  } catch {
    return NextResponse.json({ ok: false, error: "Буруу хүсэлт." }, { status: 400 });
  }
  const anonymousId = await ensureAnonId();
  try {
    const db = await getDb();
    const rows = [
      { type: "COOKIES_NECESSARY" as const, granted: true },
      { type: "COOKIES_ANALYTICS" as const, granted: body.analytics === true },
      { type: "COOKIES_ALL" as const, granted: body.analytics === true },
    ];
    for (const r of rows) {
      await db.insert(s.consentRecords).values({
        anonymousId,
        type: r.type,
        granted: r.granted,
        policyVersion: "2026-01",
        userAgent: meta.userAgent,
      });
    }
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("Consent save failed", err);
    return NextResponse.json({ ok: false, error: "Хадгалахад алдаа гарлаа." }, { status: 500 });
  }
}
