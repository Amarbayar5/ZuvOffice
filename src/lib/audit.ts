import { headers } from "next/headers";
import type { Database } from "./db/types";
import * as s from "./db/schema";

export type AuditInput = {
  actorId: string | null;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  metadata?: Record<string, unknown>;
};

async function meta() {
  try {
    const h = await headers();
    const forwarded = h.get("x-forwarded-for");
    const ip = forwarded?.split(",")[0]?.trim() || h.get("x-real-ip")?.trim() || null;
    return { ip, ua: h.get("user-agent")?.slice(0, 300) ?? null };
  } catch {
    return { ip: null, ua: null };
  }
}

/** Append-only audit trail. Never pass passwords, tokens or secrets in metadata. */
export async function logAudit(db: Database, input: AuditInput): Promise<void> {
  const { ip, ua } = await meta();
  await db.insert(s.auditLogs).values({
    actorId: input.actorId,
    actorRole: input.actorRole,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    metadata: input.metadata ?? {},
    ipAddress: ip,
    userAgent: ua,
  });
}
