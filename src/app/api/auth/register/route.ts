import crypto from "node:crypto";
import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { hashDemoPassword, signSessionToken } from "@/lib/auth/session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { writeAuditLog } from "@/lib/audit/logger";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { DEMO_ACCOUNTS } from "@/lib/demo/accounts";
import type { UserProfile } from "@/types/domain";

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100),
  name: z.string().min(1).max(100),
  registrationNumber: z.string().max(30).optional().default(""),
  department: z.string().max(100).optional().default(""),
  phone: z.string().max(20).optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const ip = request.headers.get("x-forwarded-for") || "local";
    const rl = checkRateLimit(`register:${ip}`, 20, 60_000);
    if (!rl.allowed) {
      return Response.json({ error: "Too many requests." }, { status: 429 });
    }

    const body = await request.json().catch(() => ({}));
    const parsed = RegisterSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Please fill all required fields cleanly (password min 6 chars)." },
        { status: 400 }
      );
    }

    const email = parsed.data.email.trim().toLowerCase();
    if (DEMO_ACCOUNTS.some((d) => d.email.toLowerCase() === email)) {
      return Response.json(
        { error: "This is a reserved demo email. Use Demo Quick Sign-In on Login." },
        { status: 409 }
      );
    }

    const uid = `stu-${crypto
      .createHash("sha256")
      .update(email)
      .digest("hex")
      .slice(0, 16)}`;

    const nowIso = new Date().toISOString();
    const profile: UserProfile = {
      uid,
      email,
      name: parsed.data.name.trim(),
      registrationNumber: parsed.data.registrationNumber.trim(),
      department: parsed.data.department.trim(),
      phone: parsed.data.phone.trim(),
      role: "student",
      isDemoAccount: false,
      disabled: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    if (isFirebaseAdminConfigured()) {
      try {
        const db = getAdminDb();
        const existing = await db
          .collection("users")
          .where("email", "==", email)
          .limit(1)
          .get();

        if (!existing.empty) {
          return Response.json(
            { error: "An account with this email already exists. Please sign in." },
            { status: 409 }
          );
        }

        await db
          .collection("users")
          .doc(uid)
          .set({
            ...profile,
            passwordHash: hashDemoPassword(parsed.data.password),
            fcmTokens: [],
            createdAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
          });

        await writeAuditLog({
          actorUid: uid,
          actorRole: "student",
          action: "USER_REGISTERED",
          targetCollection: "users",
          targetId: uid,
          details: { email },
        });
      } catch (err) {
        console.warn("Firestore register fallback:", err);
      }
    }

    const token = signSessionToken({
      uid,
      email: profile.email,
      name: profile.name,
      role: "student",
      registrationNumber: profile.registrationNumber,
      department: profile.department,
      isDemoAccount: false,
    });

    return Response.json({ token, profile }, { status: 201 });
  } catch (err) {
    console.error("Register error:", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 500 }
    );
  }
}
