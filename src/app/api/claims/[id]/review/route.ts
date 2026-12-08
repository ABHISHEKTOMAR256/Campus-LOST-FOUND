import { NextRequest } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { generateCollectionOtp, hashCollectionToken } from "@/lib/security/tokens";
import { createNotificationIfUnique } from "@/lib/notifications/service";
import { writeAuditLog } from "@/lib/audit/logger";
import type { OwnershipClaim } from "@/types/domain";

const ReviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT", "REQUEST_EVIDENCE"]),
  reason: z.string().min(4).max(600),
  collectionPointId: z.string().max(120).optional(),
});

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireRole(request, ["admin"]);
    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = ReviewSchema.safeParse(body);

    if (!parsed.success) {
      return Response.json(
        { error: "Invalid review payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const claimRef = db.collection("ownership_claims").doc(id);

    if (parsed.data.decision === "APPROVE") {
      if (!parsed.data.collectionPointId) {
        return Response.json(
          { error: "An authorized collection point must be assigned on approval." },
          { status: 400 }
        );
      }

      const cpSnap = await db
        .collection("collection_points")
        .doc(parsed.data.collectionPointId)
        .get();
      if (!cpSnap.exists || !cpSnap.data()?.isActive) {
        return Response.json(
          { error: "Selected collection point is missing or inactive." },
          { status: 400 }
        );
      }
      const cpName = String(cpSnap.data()?.name || "Campus Collection Desk");
      const rawOtp = generateCollectionOtp();
      const tokenHash = hashCollectionToken(rawOtp);
      const expiresAt = Timestamp.fromDate(
        new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      );

      let claimantUid = "";
      let foundItemId = "";
      let lostReportId: string | null = null;
      let complaintId: string | undefined;

      // Atomic transaction prevents approving multiple claims on the same found item
      await db.runTransaction(async (tx) => {
        const claimSnap = await tx.get(claimRef);
        if (!claimSnap.exists) {
          throw new Error("Claim not found.");
        }
        const claimData = claimSnap.data()!;
        claimantUid = String(claimData.claimantUid);
        foundItemId = String(claimData.foundItemId);
        lostReportId = claimData.lostReportId ? String(claimData.lostReportId) : null;

        const foundRef = db.collection("found_items").doc(foundItemId);
        const foundSnap = await tx.get(foundRef);
        if (!foundSnap.exists) {
          throw new Error("Associated found item does not exist.");
        }
        const foundData = foundSnap.data()!;
        if (foundData.activeClaimId && foundData.activeClaimId !== id) {
          throw new Error("Another claim is already approved for this found item.");
        }
        if (foundData.status === "Successfully Returned") {
          throw new Error("This item has already been returned.");
        }

        let lostSnap = null;
        const lostRef = lostReportId
          ? db.collection("lost_reports").doc(lostReportId)
          : null;
        if (lostRef) {
          lostSnap = await tx.get(lostRef);
          if (lostSnap.exists) {
            complaintId = String(lostSnap.data()?.complaintId || "");
          }
        }

        tx.update(claimRef, {
          status: "APPROVED",
          adminDecisionReason: parsed.data.reason,
          reviewedByUid: admin.uid,
          reviewedAt: FieldValue.serverTimestamp(),
          assignedCollectionPointId: parsed.data.collectionPointId,
          assignedCollectionPointName: cpName,
          collectionTokenHash: tokenHash,
          tokenExpiresAt: expiresAt,
          tokenUsed: false,
          updatedAt: FieldValue.serverTimestamp(),
        });

        tx.set(claimRef.collection("private_token").doc("otp"), {
          otp: rawOtp,
          qrPayload: JSON.stringify({
            claimId: id,
            otp: rawOtp,
            foundItemId,
          }),
          createdAt: FieldValue.serverTimestamp(),
        });

        tx.update(foundRef, {
          status: "Ready for Collection",
          activeClaimId: id,
          updatedAt: FieldValue.serverTimestamp(),
        });

        if (lostRef && lostSnap?.exists) {
          const nowIso = new Date().toISOString();
          tx.update(lostRef, {
            status: "Ready for Collection",
            linkedClaimId: id,
            timeline: FieldValue.arrayUnion(
              {
                status: "Claim Approved",
                timestamp: nowIso,
                note: `Approved by administrator: ${parsed.data.reason}`,
                actorRole: "admin",
              },
              {
                status: "Ready for Collection",
                timestamp: nowIso,
                note: `Assigned collection point: ${cpName}. Present your single-use OTP.`,
                actorRole: "admin",
              }
            ),
            updatedAt: FieldValue.serverTimestamp(),
          });
        }
      });

      await createNotificationIfUnique({
        recipientUid: claimantUid,
        title: "Claim Approved — Ready for Collection",
        message: `Claim Approved: Your item is ready for collection at ${cpName}. Open My Claims to view your single-use OTP.`,
        type: "CLAIM_APPROVED",
        eventKey: `claim_approved:${id}`,
        actionUrl: `/my-claims`,
        actionLabel: "View Collection OTP",
        relatedComplaintId: complaintId,
        relatedLostReportId: lostReportId || undefined,
        relatedFoundItemId: foundItemId,
        relatedClaimId: id,
      });

      await writeAuditLog({
        actorUid: admin.uid,
        actorRole: "admin",
        action: "CLAIM_APPROVED",
        targetCollection: "ownership_claims",
        targetId: id,
        details: { collectionPointId: parsed.data.collectionPointId, foundItemId },
      });

      const updated = await claimRef.get();
      return Response.json({
        claim: serializeDoc<OwnershipClaim>(updated.id, updated.data()!),
      });
    }

    // REJECT or REQUEST_EVIDENCE
    const claimSnap = await claimRef.get();
    if (!claimSnap.exists) {
      return Response.json({ error: "Claim not found." }, { status: 404 });
    }
    const claimData = claimSnap.data()!;
    const newClaimStatus =
      parsed.data.decision === "REJECT"
        ? "REJECTED"
        : "ADDITIONAL_EVIDENCE_REQUIRED";

    await claimRef.update({
      status: newClaimStatus,
      adminDecisionReason: parsed.data.reason,
      reviewedByUid: admin.uid,
      reviewedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (parsed.data.decision === "REJECT") {
      // Revert found_item back to Available for Claim if no other active claim
      await db
        .collection("found_items")
        .doc(String(claimData.foundItemId))
        .update({
          status: "Available for Claim",
          updatedAt: FieldValue.serverTimestamp(),
        });
    }

    if (claimData.lostReportId) {
      const lostStatus =
        parsed.data.decision === "REJECT"
          ? "Claim Rejected"
          : "Additional Evidence Required";
      await db
        .collection("lost_reports")
        .doc(String(claimData.lostReportId))
        .update({
          status: lostStatus,
          timeline: FieldValue.arrayUnion({
            status: lostStatus,
            timestamp: new Date().toISOString(),
            note: parsed.data.reason,
            actorRole: "admin",
          }),
          updatedAt: FieldValue.serverTimestamp(),
        })
        .catch(() => {});
    }

    await createNotificationIfUnique({
      recipientUid: String(claimData.claimantUid),
      title:
        parsed.data.decision === "REJECT"
          ? "Claim Rejected"
          : "Additional Ownership Evidence Requested",
      message:
        parsed.data.decision === "REJECT"
          ? `Your ownership claim was rejected: ${parsed.data.reason}`
          : `Administrator requested additional evidence: ${parsed.data.reason}`,
      type:
        parsed.data.decision === "REJECT"
          ? "CLAIM_REJECTED"
          : "VERIFICATION_REQUIRED",
      eventKey: `claim_${newClaimStatus.toLowerCase()}:${id}:${Date.now()}`,
      actionUrl: `/my-claims`,
      actionLabel:
        parsed.data.decision === "REJECT" ? "View Reason" : "Submit Additional Proof",
      relatedFoundItemId: String(claimData.foundItemId),
      relatedLostReportId: claimData.lostReportId
        ? String(claimData.lostReportId)
        : undefined,
      relatedClaimId: id,
    });

    await writeAuditLog({
      actorUid: admin.uid,
      actorRole: "admin",
      action:
        parsed.data.decision === "REJECT"
          ? "CLAIM_REJECTED"
          : "CLAIM_EVIDENCE_REQUESTED",
      targetCollection: "ownership_claims",
      targetId: id,
      details: { reason: parsed.data.reason },
    });

    const updated = await claimRef.get();
    return Response.json({
      claim: serializeDoc<OwnershipClaim>(updated.id, updated.data()!),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
