import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { writeAuditLog } from "@/lib/audit/logger";
import { FOUND_ITEM_STATUSES, type FoundItem } from "@/types/domain";

const PatchFoundSchema = z.object({
  status: z.enum(FOUND_ITEM_STATUSES).optional(),
  depositConfirmed: z.boolean().optional(),
  depositedAtPointId: z.string().max(120).optional(),
});

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await ctx.params;
    const db = getAdminDb();

    const snap = await db.collection("found_items").doc(id).get();
    if (!snap.exists) {
      return Response.json({ error: "Found item not found." }, { status: 404 });
    }

    const item = serializeDoc<FoundItem>(snap.id, snap.data()!);

    const canSeePrivate =
      user.role === "admin" ||
      user.role === "security" ||
      item.finderUid === user.uid;

    if (!canSeePrivate) {
      const sanitized: FoundItem = {
        ...item,
        aiCharacteristics: item.aiCharacteristics
          ? { ...item.aiCharacteristics, visibleIdMarks: [] }
          : null,
      };
      return Response.json({ item: sanitized, privateDetails: null });
    }

    const privSnap = await db
      .collection("found_items")
      .doc(id)
      .collection("private_details")
      .doc("info")
      .get();

    return Response.json({
      item,
      privateDetails: privSnap.exists ? privSnap.data() : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    if (user.role === "student") {
      return Response.json({ error: "Forbidden." }, { status: 403 });
    }

    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = PatchFoundSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Invalid update payload." }, { status: 400 });
    }

    const db = getAdminDb();
    const ref = db.collection("found_items").doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return Response.json({ error: "Found item not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (parsed.data.status) updates.status = parsed.data.status;
    if (typeof parsed.data.depositConfirmed === "boolean") {
      updates.depositConfirmed = parsed.data.depositConfirmed;
    }
    if (parsed.data.depositedAtPointId) {
      updates.depositedAtPointId = parsed.data.depositedAtPointId;
    }

    await ref.update(updates);
    await writeAuditLog({
      actorUid: user.uid,
      actorRole: user.role,
      action: "FOUND_ITEM_UPDATED",
      targetCollection: "found_items",
      targetId: id,
      details: parsed.data,
    });

    const updated = await ref.get();
    return Response.json({ item: serializeDoc<FoundItem>(updated.id, updated.data()!) });
  } catch (err) {
    return handleApiError(err);
  }
}
