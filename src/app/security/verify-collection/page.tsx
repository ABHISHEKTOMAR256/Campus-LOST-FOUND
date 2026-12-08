"use client";

import { useState } from "react";
import { CheckCircle2, KeyRound, ShieldCheck } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";

export default function SecurityVerifyCollectionPage() {
  const { getToken } = useAuth();
  const { showToast } = useToast();

  const [otp, setOtp] = useState("");
  const [claimId, setClaimId] = useState("");
  const [verificationMethod, setVerificationMethod] = useState<"OTP" | "QR_TOKEN">(
    "OTP"
  );
  const [idProofVerified, setIdProofVerified] = useState(false);
  const [handoverNotes, setHandoverNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [lastResult, setLastResult] = useState<{
    handoverId: string;
    claimId: string;
  } | null>(null);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!idProofVerified) {
      showToast({
        type: "error",
        title: "ID Verification Required",
        message: "Confirm physical inspection of the student's University ID Card.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const token = await getToken();
      const res = await apiRequest<{
        ok: boolean;
        handoverId: string;
        claimId: string;
      }>("/api/security/verify-collection", token, {
        method: "POST",
        body: JSON.stringify({
          claimId: claimId.trim() || undefined,
          otp: otp.trim(),
          verificationMethod,
          idProofVerified,
          handoverNotes,
        }),
      });

      setLastResult(res);
      setOtp("");
      setClaimId("");
      setHandoverNotes("");
      setIdProofVerified(false);

      showToast({
        type: "success",
        title: "Item Handover Completed",
        message: `Handover #${res.handoverId.slice(0, 8)} recorded atomically & case closed.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Verification Failed",
        message:
          err instanceof Error ? err.message : "Invalid or already-used token.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <UmsShell
      title="Verify Collection OTP & Complete Handover"
      breadcrumbs={[
        { label: "Security Dashboard", href: "/security/dashboard" },
        { label: "Verify Collection" },
      ]}
      allowedRoles={["security", "admin"]}
    >
      <div className="max-w-xl bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="px-6 py-4 bg-[#F5F6F8] border-b border-slate-200 flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-[#F58220]" />
          <div>
            <h2 className="text-sm font-bold text-[#212121]">
              Single-Use Collection Token Validation
            </h2>
            <p className="text-xs text-slate-500">
              Atomic transaction marks item returned, burns OTP, and closes complaint.
            </p>
          </div>
        </div>

        <form onSubmit={handleVerify} className="p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold text-[#212121] mb-1">
              Collection OTP or QR JSON Payload *
            </label>
            <input
              type="text"
              required
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              placeholder="e.g. 482913-A1B2 or paste QR payload JSON"
              className="w-full px-3 py-2.5 rounded-md border border-slate-300 font-mono text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block font-semibold text-[#212121] mb-1">
                Claim ID (Optional if OTP unique / QR pasted)
              </label>
              <input
                type="text"
                value={claimId}
                onChange={(e) => setClaimId(e.target.value)}
                placeholder="Claim document ID"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block font-semibold text-[#212121] mb-1">
                Verification Method
              </label>
              <select
                value={verificationMethod}
                onChange={(e) =>
                  setVerificationMethod(e.target.value as "OTP" | "QR_TOKEN")
                }
                className="w-full px-3 py-2 rounded-md border border-slate-300 bg-white text-xs"
              >
                <option value="OTP">Single-Use OTP</option>
                <option value="QR_TOKEN">QR Token Payload</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-[#212121] mb-1">
              Handover Remarks (Optional)
            </label>
            <input
              type="text"
              value={handoverNotes}
              onChange={(e) => setHandoverNotes(e.target.value)}
              placeholder="e.g. Verified student ID card #12304512"
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-xs"
            />
          </div>

          <label className="flex items-start gap-2.5 p-3 rounded-lg bg-orange-50/70 border border-orange-200 cursor-pointer">
            <input
              type="checkbox"
              checked={idProofVerified}
              onChange={(e) => setIdProofVerified(e.target.checked)}
              className="mt-0.5 accent-[#F58220] h-4 w-4"
            />
            <span className="text-slate-700 leading-relaxed">
              <strong className="text-[#212121] inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-[#F58220]" />
                Physical ID Verified:
              </strong>{" "}
              I have physically verified the claimant&apos;s LPU University ID Card
              and matched their name/registration number.
            </span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-md bg-emerald-600 text-white text-sm font-semibold hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
          >
            <CheckCircle2 className="h-4 w-4" />
            {submitting
              ? "Validating Token..."
              : "Verify Token & Mark Item Returned"}
          </button>
        </form>

        {lastResult && (
          <div className="mx-6 mb-6 p-4 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
            <strong>Handover Recorded!</strong> Record ID:{" "}
            <span className="font-mono">{lastResult.handoverId}</span> • Claim{" "}
            <span className="font-mono">{lastResult.claimId}</span> is now
            completed.
          </div>
        )}
      </div>
    </UmsShell>
  );
}
