import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { DEMO_ACCOUNTS } from "@/lib/demo/accounts";
import {
  hashDemoPassword,
  signSessionToken,
  verifySessionToken,
} from "@/lib/auth/session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import type { UserProfile } from "@/types/domain";

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    return Response.json({ error: "Not authenticated." }, { status: 401 });
  }
  const token = authHeader.slice("Bearer ".length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    return Response.json({ error: "Invalid or expired session." }, { status: 401 });
  }

  const nowIso = new Date().toISOString();
  const profile: UserProfile = {
    uid: payload.uid,
    email: payload.email,
    name: payload.name,
    role: payload.role,
    registrationNumber: payload.registrationNumber || "",
    department: payload.department || "",
    isDemoAccount: Boolean(payload.isDemoAccount),
    disabled: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  return Response.json({ profile });
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = LoginSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Please enter a valid email and password." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    const password = parsed.data.password;

    // 1. Check built-in Demo Accounts first (guaranteed to work with or without Firestore)
    const demoAcc = DEMO_ACCOUNTS.find(
      (a) => a.email.toLowerCase() === email && a.password === password
    );

    if (demoAcc) {
      let uid = demoAcc.defaultUid;
      let profile: UserProfile = {
        uid,
        email: demoAcc.email,
        name: demoAcc.name,
        registrationNumber: demoAcc.registrationNumber,
        department: demoAcc.department,
        role: demoAcc.role,
        isDemoAccount: true,
        disabled: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      // If Firestore is configured, try to match existing seeded user UID or upsert cleanly
      if (isFirebaseAdminConfigured()) {
        try {
          const db = getAdminDb();
          const snap = await db
            .collection("users")
            .where("email", "==", demoAcc.email)
            .limit(1)
            .get();

          if (!snap.empty) {
            const doc = snap.docs[0]!;
            uid = doc.id;
            profile = serializeDoc<UserProfile>(doc.id, doc.data());
          } else {
            await db
              .collection("users")
              .doc(uid)
              .set(
                {
                  uid,
                  email: demoAcc.email,
                  name: demoAcc.name,
                  registrationNumber: demoAcc.registrationNumber,
                  department: demoAcc.department,
                  role: demoAcc.role,
                  isDemoAccount: true,
                  disabled: false,
                  createdAt: FieldValue.serverTimestamp(),
                  updatedAt: FieldValue.serverTimestamp(),
                },
                { merge: true }
              );
          }
        } catch (err) {
          console.warn("Firestore sync skipped during demo login:", err);
        }
      }

      const token = signSessionToken({
        uid,
        email: profile.email,
        name: profile.name,
        role: profile.role,
        registrationNumber: profile.registrationNumber,
        department: profile.department,
        isDemoAccount: true,
      });

      return Response.json({ token, profile });
    }

    // 2. Check registered accounts in Firestore (if configured)
    if (isFirebaseAdminConfigured()) {
      const db = getAdminDb();
      const snap = await db
        .collection("users")
        .where("email", "==", email)
        .limit(1)
        .get();

      if (!snap.empty) {
        const doc = snap.docs[0]!;
        const data = doc.data();
        if (data.disabled) {
          return Response.json(
            { error: "Account has been disabled." },
            { status: 403 }
          );
        }
        const expectedHash = String(data.passwordHash || "");
        if (!expectedHash || expectedHash !== hashDemoPassword(password)) {
          return Response.json(
            { error: "Invalid email or password." },
            { status: 401 }
          );
        }

        const profile = serializeDoc<UserProfile>(doc.id, data);
        const token = signSessionToken({
          uid: profile.uid,
          email: profile.email,
          name: profile.name,
          role: profile.role,
          registrationNumber: profile.registrationNumber,
          department: profile.department,
          isDemoAccount: Boolean(profile.isDemoAccount),
        });
        return Response.json({ token, profile });
      }
    }

    return Response.json(
      { error: "Invalid email or password. Try a Demo account below." },
      { status: 401 }
    );
  } catch (err) {
    console.error("Session login error:", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Sign in failed." },
      { status: 500 }
    );
  }
}
