"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { LostReport } from "@/types/domain";

export default function AdminLostReportsPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();
  const [reports, setReports] = useState<LostReport[]>([]);
  const [loading, setLoading] = useState(true);

  const loadReports = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiRequest<{ reports: LostReport[] }>(
        "/api/lost-reports",
        token
      );
      setReports(res.reports || []);
    } finally {
      setLoading(false);
    }
  }, [profile, getToken]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const runRecheck = async (id: string) => {
    try {
      const token = await getToken();
      await apiRequest("/api/ai-matches/recheck", token, {
        method: "POST",
        body: JSON.stringify({ type: "lost", id }),
      });
      showToast({
        type: "success",
        title: "AI Recheck Complete",
        message: "Updated potential matches against current found inventory.",
      });
      await loadReports();
    } catch (err) {
      showToast({
        type: "error",
        title: "Recheck Failed",
        message: err instanceof Error ? err.message : "Error running AI check.",
      });
    }
  };

  return (
    <UmsShell
      title="All Lost Item Reports"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "Lost Reports" },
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
                <th className="py-3 px-4">Complaint ID</th>
                <th className="py-3 px-4">Reporter</th>
                <th className="py-3 px-4">Item</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Block</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">AI Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {reports.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-mono font-semibold text-[#F58220]">
                    {r.complaintId}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-[#212121]">{r.reporterName}</p>
                    <p className="text-[11px] text-slate-500">{r.reporterRegNo}</p>
                  </td>
                  <td className="py-3 px-4 font-medium text-[#212121]">
                    {r.itemName} ({r.colour})
                  </td>
                  <td className="py-3 px-4 text-slate-600">{r.category}</td>
                  <td className="py-3 px-4 text-slate-600">{r.academicBlock}</td>
                  <td className="py-3 px-4">
                    <StatusBadge status={r.status} />
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => runRecheck(r.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-orange-200 bg-orange-50 text-[#C85A00] text-xs font-semibold hover:bg-orange-100 cursor-pointer"
                    >
                      <RefreshCw className="h-3.5 w-3.5" />
                      Re-run AI
                    </button>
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
