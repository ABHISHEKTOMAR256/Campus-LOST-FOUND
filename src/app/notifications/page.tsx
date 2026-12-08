"use client";

import Link from "next/link";
import { useState } from "react";
import { BellRing, Check, CheckCheck } from "lucide-react";
import { getToken as getFcmToken } from "firebase/messaging";
import { UmsShell } from "@/components/layout/UmsShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import { getFirebaseMessagingClient } from "@/lib/firebase/client";

export default function NotificationsPage() {
  const { notifications, getToken } = useAuth();
  const { showToast } = useToast();
  const [enablingPush, setEnablingPush] = useState(false);

  const markRead = async (id: string) => {
    try {
      const token = await getToken();
      await apiRequest("/api/notifications", token, {
        method: "PATCH",
        body: JSON.stringify({ action: "MARK_READ", notificationId: id }),
      });
    } catch {
      // ignore
    }
  };

  const markAllRead = async () => {
    try {
      const token = await getToken();
      await apiRequest("/api/notifications", token, {
        method: "PATCH",
        body: JSON.stringify({ action: "MARK_ALL_READ" }),
      });
      showToast({ type: "success", title: "All notifications marked read" });
    } catch {
      // ignore
    }
  };

  const enableWebPush = async () => {
    setEnablingPush(true);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        showToast({
          type: "warning",
          title: "Push Permission Declined",
          message: "In-app notifications remain active in real time.",
        });
        return;
      }
      const messaging = await getFirebaseMessagingClient();
      const vapidKey = process.env.NEXT_PUBLIC_FIREBASE_VAPID_KEY;
      if (!messaging || !vapidKey) {
        showToast({
          type: "info",
          title: "VAPID Key Not Set",
          message: "Real-time Firestore in-app notifications are active.",
        });
        return;
      }
      const fcmToken = await getFcmToken(messaging, { vapidKey });
      if (fcmToken) {
        const authToken = await getToken();
        await apiRequest("/api/notifications", authToken, {
          method: "PATCH",
          body: JSON.stringify({ action: "REGISTER_FCM_TOKEN", fcmToken }),
        });
        showToast({
          type: "success",
          title: "Push Notifications Enabled",
          message: "You will receive browser alerts for AI matches and approvals.",
        });
      }
    } catch (err) {
      showToast({
        type: "error",
        title: "Push Setup Failed",
        message: err instanceof Error ? err.message : "Could not enable FCM.",
      });
    } finally {
      setEnablingPush(false);
    }
  };

  return (
    <UmsShell
      title="Notifications & Alerts"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Notifications" },
      ]}
    >
      <div className="max-w-4xl space-y-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            disabled={enablingPush}
            onClick={enableWebPush}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#F58220] text-[#C85A00] bg-orange-50 text-xs font-semibold hover:bg-orange-100 cursor-pointer"
          >
            <BellRing className="h-4 w-4" />
            {enablingPush ? "Enabling..." : "Enable Browser Push Alerts (FCM)"}
          </button>

          <button
            type="button"
            onClick={markAllRead}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <CheckCheck className="h-4 w-4" />
            Mark All Read
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg divide-y divide-slate-100 shadow-2xs">
          {notifications.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">
              No notifications yet.
            </p>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  n.read ? "bg-white" : "bg-orange-50/40"
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!n.read && (
                      <span className="h-2 w-2 rounded-full bg-[#F58220]" />
                    )}
                    <h3 className="text-sm font-bold text-[#212121]">{n.title}</h3>
                    {n.relatedComplaintId && (
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                        {n.relatedComplaintId}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600">{n.message}</p>
                  <p className="text-[11px] text-slate-400">
                    {new Date(n.createdAt).toLocaleString()}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {!n.read && (
                    <button
                      type="button"
                      onClick={() => markRead(n.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 text-xs text-slate-600 hover:bg-slate-50 cursor-pointer"
                    >
                      <Check className="h-3.5 w-3.5" />
                      Read
                    </button>
                  )}
                  <Link
                    href={n.actionUrl || "/dashboard"}
                    className="px-3 py-1.5 rounded bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
                  >
                    {n.actionLabel || "Open"}
                  </Link>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </UmsShell>
  );
}
