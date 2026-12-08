"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { FoundItem } from "@/types/domain";

export default function AdminFoundItemsPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();
  const [items, setItems] = useState<FoundItem[]>([]);
  const [loading, setLoading] = useState(true);

  const loadItems = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiRequest<{ items: FoundItem[] }>("/api/found-items", token);
      setItems(res.items || []);
    } finally {
      setLoading(false);
    }
  }, [profile, getToken]);

  useEffect(() => {
    void loadItems();
  }, [loadItems]);

  const runRecheck = async (id: string) => {
    try {
      const token = await getToken();
      await apiRequest("/api/ai-matches/recheck", token, {
        method: "POST",
        body: JSON.stringify({ type: "found", id }),
      });
      showToast({
        type: "success",
        title: "AI Recheck Complete",
        message: "Checked found item against all active lost complaints.",
      });
      await loadItems();
    } catch (err) {
      showToast({
        type: "error",
        title: "Recheck Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    }
  };

  const archiveItem = async (id: string) => {
    try {
      const token = await getToken();
      await apiRequest(`/api/found-items/${id}`, token, {
        method: "PATCH",
        body: JSON.stringify({ status: "Archived" }),
      });
      showToast({ type: "info", title: "Item Archived" });
      await loadItems();
    } catch (err) {
      showToast({
        type: "error",
        title: "Archive Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    }
  };

  return (
    <UmsShell
      title="Found Item Inventory Management"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "Found Inventory" },
      ]}
      allowedRoles={["admin"]}
    >
      {loading ? (
        <SkeletonBlock className="h-72 w-full rounded-lg" />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F6F8] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Block</th>
                <th className="py-3 px-4">Deposited</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {items.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-medium text-[#212121]">
                    {item.itemName} ({item.colour})
                  </td>
                  <td className="py-3 px-4 text-slate-600">{item.category}</td>
                  <td className="py-3 px-4 text-slate-600">{item.academicBlock}</td>
                  <td className="py-3 px-4">
                    {item.depositConfirmed ? (
                      <span className="text-emerald-700 font-semibold">Yes</span>
                    ) : (
                      <span className="text-amber-700">Pending Deposit</span>
                    )}
                  </td>
                  <td className="py-3 px-4">
                    <StatusBadge status={item.status} />
                  </td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => runRecheck(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-orange-200 bg-orange-50 text-[#C85A00] font-semibold hover:bg-orange-100 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Re-match
                    </button>
                    {item.status !== "Archived" &&
                      item.status !== "Successfully Returned" && (
                        <button
                          type="button"
                          onClick={() => archiveItem(item.id)}
                          className="px-2.5 py-1.5 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          Archive
                        </button>
                      )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </UmsShell>
  );
}
