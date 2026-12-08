"use client";

import { useEffect, useState } from "react";
import { UmsShell } from "@/components/layout/UmsShell";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import type { HandoverRecord } from "@/types/domain";

export default function SecurityHandoverHistoryPage() {
  const { profile, getToken } = useAuth();
  const [handovers, setHandovers] = useState<HandoverRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const res = await apiRequest<{ handovers: HandoverRecord[] }>(
          "/api/security/handovers",
          token
        );
        setHandovers(res.handovers || []);
      } finally {
        setLoading(false);
      }
    })();
  }, [profile, getToken]);

  return (
    <UmsShell
      title="Item Handover History"
      breadcrumbs={[
        { label: "Security Dashboard", href: "/security/dashboard" },
        { label: "Handover History" },
      ]}
      allowedRoles={["security", "admin"]}
    >
      {loading ? (
        <SkeletonBlock className="h-64 w-full rounded-lg" />
      ) : handovers.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          No handovers completed yet.
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F6F8] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Handed Over At</th>
                <th className="py-3 px-4">Claimant</th>
                <th className="py-3 px-4">Collection Point</th>
                <th className="py-3 px-4">Verified By</th>
                <th className="py-3 px-4">Method</th>
                <th className="py-3 px-4">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {handovers.map((h) => (
                <tr key={h.id}>
                  <td className="py-3 px-4 text-slate-500">
                    {new Date(h.handedOverAt).toLocaleString()}
                  </td>
                  <td className="py-3 px-4 font-medium text-[#212121]">
                    {h.claimantName || h.claimantUid}
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    {h.collectionPointName}
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    {h.securityStaffName}
                  </td>
                  <td className="py-3 px-4 font-mono text-[#F58220] font-semibold">
                    {h.verificationMethod}
                  </td>
                  <td className="py-3 px-4 text-slate-500">
                    {h.handoverNotes || "-"}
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
