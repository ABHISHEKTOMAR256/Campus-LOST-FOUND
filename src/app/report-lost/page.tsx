"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Send, Sparkles } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import {
  ImageDropzone,
  type SelectedFileItem,
} from "@/components/ui/ImageDropzone";
import { GeminiAnalysisOverlay } from "@/components/ui/GeminiAnalysisOverlay";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import { uploadCampusFile } from "@/lib/firebase/storage-upload";
import { LPU_ACADEMIC_BLOCKS } from "@/lib/constants/lpu";
import { ITEM_CATEGORIES, type LostReport } from "@/types/domain";

export default function ReportLostPage() {
  const router = useRouter();
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<(typeof ITEM_CATEGORIES)[number]>("Wallet");
  const [brand, setBrand] = useState("");
  const [colour, setColour] = useState("");
  const [model, setModel] = useState("");
  const [uniqueIdentificationMarks, setUniqueIdentificationMarks] = useState("");
  const [description, setDescription] = useState("");
  const [lastSeenLocation, setLastSeenLocation] = useState("");
  const [academicBlock, setAcademicBlock] = useState<string>(LPU_ACADEMIC_BLOCKS[4]);
  const [roomNumber, setRoomNumber] = useState("");
  const [lostDateTime, setLostDateTime] = useState("");

  useEffect(() => {
    setLostDateTime(new Date().toISOString().slice(0, 16));
  }, []);
  const [additionalInfo, setAdditionalInfo] = useState("");
  const [photos, setPhotos] = useState<SelectedFileItem[]>([]);
  const [aiConsentGiven, setAiConsentGiven] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    setSubmitting(true);

    try {
      const uploadedUrls: string[] = [];
      for (const p of photos) {
        const url = await uploadCampusFile(p.file, "lost-reports", profile.uid);
        uploadedUrls.push(url);
      }

      const token = await getToken();
      const res = await apiRequest<{
        report: LostReport;
        matchingSummary: { matches: Array<{ assessment: string; similarityScore: number }> };
      }>("/api/lost-reports", token, {
        method: "POST",
        body: JSON.stringify({
          itemName,
          category,
          brand: brand || "Unknown",
          colour,
          model,
          uniqueIdentificationMarks,
          description,
          lastSeenLocation,
          academicBlock,
          roomNumber,
          lostDateTime: new Date(lostDateTime).toISOString(),
          additionalInfo,
          photoUrls: uploadedUrls,
          aiConsentGiven,
        }),
      });

      const strongCount = res.matchingSummary.matches.filter(
        (m) =>
          m.assessment === "STRONG_POTENTIAL_MATCH" ||
          m.assessment === "POSSIBLE_MATCH"
      ).length;

      showToast({
        type: strongCount > 0 ? "success" : "info",
        title: `Complaint ${res.report.complaintId} Logged`,
        message:
          strongCount > 0
            ? `Gemini AI detected ${strongCount} potential match(es) in the found inventory!`
            : "Your complaint is active and will automatically match future found items.",
      });

      router.push(`/my-complaints/${res.report.id}`);
    } catch (err) {
      showToast({
        type: "error",
        title: "Submission Failed",
        message:
          err instanceof Error ? err.message : "Could not submit lost complaint.",
      });
      setSubmitting(false);
    }
  };

  return (
    <UmsShell
      title="Report Lost Item"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Report Lost Item" },
      ]}
    >
      <GeminiAnalysisOverlay visible={submitting} mode="lost" />

      <div className="max-w-4xl bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="px-6 py-4 bg-[#F5F6F8] border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#212121]">
              Lost Belonging Complaint Form
            </h2>
            <p className="text-xs text-slate-500">
              Generates a unique tracking ID (e.g., LPU-LF-2026-0001) and runs Gemini AI matching.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-orange-50 border border-orange-200 text-[11px] font-semibold text-[#C85A00]">
            <Sparkles className="h-3.5 w-3.5" />
            AI Matching Enabled
          </span>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Item Name *
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Black Leather Bi-fold Wallet"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Item Category *
              </label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(e.target.value as (typeof ITEM_CATEGORIES)[number])
                }
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#F58220]"
              >
                {ITEM_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Brand
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="e.g. Wildcraft / boAt / Apple"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Primary Colour *
              </label>
              <input
                type="text"
                required
                value={colour}
                onChange={(e) => setColour(e.target.value)}
                placeholder="e.g. Matte Black"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Model (if known)
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="e.g. Airdopes 141"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#212121] mb-1">
              Unique Identification Marks *
            </label>
            <input
              type="text"
              required
              value={uniqueIdentificationMarks}
              onChange={(e) => setUniqueIdentificationMarks(e.target.value)}
              placeholder="Stickers, scratches, engraving, keychain, damaged corner, etc."
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#212121] mb-1">
              Detailed Item Description *
            </label>
            <textarea
              rows={3}
              required
              minLength={10}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe size, material, compartments, case cover, or any distinguishing traits..."
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Academic Block / Campus Zone *
              </label>
              <select
                value={academicBlock}
                onChange={(e) => setAcademicBlock(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#F58220]"
              >
                {LPU_ACADEMIC_BLOCKS.map((blk) => (
                  <option key={blk} value={blk}>
                    {blk}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Last Seen Location *
              </label>
              <input
                type="text"
                required
                value={lastSeenLocation}
                onChange={(e) => setLastSeenLocation(e.target.value)}
                placeholder="e.g. Library 2nd Floor"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Room Number
              </label>
              <input
                type="text"
                value={roomNumber}
                onChange={(e) => setRoomNumber(e.target.value)}
                placeholder="e.g. 204 / Lab-3"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Lost Date &amp; Time *
              </label>
              <input
                type="datetime-local"
                required
                value={lostDateTime}
                onChange={(e) => setLostDateTime(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Additional Information
              </label>
              <input
                type="text"
                value={additionalInfo}
                onChange={(e) => setAdditionalInfo(e.target.value)}
                placeholder="Any extra context (do not enter private passwords)"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
          </div>

          <ImageDropzone
            folder="lost-reports"
            files={photos}
            onChange={setPhotos}
            maxFiles={3}
            allowCamera={false}
            label="Item Photographs (Optional — if you do not have a photo, AI matches using description)"
            onError={(msg) =>
              showToast({ type: "error", title: "Upload Validation", message: msg })
            }
            showAiConsent
            aiConsentChecked={aiConsentGiven}
            onAiConsentChange={setAiConsentGiven}
          />

          <div className="pt-2 flex justify-end gap-3 border-t border-slate-100">
            <button
              type="button"
              onClick={() => router.back()}
              className="px-4 py-2.5 rounded-md border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#F58220] text-white text-sm font-semibold hover:bg-[#D96B0F] disabled:opacity-50 cursor-pointer"
            >
              <Send className="h-4 w-4" />
              Submit Lost Complaint
            </button>
          </div>
        </form>
      </div>
    </UmsShell>
  );
}
