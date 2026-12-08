import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { notifyAdmins } from "@/lib/notifications/service";
import { writeAuditLog } from "@/lib/audit/logger";
import type { OwnershipClaim } from "@/types/domain";

const AdditionalEvidenceSchema = z.object({
  serialNumber: z.string().max(120).optional(),
  uniqueMarks: z.string().max(500).optional(),
  accessories: z.string().max(300).optional(),
  hiddenCharacteristics: z.string().max(600).optional(),
  explanation: z.string().min(10).max(1500),
  receiptUrl: z.string().url().optional().or(z.literal("")),
  olderPhotoUrls: z.array(z.string().url()).max(3).optional(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = AdditionalEvidenceSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid evidence input.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const claimRef = db.collection("ownership_claims").doc(id);
    const snap = await claimRef.get();
    if (!snap.exists) {
      return Response.json({ error: "Claim not found." }, { status: 404 });
    }
    const existing = snap.data()!;
    if (existing.claimantUid !== user.uid) {
      return Response.json({ error: "Forbidden." }, { status: 403 });
    }
    if (existing.status !== "ADDITIONAL_EVIDENCE_REQUIRED") {
      return Response.json(
        { error: "Additional evidence is not currently requested for this claim." },
        { status: 400 }
      );
    }

    const mergedEvidence = {
      ...(existing.evidence || {}),
      ...parsed.data,
    };

    await claimRef.update({
      evidence: mergedEvidence,
      status: "PENDING",
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (existing.lostReportId) {
      await db
        .collection("lost_reports")
        .doc(String(existing.lostReportId))
        .update({
          status: "Verification Pending",
          timeline: FieldValue.arrayUnion({
            status: "Verification Pending",
            timestamp: new Date().toISOString(),
            note: "Student submitted additional ownership proof.",
            actorRole: "student",
          }),
          updatedAt: FieldValue.serverTimestamp(),
        })
        .catch(() => {});
    }

    await notifyAdmins({
      title: "Additional Ownership Proof Submitted",
      message: `${user.profile.name} updated ownership evidence for claim ${id}.`,
      type: "VERIFICATION_REQUIRED",
      eventKey: `claim_evidence_updated:${id}:${Date.now()}`,
      actionUrl: `/admin/claims`,
      actionLabel: "Re-review Claim",
      relatedClaimId: id,
    });

    await writeAuditLog({
      actorUid: user.uid,
      actorRole: user.role,
      action: "CLAIM_ADDITIONAL_EVIDENCE_SUBMITTED",
      targetCollection: "ownership_claims",
      targetId: id,
    });

    const updated = await claimRef.get();
    return Response.json({
      claim: serializeDoc<OwnershipClaim>(updated.id, updated.data()!),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
