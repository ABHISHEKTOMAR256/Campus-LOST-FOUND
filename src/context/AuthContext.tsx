"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  collection,
  limit,
  onSnapshot,
  query,
  where,
} from "firebase/firestore";
import {
  getFirebaseAuth,
  getFirebaseDb,
  isFirebaseClientConfigured,
} from "@/lib/firebase/client";
import type { AppNotification, UserProfile } from "@/types/domain";

interface AuthContextValue {
  firebaseUser: User | null;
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
    throw new Error(
      `Server returned an empty response (HTTP ${res.status}). Check Vercel Function logs & FIREBASE_ADMIN_* environment variables.`
    );
  }
  try {
    return JSON.parse(text) as Record<string, unknown>;
  } catch {
    throw new Error(
      `Server returned non-JSON response (HTTP ${res.status}). Check Vercel environment variables.`
    );
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const firebaseConfigured = isFirebaseClientConfigured();

  const syncProfileFromBackend = useCallback(async (user: User): Promise<UserProfile> => {
    const token = await user.getIdToken();
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: user.displayName || user.email?.split("@")[0] || "LPU Student",
      }),
    });
    const data = await parseApiJson(res);
    if (!res.ok) {
      throw new Error(
        (typeof data.error === "string" && data.error) ||
          `Unable to load user profile (HTTP ${res.status}).`
      );
    }
    setProfile(data.profile as UserProfile);
    return data.profile as UserProfile;
  }, []);

  useEffect(() => {
    if (!firebaseConfigured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setProfile(null);
        setNotifications([]);
        setLoading(false);
        return;
      }

      try {
        await syncProfileFromBackend(user);
      } catch (err) {
        console.warn("Profile sync failed:", err);
        setProfile(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsub();
  }, [firebaseConfigured, syncProfileFromBackend]);

  // Real-time Firestore listener for user's notifications
  useEffect(() => {
    if (!firebaseConfigured || !firebaseUser) {
      setNotifications([]);
      return;
    }

    try {
      const db = getFirebaseDb();
      const q = query(
        collection(db, "notifications"),
        where("recipientUid", "==", firebaseUser.uid),
        limit(50)
      );

      const unsub = onSnapshot(
        q,
        (snapshot) => {
          const items: AppNotification[] = snapshot.docs.map((d) => {
            const data = d.data();
            const ts = data.createdAt?.toDate
              ? data.createdAt.toDate().toISOString()
              : new Date().toISOString();
            return {
              id: d.id,
              recipientUid: String(data.recipientUid || ""),
              title: String(data.title || ""),
              message: String(data.message || ""),
              type: data.type || "SYSTEM",
              relatedComplaintId: data.relatedComplaintId || undefined,
              relatedLostReportId: data.relatedLostReportId || undefined,
              relatedFoundItemId: data.relatedFoundItemId || undefined,
              relatedClaimId: data.relatedClaimId || undefined,
              eventKey: String(data.eventKey || ""),
              actionUrl: String(data.actionUrl || "/notifications"),
              actionLabel: String(data.actionLabel || "View"),
              read: Boolean(data.read),
              createdAt: ts,
            };
          });
          items.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
          setNotifications(items.slice(0, 30));
        },
        (err) => {
          console.warn("Realtime notification listener fallback:", err.message);
        }
      );

      return () => unsub();
    } catch {
      return;
    }
  }, [firebaseConfigured, firebaseUser]);

  const getToken = useCallback(async () => {
    if (!firebaseUser) {
      throw new Error("Please sign in to continue.");
    }
    return firebaseUser.getIdToken();
  }, [firebaseUser]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = getFirebaseAuth();
      const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
      return syncProfileFromBackend(cred.user);
    },
    [syncProfileFromBackend]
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
      const auth = getFirebaseAuth();
      const cred = await createUserWithEmailAndPassword(
        auth,
        params.email.trim(),
        params.password
      );
      await updateProfile(cred.user, { displayName: params.name.trim() });
      const token = await cred.user.getIdToken(true);
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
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
      setProfile(data.profile as UserProfile);
      return data.profile as UserProfile;
    },
    []
  );

  const logout = useCallback(async () => {
    if (!firebaseConfigured) return;
    const auth = getFirebaseAuth();
    await signOut(auth);
    setProfile(null);
    setNotifications([]);
  }, [firebaseConfigured]);

  const refreshProfile = useCallback(async () => {
    if (!firebaseUser) return null;
    return syncProfileFromBackend(firebaseUser);
  }, [firebaseUser, syncProfileFromBackend]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        loading,
        firebaseConfigured,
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
