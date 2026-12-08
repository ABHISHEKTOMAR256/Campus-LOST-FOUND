import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { generateNextComplaintId } from "@/lib/counters/complaint-id";
import { runBidirectionalMatchingForLostReport } from "@/lib/gemini/matching-engine";
import { writeAuditLog } from "@/lib/audit/logger";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { CreateLostReportInputSchema, type LostReport } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const db = getAdminDb();

    const { searchParams } = request.nextUrl;
    const statusFilter = searchParams.get("status");
    const categoryFilter = searchParams.get("category");

    let query: FirebaseFirestore.Query = db.collection("lost_reports");
    if (user.role === "student") {
      query = query.where("reporterUid", "==", user.uid);
    } else if (categoryFilter && categoryFilter !== "All") {
      query = query.where("category", "==", categoryFilter);
    } else if (statusFilter && statusFilter !== "All") {
      query = query.where("status", "==", statusFilter);
    }

    const snap = await query.limit(200).get();
    let reports = snap.docs.map((doc) =>
      serializeDoc<LostReport>(doc.id, doc.data())
    );
    if (categoryFilter && categoryFilter !== "All") {
      reports = reports.filter((r) => r.category === categoryFilter);
    }
    if (statusFilter && statusFilter !== "All") {
      reports = reports.filter((r) => r.status === statusFilter);
    }
    reports.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

    return Response.json({ reports: reports.slice(0, 100) });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const rl = checkRateLimit(`lost-create:${user.uid}`, 15, 60_000);
    if (!rl.allowed) {
      return Response.json(
        { error: "Rate limit exceeded. Please wait before submitting another report." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = CreateLostReportInputSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Validation failed.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const complaintId = await generateNextComplaintId();
    const db = getAdminDb();
    const docRef = db.collection("lost_reports").doc();
    const nowIso = new Date().toISOString();

    const docData = {
      complaintId,
      reporterUid: user.uid,
      reporterName: user.profile.name,
      reporterRegNo: user.profile.registrationNumber || "",
      itemName: parsed.data.itemName,
      category: parsed.data.category,
      brand: parsed.data.brand || "Unknown",
      colour: parsed.data.colour,
      model: parsed.data.model || "",
      uniqueIdentificationMarks: parsed.data.uniqueIdentificationMarks,
      description: parsed.data.description,
      lastSeenLocation: parsed.data.lastSeenLocation,
      academicBlock: parsed.data.academicBlock,
      roomNumber: parsed.data.roomNumber || "",
      lostDateTime: parsed.data.lostDateTime,
      additionalInfo: parsed.data.additionalInfo || "",
      photoUrls: parsed.data.photoUrls,
      aiConsentGiven: parsed.data.aiConsentGiven,
      aiCharacteristics: null,
      status: "Complaint Submitted" as const,
      timeline: [
        {
          status: "Complaint Submitted" as const,
          timestamp: nowIso,
          note: `Complaint ${complaintId} registered by ${user.profile.name}.`,
          actorRole: user.role,
        },
      ],
      matchedFoundItemIds: [],
      isDemo: Boolean(user.profile.isDemoAccount),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await docRef.set(docData);

    await writeAuditLog({
      actorUid: user.uid,
      actorRole: user.role,
      action: "LOST_REPORT_CREATED",
      targetCollection: "lost_reports",
      targetId: docRef.id,
      details: { complaintId, category: parsed.data.category },
    });

    // Run Gemini characteristic extraction & bidirectional matching against found_items
    const matchRun = await runBidirectionalMatchingForLostReport(
      docRef.id,
      "lost_submission"
    );

    const finalSnap = await docRef.get();
    const report = serializeDoc<LostReport>(finalSnap.id, finalSnap.data()!);

    return Response.json(
      {
        report,
        matchingSummary: matchRun,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
