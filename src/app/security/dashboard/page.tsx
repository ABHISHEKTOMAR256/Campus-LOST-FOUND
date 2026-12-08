"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { History, Inbox, KeyRound, PackageCheck } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { AnimatedCounter } from "@/components/ui/AnimatedCounter";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { DashboardSkeleton } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import type { FoundItem, HandoverRecord, OwnershipClaim } from "@/types/domain";

export default function SecurityDashboardPage() {
  const { profile, getToken } = useAuth();
  const [foundItems, setFoundItems] = useState<FoundItem[]>([]);
  const [claims, setClaims] = useState<OwnershipClaim[]>([]);
  const [handovers, setHandovers] = useState<HandoverRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const [fRes, cRes, hRes] = await Promise.all([
          apiRequest<{ items: FoundItem[] }>("/api/found-items", token),
          apiRequest<{ claims: OwnershipClaim[] }>("/api/claims", token),
          apiRequest<{ handovers: HandoverRecord[] }>("/api/security/handovers", token),
        ]);
        setFoundItems(fRes.items || []);
        setClaims(cRes.claims || []);
        setHandovers(hRes.handovers || []);
      } finally {
        setLoading(false);
      }
    })();
  }, [profile, getToken]);

  const pendingDeposits = foundItems.filter(
    (f) => !f.depositConfirmed && f.status !== "Successfully Returned"
  );
  const readyForPickup = claims.filter((c) => c.status === "APPROVED");

  return (
    <UmsShell
      title="Security Desk & Handover Dashboard"
      breadcrumbs={[{ label: "Security Dashboard" }]}
      allowedRoles={["security", "admin"]}
    >
      {loading ? (
        <DashboardSkeleton />
      ) : (
        <div className="space-y-6">
          {/* Quick Actions */}
          <div className="grid sm:grid-cols-3 gap-4">
            <Link
              href="/security/receive-item"
              className="bg-[#F58220] text-white rounded-lg p-4 shadow-xs hover:bg-[#D96B0F] flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold">Receive Deposited Item</p>
                <p className="text-xs text-orange-100 mt-0.5">
                  Log physical intake at desk
                </p>
              </div>
              <Inbox className="h-6 w-6" />
            </Link>

            <Link
              href="/security/verify-collection"
              className="bg-white border border-slate-200 hover:border-[#F58220] rounded-lg p-4 shadow-2xs flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-[#212121]">
                  Verify Collection OTP
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Validate token &amp; hand over item
                </p>
              </div>
              <KeyRound className="h-6 w-6 text-[#F58220]" />
            </Link>

            <Link
              href="/security/handover-history"
              className="bg-white border border-slate-200 hover:border-[#F58220] rounded-lg p-4 shadow-2xs flex items-center justify-between"
            >
              <div>
                <p className="text-sm font-bold text-[#212121]">
                  Handover History
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Audit returned item records
                </p>
              </div>
              <History className="h-6 w-6 text-[#F58220]" />
            </Link>
          </div>

          {/* KPIs */}
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
              <p className="text-xs text-slate-500">Awaiting Physical Deposit</p>
              <p className="text-2xl font-bold text-[#212121] mt-1">
                <AnimatedCounter value={pendingDeposits.length} />
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
              <p className="text-xs text-slate-500">Approved &amp; Ready for Pickup</p>
              <p className="text-2xl font-bold text-emerald-700 mt-1">
                <AnimatedCounter value={readyForPickup.length} />
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs">
              <p className="text-xs text-slate-500">Completed Handovers</p>
              <p className="text-2xl font-bold text-[#F58220] mt-1">
                <AnimatedCounter value={handovers.length} />
              </p>
            </div>
          </div>

          {/* Approved Collection Queue */}
          <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="px-5 py-3.5 bg-[#F5F6F8] border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#212121] flex items-center gap-2">
                <PackageCheck className="h-4 w-4 text-[#F58220]" />
                Approved Collections Awaiting Student Pickup
              </h2>
              <Link
                href="/security/verify-collection"
                className="text-xs font-semibold text-[#F58220] hover:underline"
              >
                Verify OTP →
              </Link>
            </div>
            <div className="divide-y divide-slate-100">
              {readyForPickup.length === 0 ? (
                <p className="p-6 text-xs text-slate-500 text-center">
                  No approved claims waiting for pickup right now.
                </p>
              ) : (
                readyForPickup.map((c) => (
                  <div
                    key={c.id}
                    className="p-4 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <p className="font-bold text-[#212121]">
                        Claim #{c.id.slice(0, 8)} — {c.claimantName} ({c.claimantRegNo})
                      </p>
                      <p className="text-slate-600">
                        Assigned Desk: {c.assignedCollectionPointName}
                      </p>
                    </div>
                    <StatusBadge status={c.status} />
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </UmsShell>
  );
}
