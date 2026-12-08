"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Inbox } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { CollectionPoint, FoundItem } from "@/types/domain";

export default function SecurityReceiveItemPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [items, setItems] = useState<FoundItem[]>([]);
  const [points, setPoints] = useState<CollectionPoint[]>([]);
  const [selectedPoint, setSelectedPoint] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const [fRes, cpRes] = await Promise.all([
        apiRequest<{ items: FoundItem[] }>("/api/found-items", token),
        apiRequest<{ collectionPoints: CollectionPoint[] }>(
          "/api/collection-points",
          token
        ),
      ]);
      setItems((fRes.items || []).filter((i) => !i.depositConfirmed));
      setPoints((cpRes.collectionPoints || []).filter((c) => c.isActive));
    } finally {
      setLoading(false);
    }
  }, [profile, getToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const confirmReceipt = async (foundItemId: string) => {
    const collectionPointId = selectedPoint[foundItemId] || points[0]?.id;
    if (!collectionPointId) {
      showToast({
        type: "error",
        title: "Missing Collection Point",
        message: "Select a collection point first.",
      });
      return;
    }

    try {
      const token = await getToken();
      await apiRequest("/api/security/receive-item", token, {
        method: "POST",
        body: JSON.stringify({
          foundItemId,
          collectionPointId,
        }),
      });
      showToast({
        type: "success",
        title: "Physical Deposit Confirmed",
        message: "Found item logged as received at desk.",
      });
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Receipt Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    }
  };

  return (
    <UmsShell
      title="Confirm Physical Item Deposit"
      breadcrumbs={[
        { label: "Security Dashboard", href: "/security/dashboard" },
        { label: "Receive Item" },
      ]}
      allowedRoles={["security", "admin"]}
    >
      {loading ? (
        <SkeletonBlock className="h-72 w-full rounded-lg" />
      ) : items.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          All reported found items have confirmed physical deposit.
        </div>
      ) : (
        <div className="space-y-4">
          {items.map((item) => (
            <div
              key={item.id}
              className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-center gap-3">
                {item.photoUrls[0] && (
                  <img
                    src={item.photoUrls[0]}
                    alt={item.itemName}
                    className="h-16 w-16 rounded object-cover border border-slate-200"
                  />
                )}
                <div className="text-xs space-y-0.5">
                  <p className="text-sm font-bold text-[#212121]">
                    {item.itemName} ({item.colour})
                  </p>
                  <p className="text-slate-600">
                    Intended Desk: {item.intendedDepositLocation}
                  </p>
                  <p className="text-slate-500">
                    Found at {item.academicBlock} — {item.foundLocation}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={selectedPoint[item.id] || points[0]?.id || ""}
                  onChange={(e) =>
                    setSelectedPoint((prev) => ({
                      ...prev,
                      [item.id]: e.target.value,
                    }))
                  }
                  className="px-3 py-2 rounded border border-slate-300 text-xs bg-white"
                >
                  {points.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => confirmReceipt(item.id)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F] cursor-pointer"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  Confirm Receipt
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </UmsShell>
  );
}
