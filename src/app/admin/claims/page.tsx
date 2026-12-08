"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Sparkles, XCircle } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { CollectionPoint, FoundItem, OwnershipClaim } from "@/types/domain";

interface ClaimWithItem extends OwnershipClaim {
  foundItem?: FoundItem | null;
}

export default function AdminClaimsPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [claims, setClaims] = useState<ClaimWithItem[]>([]);
  const [collectionPoints, setCollectionPoints] = useState<CollectionPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPoint, setSelectedPoint] = useState<Record<string, string>>({});
  const [reasonMap, setReasonMap] = useState<Record<string, string>>({});

  const loadData = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const [cRes, cpRes] = await Promise.all([
        apiRequest<{ claims: ClaimWithItem[] }>("/api/claims", token),
        apiRequest<{ collectionPoints: CollectionPoint[] }>(
          "/api/collection-points",
          token
        ),
      ]);
      setClaims(cRes.claims || []);
      setCollectionPoints(
        (cpRes.collectionPoints || []).filter((c) => c.isActive)
      );
    } finally {
      setLoading(false);
    }
  }, [profile, getToken]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const submitReview = async (
    claimId: string,
    decision: "APPROVE" | "REJECT" | "REQUEST_EVIDENCE"
  ) => {
    const reason =
      reasonMap[claimId]?.trim() ||
      (decision === "APPROVE"
        ? "Ownership verified against private evidence."
        : decision === "REJECT"
        ? "Evidence insufficient or inconsistent with item."
        : "Please submit receipt, serial number, or clearer identifying marks.");

    try {
      const token = await getToken();
      await apiRequest(`/api/claims/${claimId}/review`, token, {
        method: "PATCH",
        body: JSON.stringify({
          decision,
          reason,
          collectionPointId:
            decision === "APPROVE"
              ? selectedPoint[claimId] || collectionPoints[0]?.id
              : undefined,
        }),
      });
      showToast({
        type: "success",
        title: "Claim Updated",
        message: `Claim marked as ${decision}.`,
      });
      await loadData();
    } catch (err) {
      showToast({
        type: "error",
        title: "Review Failed",
        message: err instanceof Error ? err.message : "Could not process review.",
      });
    }
  };

  return (
    <UmsShell
      title="Ownership Claims Verification"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "Ownership Claims" },
      ]}
      allowedRoles={["admin"]}
    >
      {loading ? (
        <SkeletonBlock className="h-80 w-full rounded-lg" />
      ) : claims.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          No ownership claims submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((c) => (
            <div
              key={c.id}
              className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-[#212121]">
                    {c.foundItem?.itemName || c.foundItemId} — Claimant:{" "}
                    {c.claimantName} ({c.claimantRegNo || "N/A"})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Claim ID: {c.id} • Submitted{" "}
                    {new Date(c.createdAt).toLocaleString()}
                  </p>
                </div>
                <StatusBadge status={c.status} />
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div className="bg-[#F5F6F8] border border-slate-200 rounded-lg p-3.5 space-y-1.5">
                  <p className="font-bold text-[#212121]">
                    Private Claimant Evidence
                  </p>
                  <p>
                    <strong>Explanation:</strong> {c.evidence.explanation}
                  </p>
                  {c.evidence.serialNumber && (
                    <p>
                      <strong>Serial / ID:</strong> {c.evidence.serialNumber}
                    </p>
                  )}
                  {c.evidence.uniqueMarks && (
                    <p>
                      <strong>Unique Marks:</strong> {c.evidence.uniqueMarks}
                    </p>
                  )}
                  {c.evidence.hiddenCharacteristics && (
                    <p>
                      <strong>Hidden Traits:</strong>{" "}
                      {c.evidence.hiddenCharacteristics}
                    </p>
                  )}
                  {c.evidence.accessories && (
                    <p>
                      <strong>Accessories:</strong> {c.evidence.accessories}
                    </p>
                  )}
                  {(c.evidence.receiptUrl ||
                    (c.evidence.olderPhotoUrls &&
                      c.evidence.olderPhotoUrls.length > 0)) && (
                    <div className="pt-2 flex flex-wrap gap-2">
                      {c.evidence.receiptUrl && (
                        <a
                          href={c.evidence.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#F58220] underline font-semibold"
                        >
                          View Uploaded Receipt
                        </a>
                      )}
                      {c.evidence.olderPhotoUrls?.map((url, idx) => (
                        <a
                          key={idx}
                          href={url}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[#F58220] underline font-semibold"
                        >
                          Older Photo #{idx + 1}
                        </a>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-orange-50/50 border border-orange-200 rounded-lg p-3.5 space-y-1.5">
                  <p className="font-bold text-[#C85A00] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    Gemini Advisory Evidence Check
                  </p>
                  {c.aiEvidenceAssist ? (
                    <>
                      <p>
                        <strong>Consistency Score:</strong>{" "}
                        {c.aiEvidenceAssist.consistencyScore}/100
                      </p>
                      <p>{c.aiEvidenceAssist.summary}</p>
                      <ul className="list-disc list-inside text-slate-600">
                        {c.aiEvidenceAssist.keyChecks.map((k, i) => (
                          <li key={i}>{k}</li>
                        ))}
                      </ul>
                    </>
                  ) : (
                    <p className="text-slate-500">
                      Advisory AI check not available; review evidence manually.
                    </p>
                  )}
                </div>
              </div>

              {(c.status === "PENDING" ||
                c.status === "ADDITIONAL_EVIDENCE_REQUIRED") && (
                <div className="grid sm:grid-cols-12 gap-2.5 pt-2 border-t border-slate-100">
                  <select
                    value={selectedPoint[c.id] || collectionPoints[0]?.id || ""}
                    onChange={(e) =>
                      setSelectedPoint((prev) => ({
                        ...prev,
                        [c.id]: e.target.value,
                      }))
                    }
                    className="sm:col-span-4 px-3 py-2 rounded border border-slate-300 bg-white text-xs"
                  >
                    {collectionPoints.map((cp) => (
                      <option key={cp.id} value={cp.id}>
                        {cp.name}
                      </option>
                    ))}
                  </select>

                  <input
                    type="text"
                    value={reasonMap[c.id] || ""}
                    onChange={(e) =>
                      setReasonMap((prev) => ({ ...prev, [c.id]: e.target.value }))
                    }
                    placeholder="Admin verification note or rejection reason..."
                    className="sm:col-span-4 px-3 py-2 rounded border border-slate-300 text-xs"
                  />

                  <div className="sm:col-span-4 flex flex-wrap gap-1.5 justify-end">
                    <button
                      type="button"
                      onClick={() => submitReview(c.id, "APPROVE")}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => submitReview(c.id, "REQUEST_EVIDENCE")}
                      className="px-3 py-2 rounded bg-amber-500 text-white text-xs font-semibold hover:bg-amber-600 cursor-pointer"
                    >
                      Request Proof
                    </button>
                    <button
                      type="button"
                      onClick={() => submitReview(c.id, "REJECT")}
                      className="inline-flex items-center gap-1 px-3 py-2 rounded bg-red-600 text-white text-xs font-semibold hover:bg-red-700 cursor-pointer"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </UmsShell>
  );
}
