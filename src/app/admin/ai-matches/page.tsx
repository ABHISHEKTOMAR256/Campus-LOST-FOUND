"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  HelpCircle,
  Sparkles,
  XCircle,
  AlertTriangle,
} from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type {
  AIMatchRecord,
  CollectionPoint,
  FoundItem,
  LostReport,
  OwnershipClaim,
} from "@/types/domain";

interface EnrichedMatch extends AIMatchRecord {
  lostReport?: LostReport | null;
  foundItem?: FoundItem | null;
}

export default function AdminAiMatchesPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [matches, setMatches] = useState<EnrichedMatch[]>([]);
  const [claims, setClaims] = useState<OwnershipClaim[]>([]);
  const [collectionPoints, setCollectionPoints] = useState<CollectionPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPointByClaim, setSelectedPointByClaim] = useState<Record<string, string>>({});
  const [reasonByClaim, setReasonByClaim] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const [mRes, cRes, cpRes] = await Promise.all([
        apiRequest<{ matches: EnrichedMatch[] }>("/api/ai-matches", token),
        apiRequest<{ claims: OwnershipClaim[] }>("/api/claims", token),
        apiRequest<{ collectionPoints: CollectionPoint[] }>(
          "/api/collection-points",
          token
        ),
      ]);
      setMatches(mRes.matches || []);
      setClaims(cRes.claims || []);
      const activeCps = (cpRes.collectionPoints || []).filter((c) => c.isActive);
      setCollectionPoints(activeCps);
    } finally {
      setLoading(false);
    }
  }, [profile, getToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleDecision = async (
    claimId: string,
    decision: "APPROVE" | "REJECT" | "REQUEST_EVIDENCE"
  ) => {
    const reason =
      reasonByClaim[claimId]?.trim() ||
      (decision === "APPROVE"
        ? "Verified matching physical traits and ownership evidence."
        : decision === "REJECT"
        ? "Submitted proof did not match item characteristics."
        : "Please provide serial number, receipt, or clearer hidden details.");

    const collectionPointId =
      selectedPointByClaim[claimId] || collectionPoints[0]?.id;

    try {
      const token = await getToken();
      await apiRequest(`/api/claims/${claimId}/review`, token, {
        method: "PATCH",
        body: JSON.stringify({
          decision,
          reason,
          collectionPointId: decision === "APPROVE" ? collectionPointId : undefined,
        }),
      });
      showToast({
        type: "success",
        title: `Claim ${decision.replace("_", " ")}`,
        message: "Student notified and audit log recorded.",
      });
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Action Failed",
        message: err instanceof Error ? err.message : "Could not update claim.",
      });
    }
  };

  return (
    <UmsShell
      title="AI Match Centre"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "AI Match Centre" },
      ]}
      allowedRoles={["admin"]}
    >
      {loading ? (
        <SkeletonBlock className="h-96 w-full rounded-lg" />
      ) : matches.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          No AI matches recorded yet.
        </div>
      ) : (
        <div className="space-y-6">
          {matches.map((m) => {
            const linkedClaim = claims.find(
              (c) =>
                c.foundItemId === m.foundItemId &&
                (c.lostReportId === m.lostReportId || c.aiMatchId === m.id)
            );

            return (
              <div
                key={m.id}
                className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden"
              >
                <div className="px-5 py-3.5 bg-[#F5F6F8] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#F58220]" />
                    <span className="text-sm font-bold text-[#212121]">
                      {m.lostComplaintId} ↔ Found #{m.foundItemId.slice(0, 8)}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-orange-50 text-[#C85A00] border border-orange-200">
                      Score: {m.similarityScore}/100 ({m.assessment.replace(/_/g, " ")})
                    </span>
                  </div>
                  <StatusBadge status={linkedClaim?.status || m.status} />
                </div>

                {/* Side-by-side Photographs & Metadata */}
                <div className="p-5 grid md:grid-cols-2 gap-5">
                  <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase text-[#F58220]">
                      Lost Item Report ({m.lostReport?.reporterName})
                    </p>
                    {m.lostReport?.photoUrls[0] ? (
                      <img
                        src={m.lostReport.photoUrls[0]}
                        alt="Lost Item"
                        className="h-44 w-full object-cover rounded border border-slate-100"
                      />
                    ) : (
                      <div className="h-44 w-full rounded bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                        No photograph uploaded by owner (Description-only)
                      </div>
                    )}
                    <p className="text-sm font-bold text-[#212121]">
                      {m.lostReport?.itemName}
                    </p>
                    <p className="text-xs text-slate-600">
                      <strong>Marks:</strong>{" "}
                      {m.lostReport?.uniqueIdentificationMarks}
                    </p>
                    <p className="text-xs text-slate-600">
                      {m.lostReport?.description}
                    </p>
                  </div>

                  <div className="border border-slate-200 rounded-lg p-4 space-y-2.5">
                    <p className="text-[11px] font-bold uppercase text-emerald-700">
                      Found Item Submission
                    </p>
                    {m.foundItem?.photoUrls[0] ? (
                      <img
                        src={m.foundItem.photoUrls[0]}
                        alt="Found Item"
                        className="h-44 w-full object-cover rounded border border-slate-100"
                      />
                    ) : (
                      <div className="h-44 w-full rounded bg-slate-100 flex items-center justify-center text-xs text-slate-500">
                        No photo
                      </div>
                    )}
                    <p className="text-sm font-bold text-[#212121]">
                      {m.foundItem?.itemName}
                    </p>
                    <p className="text-xs text-slate-600">
                      <strong>Location:</strong> {m.foundItem?.academicBlock} —{" "}
                      {m.foundItem?.foundLocation}
                    </p>
                    <p className="text-xs text-slate-600">
                      {m.foundItem?.description}
                    </p>
                  </div>
                </div>

                {/* AI Explanation */}
                <div className="px-5 pb-4 space-y-3">
                  <p className="text-xs bg-orange-50/50 border border-orange-200 rounded p-3 text-slate-700">
                    <strong>Gemini Explanation:</strong> {m.reason}
                  </p>

                  <div className="grid sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <p className="font-semibold text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Matching
                      </p>
                      <ul className="list-disc list-inside text-slate-600 mt-1">
                        {m.matchingFeatures.map((f, i) => (
                          <li key={i}>{f}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-red-700 flex items-center gap-1">
                        <AlertTriangle className="h-3.5 w-3.5" /> Mismatching
                      </p>
                      <ul className="list-disc list-inside text-slate-600 mt-1">
                        {m.mismatchingFeatures.length > 0 ? (
                          m.mismatchingFeatures.map((f, i) => <li key={i}>{f}</li>)
                        ) : (
                          <li>None</li>
                        )}
                      </ul>
                    </div>
                    <div>
                      <p className="font-semibold text-amber-700 flex items-center gap-1">
                        <HelpCircle className="h-3.5 w-3.5" /> Uncertain
                      </p>
                      <ul className="list-disc list-inside text-slate-600 mt-1">
                        {m.uncertainFeatures.length > 0 ? (
                          m.uncertainFeatures.map((f, i) => <li key={i}>{f}</li>)
                        ) : (
                          <li>Human review required</li>
                        )}
                      </ul>
                    </div>
                  </div>
                </div>

                {/* Linked Claim Decision Bar */}
                {linkedClaim && (
                  <div className="px-5 py-4 bg-[#F5F6F8] border-t border-slate-200 space-y-3">
                    <div className="text-xs text-slate-700">
                      <strong>Claimant:</strong> {linkedClaim.claimantName} (
                      {linkedClaim.claimantRegNo}) •{" "}
                      <strong>Private Proof:</strong>{" "}
                      {linkedClaim.evidence.explanation}
                      {linkedClaim.evidence.serialNumber
                        ? ` | Serial: ${linkedClaim.evidence.serialNumber}`
                        : ""}
                    </div>

                    {linkedClaim.status === "PENDING" ||
                    linkedClaim.status === "ADDITIONAL_EVIDENCE_REQUIRED" ? (
                      <div className="grid sm:grid-cols-12 gap-2.5 items-center">
                        <select
                          value={
                            selectedPointByClaim[linkedClaim.id] ||
                            collectionPoints[0]?.id ||
                            ""
                          }
                          onChange={(e) =>
                            setSelectedPointByClaim((prev) => ({
                              ...prev,
                              [linkedClaim.id]: e.target.value,
                            }))
                          }
                          className="sm:col-span-4 px-2.5 py-2 rounded border border-slate-300 bg-white text-xs"
                        >
                          {collectionPoints.map((cp) => (
                            <option key={cp.id} value={cp.id}>
                              {cp.name}
                            </option>
                          ))}
                        </select>

                        <input
                          type="text"
                          value={reasonByClaim[linkedClaim.id] || ""}
                          onChange={(e) =>
                            setReasonByClaim((prev) => ({
                              ...prev,
                              [linkedClaim.id]: e.target.value,
                            }))
                          }
                          placeholder="Decision note / reason..."
                          className="sm:col-span-4 px-2.5 py-2 rounded border border-slate-300 bg-white text-xs"
                        />

                        <div className="sm:col-span-4 flex flex-wrap gap-1.5 justify-end">
                          <button
                            type="button"
                            onClick={() =>
                              handleDecision(linkedClaim.id, "APPROVE")
                            }
                            className="inline-flex items-center gap-1 px-3 py-2 rounded bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDecision(linkedClaim.id, "REQUEST_EVIDENCE")
                            }
                            className="px-3 py-2 rounded bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 cursor-pointer"
                          >
                            Request Proof
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleDecision(linkedClaim.id, "REJECT")
                            }
                            className="inline-flex items-center gap-1 px-3 py-2 rounded bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            Reject
                          </button>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-600">
                        Decision recorded: <strong>{linkedClaim.status}</strong> —{" "}
                        {linkedClaim.adminDecisionReason}
                      </p>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </UmsShell>
  );
}
