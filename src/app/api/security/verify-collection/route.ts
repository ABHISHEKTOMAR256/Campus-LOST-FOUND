import { NextRequest } from "next/server";
import { FieldValue, Timestamp } from "firebase-admin/firestore";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { verifyCollectionTokenHash } from "@/lib/security/tokens";
import { createNotificationIfUnique } from "@/lib/notifications/service";
import { writeAuditLog } from "@/lib/audit/logger";

const VerifySchema = z.object({
  claimId: z.string().min(3).max(128).optional(),
  otp: z.string().min(4).max(64),
  verificationMethod: z.enum(["OTP", "QR_TOKEN"]).default("OTP"),
  idProofVerified: z.boolean().refine((v) => v === true, {
    message: "Physical student/staff ID card verification is required before handover.",
  }),
  handoverNotes: z.string().max(400).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const staff = await requireRole(request, ["security", "admin"]);
    const body = await request.json();
    const parsed = VerifySchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid verification request.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    let targetClaimId = parsed.data.claimId;
    let rawOtp = parsed.data.otp.trim();

    // Support pasted JSON QR payload directly
    if (rawOtp.startsWith("{")) {
      try {
        const qr = JSON.parse(rawOtp) as { claimId?: string; otp?: string };
        if (qr.claimId && qr.otp) {
          targetClaimId = qr.claimId;
          rawOtp = qr.otp;
        }
      } catch {
        // Fallback to raw OTP
      }
    }

    const db = getAdminDb();

    // If claimId wasn't provided, locate approved claim via hash match
    if (!targetClaimId) {
      const { hashCollectionToken } = await import("@/lib/security/tokens");
      const targetHash = hashCollectionToken(rawOtp);
      const qSnap = await db
        .collection("ownership_claims")
        .where("collectionTokenHash", "==", targetHash)
        .limit(1)
        .get();
      if (qSnap.empty) {
        return Response.json(
          { error: "Invalid collection OTP / QR token." },
          { status: 404 }
        );
      }
      targetClaimId = qSnap.docs[0]!.id;
    }

    const claimRef = db.collection("ownership_claims").doc(targetClaimId);
    const handoverRef = db.collection("handover_records").doc();

    let claimantUid = "";
    let foundItemId = "";
    let lostReportId: string | null = null;
    let complaintId: string | undefined;

    await db.runTransaction(async (tx) => {
      const claimSnap = await tx.get(claimRef);
      if (!claimSnap.exists) {
        throw new Error("Claim record not found.");
      }
      const claimData = claimSnap.data()!;
      if (claimData.status !== "APPROVED") {
        throw new Error(`Claim is in status '${claimData.status}', not APPROVED.`);
      }
      if (claimData.tokenUsed) {
        throw new Error("This single-use collection token has already been redeemed.");
      }

      const expiresAt = claimData.tokenExpiresAt as Timestamp | undefined;
      if (expiresAt && expiresAt.toDate().getTime() < Date.now()) {
        throw new Error("Collection token has expired. Ask an administrator to re-issue.");
      }

      const expectedHash = String(claimData.collectionTokenHash || "");
      if (!expectedHash || !verifyCollectionTokenHash(rawOtp, expectedHash)) {
        throw new Error("Invalid collection OTP or QR token.");
      }

      claimantUid = String(claimData.claimantUid);
      foundItemId = String(claimData.foundItemId);
      lostReportId = claimData.lostReportId ? String(claimData.lostReportId) : null;

      const foundRef = db.collection("found_items").doc(foundItemId);
      const foundSnap = await tx.get(foundRef);
      if (!foundSnap.exists) {
        throw new Error("Found item missing.");
      }
      if (foundSnap.data()?.status === "Successfully Returned") {
        throw new Error("Found item has already been handed over.");
      }

      const lostRef = lostReportId
        ? db.collection("lost_reports").doc(lostReportId)
        : null;
      const lostSnap = lostRef ? await tx.get(lostRef) : null;
      if (lostSnap?.exists) {
        complaintId = String(lostSnap.data()?.complaintId || "");
      }

      const nowIso = new Date().toISOString();

      tx.update(claimRef, {
        tokenUsed: true,
        tokenConsumedAt: FieldValue.serverTimestamp(),
        status: "COMPLETED",
        updatedAt: FieldValue.serverTimestamp(),
      });

      tx.update(foundRef, {
        status: "Successfully Returned",
        updatedAt: FieldValue.serverTimestamp(),
      });

      if (lostRef && lostSnap?.exists) {
        tx.update(lostRef, {
          status: "Successfully Returned",
          timeline: FieldValue.arrayUnion(
            {
              status: "Successfully Returned",
              timestamp: nowIso,
              note: `Handed over at ${String(
                claimData.assignedCollectionPointName || "Collection Desk"
              )} by ${staff.profile.name}.`,
              actorRole: staff.role,
            },
            {
              status: "Complaint Closed",
              timestamp: nowIso,
              note: "Physical collection verified via single-use token; case closed.",
              actorRole: staff.role,
            }
          ),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }

      tx.set(handoverRef, {
        claimId: targetClaimId,
        foundItemId,
        lostReportId,
        claimantUid,
        claimantName: String(claimData.claimantName || ""),
        securityStaffUid: staff.uid,
        securityStaffName: staff.profile.name,
        collectionPointId: String(claimData.assignedCollectionPointId || ""),
        collectionPointName: String(
          claimData.assignedCollectionPointName || "Campus Collection Point"
        ),
        verificationMethod: parsed.data.verificationMethod,
        idProofVerified: true,
        handoverNotes: parsed.data.handoverNotes || "",
        handedOverAt: FieldValue.serverTimestamp(),
        createdAt: FieldValue.serverTimestamp(),
      });
    });

    await createNotificationIfUnique({
      recipientUid: claimantUid,
      title: "Item Successfully Returned",
      message:
        "Item Successfully Returned: Your complaint has been closed after physical handover verification.",
      type: "ITEM_RETURNED",
      eventKey: `item_returned:${targetClaimId}`,
      actionUrl: lostReportId ? `/my-complaints/${lostReportId}` : `/my-claims`,
      actionLabel: "View Closed Case",
      relatedComplaintId: complaintId,
      relatedLostReportId: lostReportId || undefined,
      relatedFoundItemId: foundItemId,
      relatedClaimId: targetClaimId,
    });

    await writeAuditLog({
      actorUid: staff.uid,
      actorRole: staff.role,
      action: "ITEM_HANDOVER_COMPLETED",
      targetCollection: "handover_records",
      targetId: handoverRef.id,
      details: { claimId: targetClaimId, foundItemId, lostReportId },
    });

    return Response.json({
      ok: true,
      handoverId: handoverRef.id,
      claimId: targetClaimId,
      foundItemId,
    });
  } catch (err) {
    if (
      err instanceof Error &&
      (err.message.includes("Invalid collection OTP") ||
        err.message.includes("already been redeemed") ||
        err.message.includes("not APPROVED") ||
        err.message.includes("expired") ||
        err.message.includes("not found"))
    ) {
      return Response.json({ error: err.message }, { status: 400 });
    }
    return handleApiError(err);
  }
}
