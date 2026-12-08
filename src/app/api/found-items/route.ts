import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc, toIsoString } from "@/lib/firebase/serializers";
import { runBidirectionalMatchingForFoundItem } from "@/lib/gemini/matching-engine";
import { writeAuditLog } from "@/lib/audit/logger";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { CreateFoundItemInputSchema, type FoundItem } from "@/types/domain";

function sanitizePublicFoundItem(item: FoundItem): FoundItem {
  // Conceal sensitive visible ID marks from public inventory listings
  const sanitizedChars = item.aiCharacteristics
    ? {
        ...item.aiCharacteristics,
        visibleIdMarks: [],
      }
    : null;
  return {
    ...item,
    aiCharacteristics: sanitizedChars,
  };
}

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const db = getAdminDb();

    const { searchParams } = request.nextUrl;
    const category = searchParams.get("category");
    const brand = searchParams.get("brand")?.trim().toLowerCase();
    const colour = searchParams.get("colour")?.trim().toLowerCase();
    const block = searchParams.get("block");
    const status = searchParams.get("status");
    const search = searchParams.get("q")?.trim().toLowerCase();
    const fromDate = searchParams.get("from");
    const toDate = searchParams.get("to");

    const snap = await db
      .collection("found_items")
      .orderBy("createdAt", "desc")
      .limit(200)
      .get();
    let items = snap.docs.map((doc) =>
      serializeDoc<FoundItem>(doc.id, doc.data())
    );

    if (category && category !== "All") {
      items = items.filter((i) => i.category === category);
    }
    if (block && block !== "All") {
      items = items.filter((i) => i.academicBlock === block);
    }
    if (status && status !== "All") {
      items = items.filter((i) => i.status === status);
    }

    if (brand) {
      items = items.filter((i) => i.brand.toLowerCase().includes(brand));
    }
    if (colour) {
      items = items.filter((i) => i.colour.toLowerCase().includes(colour));
    }
    if (fromDate) {
      const fromMs = Date.parse(fromDate);
      if (!Number.isNaN(fromMs)) {
        items = items.filter((i) => Date.parse(toIsoString(i.foundDateTime)) >= fromMs);
      }
    }
    if (toDate) {
      const toMs = Date.parse(toDate);
      if (!Number.isNaN(toMs)) {
        items = items.filter((i) => Date.parse(toIsoString(i.foundDateTime)) <= toMs);
      }
    }
    if (search) {
      items = items.filter((i) =>
        `${i.itemName} ${i.brand} ${i.colour} ${i.category} ${i.foundLocation} ${i.academicBlock} ${i.description}`
          .toLowerCase()
          .includes(search)
      );
    }

    if (user.role === "student") {
      items = items.map(sanitizePublicFoundItem);
    }

    return Response.json({ items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const rl = checkRateLimit(`found-create:${user.uid}`, 15, 60_000);
    if (!rl.allowed) {
      return Response.json(
        { error: "Rate limit exceeded. Please wait before submitting another found item." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = CreateFoundItemInputSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Validation failed.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const docRef = db.collection("found_items").doc();

    await docRef.set({
      finderUid: user.uid,
      itemName: parsed.data.itemName,
      category: parsed.data.category,
      brand: parsed.data.brand || "Unknown",
      colour: parsed.data.colour,
      model: parsed.data.model || "",
      condition: parsed.data.condition,
      foundLocation: parsed.data.foundLocation,
      academicBlock: parsed.data.academicBlock,
      foundDateTime: parsed.data.foundDateTime,
      description: parsed.data.description,
      intendedDepositLocation: parsed.data.intendedDepositLocation,
      depositConfirmed: false,
      photoUrls: parsed.data.photoUrls,
      aiConsentGiven: parsed.data.aiConsentGiven,
      aiCharacteristics: parsed.data.aiCharacteristics || null,
      status: "Available for Claim" as const,
      matchedLostReportIds: [],
      isDemo: Boolean(user.profile.isDemoAccount),
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    // Store private/concealed verification notes separately so public listings never leak them
    await docRef.collection("private_details").doc("info").set({
      sensitiveDetailsConcealed: parsed.data.sensitiveDetailsConcealed || "",
      finderName: user.profile.name,
      finderRegNo: user.profile.registrationNumber || "",
      createdAt: FieldValue.serverTimestamp(),
    });

    await writeAuditLog({
      actorUid: user.uid,
      actorRole: user.role,
      action: "FOUND_ITEM_REPORTED",
      targetCollection: "found_items",
      targetId: docRef.id,
      details: { category: parsed.data.category, block: parsed.data.academicBlock },
    });

    const matchRun = await runBidirectionalMatchingForFoundItem(
      docRef.id,
      "found_submission"
    );

    const saved = await docRef.get();
    const item = serializeDoc<FoundItem>(saved.id, saved.data()!);

    return Response.json(
      {
        item: user.role === "student" ? sanitizePublicFoundItem(item) : item,
        matchingSummary: matchRun,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
