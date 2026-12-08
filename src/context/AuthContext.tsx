"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import type { AppNotification, UserProfile } from "@/types/domain";

const SESSION_STORAGE_KEY = "lpu_lost_found_session_v1";

interface StoredSession {
  token: string;
  profile: UserProfile;
}

interface AuthContextValue {
  profile: UserProfile | null;
  loading: boolean;
  firebaseConfigured: boolean;
  notifications: AppNotification[];
  unreadCount: number;
  getToken: () => Promise<string>;
  loginWithEmail: (email: string, password: string) => Promise<UserProfile>;
  registerStudent: (params: {
    email: string;
    password: string;
    name: string;
    registrationNumber: string;
    department: string;
    phone?: string;
  }) => Promise<UserProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<UserProfile | null>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

async function parseApiJson(res: Response): Promise<Record<string, unknown>> {
  const text = await res.text();
  if (!text) {
    throw new Error(`Server returned an empty response (HTTP ${res.status}).`);
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(`Server returned non-JSON response (HTTP ${res.status}).`);
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  const saveSession = useCallback((nextToken: string, nextProfile: UserProfile) => {
    setToken(nextToken);
    setProfile(nextProfile);
    if (typeof window !== "undefined") {
      localStorage.setItem(
        SESSION_STORAGE_KEY,
        JSON.stringify({ token: nextToken, profile: nextProfile })
      );
    }
  }, []);

  const clearSession = useCallback(() => {
    setToken(null);
    setProfile(null);
    setNotifications([]);
    if (typeof window !== "undefined") {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    }
  }, []);

  // Restore session from localStorage on mount
  useEffect(() => {
    if (typeof window === "undefined") {
      setLoading(false);
      return;
    }

    const raw = localStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      setLoading(false);
      return;
    }

    try {
      const parsed = JSON.parse(raw) as StoredSession;
      if (parsed.token && parsed.profile) {
        setToken(parsed.token);
        setProfile(parsed.profile);
      }
    } catch {
      localStorage.removeItem(SESSION_STORAGE_KEY);
    } finally {
      setLoading(false);
    }
  }, []);

  // Poll notifications cleanly via authenticated API
  useEffect(() => {
    if (!token || !profile) {
      setNotifications([]);
      return;
    }

    let cancelled = false;

    const loadNotifications = async () => {
      try {
        const res = await fetch("/api/notifications", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) return;
        const data = (await res.json()) as { notifications?: AppNotification[] };
        if (!cancelled && Array.isArray(data.notifications)) {
          setNotifications(data.notifications);
        }
      } catch {
        // Non-fatal background polling
      }
    };

    void loadNotifications();
    const timer = setInterval(loadNotifications, 15_000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [token, profile]);

  const getToken = useCallback(async () => {
    if (!token) {
      throw new Error("Please sign in to continue.");
    }
    return token;
  }, [token]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = await parseApiJson(res);
      if (!res.ok) {
        throw new Error(
          (typeof data.error === "string" && data.error) ||
            `Sign in failed (HTTP ${res.status}).`
        );
      }
      const nextToken = String(data.token);
      const nextProfile = data.profile as UserProfile;
      saveSession(nextToken, nextProfile);
      return nextProfile;
    },
    [saveSession]
  );

  const registerStudent = useCallback(
    async (params: {
      email: string;
      password: string;
      name: string;
      registrationNumber: string;
      department: string;
      phone?: string;
    }) => {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: params.email.trim(),
          password: params.password,
          name: params.name.trim(),
          registrationNumber: params.registrationNumber.trim(),
          department: params.department.trim(),
          phone: params.phone?.trim() || "",
        }),
      });
      const data = await parseApiJson(res);
      if (!res.ok) {
        throw new Error(
          (typeof data.error === "string" && data.error) ||
            `Registration failed (HTTP ${res.status}).`
        );
      }
      const nextToken = String(data.token);
      const nextProfile = data.profile as UserProfile;
      saveSession(nextToken, nextProfile);
      return nextProfile;
    },
    [saveSession]
  );

  const logout = useCallback(async () => {
    clearSession();
  }, [clearSession]);

  const refreshProfile = useCallback(async () => {
    if (!token) return null;
    const res = await fetch("/api/profile", {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return profile;
    const data = await parseApiJson(res);
    if (data.profile) {
      saveSession(token, data.profile as UserProfile);
      return data.profile as UserProfile;
    }
    return profile;
  }, [token, profile, saveSession]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        profile,
        loading,
        firebaseConfigured: true,
        notifications,
        unreadCount,
        getToken,
        loginWithEmail,
        registerStudent,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider");
  }
  return ctx;
}
