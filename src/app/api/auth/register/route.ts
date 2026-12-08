import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { writeAuditLog } from "@/lib/audit/logger";
import { checkRateLimit } from "@/lib/security/rate-limit";
import type { UserProfile } from "@/types/domain";

const RegisterSchema = z.object({
  name: z.string().min(1).max(100),
  registrationNumber: z.string().max(30).optional().default(""),
  department: z.string().max(100).optional().default(""),
  phone: z.string().max(20).optional().default(""),
});

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization") || "";
    if (!authHeader.startsWith("Bearer ")) {
      return Response.json({ error: "Missing Bearer token." }, { status: 401 });
    }
    const token = authHeader.slice("Bearer ".length).trim();
    const decoded = await getAdminAuth().verifyIdToken(token);

    const rl = checkRateLimit(`register:${decoded.uid}`, 20, 60_000);
    if (!rl.allowed) {
      return Response.json({ error: "Too many requests." }, { status: 429 });
    }

    const body = await request.json().catch(() => ({}));
    const db = getAdminDb();
    const userRef = db.collection("users").doc(decoded.uid);
    const existing = await userRef.get();

    if (existing.exists) {
      const profile = serializeDoc<UserProfile>(existing.id, existing.data()!);
      return Response.json({ profile });
    }

    const parsed = RegisterSchema.safeParse({
      name: body.name || decoded.name || decoded.email?.split("@")[0] || "LPU Student",
      registrationNumber: body.registrationNumber || "",
      department: body.department || "",
      phone: body.phone || "",
    });

    if (!parsed.success) {
      return Response.json(
        { error: "Invalid profile input.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    // Security: Always assign 'student' role on self-registration.
    // Admin and security roles can only be assigned by an existing admin or seeding script.
    const newUser = {
      uid: decoded.uid,
      email: decoded.email || "",
      name: parsed.data.name,
      registrationNumber: parsed.data.registrationNumber,
      department: parsed.data.department,
      phone: parsed.data.phone,
      photoURL: decoded.picture || "",
      role: "student" as const,
      fcmTokens: [],
      isDemoAccount: false,
      disabled: false,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await userRef.set(newUser);
    await getAdminAuth().setCustomUserClaims(decoded.uid, { role: "student" });

    await writeAuditLog({
      actorUid: decoded.uid,
      actorRole: "student",
      action: "USER_REGISTERED",
      targetCollection: "users",
      targetId: decoded.uid,
      details: { email: newUser.email },
    });

    const created = await userRef.get();
    return Response.json(
      { profile: serializeDoc<UserProfile>(created.id, created.data()!) },
      { status: 201 }
    );
  } catch (err) {
    console.error("Register error:", err);
    return Response.json(
      { error: err instanceof Error ? err.message : "Registration failed." },
      { status: 500 }
    );
  }
}
