import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import type { AppNotification } from "@/types/domain";

const PatchNotificationsSchema = z.object({
  action: z.enum(["MARK_READ", "MARK_ALL_READ", "REGISTER_FCM_TOKEN"]),
  notificationId: z.string().optional(),
  fcmToken: z.string().min(10).max(500).optional(),
});

export async function GET(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const db = getAdminDb();

    const snap = await db
      .collection("notifications")
      .where("recipientUid", "==", user.uid)
      .limit(100)
      .get();

    const notifications = snap.docs
      .map((d) => serializeDoc<AppNotification>(d.id, d.data()))
      .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
      .slice(0, 60);

    return Response.json({ notifications });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const body = await request.json();
    const parsed = PatchNotificationsSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Invalid payload." }, { status: 400 });
    }

    const db = getAdminDb();

    if (parsed.data.action === "MARK_READ" && parsed.data.notificationId) {
      const ref = db.collection("notifications").doc(parsed.data.notificationId);
      const snap = await ref.get();
      if (!snap.exists || snap.data()?.recipientUid !== user.uid) {
        return Response.json({ error: "Notification not found." }, { status: 404 });
      }
      await ref.update({ read: true });
      return Response.json({ ok: true });
    }

    if (parsed.data.action === "MARK_ALL_READ") {
      const userNotifs = await db
        .collection("notifications")
        .where("recipientUid", "==", user.uid)
        .limit(100)
        .get();
      const unreadDocs = userNotifs.docs.filter((d) => d.data()?.read === false);
      const batch = db.batch();
      unreadDocs.forEach((doc) => batch.update(doc.ref, { read: true }));
      await batch.commit();
      return Response.json({ ok: true, count: unreadDocs.length });
    }

    if (parsed.data.action === "REGISTER_FCM_TOKEN" && parsed.data.fcmToken) {
      await db
        .collection("users")
        .doc(user.uid)
        .update({
          fcmTokens: FieldValue.arrayUnion(parsed.data.fcmToken),
          updatedAt: FieldValue.serverTimestamp(),
        });
      return Response.json({ ok: true });
    }

    return Response.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    return handleApiError(err);
  }
}
