import { NextRequest } from "next/server";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { toIsoString } from "@/lib/firebase/serializers";

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, ["admin"]);
    const db = getAdminDb();

    const [lostSnap, foundSnap, matchesSnap, claimsSnap, handoversSnap] =
      await Promise.all([
        db.collection("lost_reports").get(),
        db.collection("found_items").get(),
        db.collection("ai_matches").get(),
        db.collection("ownership_claims").get(),
        db.collection("handover_records").get(),
      ]);

    const lostReports = lostSnap.docs.map((d) => d.data());
    const foundItems = foundSnap.docs.map((d) => d.data());
    const aiMatches = matchesSnap.docs.map((d) => d.data());
    const claims = claimsSnap.docs.map((d) => d.data());

    const activeStatuses = new Set([
      "Complaint Submitted",
      "AI Analysis Completed",
      "Searching for Match",
      "Potential Match Found",
      "Ownership Proof Required",
      "Verification Pending",
      "Additional Evidence Required",
    ]);

    const totalLost = lostReports.length;
    const totalFound = foundItems.length;
    const activeComplaints = lostReports.filter((r) =>
      activeStatuses.has(String(r.status))
    ).length;
    const aiMatchesDetected = aiMatches.filter(
      (m) =>
        m.assessment === "STRONG_POTENTIAL_MATCH" ||
        m.assessment === "POSSIBLE_MATCH"
    ).length;
    const pendingClaims = claims.filter(
      (c) => c.status === "PENDING" || c.status === "ADDITIONAL_EVIDENCE_REQUIRED"
    ).length;
    const approvedClaims = claims.filter((c) => c.status === "APPROVED").length;
    const returnedItems = foundItems.filter(
      (f) => f.status === "Successfully Returned"
    ).length;
    const awaitingCollection = foundItems.filter(
      (f) => f.status === "Ready for Collection" || f.status === "Claim Approved"
    ).length;
    const recoveryRate =
      totalLost > 0 ? Math.round((returnedItems / totalLost) * 100) : 0;

    // Aggregations for Recharts
    const categoryMap = new Map<string, number>();
    const blockMap = new Map<string, number>();
    const monthlyMap = new Map<string, { month: string; lost: number; found: number; returned: number }>();

    for (const r of lostReports) {
      const cat = String(r.category || "Other");
      categoryMap.set(cat, (categoryMap.get(cat) || 0) + 1);

      const blk = String(r.academicBlock || "Other").split(" - ")[0]!;
      blockMap.set(blk, (blockMap.get(blk) || 0) + 1);

      const dt = new Date(toIsoString(r.createdAt));
      const mKey = dt.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      const entry = monthlyMap.get(mKey) || { month: mKey, lost: 0, found: 0, returned: 0 };
      entry.lost += 1;
      if (r.status === "Successfully Returned" || r.status === "Complaint Closed") {
        entry.returned += 1;
      }
      monthlyMap.set(mKey, entry);
    }

    for (const f of foundItems) {
      const dt = new Date(toIsoString(f.createdAt));
      const mKey = dt.toLocaleDateString("en-US", { month: "short", year: "2-digit" });
      const entry = monthlyMap.get(mKey) || { month: mKey, lost: 0, found: 0, returned: 0 };
      entry.found += 1;
      monthlyMap.set(mKey, entry);
    }

    const claimBreakdown = [
      { name: "Approved", value: claims.filter((c) => c.status === "APPROVED" || c.status === "COMPLETED").length },
      { name: "Pending", value: pendingClaims },
      { name: "Rejected", value: claims.filter((c) => c.status === "REJECTED").length },
    ];

    return Response.json({
      kpis: {
        totalLost,
        totalFound,
        activeComplaints,
        aiMatchesDetected,
        pendingClaims,
        approvedClaims,
        returnedItems,
        awaitingCollection,
        recoveryRate,
        totalHandovers: handoversSnap.size,
      },
      charts: {
        byCategory: Array.from(categoryMap.entries()).map(([name, count]) => ({
          name,
          count,
        })),
        byBlock: Array.from(blockMap.entries()).map(([name, count]) => ({
          name,
          count,
        })),
        monthlyTrend: Array.from(monthlyMap.values()),
        claimBreakdown,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
