import { NextRequest } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import type { HandoverRecord } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, ["security", "admin"]);
    const db = getAdminDb();

    const snap = await db
      .collection("handover_records")
      .orderBy("handedOverAt", "desc")
      .limit(100)
      .get();

    const handovers = snap.docs.map((d) =>
      serializeDoc<HandoverRecord>(d.id, d.data())
    );

    return Response.json({ handovers });
  } catch (err) {
    return handleApiError(err);
  }
}
