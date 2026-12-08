import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import type { UserRole } from "@/types/domain";

export async function writeAuditLog(params: {
  actorUid: string;
  actorRole: UserRole | "system";
  action: string;
  targetCollection: string;
  targetId: string;
  details?: Record<string, unknown>;
}) {
  try {
    const db = getAdminDb();
    await db.collection("audit_logs").add({
      actorUid: params.actorUid,
      actorRole: params.actorRole,
      action: params.action,
      targetCollection: params.targetCollection,
      targetId: params.targetId,
      details: params.details || {},
      createdAt: FieldValue.serverTimestamp(),
    });
  } catch (err) {
    console.error("Failed to write audit log:", err);
  }
}
