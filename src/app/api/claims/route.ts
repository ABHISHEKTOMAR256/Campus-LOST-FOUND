import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { assistOwnershipEvidenceWithGemini } from "@/lib/gemini/analyzer";
import { isGeminiConfigured } from "@/lib/gemini/client";
import { createNotificationIfUnique, notifyAdmins } from "@/lib/notifications/service";
import { writeAuditLog } from "@/lib/audit/logger";
import { checkRateLimit } from "@/lib/security/rate-limit";
import {
  CreateClaimInputSchema,
  type FoundItem,
  type OwnershipClaim,
} from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const db = getAdminDb();

    let query: FirebaseFirestore.Query = db.collection("ownership_claims");
    if (user.role === "student") {
      query = query.where("claimantUid", "==", user.uid);
    }

    const snap = await query.limit(150).get();
    const claims = snap.docs
      .map((d) => serializeDoc<OwnershipClaim>(d.id, d.data()))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 100);

    // Enrich with found item summary
    const foundIds = Array.from(new Set(claims.map((c) => c.foundItemId)));
    const foundMap = new Map<string, FoundItem>();
    await Promise.all(
      foundIds.map(async (fid) => {
        const s = await db.collection("found_items").doc(fid).get();
        if (s.exists) {
          const item = serializeDoc<FoundItem>(s.id, s.data()!);
          if (user.role === "student" && item.aiCharacteristics) {
            item.aiCharacteristics = { ...item.aiCharacteristics, visibleIdMarks: [] };
          }
          foundMap.set(fid, item);
        }
      })
    );

    return Response.json({
      claims: claims.map((c) => ({
        ...c,
        foundItem: foundMap.get(c.foundItemId) || null,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const rl = checkRateLimit(`claim-create:${user.uid}`, 10, 60_000);
    if (!rl.allowed) {
      return Response.json(
        { error: "Rate limit exceeded. Please wait before submitting another claim." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = CreateClaimInputSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Validation failed.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const foundRef = db.collection("found_items").doc(parsed.data.foundItemId);
    const foundSnap = await foundRef.get();
    if (!foundSnap.exists) {
      return Response.json({ error: "Found item not found." }, { status: 404 });
    }

    const foundData = foundSnap.data()!;
    if (
      ["Claim Approved", "Ready for Collection", "Successfully Returned", "Archived"].includes(
        String(foundData.status)
      )
    ) {
      return Response.json(
        { error: "This item already has an approved claim or has been returned." },
        { status: 409 }
      );
    }

    // Prevent duplicate active claims by the same student for the same found item
    const userClaimsSnap = await db
      .collection("ownership_claims")
      .where("claimantUid", "==", user.uid)
      .limit(50)
      .get();

    const hasDuplicate = userClaimsSnap.docs.some((doc) => {
      const d = doc.data();
      return (
        d.foundItemId === parsed.data.foundItemId &&
        ["PENDING", "ADDITIONAL_EVIDENCE_REQUIRED", "APPROVED"].includes(
          String(d.status)
        )
      );
    });

    if (hasDuplicate) {
      return Response.json(
        { error: "You already have an active ownership claim for this item." },
        { status: 409 }
      );
    }

    // Advisory Gemini evidence consistency assist (never approves ownership)
    let aiEvidenceAssist = null;
    if (isGeminiConfigured()) {
      try {
        const privSnap = await foundRef.collection("private_details").doc("info").get();
        const concealed = privSnap.exists
          ? String(privSnap.data()?.sensitiveDetailsConcealed || "")
          : "";
        aiEvidenceAssist = await assistOwnershipEvidenceWithGemini({
          foundItem: {
            itemName: String(foundData.itemName || ""),
            category: String(foundData.category || ""),
            brand: String(foundData.brand || ""),
            colour: String(foundData.colour || ""),
            description: String(foundData.description || ""),
            sensitiveDetailsConcealed: concealed,
            photoUrls: (foundData.photoUrls as string[]) || [],
          },
          evidence: parsed.data.evidence,
        });
      } catch (err) {
        console.warn("Advisory evidence assist skipped:", err);
      }
    }

    const claimRef = db.collection("ownership_claims").doc();
    await claimRef.set({
      claimantUid: user.uid,
      claimantName: user.profile.name,
      claimantRegNo: user.profile.registrationNumber || "",
      foundItemId: parsed.data.foundItemId,
      lostReportId: parsed.data.lostReportId || null,
      aiMatchId: parsed.data.aiMatchId || null,
      evidence: parsed.data.evidence,
      aiEvidenceAssist,
      status: "PENDING",
      tokenUsed: false,
      isDemo: Boolean(user.profile.isDemoAccount),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await foundRef.update({
      status: "Verification Pending",
      updatedAt: FieldValue.serverTimestamp(),
    });

    if (parsed.data.lostReportId) {
      const lostRef = db.collection("lost_reports").doc(parsed.data.lostReportId);
      const lostSnap = await lostRef.get();
      if (lostSnap.exists && lostSnap.data()?.reporterUid === user.uid) {
        await lostRef.update({
          status: "Verification Pending",
          linkedClaimId: claimRef.id,
          timeline: FieldValue.arrayUnion({
            status: "Verification Pending",
            timestamp: new Date().toISOString(),
            note: "Ownership proof submitted and queued for administrator verification.",
            actorRole: "student",
          }),
          updatedAt: FieldValue.serverTimestamp(),
        });
      }
    }

    if (parsed.data.aiMatchId) {
      await db
        .collection("ai_matches")
        .doc(parsed.data.aiMatchId)
        .update({
          status: "CLAIM_SUBMITTED",
          updatedAt: FieldValue.serverTimestamp(),
        })
        .catch(() => {});
    }

    await createNotificationIfUnique({
      recipientUid: user.uid,
      title: "Ownership Claim Submitted",
      message: `Your ownership proof for ${String(foundData.itemName || "item")} is now pending administrator verification.`,
      type: "VERIFICATION_REQUIRED",
      eventKey: `claim_submitted:${claimRef.id}`,
      actionUrl: `/my-claims`,
      actionLabel: "Track Claim",
      relatedFoundItemId: parsed.data.foundItemId,
      relatedLostReportId: parsed.data.lostReportId,
      relatedClaimId: claimRef.id,
    });

    await notifyAdmins({
      title: "New Ownership Claim Pending Review",
      message: `${user.profile.name} submitted ownership evidence for ${String(
        foundData.itemName || "found item"
      )}.`,
      type: "VERIFICATION_REQUIRED",
      eventKey: `admin_claim_review:${claimRef.id}`,
      actionUrl: `/admin/claims`,
      actionLabel: "Review Evidence",
      relatedFoundItemId: parsed.data.foundItemId,
      relatedLostReportId: parsed.data.lostReportId,
      relatedClaimId: claimRef.id,
    });

    await writeAuditLog({
      actorUid: user.uid,
      actorRole: user.role,
      action: "OWNERSHIP_CLAIM_SUBMITTED",
      targetCollection: "ownership_claims",
      targetId: claimRef.id,
      details: {
        foundItemId: parsed.data.foundItemId,
        lostReportId: parsed.data.lostReportId || null,
      },
    });

    const saved = await claimRef.get();
    return Response.json(
      { claim: serializeDoc<OwnershipClaim>(saved.id, saved.data()!) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
