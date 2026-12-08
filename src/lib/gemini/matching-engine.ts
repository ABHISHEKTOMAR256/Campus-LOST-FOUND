import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";
import { toIsoString } from "@/lib/firebase/serializers";
import {
  analyzeItemImage,
  compareLostAndFoundWithGemini,
  extractTextCharacteristics,
} from "@/lib/gemini/analyzer";
import { fetchImageUrlAsBase64, isGeminiConfigured } from "@/lib/gemini/client";
import { shortlistCandidates, type ShortlistItem } from "@/lib/gemini/shortlist";
import { createNotificationIfUnique, notifyAdmins } from "@/lib/notifications/service";
import { writeAuditLog } from "@/lib/audit/logger";
import type { ItemCharacteristics, SystemSettings } from "@/types/domain";

const DEFAULT_SETTINGS: SystemSettings = {
  strongMatchMin: 85,
  possibleMatchMin: 65,
  maxCandidatesPerRun: 5,
  geminiEnabled: true,
};

export async function getSystemSettings(): Promise<SystemSettings> {
  const db = getAdminDb();
  const snap = await db.collection("system_settings").doc("matching_thresholds").get();
  if (!snap.exists) {
    return DEFAULT_SETTINGS;
  }
  const data = snap.data() || {};
  return {
    strongMatchMin: Number(data.strongMatchMin ?? DEFAULT_SETTINGS.strongMatchMin),
    possibleMatchMin: Number(data.possibleMatchMin ?? DEFAULT_SETTINGS.possibleMatchMin),
    maxCandidatesPerRun: Number(data.maxCandidatesPerRun ?? DEFAULT_SETTINGS.maxCandidatesPerRun),
    geminiEnabled: data.geminiEnabled !== false,
  };
}

async function ensureLostCharacteristics(
  lostId: string,
  lostData: Record<string, unknown>
): Promise<ItemCharacteristics | null> {
  if (lostData.aiCharacteristics) {
    return lostData.aiCharacteristics as ItemCharacteristics;
  }
  if (!lostData.aiConsentGiven || !isGeminiConfigured()) {
    return null;
  }

  const photoUrls = (lostData.photoUrls as string[]) || [];
  let extracted: ItemCharacteristics | null = null;

  if (photoUrls.length > 0) {
    const img = await fetchImageUrlAsBase64(photoUrls[0]!);
    if (img) {
      extracted = await analyzeItemImage({
        imageBase64: img.base64,
        mimeType: img.mimeType,
        contextHint: `${lostData.itemName || ""} ${lostData.brand || ""} ${lostData.colour || ""}`,
      });
    }
  }

  if (!extracted) {
    extracted = await extractTextCharacteristics({
      itemName: String(lostData.itemName || ""),
      category: String(lostData.category || "Other"),
      brand: String(lostData.brand || "Unknown"),
      colour: String(lostData.colour || ""),
      model: String(lostData.model || ""),
      uniqueIdentificationMarks: String(lostData.uniqueIdentificationMarks || ""),
      description: String(lostData.description || ""),
    });
  }

  const db = getAdminDb();
  await db
    .collection("lost_reports")
    .doc(lostId)
    .update({
      aiCharacteristics: extracted,
      updatedAt: FieldValue.serverTimestamp(),
    });

  return extracted;
}

async function ensureFoundCharacteristics(
  foundId: string,
  foundData: Record<string, unknown>
): Promise<ItemCharacteristics | null> {
  if (foundData.aiCharacteristics) {
    return foundData.aiCharacteristics as ItemCharacteristics;
  }
  if (!foundData.aiConsentGiven || !isGeminiConfigured()) {
    return null;
  }

  const photoUrls = (foundData.photoUrls as string[]) || [];
  if (photoUrls.length === 0) return null;

  const img = await fetchImageUrlAsBase64(photoUrls[0]!);
  if (!img) return null;

  const extracted = await analyzeItemImage({
    imageBase64: img.base64,
    mimeType: img.mimeType,
    contextHint: `${foundData.itemName || ""} ${foundData.brand || ""} ${foundData.colour || ""}`,
  });

  const db = getAdminDb();
  await db
    .collection("found_items")
    .doc(foundId)
    .update({
      aiCharacteristics: extracted,
      updatedAt: FieldValue.serverTimestamp(),
    });

  return extracted;
}

async function persistMatchAndNotify(params: {
  lostId: string;
  lostData: Record<string, unknown>;
  foundId: string;
  foundData: Record<string, unknown>;
  foundConcealedNotes?: string;
  settings: SystemSettings;
  triggeredBy: "lost_submission" | "found_submission" | "manual_recheck";
}) {
  const db = getAdminDb();

  // Check if this pair was already evaluated unless manual_recheck
  if (params.triggeredBy !== "manual_recheck") {
    const existing = await db
      .collection("ai_matches")
      .where("lostReportId", "==", params.lostId)
      .limit(50)
      .get();
    if (existing.docs.some((d) => d.data()?.foundItemId === params.foundId)) {
      return null;
    }
  }

  const { result, matchMode } = await compareLostAndFoundWithGemini({
    lost: {
      itemName: String(params.lostData.itemName || ""),
      category: String(params.lostData.category || "Other"),
      brand: String(params.lostData.brand || "Unknown"),
      colour: String(params.lostData.colour || ""),
      model: String(params.lostData.model || ""),
      uniqueIdentificationMarks: String(params.lostData.uniqueIdentificationMarks || ""),
      description: String(params.lostData.description || ""),
      lastSeenLocation: String(params.lostData.lastSeenLocation || ""),
      academicBlock: String(params.lostData.academicBlock || ""),
      lostDateTime: toIsoString(params.lostData.lostDateTime),
      photoUrls: (params.lostData.photoUrls as string[]) || [],
      aiCharacteristics: (params.lostData.aiCharacteristics as ItemCharacteristics) || null,
    },
    found: {
      itemName: String(params.foundData.itemName || ""),
      category: String(params.foundData.category || "Other"),
      brand: String(params.foundData.brand || "Unknown"),
      colour: String(params.foundData.colour || ""),
      model: String(params.foundData.model || ""),
      condition: String(params.foundData.condition || "Good"),
      foundLocation: String(params.foundData.foundLocation || ""),
      academicBlock: String(params.foundData.academicBlock || ""),
      foundDateTime: toIsoString(params.foundData.foundDateTime),
      description: String(params.foundData.description || ""),
      sensitiveDetailsConcealed: params.foundConcealedNotes,
      photoUrls: (params.foundData.photoUrls as string[]) || [],
      aiCharacteristics: (params.foundData.aiCharacteristics as ItemCharacteristics) || null,
    },
    thresholds: {
      strongMatchMin: params.settings.strongMatchMin,
      possibleMatchMin: params.settings.possibleMatchMin,
    },
  });

  const lostHasNoPhoto = ((params.lostData.photoUrls as string[]) || []).length === 0;
  const requiresAdditionalVerification =
    lostHasNoPhoto || result.assessment !== "STRONG_POTENTIAL_MATCH";

  const matchRef = db.collection("ai_matches").doc();
  await matchRef.set({
    lostReportId: params.lostId,
    lostComplaintId: String(params.lostData.complaintId || params.lostId),
    lostReporterUid: String(params.lostData.reporterUid || ""),
    foundItemId: params.foundId,
    foundFinderUid: String(params.foundData.finderUid || ""),
    similarityScore: result.similarityScore,
    assessment: result.assessment,
    matchMode,
    requiresAdditionalVerification,
    matchingFeatures: result.matchingFeatures,
    mismatchingFeatures: result.mismatchingFeatures,
    uncertainFeatures: result.uncertainFeatures,
    reason: result.reason,
    requiresHumanVerification: true,
    status: "DETECTED",
    triggeredBy: params.triggeredBy,
    isDemo: Boolean(params.lostData.isDemo || params.foundData.isDemo),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp(),
  });

  const isActionableMatch =
    result.assessment === "STRONG_POTENTIAL_MATCH" ||
    result.assessment === "POSSIBLE_MATCH";

  if (isActionableMatch) {
    const nowIso = new Date().toISOString();
    const complaintId = String(params.lostData.complaintId || params.lostId);

    await db
      .collection("lost_reports")
      .doc(params.lostId)
      .update({
        status: "Potential Match Found",
        matchedFoundItemIds: FieldValue.arrayUnion(params.foundId),
        timeline: FieldValue.arrayUnion({
          status: "Potential Match Found",
          timestamp: nowIso,
          note: `Gemini AI flagged a ${result.assessment.replace(/_/g, " ").toLowerCase()} (score ${result.similarityScore}/100). Ownership verification required.`,
          actorRole: "system",
        }),
        updatedAt: FieldValue.serverTimestamp(),
      });

    if (params.foundData.status === "Available for Claim") {
      await db
        .collection("found_items")
        .doc(params.foundId)
        .update({
          status: "Potential Match Found",
          matchedLostReportIds: FieldValue.arrayUnion(params.lostId),
          updatedAt: FieldValue.serverTimestamp(),
        });
    } else {
      await db
        .collection("found_items")
        .doc(params.foundId)
        .update({
          matchedLostReportIds: FieldValue.arrayUnion(params.lostId),
          updatedAt: FieldValue.serverTimestamp(),
        });
    }

    const reporterUid = String(params.lostData.reporterUid || "");
    if (reporterUid) {
      await createNotificationIfUnique({
        recipientUid: reporterUid,
        title: "AI Match Detected",
        message: `AI Match Detected: An item similar to your reported ${String(
          params.lostData.colour || ""
        ).toLowerCase()} ${String(params.lostData.itemName || "item")} has been found (Similarity: ${
          result.similarityScore
        }/100).`,
        type: "AI_MATCH",
        eventKey: `ai_match:${params.lostId}:${params.foundId}`,
        actionUrl: `/my-complaints/${params.lostId}`,
        actionLabel: "Review Match & Submit Proof",
        relatedComplaintId: complaintId,
        relatedLostReportId: params.lostId,
        relatedFoundItemId: params.foundId,
      });
    }

    await notifyAdmins({
      title: "New AI Potential Match",
      message: `Complaint ${complaintId} matched Found Item (${result.assessment}, ${result.similarityScore}/100).`,
      type: "AI_MATCH",
      eventKey: `ai_match:${params.lostId}:${params.foundId}`,
      actionUrl: `/admin/ai-matches`,
      actionLabel: "Open AI Match Centre",
      relatedComplaintId: complaintId,
      relatedLostReportId: params.lostId,
      relatedFoundItemId: params.foundId,
    });
  }

  return {
    matchId: matchRef.id,
    similarityScore: result.similarityScore,
    assessment: result.assessment,
  };
}

export async function runBidirectionalMatchingForLostReport(
  lostReportId: string,
  triggeredBy: "lost_submission" | "manual_recheck" = "lost_submission"
) {
  const db = getAdminDb();
  const settings = await getSystemSettings();
  const lostRef = db.collection("lost_reports").doc(lostReportId);
  const lostSnap = await lostRef.get();
  if (!lostSnap.exists) return { matches: [], geminiUsed: false };

  const lostData = lostSnap.data()!;

  if (!settings.geminiEnabled || !isGeminiConfigured() || !lostData.aiConsentGiven) {
    await lostRef.update({
      status: "Searching for Match",
      timeline: FieldValue.arrayUnion({
        status: "Searching for Match",
        timestamp: new Date().toISOString(),
        note: "Complaint active for manual and periodic matching.",
        actorRole: "system",
      }),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: String(lostData.reporterUid || "system"),
      actorRole: "system",
      action: "GEMINI_FALLBACK_MANUAL_SEARCH",
      targetCollection: "lost_reports",
      targetId: lostReportId,
      details: { reason: "Gemini disabled, unconfigured, or consent not granted" },
    });
    return { matches: [], geminiUsed: false };
  }

  try {
    const characteristics = await ensureLostCharacteristics(lostReportId, lostData);
    lostData.aiCharacteristics = characteristics;

    await lostRef.update({
      status: "AI Analysis Completed",
      timeline: FieldValue.arrayUnion({
        status: "AI Analysis Completed",
        timestamp: new Date().toISOString(),
        note: "Gemini AI extracted structured item traits.",
        actorRole: "system",
      }),
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Shortlist unresolved found items
    const foundSnap = await db
      .collection("found_items")
      .where("status", "in", ["Available for Claim", "Potential Match Found"])
      .limit(80)
      .get();

    const sourceItem: ShortlistItem = {
      id: lostReportId,
      category: String(lostData.category || "Other"),
      colour: String(lostData.colour || ""),
      brand: String(lostData.brand || ""),
      model: String(lostData.model || ""),
      itemName: String(lostData.itemName || ""),
      academicBlock: String(lostData.academicBlock || ""),
      description: `${lostData.description || ""} ${lostData.uniqueIdentificationMarks || ""}`,
      dateTime: toIsoString(lostData.lostDateTime),
    };

    const candidateItems: Array<ShortlistItem & { raw: Record<string, unknown> }> =
      foundSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          category: String(data.category || "Other"),
          colour: String(data.colour || ""),
          brand: String(data.brand || ""),
          model: String(data.model || ""),
          itemName: String(data.itemName || ""),
          academicBlock: String(data.academicBlock || ""),
          description: String(data.description || ""),
          dateTime: toIsoString(data.foundDateTime),
          raw: data,
        };
      });

    const shortlisted = shortlistCandidates(
      sourceItem,
      candidateItems,
      settings.maxCandidatesPerRun
    );

    const matches = [];
    for (const { candidate } of shortlisted) {
      const privSnap = await db
        .collection("found_items")
        .doc(candidate.id)
        .collection("private_details")
        .doc("info")
        .get();
      const concealedNotes = privSnap.exists
        ? String(privSnap.data()?.sensitiveDetailsConcealed || "")
        : "";

      const res = await persistMatchAndNotify({
        lostId: lostReportId,
        lostData,
        foundId: candidate.id,
        foundData: candidate.raw,
        foundConcealedNotes: concealedNotes,
        settings,
        triggeredBy,
      });
      if (res) matches.push(res);
    }

    const hasStrongOrPossible = matches.some(
      (m) =>
        m.assessment === "STRONG_POTENTIAL_MATCH" || m.assessment === "POSSIBLE_MATCH"
    );

    if (!hasStrongOrPossible) {
      await lostRef.update({
        status: "Searching for Match",
        timeline: FieldValue.arrayUnion({
          status: "Searching for Match",
          timestamp: new Date().toISOString(),
          note:
            shortlisted.length > 0
              ? `Checked ${shortlisted.length} candidate(s). No strong match yet; report remains active for incoming found items.`
              : "No matching found items yet; report remains active for automatic matching.",
          actorRole: "system",
        }),
        updatedAt: FieldValue.serverTimestamp(),
      });
    }

    return { matches, geminiUsed: true };
  } catch (err) {
    console.error("Gemini lost-report matching failed, falling back gracefully:", err);
    await lostRef.update({
      status: "Searching for Match",
      timeline: FieldValue.arrayUnion({
        status: "Searching for Match",
        timestamp: new Date().toISOString(),
        note: "AI matching temporarily unavailable; complaint preserved and searchable manually.",
        actorRole: "system",
      }),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await writeAuditLog({
      actorUid: String(lostData.reporterUid || "system"),
      actorRole: "system",
      action: "GEMINI_ERROR_FALLBACK",
      targetCollection: "lost_reports",
      targetId: lostReportId,
      details: { error: err instanceof Error ? err.message : String(err) },
    });
    return { matches: [], geminiUsed: false };
  }
}

export async function runBidirectionalMatchingForFoundItem(
  foundItemId: string,
  triggeredBy: "found_submission" | "manual_recheck" = "found_submission"
) {
  const db = getAdminDb();
  const settings = await getSystemSettings();
  const foundRef = db.collection("found_items").doc(foundItemId);
  const foundSnap = await foundRef.get();
  if (!foundSnap.exists) return { matches: [], geminiUsed: false };

  const foundData = foundSnap.data()!;
  if (!settings.geminiEnabled || !isGeminiConfigured() || !foundData.aiConsentGiven) {
    return { matches: [], geminiUsed: false };
  }

  try {
    const characteristics = await ensureFoundCharacteristics(foundItemId, foundData);
    foundData.aiCharacteristics = characteristics;

    const privSnap = await foundRef.collection("private_details").doc("info").get();
    const concealedNotes = privSnap.exists
      ? String(privSnap.data()?.sensitiveDetailsConcealed || "")
      : "";

    // Shortlist active unresolved lost reports
    const lostSnap = await db
      .collection("lost_reports")
      .where("status", "in", [
        "Complaint Submitted",
        "AI Analysis Completed",
        "Searching for Match",
        "Potential Match Found",
        "Additional Evidence Required",
      ])
      .limit(80)
      .get();

    const sourceItem: ShortlistItem = {
      id: foundItemId,
      category: String(foundData.category || "Other"),
      colour: String(foundData.colour || ""),
      brand: String(foundData.brand || ""),
      model: String(foundData.model || ""),
      itemName: String(foundData.itemName || ""),
      academicBlock: String(foundData.academicBlock || ""),
      description: String(foundData.description || ""),
      dateTime: toIsoString(foundData.foundDateTime),
    };

    const candidateLostReports: Array<ShortlistItem & { raw: Record<string, unknown> }> =
      lostSnap.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          category: String(data.category || "Other"),
          colour: String(data.colour || ""),
          brand: String(data.brand || ""),
          model: String(data.model || ""),
          itemName: String(data.itemName || ""),
          academicBlock: String(data.academicBlock || ""),
          description: `${data.description || ""} ${data.uniqueIdentificationMarks || ""}`,
          dateTime: toIsoString(data.lostDateTime),
          raw: data,
        };
      });

    const shortlisted = shortlistCandidates(
      sourceItem,
      candidateLostReports,
      settings.maxCandidatesPerRun
    );

    const matches = [];
    for (const { candidate } of shortlisted) {
      const res = await persistMatchAndNotify({
        lostId: candidate.id,
        lostData: candidate.raw,
        foundId: foundItemId,
        foundData,
        foundConcealedNotes: concealedNotes,
        settings,
        triggeredBy,
      });
      if (res) matches.push(res);
    }

    return { matches, geminiUsed: true };
  } catch (err) {
    console.error("Gemini found-item matching failed:", err);
    await writeAuditLog({
      actorUid: String(foundData.finderUid || "system"),
      actorRole: "system",
      action: "GEMINI_ERROR_FALLBACK",
      targetCollection: "found_items",
      targetId: foundItemId,
      details: { error: err instanceof Error ? err.message : String(err) },
    });
    return { matches: [], geminiUsed: false };
  }
}
