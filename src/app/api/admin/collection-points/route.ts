import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { writeAuditLog } from "@/lib/audit/logger";
import type { CollectionPoint } from "@/types/domain";

const CreateCPSchema = z.object({
  name: z.string().min(3).max(140),
  building: z.string().min(2).max(120),
  roomOrCounter: z.string().min(1).max(80),
  instructions: z.string().min(5).max(500),
  timings: z.string().min(3).max(120),
  isActive: z.boolean().default(true),
  isOfficialVerified: z.boolean().default(false),
});

const PatchCPSchema = CreateCPSchema.partial().extend({
  id: z.string().min(2).max(120),
});

export async function POST(request: NextRequest) {
  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    const parsed = CreateCPSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid collection point payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const ref = db.collection("collection_points").doc();
    await ref.set({
      ...parsed.data,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await writeAuditLog({
      actorUid: admin.uid,
      actorRole: "admin",
      action: "COLLECTION_POINT_CREATED",
      targetCollection: "collection_points",
      targetId: ref.id,
      details: { name: parsed.data.name },
    });

    const snap = await ref.get();
    return Response.json(
      { collectionPoint: serializeDoc<CollectionPoint>(snap.id, snap.data()!) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    const parsed = PatchCPSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid update payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { id, ...updates } = parsed.data;
    const db = getAdminDb();
    const ref = db.collection("collection_points").doc(id);
    await ref.set(
      {
        ...updates,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

    await writeAuditLog({
      actorUid: admin.uid,
      actorRole: "admin",
      action: "COLLECTION_POINT_UPDATED",
      targetCollection: "collection_points",
      targetId: id,
      details: updates,
    });

    const snap = await ref.get();
    return Response.json({
      collectionPoint: serializeDoc<CollectionPoint>(snap.id, snap.data()!),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
