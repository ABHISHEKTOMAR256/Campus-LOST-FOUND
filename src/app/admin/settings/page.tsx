"use client";

import { useEffect, useState } from "react";
import { Database, Save } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { SystemSettings } from "@/types/domain";

export default function AdminSettingsPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [settings, setSettings] = useState<SystemSettings>({
    strongMatchMin: 85,
    possibleMatchMin: 65,
    maxCandidatesPerRun: 5,
    geminiEnabled: true,
  });
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      try {
        const token = await getToken();
        const res = await apiRequest<{ settings: SystemSettings }>(
          "/api/admin/settings",
          token
        );
        if (res.settings) setSettings(res.settings);
      } catch {
        // default
      }
    })();
  }, [profile, getToken]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = await getToken();
      await apiRequest("/api/admin/settings", token, {
        method: "PATCH",
        body: JSON.stringify(settings),
      });
      showToast({
        type: "success",
        title: "Settings Saved",
        message: "Gemini matching thresholds updated.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Save Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDemo = async () => {
    setSeeding(true);
    try {
      const token = await getToken();
      await apiRequest("/api/demo/seed", token, {
        method: "POST",
        body: JSON.stringify({ includeSampleRecords: true }),
      });
      showToast({
        type: "success",
        title: "Demo Environment Seeded",
        message: "Demo accounts, collection points, and sample records refreshed.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Seed Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    } finally {
      setSeeding(false);
    }
  };

  return (
    <UmsShell
      title="AI Thresholds & System Settings"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "Settings" },
      ]}
      allowedRoles={["admin"]}
    >
      <div className="max-w-2xl space-y-6">
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-lg p-6 shadow-2xs space-y-4"
        >
          <h2 className="text-sm font-bold text-[#212121]">
            Configurable AI Matching Thresholds
          </h2>
          <p className="text-xs text-slate-500">
            Heuristic similarity cutoffs for demonstration. Scores never auto-approve ownership.
          </p>

          <div className="grid sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-semibold text-[#212121] mb-1">
                Strong Match Min (85)
              </label>
              <input
                type="number"
                min={70}
                max={99}
                value={settings.strongMatchMin}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    strongMatchMin: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#212121] mb-1">
                Possible Match Min (65)
              </label>
              <input
                type="number"
                min={40}
                max={84}
                value={settings.possibleMatchMin}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    possibleMatchMin: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded border border-slate-300"
              />
            </div>
            <div>
              <label className="block font-semibold text-[#212121] mb-1">
                Max Shortlist Candidates
              </label>
              <input
                type="number"
                min={1}
                max={15}
                value={settings.maxCandidatesPerRun}
                onChange={(e) =>
                  setSettings((s) => ({
                    ...s,
                    maxCandidatesPerRun: Number(e.target.value),
                  }))
                }
                className="w-full px-3 py-2 rounded border border-slate-300"
              />
            </div>
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#212121]">
            <input
              type="checkbox"
              checked={settings.geminiEnabled}
              onChange={(e) =>
                setSettings((s) => ({ ...s, geminiEnabled: e.target.checked }))
              }
              className="accent-[#F58220] h-4 w-4"
            />
            Enable Gemini AI Multimodal Analysis &amp; Matching
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#F58220] text-white text-xs font-semibold hover:bg-[#D96B0F] cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Configuration"}
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-lg p-6 shadow-2xs space-y-3">
          <h2 className="text-sm font-bold text-[#212121] flex items-center gap-2">
            <Database className="h-4 w-4 text-[#F58220]" />
            Live Demonstration Data Seeder
          </h2>
          <p className="text-xs text-slate-600">
            Re-populate synthetic demo accounts, prototype collection points, and
            sample lost/found records (without fake AI scores).
          </p>
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeedDemo}
            className="px-4 py-2 rounded border border-[#F58220] bg-orange-50 text-[#C85A00] text-xs font-semibold hover:bg-orange-100 cursor-pointer"
          >
            {seeding ? "Seeding..." : "Refresh Demo Seed Data"}
          </button>
        </div>
      </div>
    </UmsShell>
  );
}
