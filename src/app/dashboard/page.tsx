"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CheckCircle2,
  ClipboardList,
  Clock,
  FilePlus2,
  PackageCheck,
  PackagePlus,
  Search,
  Sparkles,
} from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import type { AIMatchRecord, FoundItem, LostReport, OwnershipClaim } from "@/types/domain";

export default function StudentDashboardPage() {
  const { profile, getToken, notifications } = useAuth();
  const [loading, setLoading] = useState(true);
  const [reports, setReports] = useState<LostReport[]>([]);
  const [foundItems, setFoundItems] = useState<FoundItem[]>([]);
  const [matches, setMatches] = useState<AIMatchRecord[]>([]);
  const [claims, setClaims] = useState<OwnershipClaim[]>([]);

  useEffect(() => {
    if (!profile) return;
    let active = true;

    (async () => {
      try {
        const token = await getToken();
        const [rRes, fRes, mRes, cRes] = await Promise.all([
          apiRequest<{ reports: LostReport[] }>("/api/lost-reports", token),
          apiRequest<{ items: FoundItem[] }>("/api/found-items", token),
          apiRequest<{ matches: AIMatchRecord[] }>("/api/ai-matches", token),
          apiRequest<{ claims: OwnershipClaim[] }>("/api/claims", token),
        ]);
        if (!active) return;
        setReports(rRes.reports || []);
        setFoundItems(fRes.items || []);
        setMatches(mRes.matches || []);
        setClaims(cRes.claims || []);
      } catch (err) {
        console.error("Dashboard load error:", err);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [profile, getToken]);

  const activeLostCount = reports.filter(
    (r) =>
      ![
        "Successfully Returned",
        "Complaint Closed",
        "Complaint Cancelled",
      ].includes(r.status)
  ).length;
  const aiMatchCount = matches.filter(
    (m) =>
      m.assessment === "STRONG_POTENTIAL_MATCH" ||
      m.assessment === "POSSIBLE_MATCH"
  ).length;
  const pendingClaimsCount = claims.filter(
    (c) => c.status === "PENDING" || c.status === "ADDITIONAL_EVIDENCE_REQUIRED"
  ).length;
  const recoveredCount = reports.filter(
    (r) =>
      r.status === "Successfully Returned" || r.status === "Complaint Closed"
  ).length;

  return (
    <UmsShell
      title="Dashboard"
      breadcrumbs={[{ label: "Dashboard" }]}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-5">
          {/* Compact Welcome Strip */}
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {profile?.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.name}
                  className="h-11 w-11 rounded-full object-cover border border-[#F58220]"
                />
              ) : (
                <div className="h-11 w-11 rounded-full bg-[#F58220] text-white font-bold text-sm flex items-center justify-center uppercase">
                  {profile?.name.slice(0, 2)}
                </div>
              )}
              <div>
                <h2 className="text-base font-bold text-[#212121]">
                  Welcome, {profile?.name}
                </h2>
                <p className="text-xs text-slate-500">
                  Reg. No: {profile?.registrationNumber || "—"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href="/report-lost"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
              >
                <FilePlus2 className="h-3.5 w-3.5" />
                Report Lost Item
              </Link>
              <Link
                href="/report-found"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-[#212121] text-xs font-semibold hover:border-[#F58220]"
              >
                <PackagePlus className="h-3.5 w-3.5 text-[#F58220]" />
                Report Found Item
              </Link>
              <Link
                href="/found-items"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-[#212121] text-xs font-semibold hover:border-[#F58220]"
              >
                <Search className="h-3.5 w-3.5 text-[#F58220]" />
                Search Found Items
              </Link>
              <Link
                href="/my-complaints"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-slate-300 bg-white text-[#212121] text-xs font-semibold hover:border-[#F58220]"
              >
                <ClipboardList className="h-3.5 w-3.5 text-[#F58220]" />
                Track Complaints
              </Link>
            </div>
          </div>

          {/* 5 Clean KPI Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: "Total Complaints", val: reports.length, icon: <ClipboardList className="h-4 w-4 text-slate-400" /> },
              { label: "Active Reports", val: activeLostCount, icon: <Clock className="h-4 w-4 text-amber-500" /> },
              { label: "AI Matches", val: aiMatchCount, icon: <Sparkles className="h-4 w-4 text-[#F58220]" /> },
              { label: "Pending Claims", val: pendingClaimsCount, icon: <PackageCheck className="h-4 w-4 text-blue-500" /> },
              { label: "Recovered", val: recoveredCount, icon: <CheckCircle2 className="h-4 w-4 text-emerald-600" /> },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-white border border-slate-200 rounded-lg p-4"
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{kpi.label}</span>
                  {kpi.icon}
                </div>
                <p className="text-2xl font-bold text-[#212121] mt-1.5">
                  <AnimatedCounter value={kpi.val} />
                </p>
              </div>
            ))}
          </div>

          {/* Notifications + Recent Activity */}
          <div className="grid lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#212121] flex items-center gap-1.5">
                  <Bell className="h-3.5 w-3.5 text-[#F58220]" />
                  Notifications
                </h3>
                <Link href="/notifications" className="text-xs text-[#F58220] hover:underline">
                  All
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {notifications.length === 0 ? (
                  <p className="p-5 text-xs text-slate-400 text-center">No notifications</p>
                ) : (
                  notifications.slice(0, 4).map((n) => (
                    <Link
                      key={n.id}
                      href={n.actionUrl || "/notifications"}
                      className="block px-4 py-3 hover:bg-slate-50"
                    >
                      <p className="text-xs font-semibold text-[#212121]">{n.title}</p>
                      <p className="text-xs text-slate-500 mt-0.5 line-clamp-1">{n.message}</p>
                    </Link>
                  ))
                )}
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-xs font-bold text-[#212121]">Recent Complaints</h3>
                <Link href="/my-complaints" className="text-xs text-[#F58220] hover:underline">
                  All
                </Link>
              </div>
              <div className="divide-y divide-slate-100">
                {reports.length === 0 ? (
                  <p className="p-5 text-xs text-slate-400 text-center">No complaints yet</p>
                ) : (
                  reports.slice(0, 4).map((r) => (
                    <Link
                      key={r.id}
                      href={`/my-complaints/${r.id}`}
                      className="px-4 py-3 flex items-center justify-between gap-2 hover:bg-slate-50"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#212121] truncate">
                          <span className="font-mono text-[#F58220] mr-2">{r.complaintId}</span>
                          {r.itemName}
                        </p>
                        <p className="text-[11px] text-slate-400 truncate">{r.academicBlock}</p>
                      </div>
                      <StatusBadge status={r.status} />
                    </Link>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Latest Found Items */}
          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-xs font-bold text-[#212121]">Latest Found Items</h3>
              <Link href="/found-items" className="text-xs text-[#F58220] hover:underline">
                Browse All
              </Link>
            </div>
            <div className="p-4 grid sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {foundItems.length === 0 ? (
                <p className="col-span-full text-xs text-slate-400 text-center py-4">
                  No found items yet
                </p>
              ) : (
                foundItems.slice(0, 4).map((item) => (
                  <Link
                    key={item.id}
                    href={`/found-items/${item.id}`}
                    className="border border-slate-200 rounded-lg overflow-hidden hover:border-[#F58220] bg-white"
                  >
                    <div className="h-32 bg-slate-100">
                      {item.photoUrls[0] && (
                        <img
                          src={item.photoUrls[0]}
                          alt={item.itemName}
                          className="h-full w-full object-cover"
                        />
                      )}
                    </div>
                    <div className="p-3 space-y-1">
                      <p className="text-xs font-semibold text-[#212121] truncate">
                        {item.itemName}
                      </p>
                      <p className="text-[11px] text-slate-500 truncate">
                        {item.academicBlock}
                      </p>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </UmsShell>
  );
}
