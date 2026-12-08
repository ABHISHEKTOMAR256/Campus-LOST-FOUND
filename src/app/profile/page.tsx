"use client";

import { useState } from "react";
import { Save } from "lucide-react";
import { UmsShell } from "@/components/layout/UmsShell";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";

export default function ProfilePage() {
  const { profile, getToken, refreshProfile } = useAuth();
  const { showToast } = useToast();

  const [name, setName] = useState(profile?.name || "");
  const [registrationNumber, setRegistrationNumber] = useState(
    profile?.registrationNumber || ""
  );
  const [department, setDepartment] = useState(profile?.department || "");
  const [phone, setPhone] = useState(profile?.phone || "");
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const token = await getToken();
      await apiRequest("/api/profile", token, {
        method: "PATCH",
        body: JSON.stringify({
          name,
          registrationNumber,
          department,
          phone,
        }),
      });
      await refreshProfile();
      showToast({
        type: "success",
        title: "Profile Updated",
        message: "Your details have been saved.",
      });
    } catch (err) {
      showToast({
        type: "error",
        title: "Update Failed",
        message: err instanceof Error ? err.message : "Could not save profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <UmsShell
      title="My Profile"
      breadcrumbs={[
        { label: "Dashboard", href: "/dashboard" },
        { label: "Profile" },
      ]}
    >
      <div className="max-w-2xl bg-white border border-slate-200 rounded-lg shadow-2xs p-6 space-y-5">
        <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
          <div className="h-14 w-14 rounded-full bg-[#F58220] text-white font-bold text-lg flex items-center justify-center uppercase">
            {profile?.name.slice(0, 2)}
          </div>
          <div>
            <h2 className="text-base font-bold text-[#212121]">
              {profile?.name}
            </h2>
            <p className="text-xs text-slate-500">
              {profile?.email} • Role:{" "}
              <span className="font-semibold uppercase text-[#F58220]">
                {profile?.role}
              </span>
            </p>
          </div>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#212121] mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Registration / Employee ID
              </label>
              <input
                type="text"
                value={registrationNumber}
                onChange={(e) => setRegistrationNumber(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#212121] mb-1">
                Department
              </label>
              <input
                type="text"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#212121] mb-1">
              Phone (Private — never exposed in public listings)
            </label>
            <input
              type="tel"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full px-3 py-2 rounded-md border border-slate-300 text-sm focus:outline-none focus:border-[#F58220]"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#F58220] text-white text-sm font-semibold hover:bg-[#D96B0F] disabled:opacity-50 cursor-pointer"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Profile Changes"}
          </button>
        </form>
      </div>
    </UmsShell>
  );
}
