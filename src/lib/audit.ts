import { db } from "@/db";
import { auditLog } from "@/db/schema";

export function logAudit(input: {
  actorId?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  meta?: Record<string, unknown>;
  ip?: string | null;
}): void {
  try {
    db.insert(auditLog)
      .values({
        actorId: input.actorId ?? null,
        action: input.action,
        entity: input.entity,
        entityId: input.entityId ?? null,
        meta: input.meta ? JSON.stringify(input.meta) : null,
        ip: input.ip ?? null,
      })
      .run();
  } catch (error) {
    console.error("[audit] failed to write audit entry", error);
  }
}
