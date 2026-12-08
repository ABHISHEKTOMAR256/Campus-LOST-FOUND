"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, FilePlus2 } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import type { LostReport } from "@/types/domain";

export default function MyComplaintsPage() {
  const { profile, getToken } = useAuth();
  const [reports, setReports] = useState<LostReport[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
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
    })();
  }, [profile, getToken]);

  return (
    <UmsShell
      title="My Lost Item Complaints"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "My Complaints" },
      ]}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <p className="text-xs text-slate-600">
            Track real-time complaint status, AI matching progress, and collection instructions.
          </p>
          <Link
            href="/report-lost"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
          >
            <FilePlus2 className="h-4 w-4" />
            New Complaint
          </Link>
        </div>

        {loading ? (
          <SkeletonBlock className="h-64 w-full rounded-lg" />
        ) : reports.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
            No lost-item complaints found. Click &ldquo;New Complaint&rdquo; to submit one.
          </div>
        ) : (
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#F5F6F8] border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Complaint ID</th>
                  <th className="py-3 px-4">Item</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Last Seen Block</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Submitted</th>
                  <th className="py-3 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {reports.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50">
                    <td className="py-3 px-4 font-mono font-semibold text-[#F58220]">
                      {r.complaintId}
                    </td>
                    <td className="py-3 px-4 font-medium text-[#212121]">
                      {r.itemName} ({r.colour})
                    </td>
                    <td className="py-3 px-4 text-slate-600">{r.category}</td>
                    <td className="py-3 px-4 text-slate-600">{r.academicBlock}</td>
                    <td className="py-3 px-4">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="py-3 px-4 text-slate-500">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <Link
                        href={`/my-complaints/${r.id}`}
                        className="inline-flex items-center gap-1 text-[#F58220] font-semibold hover:underline"
                      >
                        Track
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </UmsShell>
  );
}
