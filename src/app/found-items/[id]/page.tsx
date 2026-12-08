"use client";

import { Suspense, use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { ShieldCheck, Send } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  ImageDropzone,
  type SelectedFileItem,
} from "@/components/ui/ImageDropzone";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import { uploadCampusFile } from "@/lib/firebase/storage-upload";
import type { FoundItem, LostReport } from "@/types/domain";

function FoundItemDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const router = useRouter();
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [item, setItem] = useState<FoundItem | null>(null);
  const [myReports, setMyReports] = useState<LostReport[]>([]);
  const [loading, setLoading] = useState(true);

  const [lostReportId, setLostReportId] = useState("");
  const [serialNumber, setSerialNumber] = useState("");
  const [uniqueMarks, setUniqueMarks] = useState("");
  const [accessories, setAccessories] = useState("");
  const [hiddenCharacteristics, setHiddenCharacteristics] = useState("");
  const [explanation, setExplanation] = useState("");
  const [evidenceFiles, setEvidenceFiles] = useState<SelectedFileItem[]>([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const [fRes, rRes] = await Promise.all([
          apiRequest<{ item: FoundItem }>(`/api/found-items/${id}`, token),
          apiRequest<{ reports: LostReport[] }>("/api/lost-reports", token),
        ]);
        setItem(fRes.item);
        setMyReports(rRes.reports || []);
      } catch (err) {
        showToast({
          type: "error",
          title: "Error",
          message: err instanceof Error ? err.message : "Item not found.",
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [id, profile, getToken, showToast]);

  const handleClaimSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !item) return;
    setSubmitting(true);

    try {
      let receiptUrl = "";
      const olderPhotoUrls: string[] = [];

      for (const f of evidenceFiles) {
        const url = await uploadCampusFile(
          f.file,
          "ownership-evidence",
          profile.uid
        );
        if (f.file.type === "application/pdf" && !receiptUrl) {
          receiptUrl = url;
        } else {
          olderPhotoUrls.push(url);
        }
      }

      const token = await getToken();
      await apiRequest("/api/claims", token, {
        method: "POST",
        body: JSON.stringify({
          foundItemId: item.id,
          lostReportId: lostReportId || undefined,
          evidence: {
            serialNumber,
            uniqueMarks,
            accessories,
            hiddenCharacteristics,
            explanation,
            receiptUrl,
            olderPhotoUrls,
          },
        }),
      });

      showToast({
        type: "success",
        title: "Ownership Claim Submitted",
        message:
          "Your private evidence has been sent to the human administrator for review.",
      });
      router.push("/my-claims");
    } catch (err) {
      showToast({
        type: "error",
        title: "Claim Failed",
        message:
          err instanceof Error ? err.message : "Could not submit claim.",
      });
      setSubmitting(false);
    }
  };

  return (
    <UmsShell
      title={item ? item.itemName : "Found Item Details"}
      breadcrumbs={[
        { label: "Found Items", href: "/found-items" },
        { label: item ? item.itemName : "Details" },
      ]}
    >
      {loading ? (
        <SkeletonBlock className="h-96 w-full rounded-lg" />
      ) : !item ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
          Found item not found.
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Item Details */}
          <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden shadow-2xs self-start">
            <div className="h-64 bg-slate-100">
              {item.photoUrls[0] && (
                <img
                  src={item.photoUrls[0]}
                  alt={item.itemName}
                  className="h-full w-full object-cover"
                />
              )}
            </div>
            <div className="p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#F58220]">
                  {item.category}
                </span>
                <StatusBadge status={item.status} />
              </div>
              <h2 className="text-lg font-bold text-[#212121]">
                {item.itemName}
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                {item.description}
              </p>

              <dl className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-xs">
                <div>
                  <dt className="text-slate-400">Brand</dt>
                  <dd className="font-medium text-[#212121]">{item.brand}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Colour</dt>
                  <dd className="font-medium text-[#212121]">{item.colour}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Condition</dt>
                  <dd className="font-medium text-[#212121]">{item.condition}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Found Date</dt>
                  <dd className="font-medium text-[#212121]">
                    {new Date(item.foundDateTime).toLocaleDateString()}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Found Location</dt>
                  <dd className="font-medium text-[#212121]">
                    {item.academicBlock} — {item.foundLocation}
                  </dd>
                </div>
              </dl>
            </div>
          </div>

          {/* Ownership Claim Form */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
            <div className="px-6 py-4 bg-[#F5F6F8] border-b border-slate-200 flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-[#F58220]" />
              <div>
                <h3 className="text-sm font-bold text-[#212121]">
                  Submit Private Ownership Verification Claim
                </h3>
                <p className="text-xs text-slate-500">
                  Evidence is stored privately and visible only to authorized administrators.
                </p>
              </div>
            </div>

            {["Claim Approved", "Ready for Collection", "Successfully Returned"].includes(
              item.status
            ) ? (
              <div className="p-6 text-sm text-slate-600">
                This item is no longer open for new claims (current status:{" "}
                <strong>{item.status}</strong>).
              </div>
            ) : (
              <form onSubmit={handleClaimSubmit} className="p-6 space-y-4">
                {myReports.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-[#212121] mb-1">
                      Link to My Lost Complaint (Optional)
                    </label>
                    <select
                      value={lostReportId}
                      onChange={(e) => setLostReportId(e.target.value)}
                      className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#F58220]"
                    >
                      <option value="">-- Direct Claim without Complaint --</option>
                      {myReports.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.complaintId} — {r.itemName} ({r.status})
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="grid sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#212121] mb-1">
                      Serial Number / IMEI / Card Last 4 Digits
                    </label>
                    <input
                      type="text"
                      value={serialNumber}
                      onChange={(e) => setSerialNumber(e.target.value)}
                      placeholder="If applicable"
                      className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#212121] mb-1">
                      Associated Accessories
                    </label>
                    <input
                      type="text"
                      value={accessories}
                      onChange={(e) => setAccessories(e.target.value)}
                      placeholder="e.g. Black silicone strap, keyring"
                      className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#212121] mb-1">
                    Hidden Physical Characteristics / Contents Inside
                  </label>
                  <input
                    type="text"
                    value={hiddenCharacteristics}
                    onChange={(e) => setHiddenCharacteristics(e.target.value)}
                    placeholder="Describe things not visible in the public listing photo..."
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#212121] mb-1">
                    Unique Identification Marks
                  </label>
                  <input
                    type="text"
                    value={uniqueMarks}
                    onChange={(e) => setUniqueMarks(e.target.value)}
                    placeholder="Scratches, stickers, engravings..."
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#212121] mb-1">
                    Detailed Ownership Explanation * (min 15 chars)
                  </label>
                  <textarea
                    rows={3}
                    required
                    minLength={15}
                    value={explanation}
                    onChange={(e) => setExplanation(e.target.value)}
                    placeholder="Explain when/where you lost it and why this specific item belongs to you..."
                    className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
                  />
                </div>

                <ImageDropzone
                  folder="ownership-evidence"
                  files={evidenceFiles}
                  onChange={setEvidenceFiles}
                  maxFiles={3}
                  allowCamera={false}
                  label="Upload Purchase Receipt (PDF) or Older Photos (Optional)"
                  helperText="Images (JPG/PNG/WebP) or PDF invoice up to 8 MB. Kept strictly private."
                  onError={(msg) =>
                    showToast({ type: "error", title: "Upload Error", message: msg })
                  }
                />

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-md bg-[#F58220] text-white text-sm font-semibold hover:bg-[#D96B0F] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="h-4 w-4" />
                  {submitting
                    ? "Submitting Evidence..."
                    : "Submit Ownership Claim for Verification"}
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </UmsShell>
  );
}

export default function FoundItemDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<SkeletonBlock className="h-96 w-full rounded-lg m-6" />}>
      <FoundItemDetailContent params={params} />
    </Suspense>
  );
}
