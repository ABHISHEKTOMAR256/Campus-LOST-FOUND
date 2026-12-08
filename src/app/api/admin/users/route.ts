import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { writeAuditLog } from "@/lib/audit/logger";
import type { UserProfile } from "@/types/domain";

const PatchUserSchema = z.object({
  uid: z.string().min(3).max(128),
  role: z.enum(["student", "admin", "security"]).optional(),
  disabled: z.boolean().optional(),
});

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, ["admin"]);
    const db = getAdminDb();
    const snap = await db.collection("users").orderBy("createdAt", "desc").limit(200).get();
    const users = snap.docs.map((d) => serializeDoc<UserProfile>(d.id, d.data()));
    return Response.json({ users });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    const parsed = PatchUserSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Invalid user update payload." }, { status: 400 });
    }

    const db = getAdminDb();
    const ref = db.collection("users").doc(parsed.data.uid);
    const snap = await ref.get();
    if (!snap.exists) {
      return Response.json({ error: "User not found." }, { status: 404 });
    }

    const updates: Record<string, unknown> = {
      updatedAt: FieldValue.serverTimestamp(),
    };
    if (parsed.data.role) {
      updates.role = parsed.data.role;
      await getAdminAuth()
        .setCustomUserClaims(parsed.data.uid, { role: parsed.data.role })
        .catch(() => {});
    }
    if (typeof parsed.data.disabled === "boolean") {
      updates.disabled = parsed.data.disabled;
      await getAdminAuth()
        .updateUser(parsed.data.uid, { disabled: parsed.data.disabled })
        .catch(() => {});
    }

    await ref.update(updates);
    await writeAuditLog({
      actorUid: admin.uid,
      actorRole: "admin",
      action: "USER_ROLE_OR_STATUS_UPDATED",
      targetCollection: "users",
      targetId: parsed.data.uid,
      details: parsed.data,
    });

    const updated = await ref.get();
    return Response.json({
      user: serializeDoc<UserProfile>(updated.id, updated.data()!),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
