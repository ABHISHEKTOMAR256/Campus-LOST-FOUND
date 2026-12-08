import { NextRequest } from "next/server";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";

export async function GET(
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
    if (user.role === "student" && claimData.claimantUid !== user.uid) {
      return Response.json({ error: "Forbidden." }, { status: 403 });
    }
    if (claimData.status !== "APPROVED") {
      return Response.json(
        { error: "Collection token is only available for approved claims." },
        { status: 400 }
      );
    }

    const tokenSnap = await claimRef.collection("private_token").doc("otp").get();
    if (!tokenSnap.exists) {
      return Response.json({ error: "Collection token not found." }, { status: 404 });
    }

    return Response.json({
      otp: tokenSnap.data()?.otp,
      qrPayload: tokenSnap.data()?.qrPayload,
      collectionPointName: claimData.assignedCollectionPointName,
      tokenUsed: Boolean(claimData.tokenUsed),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
