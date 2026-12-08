import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { writeAuditLog } from "@/lib/audit/logger";
import type { FoundItem } from "@/types/domain";

const ReceiveSchema = z.object({
  foundItemId: z.string().min(3).max(128),
  collectionPointId: z.string().min(2).max(120),
  notes: z.string().max(400).optional(),
});

export async function POST(request: NextRequest) {
  try {
    const staff = await requireRole(request, ["security", "admin"]);
    const body = await request.json();
    const parsed = ReceiveSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid deposit payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const itemRef = db.collection("found_items").doc(parsed.data.foundItemId);
    const itemSnap = await itemRef.get();
    if (!itemSnap.exists) {
      return Response.json({ error: "Found item not found." }, { status: 404 });
    }

    const cpSnap = await db
      .collection("collection_points")
      .doc(parsed.data.collectionPointId)
      .get();
    if (!cpSnap.exists) {
      return Response.json({ error: "Collection point not found." }, { status: 404 });
    }

    await itemRef.update({
      depositConfirmed: true,
      depositedAtPointId: parsed.data.collectionPointId,
      depositedBySecurityUid: staff.uid,
      depositedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await writeAuditLog({
      actorUid: staff.uid,
      actorRole: staff.role,
      action: "FOUND_ITEM_DEPOSIT_CONFIRMED",
      targetCollection: "found_items",
      targetId: parsed.data.foundItemId,
      details: {
        collectionPointId: parsed.data.collectionPointId,
        notes: parsed.data.notes || "",
      },
    });

    const updated = await itemRef.get();
    return Response.json({
      item: serializeDoc<FoundItem>(updated.id, updated.data()!),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
