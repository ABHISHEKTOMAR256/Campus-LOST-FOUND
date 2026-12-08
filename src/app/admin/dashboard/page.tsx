"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import {
  CheckCircle2,
  ClipboardList,
  Clock,
  PackageCheck,
  Search,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";

interface AnalyticsResponse {
  kpis: {
    totalLost: number;
    totalFound: number;
    activeComplaints: number;
    aiMatchesDetected: number;
    pendingClaims: number;
    approvedClaims: number;
    returnedItems: number;
    awaitingCollection: number;
    recoveryRate: number;
  };
  charts: {
    byCategory: Array<{ name: string; count: number }>;
    byBlock: Array<{ name: string; count: number }>;
    monthlyTrend: Array<{ month: string; lost: number; found: number; returned: number }>;
    claimBreakdown: Array<{ name: string; value: number }>;
  };
}

const PIE_COLORS = ["#16a34a", "#f59e0b", "#dc2626"];

export default function AdminDashboardPage() {
  const { profile, getToken } = useAuth();
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const res = await apiRequest<AnalyticsResponse>(
          "/api/admin/analytics",
          token
        );
        setData(res);
      } finally {
        setLoading(false);
      }
    })();
  }, [profile, getToken]);

  return (
    <UmsShell
      title="Administrator Recovery Command Centre"
      breadcrumbs={[{ label: "Admin Dashboard" }]}
      allowedRoles={["admin"]}
    >
      {loading || !data ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Quick Admin Links */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
            <Link
              href="/admin/ai-matches"
              className="bg-[#F58220] text-white rounded-lg p-4 shadow-xs hover:bg-[#D96B0F] transition-colors flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold">AI Match Centre</p>
                <p className="text-xs text-orange-100 mt-0.5">
                  Side-by-side Gemini match review
                </p>
              </div>
              <Sparkles className="h-6 w-6" />
            </Link>
            <Link
              href="/admin/claims"
              className="bg-white border border-slate-200 hover:border-[#F58220] rounded-lg p-4 shadow-2xs flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-[#212121]">
                  Pending Claims ({data.kpis.pendingClaims})
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Review private proof &amp; approve
                </p>
              </div>
              <PackageCheck className="h-6 w-6 text-[#F58220]" />
            </Link>
            <Link
              href="/admin/lost-reports"
              className="bg-white border border-slate-200 hover:border-[#F58220] rounded-lg p-4 shadow-2xs flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-[#212121]">All Lost Reports</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Manage campus complaints
                </p>
              </div>
              <ClipboardList className="h-6 w-6 text-[#F58220]" />
            </Link>
            <Link
              href="/admin/found-items"
              className="bg-white border border-slate-200 hover:border-[#F58220] rounded-lg p-4 shadow-2xs flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-[#212121]">Found Inventory</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Inspect &amp; re-match items
                </p>
              </div>
              <Search className="h-6 w-6 text-[#F58220]" />
            </Link>
          </div>

          {/* 9 KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
            {[
              { label: "Total Lost Complaints", val: data.kpis.totalLost },
              { label: "Total Found Items", val: data.kpis.totalFound },
              { label: "Active Complaints", val: data.kpis.activeComplaints },
              { label: "AI Matches Detected", val: data.kpis.aiMatchesDetected },
              { label: "Pending Claims", val: data.kpis.pendingClaims },
              { label: "Approved Claims", val: data.kpis.approvedClaims },
              { label: "Returned Items", val: data.kpis.returnedItems },
              { label: "Awaiting Collection", val: data.kpis.awaitingCollection },
              { label: "Recovery Rate", val: data.kpis.recoveryRate, suffix: "%" },
            ].map((k) => (
              <div
                key={k.label}
                className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs"
              >
                <p className="text-xs text-slate-500">{k.label}</p>
                <p className="text-2xl font-bold text-[#212121] mt-1.5">
                  <AnimatedCounter value={k.val} suffix={k.suffix || ""} />
                </p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-2 gap-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-[#212121] mb-4 flex items-center gap-2">
                <TrendingUp className="h-4 w-4 text-[#F58220]" />
                Lost Items by Category
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.charts.byCategory}>
                    <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#F58220" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-[#212121] mb-4 flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#F58220]" />
                Claim Decisions Breakdown
              </h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.charts.claimBreakdown}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      outerRadius={80}
                      label
                    >
                      {data.charts.claimBreakdown.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={PIE_COLORS[idx % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs flex items-center justify-between">
            <div className="flex items-center gap-2.5 text-xs text-slate-600">
              <Clock className="h-4 w-4 text-[#F58220]" />
              View campus block heatmaps, monthly trends, and immutable audit logs in Analytics.
            </div>
            <Link
              href="/admin/analytics"
              className="px-3.5 py-2 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
            >
              Open Full Analytics
            </Link>
          </div>
        </div>
      )}
    </UmsShell>
  );
}
