import { NextRequest } from "next/server";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import type { AIMatchRecord, FoundItem, LostReport } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const db = getAdminDb();

    let query: FirebaseFirestore.Query = db.collection("ai_matches");
    if (user.role === "student") {
      query = query.where("lostReporterUid", "==", user.uid);
    }

    const snap = await query.limit(150).get();
    const matches = snap.docs
      .map((d) => serializeDoc<AIMatchRecord>(d.id, d.data()))
      .sort((a, b) => b.similarityScore - a.similarityScore)
      .slice(0, 100);

    // Enrich with basic lostReport & foundItem metadata for UI rendering
    const lostIds = Array.from(new Set(matches.map((m) => m.lostReportId)));
    const foundIds = Array.from(new Set(matches.map((m) => m.foundItemId)));

    const lostMap = new Map<string, LostReport>();
    const foundMap = new Map<string, FoundItem>();

    await Promise.all([
      ...lostIds.map(async (lid) => {
        const s = await db.collection("lost_reports").doc(lid).get();
        if (s.exists) lostMap.set(lid, serializeDoc<LostReport>(s.id, s.data()!));
      }),
      ...foundIds.map(async (fid) => {
        const s = await db.collection("found_items").doc(fid).get();
        if (s.exists) {
          const f = serializeDoc<FoundItem>(s.id, s.data()!);
          if (user.role === "student" && f.aiCharacteristics) {
            f.aiCharacteristics = { ...f.aiCharacteristics, visibleIdMarks: [] };
          }
          foundMap.set(fid, f);
        }
      }),
    ]);

    const enriched = matches.map((m) => ({
      ...m,
      lostReport: lostMap.get(m.lostReportId) || null,
      foundItem: foundMap.get(m.foundItemId) || null,
    }));

    return Response.json({ matches: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}
