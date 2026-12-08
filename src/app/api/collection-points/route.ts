import { NextRequest } from "next/server";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { PROTOTYPE_COLLECTION_POINTS_DEFAULT } from "@/lib/constants/lpu";
import type { CollectionPoint } from "@/types/domain";

export async function GET(request: NextRequest) {
  try {
    await authenticateRequest(request);
    const db = getAdminDb();
    const snap = await db.collection("collection_points").get();

    if (snap.empty) {
      // Return prototype defaults so dropdowns remain usable even before seeding
      return Response.json({
        collectionPoints: PROTOTYPE_COLLECTION_POINTS_DEFAULT.map((cp) => ({
          ...cp,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        })),
      });
    }

    const collectionPoints = snap.docs.map((d) =>
      serializeDoc<CollectionPoint>(d.id, d.data())
    );
    return Response.json({ collectionPoints });
  } catch (err) {
    return handleApiError(err);
  }
}
