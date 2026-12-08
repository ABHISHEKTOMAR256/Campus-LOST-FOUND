"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { UmsShell } from "@/components/layout/UmsShell";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import type { AuditLog } from "@/types/domain";

interface AnalyticsData {
  charts: {
    byCategory: Array<{ name: string; count: number }>;
    byBlock: Array<{ name: string; count: number }>;
    monthlyTrend: Array<{
      month: string;
      lost: number;
      found: number;
      returned: number;
    }>;
  };
}

export default function AdminAnalyticsPage() {
  const { profile, getToken } = useAuth();
  const [analytics, setAnalytics] = useState<AnalyticsData | null>(null);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const [aRes, lRes] = await Promise.all([
          apiRequest<AnalyticsData>("/api/admin/analytics", token),
          apiRequest<{ logs: AuditLog[] }>("/api/admin/audit-logs", token),
        ]);
        setAnalytics(aRes);
        setLogs(lRes.logs || []);
      } finally {
        setLoading(false);
      }
    })();
  }, [profile, getToken]);

  return (
    <UmsShell
      title="Campus Recovery Analytics & Audit Logs"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "Analytics" },
      ]}
      allowedRoles={["admin"]}
    >
      {loading || !analytics ? (
        <SkeletonBlock className="h-96 w-full rounded-lg" />
      ) : (
        <div className="space-y-6">
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-[#212121] mb-4">
                Lost Reports by Campus Block
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analytics.charts.byBlock}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#F58220" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-[#212121] mb-4">
                Monthly Lost, Found &amp; Recovered Trend
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={analytics.charts.monthlyTrend}>
                    <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Legend />
                    <Line type="monotone" dataKey="lost" stroke="#dc2626" strokeWidth={2} />
                    <Line type="monotone" dataKey="found" stroke="#F58220" strokeWidth={2} />
                    <Line type="monotone" dataKey="returned" stroke="#16a34a" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F5F6F8] border-b border-slate-200">
              <h3 className="text-sm font-bold text-[#212121]">
                Immutable System Audit History
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-xs font-semibold text-slate-600 bg-slate-50">
                    <th className="py-2.5 px-4">Timestamp</th>
                    <th className="py-2.5 px-4">Action</th>
                    <th className="py-2.5 px-4">Actor Role</th>
                    <th className="py-2.5 px-4">Target</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {logs.slice(0, 30).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 px-4 text-slate-500">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-4 font-mono font-semibold text-[#212121]">
                        {log.action}
                      </td>
                      <td className="py-2.5 px-4 uppercase text-[#F58220] font-semibold">
                        {log.actorRole}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600">
                        {log.targetCollection}/{log.targetId}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </UmsShell>
  );
}
