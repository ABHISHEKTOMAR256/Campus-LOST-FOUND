"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, KeyRound, MapPin, Upload } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { FoundItem, OwnershipClaim } from "@/types/domain";

interface ClaimWithItem extends OwnershipClaim {
  foundItem?: FoundItem | null;
}

export default function MyClaimsPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [claims, setClaims] = useState<ClaimWithItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [tokensByClaim, setTokensByClaim] = useState<
    Record<string, { otp: string; qrPayload: string; collectionPointName: string }>
  >({});
  const [extraExplanation, setExtraExplanation] = useState("");
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);

  const loadClaims = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiRequest<{ claims: ClaimWithItem[] }>("/api/claims", token);
      setClaims(res.claims || []);
    } finally {
      setLoading(false);
    }
  }, [profile, getToken]);

  useEffect(() => {
    void loadClaims();
  }, [loadClaims]);

  const revealToken = async (claimId: string) => {
    try {
      const token = await getToken();
      const res = await apiRequest<{
        otp: string;
        qrPayload: string;
        collectionPointName: string;
      }>(`/api/claims/${claimId}/token`, token);
      setTokensByClaim((prev) => ({ ...prev, [claimId]: res }));
    } catch (err) {
      showToast({
        type: "error",
        title: "Cannot Load Token",
        message: err instanceof Error ? err.message : "Error retrieving OTP.",
      });
    }
  };

  const submitAdditionalEvidence = async (claimId: string) => {
    if (extraExplanation.trim().length < 10) {
      showToast({
        type: "error",
        title: "Explanation Too Short",
        message: "Provide at least 10 characters of additional ownership details.",
      });
      return;
    }
    try {
      const token = await getToken();
      await apiRequest(`/api/claims/${claimId}/evidence`, token, {
        method: "PATCH",
        body: JSON.stringify({ explanation: extraExplanation }),
      });
      showToast({
        type: "success",
        title: "Additional Proof Sent",
        message: "Your claim has been re-queued for administrator review.",
      });
      setEditingClaimId(null);
      setExtraExplanation("");
      await loadClaims();
    } catch (err) {
      showToast({
        type: "error",
        title: "Submission Failed",
        message: err instanceof Error ? err.message : "Failed to update evidence.",
      });
    }
  };

  const confirmCollection = async (claimId: string) => {
    try {
      const token = await getToken();
      await apiRequest(`/api/claims/${claimId}/confirm-collection`, token, {
        method: "POST",
      });
      showToast({
        type: "success",
        title: "Collection Confirmed",
        message: "Thank you! Your complaint has been marked closed.",
      });
      await loadClaims();
    } catch (err) {
      showToast({
        type: "error",
        title: "Confirmation Failed",
        message: err instanceof Error ? err.message : "Failed to confirm.",
      });
    }
  };

  return (
    <UmsShell
      title="My Ownership Claims & Collection Tokens"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "My Claims" },
      ]}
    >
      {loading ? (
        <SkeletonBlock className="h-64 w-full rounded-lg" />
      ) : claims.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
          You have not submitted any ownership claims yet.
        </div>
      ) : (
        <div className="space-y-4">
          {claims.map((c) => {
            const tokenInfo = tokensByClaim[c.id];
            return (
              <div
                key={c.id}
                className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-3"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                  <div>
                    <p className="text-sm font-bold text-[#212121]">
                      {c.foundItem?.itemName || `Found Item #${c.foundItemId}`}
                    </p>
                    <p className="text-xs text-slate-500">
                      Submitted {new Date(c.createdAt).toLocaleString()}
                    </p>
                  </div>
                  <StatusBadge status={c.status} />
                </div>

                <p className="text-xs text-slate-700">
                  <strong>Your Explanation:</strong> {c.evidence.explanation}
                </p>

                {c.adminDecisionReason && (
                  <p className="text-xs bg-slate-50 border border-slate-200 p-2.5 rounded text-slate-700">
                    <strong>Administrator Note:</strong> {c.adminDecisionReason}
                  </p>
                )}

                {c.status === "APPROVED" && (
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs font-bold text-emerald-800 inline-flex items-center gap-1.5">
                        <MapPin className="h-4 w-4" />
                        Collection Point: {c.assignedCollectionPointName}
                      </p>
                      {!tokenInfo && (
                        <button
                          type="button"
                          onClick={() => revealToken(c.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 cursor-pointer"
                        >
                          <KeyRound className="h-3.5 w-3.5" />
                          Show Single-Use Collection OTP
                        </button>
                      )}
                    </div>
                    <p className="text-[11px] text-emerald-900">
                      Present this single-use OTP / QR token and your University ID card at the assigned desk.
                    </p>
                    {tokenInfo && (
                      <div className="bg-white border border-emerald-300 rounded p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                        <div>
                          <p className="text-[11px] text-slate-500 uppercase">
                            Single-Use Collection OTP
                          </p>
                          <p className="text-xl font-mono font-bold tracking-wider text-[#212121]">
                            {tokenInfo.otp}
                          </p>
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 break-all max-w-xs">
                          QR Payload: {tokenInfo.qrPayload}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {c.status === "ADDITIONAL_EVIDENCE_REQUIRED" && (
                  <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 space-y-2.5">
                    {editingClaimId === c.id ? (
                      <div className="space-y-2">
                        <textarea
                          rows={2}
                          value={extraExplanation}
                          onChange={(e) => setExtraExplanation(e.target.value)}
                          placeholder="Provide additional serial numbers, receipts, or hidden details..."
                          className="w-full px-3 py-2 rounded border border-amber-300 bg-white text-xs"
                        />
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => submitAdditionalEvidence(c.id)}
                            className="px-3 py-1.5 rounded bg-[#F58220] text-white text-xs font-semibold cursor-pointer"
                          >
                            Submit Additional Proof
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingClaimId(null)}
                            className="px-3 py-1.5 rounded border border-slate-300 bg-white text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setEditingClaimId(c.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 cursor-pointer"
                      >
                        <Upload className="h-3.5 w-3.5" />
                        Provide Additional Evidence
                      </button>
                    )}
                  </div>
                )}

                {c.status === "COMPLETED" && (
                  <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg p-3">
                    <span className="text-xs text-green-800 font-medium">
                      Security staff confirmed item handover.
                    </span>
                    <button
                      type="button"
                      onClick={() => confirmCollection(c.id)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-green-700 text-white text-xs font-semibold hover:bg-green-800 cursor-pointer"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Confirm Item Received
                    </button>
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
