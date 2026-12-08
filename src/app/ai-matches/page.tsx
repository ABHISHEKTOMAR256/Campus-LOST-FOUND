"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, CheckCircle2, HelpCircle, Sparkles } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { apiRequest } from "@/lib/api/client";
import type { AIMatchRecord, FoundItem, LostReport } from "@/types/domain";

interface EnrichedMatch extends AIMatchRecord {
  lostReport?: LostReport | null;
  foundItem?: FoundItem | null;
}

export default function AiMatchesPage() {
  const { profile, getToken } = useAuth();
  const [matches, setMatches] = useState<EnrichedMatch[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const res = await apiRequest<{ matches: EnrichedMatch[] }>(
          "/api/ai-matches",
          token
        );
        setMatches(res.matches || []);
      } finally {
        setLoading(false);
      }
    })();
  }, [profile, getToken]);

  return (
    <UmsShell
      title="AI Detected Matches"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "AI Matches" },
      ]}
    >
      <div className="space-y-4">
        <div className="bg-orange-50 border border-orange-200 rounded-lg p-3.5 text-xs text-slate-700">
          <strong>Heuristic AI Similarity Notice:</strong> Similarity scores (85–100 Strong Potential Match, 65–84 Possible Match) assist discovery and never establish ownership automatically. Always submit verification evidence for human admin review.
        </div>

        {loading ? (
          <SkeletonBlock className="h-64 w-full rounded-lg" />
        ) : matches.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-lg p-10 text-center text-sm text-slate-500">
            No AI matches detected for your complaints yet.
          </div>
        ) : (
          <div className="space-y-4">
            {matches.map((m) => (
              <div
                key={m.id}
                className="bg-white border border-slate-200 rounded-lg p-5 shadow-2xs space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[#F58220]" />
                    <span className="text-sm font-bold text-[#212121]">
                      {m.lostComplaintId} ↔ {m.foundItem?.itemName || "Found Item"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-orange-50 text-[#C85A00] border border-orange-200">
                      Similarity: {m.similarityScore}/100 ({m.assessment.replace(/_/g, " ")})
                    </span>
                  </div>
                </div>

                <div className="grid md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg bg-[#F5F6F8] border border-slate-200 space-y-2">
                    <p className="text-[11px] font-bold uppercase text-slate-500">
                      Your Lost Complaint
                    </p>
                    <p className="text-sm font-semibold text-[#212121]">
                      {m.lostReport?.itemName} ({m.lostReport?.colour})
                    </p>
                    <p className="text-xs text-slate-600">
                      {m.lostReport?.description}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-lg bg-[#F5F6F8] border border-slate-200 flex gap-3">
                    {m.foundItem?.photoUrls[0] && (
                      <img
                        src={m.foundItem.photoUrls[0]}
                        alt={m.foundItem.itemName}
                        className="h-20 w-20 rounded object-cover border border-slate-200 shrink-0"
                      />
                    )}
                    <div className="space-y-1">
                      <p className="text-[11px] font-bold uppercase text-slate-500">
                        Matched Found Item
                      </p>
                      <p className="text-sm font-semibold text-[#212121]">
                        {m.foundItem?.itemName}
                      </p>
                      <p className="text-xs text-slate-600">
                        {m.foundItem?.academicBlock}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-700 bg-slate-50 p-3 rounded border border-slate-100">
                  <strong>AI Assessment:</strong> {m.reason}
                </p>

                <div className="grid sm:grid-cols-3 gap-3 text-xs">
                  <div>
                    <p className="font-semibold text-emerald-700 flex items-center gap-1 mb-1">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Matching Features
                    </p>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {m.matchingFeatures.length > 0
                        ? m.matchingFeatures.map((f, i) => <li key={i}>{f}</li>)
                        : <li>None noted</li>}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-red-700 flex items-center gap-1 mb-1">
                      <AlertTriangle className="h-3.5 w-3.5" />
                      Mismatching Features
                    </p>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {m.mismatchingFeatures.length > 0
                        ? m.mismatchingFeatures.map((f, i) => <li key={i}>{f}</li>)
                        : <li>None noted</li>}
                    </ul>
                  </div>
                  <div>
                    <p className="font-semibold text-amber-700 flex items-center gap-1 mb-1">
                      <HelpCircle className="h-3.5 w-3.5" />
                      Uncertain / Needs Proof
                    </p>
                    <ul className="list-disc list-inside text-slate-600 space-y-0.5">
                      {m.uncertainFeatures.length > 0
                        ? m.uncertainFeatures.map((f, i) => <li key={i}>{f}</li>)
                        : <li>Human verification required</li>}
                    </ul>
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                  <Link
                    href={`/found-items/${m.foundItemId}`}
                    className="px-4 py-2 rounded-md bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F]"
                  >
                    Submit Ownership Claim
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </UmsShell>
  );
}
