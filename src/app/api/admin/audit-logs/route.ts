import { NextRequest } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import type { AuditLog } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, ["admin"]);
    const db = getAdminDb();
    const snap = await db
      .collection("audit_logs")
      .orderBy("createdAt", "desc")
      .limit(120)
      .get();

    const logs = snap.docs.map((d) => serializeDoc<AuditLog>(d.id, d.data()));
    return Response.json({ logs });
  } catch (err) {
    return handleApiError(err);
  }
}
