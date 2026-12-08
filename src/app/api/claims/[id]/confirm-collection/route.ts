import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { writeAuditLog } from "@/lib/audit/logger";

export async function POST(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await ctx.params;
    const db = getAdminDb();

    const claimRef = db.collection("ownership_claims").doc(id);
    const claimSnap = await claimRef.get();
    if (!claimSnap.exists) {
      return Response.json({ error: "Claim not found." }, { status: 404 });
    }

    const claimData = claimSnap.data()!;
    if (claimData.claimantUid !== user.uid && user.role !== "admin") {
      return Response.json({ error: "Forbidden." }, { status: 403 });
    }
    if (claimData.status !== "COMPLETED") {
      return Response.json(
        { error: "Security staff must verify handover before student confirmation." },
        { status: 400 }
      );
    }

    if (claimData.lostReportId) {
      const lostRef = db.collection("lost_reports").doc(String(claimData.lostReportId));
      const lostSnap = await lostRef.get();
      if (lostSnap.exists && lostSnap.data()?.status !== "Complaint Closed") {
        await lostRef.update({
          status: "Complaint Closed",
          timeline: FieldValue.arrayUnion({
            status: "Complaint Closed",
            timestamp: new Date().toISOString(),
            note: "Student confirmed item collection. Case closed.",
            actorRole: "student",
          }),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    await claimRef.update({
      studentConfirmedReceiptAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await writeAuditLog({
      actorUid: user.uid,
      actorRole: user.role,
      action: "STUDENT_CONFIRMED_COLLECTION",
      targetCollection: "ownership_claims",
      targetId: id,
    });

    return Response.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
