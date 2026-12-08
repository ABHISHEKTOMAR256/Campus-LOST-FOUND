import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import type { UserProfile } from "@/types/domain";

const ProfileUpdateSchema = z.object({
  name: z.string().min(2).max(100),
  registrationNumber: z.string().max(30).optional().default(""),
  department: z.string().max(100).optional().default(""),
  phone: z.string().max(20).optional().default(""),
  photoURL: z.string().url().optional().or(z.literal("")),
});

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    return Response.json({ profile: user.profile });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const body = await request.json();
    const parsed = ProfileUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid profile data.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    const ref = db.collection("users").doc(user.uid);
    await ref.update({
      ...parsed.data,
      updatedAt: FieldValue.serverTimestamp(),
    });

    const snap = await ref.get();
    return Response.json({
      profile: serializeDoc<UserProfile>(snap.id, snap.data()!),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
