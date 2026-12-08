"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Sparkles, Wand2 } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import {
  ImageDropzone,
  type SelectedFileItem,
} from "@/components/ui/ImageDropzone";
import { GeminiAnalysisOverlay } from "@/components/ui/GeminiAnalysisOverlay";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import {
  fileToBase64,
  uploadCampusFile,
} from "@/lib/firebase/storage-upload";
import {
  LPU_ACADEMIC_BLOCKS,
  PROTOTYPE_COLLECTION_POINTS_DEFAULT,
} from "@/lib/constants/lpu";
import {
  ITEM_CATEGORIES,
  ITEM_CONDITIONS,
  type CollectionPoint,
  type FoundItem,
  type ItemCharacteristics,
} from "@/types/domain";

export default function ReportFoundPage() {
  const router = useRouter();
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [photos, setPhotos] = useState<SelectedFileItem[]>([]);
  const [aiConsentGiven, setAiConsentGiven] = useState(true);
  const [analyzing, setAnalyzing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [aiExtracted, setAiExtracted] = useState<ItemCharacteristics | null>(null);

  const [itemName, setItemName] = useState("");
  const [category, setCategory] = useState<(typeof ITEM_CATEGORIES)[number]>("Other");
  const [brand, setBrand] = useState("");
  const [colour, setColour] = useState("");
  const [model, setModel] = useState("");
  const [condition, setCondition] =
    useState<(typeof ITEM_CONDITIONS)[number]>("Good");
  const [academicBlock, setAcademicBlock] = useState<string>(LPU_ACADEMIC_BLOCKS[4]);
  const [foundLocation, setFoundLocation] = useState("");
  const [foundDateTime, setFoundDateTime] = useState("");

  useEffect(() => {
    setFoundDateTime(new Date().toISOString().slice(0, 16));
  }, []);
  const [description, setDescription] = useState("");
  const [sensitiveDetailsConcealed, setSensitiveDetailsConcealed] = useState("");
  const [intendedDepositLocation, setIntendedDepositLocation] = useState(
    PROTOTYPE_COLLECTION_POINTS_DEFAULT[0]!.name
  );
  const [collectionPoints, setCollectionPoints] = useState<CollectionPoint[]>([]);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const res = await apiRequest<{ collectionPoints: CollectionPoint[] }>(
          "/api/collection-points",
          token
        );
        if (res.collectionPoints?.length > 0) {
          const active = res.collectionPoints.filter((c) => c.isActive);
          setCollectionPoints(active);
          if (active[0]) setIntendedDepositLocation(active[0].name);
        }
      } catch {
        // Fallback to prototype defaults
      }
    })();
  }, [profile, getToken]);

  const runGeminiInspection = async (fileItem: SelectedFileItem) => {
    if (!aiConsentGiven) {
      showToast({
        type: "info",
        title: "AI Consent Unchecked",
        message: "Enter item details manually or enable Gemini AI consent.",
      });
      return;
    }

    setAnalyzing(true);
    try {
      const { base64, mimeType } = await fileToBase64(fileItem.file);
      const token = await getToken();
      const res = await apiRequest<{
        geminiAvailable: boolean;
        characteristics: ItemCharacteristics | null;
        message?: string;
      }>("/api/found-items/analyze", token, {
        method: "POST",
        body: JSON.stringify({
          imageBase64: base64,
          mimeType,
          contextHint: itemName || undefined,
          consentGiven: true,
        }),
      });

      if (res.characteristics) {
        const c = res.characteristics;
        setAiExtracted(c);
        if (
          ITEM_CATEGORIES.includes(
            c.category as (typeof ITEM_CATEGORIES)[number]
          )
        ) {
          setCategory(c.category as (typeof ITEM_CATEGORIES)[number]);
        }
        if (c.brand) setBrand(c.brand);
        if (c.colour) setColour(c.colour);
        if (c.visibleModel) setModel(c.visibleModel);
        if (!itemName) {
          setItemName(
            `${c.colour} ${c.brand ? c.brand + " " : ""}${c.category}`.trim()
          );
        }
        if (!description) {
          setDescription(c.summary);
        }
        if (c.visibleIdMarks.length > 0 && !sensitiveDetailsConcealed) {
          setSensitiveDetailsConcealed(
            `Visible marks detected: ${c.visibleIdMarks.join("; ")}`
          );
        }

        showToast({
          type: "success",
          title: "Gemini AI Visual Scan Complete",
          message:
            "Review and correct any AI-extracted characteristics before submitting.",
        });
      } else {
        showToast({
          type: "warning",
          title: "Manual Entry Mode",
          message: res.message || "Gemini analysis skipped.",
        });
      }
    } catch (err) {
      showToast({
        type: "error",
        title: "AI Analysis Error",
        message:
          err instanceof Error
            ? err.message
            : "Could not inspect image. You can still submit manually.",
      });
    } finally {
      setAnalyzing(false);
    }
  };

  const handlePhotosChange = (nextFiles: SelectedFileItem[]) => {
    const isNewFirstPhoto =
      nextFiles.length > 0 &&
      (photos.length === 0 || photos[0]?.id !== nextFiles[0]?.id);
    setPhotos(nextFiles);
    if (isNewFirstPhoto && nextFiles[0]) {
      void runGeminiInspection(nextFiles[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile) return;
    if (photos.length === 0) {
      showToast({
        type: "error",
        title: "Photograph Required",
        message: "Please upload or capture at least one photograph of the found item.",
      });
      return;
    }

    setSubmitting(true);
    try {
      const photoUrls: string[] = [];
      for (const p of photos) {
        const url = await uploadCampusFile(p.file, "found-items", profile.uid);
        photoUrls.push(url);
      }

      const token = await getToken();
      const res = await apiRequest<{
        item: FoundItem;
        matchingSummary: { matches: Array<{ assessment: string; similarityScore: number }> };
      }>("/api/found-items", token, {
        method: "POST",
        body: JSON.stringify({
          itemName,
          category,
          brand: brand || "Unknown",
          colour,
          model,
          condition,
          foundLocation,
          academicBlock,
          foundDateTime: new Date(foundDateTime).toISOString(),
          description,
          sensitiveDetailsConcealed,
          intendedDepositLocation,
          photoUrls,
          aiConsentGiven,
          aiCharacteristics: aiExtracted,
        }),
      });

      const strongCount = res.matchingSummary.matches.filter(
        (m) =>
          m.assessment === "STRONG_POTENTIAL_MATCH" ||
          m.assessment === "POSSIBLE_MATCH"
      ).length;

      showToast({
        type: "success",
        title: "Found Item Reported",
        message:
          strongCount > 0
            ? `Saved & matched with ${strongCount} active lost complaint(s)!`
            : "Saved to Found Item Inventory and ready for owner claims.",
      });

      router.push(`/found-items/${res.item.id}`);
    } catch (err) {
      showToast({
        type: "error",
        title: "Submission Failed",
        message:
          err instanceof Error ? err.message : "Could not submit found item.",
      });
      setSubmitting(false);
    }
  };

  const depositChoices =
    collectionPoints.length > 0
      ? collectionPoints.map((c) => c.name)
      : PROTOTYPE_COLLECTION_POINTS_DEFAULT.map((c) => c.name);

  return (
    <UmsShell
      title="Report Found Item"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Report Found Item" },
      ]}
    >
      <GeminiAnalysisOverlay visible={analyzing || submitting} mode="found" />

      <div className="max-w-4xl bg-white border border-slate-200 rounded-lg shadow-2xs overflow-hidden">
        <div className="px-6 py-4 bg-[#F5F6F8] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#212121]">
              Found Item Submission &amp; Auto AI Inspection
            </h2>
            <p className="text-xs text-slate-500">
              Upload or capture a photograph — Gemini AI automatically extracts visible traits and checks active lost complaints.
            </p>
          </div>
          {photos[0] && (
            <button
              type="button"
              onClick={() => runGeminiInspection(photos[0]!)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-orange-50 border border-orange-200 text-xs font-semibold text-[#C85A00] hover:bg-orange-100 cursor-pointer"
            >
              <Wand2 className="h-3.5 w-3.5" />
              Re-run Gemini Scan
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <ImageDropzone
            folder="found-items"
            files={photos}
            onChange={handlePhotosChange}
            maxFiles={3}
            allowCamera
            label="Found Item Photograph * (Triggers automatic Gemini AI visual analysis)"
            onError={(msg) =>
              showToast({ type: "error", title: "Upload Error", message: msg })
            }
            showAiConsent
            aiConsentChecked={aiConsentGiven}
            onAiConsentChange={setAiConsentGiven}
          />

          {aiExtracted && (
            <div className="bg-orange-50/70 border border-orange-200 rounded-lg p-4 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-[#C85A00] inline-flex items-center gap-1.5">
                  <Sparkles className="h-4 w-4" />
                  AI-Extracted Visual Characteristics (Editable below)
                </span>
                <span className="text-[11px] text-emerald-700 font-semibold inline-flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Detected
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5 text-[11px]">
                {[
                  ...aiExtracted.logos.map((l) => `Logo: ${l}`),
                  ...aiExtracted.scratches.map((s) => `Scratch: ${s}`),
                  ...aiExtracted.stickers.map((st) => `Sticker: ${st}`),
                  ...aiExtracted.patterns.map((p) => `Pattern: ${p}`),
                  ...aiExtracted.distinctiveFeatures,
                ].map((tag, i) => (
                  <span
                    key={i}
                    className="px-2 py-0.5 rounded bg-white border border-orange-200 text-[#212121]"
                  >
                    {tag}
                  </span>
                ))}
              </div>
              {aiExtracted.confidenceNote && (
                <p className="text-[11px] text-slate-600">
                  Note: {aiExtracted.confidenceNote}
                </p>
              )}
            </div>
          )}

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Item Name * (Correct AI suggestion if needed)
              </label>
              <input
                type="text"
                required
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Black boAt Airdopes Case"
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

          <div className="grid sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Brand
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Detected or manual"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Colour *
              </label>
              <input
                type="text"
                required
                value={colour}
                onChange={(e) => setColour(e.target.value)}
                placeholder="e.g. Black"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Visible Model
              </label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Item Condition *
              </label>
              <select
                value={condition}
                onChange={(e) =>
                  setCondition(e.target.value as (typeof ITEM_CONDITIONS)[number])
                }
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#F58220]"
              >
                {ITEM_CONDITIONS.map((c) => (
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
                Academic Block *
              </label>
              <select
                value={academicBlock}
                onChange={(e) => setAcademicBlock(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#F58220]"
              >
                {LPU_ACADEMIC_BLOCKS.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Exact Found Location *
              </label>
              <input
                type="text"
                required
                value={foundLocation}
                onChange={(e) => setFoundLocation(e.target.value)}
                placeholder="e.g. Reading Hall Table 4"
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Found Date &amp; Time *
              </label>
              <input
                type="datetime-local"
                required
                value={foundDateTime}
                onChange={(e) => setFoundDateTime(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#212121] mb-1">
              Public Listing Description * (Do NOT include secret contents or ID numbers)
            </label>
            <textarea
              rows={2}
              required
              minLength={8}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="General visual description visible in public inventory..."
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#212121] mb-1">
              Concealed Verification Details (Private — Admin &amp; Security Only)
            </label>
            <textarea
              rows={2}
              value={sensitiveDetailsConcealed}
              onChange={(e) => setSensitiveDetailsConcealed(e.target.value)}
              placeholder="Contents inside wallet, serial number, hidden sticker, or inner engraving kept hidden from public search..."
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#212121] mb-1">
              Intended Prototype Deposit Location *
            </label>
            <select
              value={intendedDepositLocation}
              onChange={(e) => setIntendedDepositLocation(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm bg-white focus:outline-none focus:border-[#F58220]"
            >
              {depositChoices.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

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
              disabled={submitting || analyzing}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#F58220] text-white text-sm font-semibold hover:bg-[#D96B0F] disabled:opacity-50 cursor-pointer"
            >
              Submit Found Item Report
            </button>
          </div>
        </form>
      </div>
    </UmsShell>
  );
}
