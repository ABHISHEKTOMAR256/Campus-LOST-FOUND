import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb, getAdminMessaging } from "@/lib/firebase/admin";
import type { AppNotification } from "@/types/domain";

export interface SendNotificationParams {
  recipientUid: string;
  title: string;
  message: string;
  type: AppNotification["type"];
  eventKey: string;
  actionUrl: string;
  actionLabel: string;
  relatedComplaintId?: string;
  relatedLostReportId?: string;
  relatedFoundItemId?: string;
  relatedClaimId?: string;
}

export async function createNotificationIfUnique(
  params: SendNotificationParams
): Promise<string | null> {
  const db = getAdminDb();

  // Prevent duplicate notifications for the same eventKey + recipientUid
  const existing = await db
    .collection("notifications")
    .where("recipientUid", "==", params.recipientUid)
    .limit(100)
    .get();

  if (existing.docs.some((d) => d.data()?.eventKey === params.eventKey)) {
    return null;
  }

  const docRef = db.collection("notifications").doc();
  await docRef.set({
    recipientUid: params.recipientUid,
    title: params.title,
    message: params.message,
    type: params.type,
    eventKey: params.eventKey,
    actionUrl: params.actionUrl,
    actionLabel: params.actionLabel,
    relatedComplaintId: params.relatedComplaintId || null,
    relatedLostReportId: params.relatedLostReportId || null,
    relatedFoundItemId: params.relatedFoundItemId || null,
    relatedClaimId: params.relatedClaimId || null,
    read: false,
    createdAt: FieldValue.serverTimestamp(),
  });

  // Best-effort FCM push if user has registered device tokens
  try {
    const userSnap = await db.collection("users").doc(params.recipientUid).get();
    const tokens = (userSnap.data()?.fcmTokens as string[] | undefined) || [];
    if (tokens.length > 0) {
      const messaging = getAdminMessaging();
      await messaging.sendEachForMulticast({
        tokens: tokens.slice(0, 5),
        notification: {
          title: params.title,
          body: params.message,
        },
        data: {
          actionUrl: params.actionUrl,
          type: params.type,
        },
      });
    }
  } catch {
    // Non-fatal: in-app Firestore notification is primary
  }

  return docRef.id;
}

export async function notifyAdmins(
  params: Omit<SendNotificationParams, "recipientUid">
): Promise<void> {
  const db = getAdminDb();
  const adminsSnap = await db
    .collection("users")
    .where("role", "==", "admin")
    .limit(10)
    .get();

  await Promise.all(
    adminsSnap.docs.map((doc) =>
      createNotificationIfUnique({
        ...params,
        recipientUid: doc.id,
        eventKey: `${params.eventKey}:admin:${doc.id}`,
      })
    )
  );
}
