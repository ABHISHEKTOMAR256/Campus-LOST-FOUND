"use client";

import { useCallback, useEffect, useState } from "react";
import { MapPin, Plus } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { CollectionPoint } from "@/types/domain";

export default function AdminCollectionPointsPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();

  const [points, setPoints] = useState<CollectionPoint[]>([]);
  const [name, setName] = useState("");
  const [building, setBuilding] = useState("");
  const [roomOrCounter, setRoomOrCounter] = useState("");
  const [timings, setTimings] = useState("Mon–Sat, 9:00 AM – 6:00 PM");
  const [instructions, setInstructions] = useState(
    "Present University ID Card and single-use collection OTP."
  );

  const loadPoints = useCallback(async () => {
    if (!profile) return;
    const token = await getToken();
    const res = await apiRequest<{ collectionPoints: CollectionPoint[] }>(
      "/api/collection-points",
      token
    );
    setPoints(res.collectionPoints || []);
  }, [profile, getToken]);

  useEffect(() => {
    void loadPoints();
  }, [loadPoints]);

  const createPoint = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const token = await getToken();
      await apiRequest("/api/admin/collection-points", token, {
        method: "POST",
        body: JSON.stringify({
          name,
          building,
          roomOrCounter,
          timings,
          instructions,
          isActive: true,
          isOfficialVerified: false,
        }),
      });
      showToast({ type: "success", title: "Collection Point Added" });
      setName("");
      setBuilding("");
      setRoomOrCounter("");
      await loadPoints();
    } catch (err) {
      showToast({
        type: "error",
        title: "Failed",
        message: err instanceof Error ? err.message : "Could not add point.",
      });
    }
  };

  const toggleActive = async (cp: CollectionPoint) => {
    try {
      const token = await getToken();
      await apiRequest("/api/admin/collection-points", token, {
        method: "PATCH",
        body: JSON.stringify({ id: cp.id, isActive: !cp.isActive }),
      });
      await loadPoints();
    } catch (err) {
      showToast({
        type: "error",
        title: "Update Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    }
  };

  return (
    <UmsShell
      title="Authorized Collection Points"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "Collection Points" },
      ]}
      allowedRoles={["admin"]}
    >
      <div className="grid lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 shadow-2xs self-start">
          <h2 className="text-sm font-bold text-[#212121] mb-3 flex items-center gap-2">
            <Plus className="h-4 w-4 text-[#F58220]" />
            Add Collection Point
          </h2>
          <form onSubmit={createPoint} className="space-y-3 text-xs">
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Desk Name (e.g. Prototype Desk D — Block 34)"
              className="w-full px-3 py-2 rounded border border-slate-300"
            />
            <input
              type="text"
              required
              value={building}
              onChange={(e) => setBuilding(e.target.value)}
              placeholder="Building / Block"
              className="w-full px-3 py-2 rounded border border-slate-300"
            />
            <input
              type="text"
              required
              value={roomOrCounter}
              onChange={(e) => setRoomOrCounter(e.target.value)}
              placeholder="Room / Counter No."
              className="w-full px-3 py-2 rounded border border-slate-300"
            />
            <input
              type="text"
              required
              value={timings}
              onChange={(e) => setTimings(e.target.value)}
              placeholder="Operating Hours"
              className="w-full px-3 py-2 rounded border border-slate-300"
            />
            <textarea
              rows={2}
              required
              value={instructions}
              onChange={(e) => setInstructions(e.target.value)}
              className="w-full px-3 py-2 rounded border border-slate-300"
            />
            <button
              type="submit"
              className="w-full py-2 rounded bg-[#F58220] text-white font-semibold hover:bg-[#D96B0F] cursor-pointer"
            >
              Save Collection Point
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-3">
          {points.map((cp) => (
            <div
              key={cp.id}
              className="bg-white border border-slate-200 rounded-lg p-4 shadow-2xs flex items-start justify-between gap-3"
            >
              <div className="space-y-1 text-xs">
                <p className="text-sm font-bold text-[#212121] flex items-center gap-1.5">
                  <MapPin className="h-4 w-4 text-[#F58220]" />
                  {cp.name}
                </p>
                <p className="text-slate-600">
                  {cp.building} • {cp.roomOrCounter} • {cp.timings}
                </p>
                <p className="text-slate-500">{cp.instructions}</p>
                {!cp.isOfficialVerified && (
                  <span className="inline-block text-[10px] px-2 py-0.5 rounded bg-amber-50 border border-amber-200 text-amber-800">
                    Prototype Demonstration Point (Not Official University Office)
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => toggleActive(cp)}
                className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                  cp.isActive
                    ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    : "bg-slate-100 text-slate-600 border border-slate-200"
                }`}
              >
                {cp.isActive ? "Active" : "Inactive"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </UmsShell>
  );
}
