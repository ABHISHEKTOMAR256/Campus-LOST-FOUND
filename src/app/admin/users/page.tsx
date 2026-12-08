"use client";

import { useCallback, useEffect, useState } from "react";
import { UmsShell } from "@/components/layout/UmsShell";
import { SkeletonBlock } from "@/components/ui/Skeleton";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/context/ToastContext";
import { apiRequest } from "@/lib/api/client";
import type { UserProfile, UserRole } from "@/types/domain";

export default function AdminUsersPage() {
  const { profile, getToken } = useAuth();
  const { showToast } = useToast();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  const loadUsers = useCallback(async () => {
    if (!profile) return;
    setLoading(true);
    try {
      const token = await getToken();
      const res = await apiRequest<{ users: UserProfile[] }>(
        "/api/admin/users",
        token
      );
      setUsers(res.users || []);
    } finally {
      setLoading(false);
    }
  }, [profile, getToken]);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const updateRole = async (uid: string, role: UserRole) => {
    try {
      const token = await getToken();
      await apiRequest("/api/admin/users", token, {
        method: "PATCH",
        body: JSON.stringify({ uid, role }),
      });
      showToast({ type: "success", title: "Role Updated", message: `Set to ${role}` });
      await loadUsers();
    } catch (err) {
      showToast({
        type: "error",
        title: "Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    }
  };

  const toggleDisable = async (u: UserProfile) => {
    try {
      const token = await getToken();
      await apiRequest("/api/admin/users", token, {
        method: "PATCH",
        body: JSON.stringify({ uid: u.uid, disabled: !u.disabled }),
      });
      showToast({
        type: "info",
        title: u.disabled ? "Account Enabled" : "Account Disabled",
      });
      await loadUsers();
    } catch (err) {
      showToast({
        type: "error",
        title: "Failed",
        message: err instanceof Error ? err.message : "Error.",
      });
    }
  };

  return (
    <UmsShell
      title="Users & Security Staff Management"
      breadcrumbs={[
        { label: "Admin Dashboard", href: "/admin/dashboard" },
        { label: "Users & Staff" },
      ]}
      allowedRoles={["admin"]}
    >
      {loading ? (
        <SkeletonBlock className="h-72 w-full rounded-lg" />
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg shadow-2xs overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#F5F6F8] border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Email</th>
                <th className="py-3 px-4">Reg / ID</th>
                <th className="py-3 px-4">Role</th>
                <th className="py-3 px-4">Account Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {users.map((u) => (
                <tr key={u.uid} className="hover:bg-slate-50">
                  <td className="py-3 px-4 font-medium text-[#212121]">
                    {u.name}
                  </td>
                  <td className="py-3 px-4 text-slate-600">{u.email}</td>
                  <td className="py-3 px-4 text-slate-600">
                    {u.registrationNumber || "-"}
                  </td>
                  <td className="py-3 px-4">
                    <select
                      value={u.role}
                      disabled={u.uid === profile?.uid}
                      onChange={(e) =>
                        updateRole(u.uid, e.target.value as UserRole)
                      }
                      className="px-2 py-1 rounded border border-slate-300 bg-white text-xs"
                    >
                      <option value="student">student</option>
                      <option value="security">security</option>
                      <option value="admin">admin</option>
                    </select>
                  </td>
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      disabled={u.uid === profile?.uid}
                      onClick={() => toggleDisable(u)}
                      className={`px-2.5 py-1 rounded text-xs font-semibold cursor-pointer disabled:opacity-40 ${
                        u.disabled
                          ? "bg-red-50 text-red-700 border border-red-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {u.disabled ? "Disabled" : "Active"}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </UmsShell>
  );
}
