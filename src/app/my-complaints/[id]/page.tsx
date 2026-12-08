"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, XCircle } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { VerticalTimeline } from "@/components/ui/VerticalTimeline";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { AIMatchRecord, FoundItem, LostReport } from "@/types/domain";

interface EnrichedMatch extends AIMatchRecord {
  foundItem?: FoundItem | null;
}

function ComplaintDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [report, setReport] = useState<LostReport | null>(null);
  const [matches, setMatches] = useState<EnrichedMatch[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelling, setCancelling] = useState(false);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const [rRes, mRes] = await Promise.all([
          apiRequest<{ report: LostReport }>(`/api/lost-reports/${id}`, token),
          apiRequest<{ matches: EnrichedMatch[] }>("/api/ai-matches", token),
        ]);
        setReport(rRes.report);
        setMatches(
          (mRes.matches || []).filter((m) => m.lostReportId === id)
        );
      } catch (err) {
        showToast({
          type: "error",
          title: "Error",
          message: err instanceof Error ? err.message : "Could not load complaint.",
        });
      } finally {
        setLoading(false);
      }
    })();
  }, [id, profile, getToken, showToast]);

  const handleCancel = async () => {
    if (!report) return;
    setCancelling(true);
    try {
      const token = await getToken();
      const res = await apiRequest<{ report: LostReport }>(
        `/api/lost-reports/${report.id}`,
        token,
        {
          method: "PATCH",
          body: JSON.stringify({
            action: "CANCEL",
            note: "Cancelled by student from tracking page.",
          }),
        }
      );
      setReport(res.report);
      showToast({
        type: "info",
        title: "Complaint Cancelled",
        message: `Report ${res.report.complaintId} has been cancelled.`,
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Cancel Failed",
        message: err instanceof Error ? err.message : "Cannot cancel report.",
      });
    } finally {
      setCancelling(false);
    }
  };

  return (
    <UmsShell
      title={report ? `Complaint ${report.complaintId}` : "Complaint Details"}
      breadcrumbs={[
        { label: "My Complaints", href: "/my-complaints" },
        { label: report ? report.complaintId : "Tracking" },
      ]}
    >
      {loading ? (
        <SkeletonBlock className="h-96 w-full rounded-lg" />
      ) : !report ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-600">
          Complaint not found.
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Complaint Metadata & Detected Matches */}
          <div className="lg:col-span-6 space-y-6">
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4">
              <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <span className="text-xs font-mono font-bold text-[#F58220]">
                    {report.complaintId}
                  </span>
                  <h2 className="text-lg font-bold text-[#212121]">
                    {report.itemName}
                  </h2>
                </div>
                <StatusBadge status={report.status} />
              </div>

              {report.photoUrls.length > 0 && (
                <div className="grid grid-cols-3 gap-2">
                  {report.photoUrls.map((url, idx) => (
                    <img
                      key={idx}
                      src={url}
                      alt={`Lost item ${idx + 1}`}
                      className="h-24 w-full object-cover rounded border border-slate-200"
                    />
                  ))}
                </div>
              )}

              <dl className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <dt className="text-slate-400">Category</dt>
                  <dd className="font-medium text-[#212121]">{report.category}</dd>
                </div>
                <div>
                  <dt className="text-slate-400">Brand / Colour</dt>
                  <dd className="font-medium text-[#212121]">
                    {report.brand} • {report.colour}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Unique Identification Marks</dt>
                  <dd className="font-medium text-[#212121]">
                    {report.uniqueIdentificationMarks}
                  </dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Description</dt>
                  <dd className="text-slate-700">{report.description}</dd>
                </div>
                <div className="col-span-2">
                  <dt className="text-slate-400">Last Seen</dt>
                  <dd className="font-medium text-[#212121]">
                    {report.academicBlock} — {report.lastSeenLocation}
                    {report.roomNumber ? ` (Room ${report.roomNumber})` : ""}
                  </dd>
                </div>
              </dl>

              {![
                "Claim Approved",
                "Ready for Collection",
                "Successfully Returned",
                "Complaint Closed",
                "Complaint Cancelled",
              ].includes(report.status) && (
                <div className="pt-2 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    disabled={cancelling}
                    onClick={handleCancel}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-red-200 text-xs font-medium text-red-700 hover:bg-red-50 cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    {cancelling ? "Cancelling..." : "Cancel Complaint"}
                  </button>
                </div>
              )}
            </div>

            {/* AI Matches for this Complaint */}
            <div className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-3">
              <h3 className="text-sm font-bold text-[#212121] flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#F58220]" />
                Gemini AI Potential Matches ({matches.length})
              </h3>
              {matches.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No matching found items detected yet. Your complaint stays active for automatic matching.
                </p>
              ) : (
                <div className="space-y-3">
                  {matches.map((m) => (
                    <div
                      key={m.id}
                      className="border border-orange-200 bg-orange-50/40 rounded-lg p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-[#C85A00]">
                          {m.assessment.replace(/_/g, " ")} ({m.similarityScore}/100)
                        </span>
                        <span className="text-[11px] text-slate-500">
                          {m.matchMode.replace(/_/g, " ")}
                        </span>
                      </div>
                      {m.foundItem && (
                        <div className="flex items-center gap-3">
                          {m.foundItem.photoUrls[0] && (
                            <img
                              src={m.foundItem.photoUrls[0]}
                              alt={m.foundItem.itemName}
                              className="h-14 w-14 rounded object-cover border border-slate-200"
                            />
                          )}
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-[#212121]">
                              {m.foundItem.itemName}
                            </p>
                            <p className="text-[11px] text-slate-600">
                              {m.foundItem.academicBlock}
                            </p>
                          </div>
                        </div>
                      )}
                      <p className="text-xs text-slate-700">{m.reason}</p>
                      <div className="pt-1">
                        <Link
                          href={`/found-items/${m.foundItemId}`}
                          className="inline-block px-3 py-1.5 rounded bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
                        >
                          Verify &amp; Submit Ownership Proof
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Vertical Tracking Timeline */}
          <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 shadow-2xs">
            <h3 className="text-sm font-bold text-[#212121] mb-4">
              Complaint Tracking Timeline
            </h3>
            <VerticalTimeline events={report.timeline || []} />
          </div>
        </div>
      )}
    </UmsShell>
  );
}

export default function ComplaintDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<SkeletonBlock className="h-96 w-full rounded-lg m-6" />}>
      <ComplaintDetailContent params={params} />
    </Suspense>
  );
}
