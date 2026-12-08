import type { NextRequest } from "next/server";
import { verifySessionToken } from "@/lib/auth/session";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import type { UserProfile, UserRole } from "@/types/domain";

export interface AuthenticatedUser {
  uid: string;
  email: string;
  role: UserRole;
  profile: UserProfile;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function authenticateRequest(
  request: NextRequest
): Promise<AuthenticatedUser> {
  const authHeader = request.headers.get("authorization") || "";
  if (!authHeader.startsWith("Bearer ")) {
    throw new AuthError("Missing or invalid Authorization header.", 401);
  }

  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    throw new AuthError("Empty authentication token.", 401);
  }

  const session = verifySessionToken(token);
  if (!session) {
    throw new AuthError("Invalid or expired session token. Please sign in again.", 401);
  }

  const nowIso = new Date().toISOString();
  let profile: UserProfile = {
    uid: session.uid,
    email: session.email,
    name: session.name,
    role: session.role,
    registrationNumber: session.registrationNumber || "",
    department: session.department || "",
    isDemoAccount: Boolean(session.isDemoAccount),
    disabled: false,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  if (isFirebaseAdminConfigured()) {
    try {
      const db = getAdminDb();
      const userDoc = await db.collection("users").doc(session.uid).get();
      if (userDoc.exists) {
        const dbProfile = serializeDoc<UserProfile>(userDoc.id, userDoc.data()!);
        if (dbProfile.disabled) {
          throw new AuthError("Account has been disabled by an administrator.", 403);
        }
        profile = dbProfile;
      }
    } catch (err) {
      if (err instanceof AuthError) throw err;
      // Fallback to signed session claims if Firestore lookup is temporarily unavailable
    }
  }

  return {
    uid: profile.uid,
    email: profile.email,
    role: profile.role,
    profile,
  };
}

export async function requireRole(
  request: NextRequest,
  allowedRoles: UserRole[]
): Promise<AuthenticatedUser> {
  const user = await authenticateRequest(request);
  if (!allowedRoles.includes(user.role)) {
    throw new AuthError("Insufficient role permissions for this operation.", 403);
  }
  return user;
}

export function handleApiError(err: unknown) {
  if (
    typeof err === "object" &&
    err !== null &&
    "digest" in err &&
    String((err as { digest?: unknown }).digest).startsWith("NEXT_")
  ) {
    throw err;
  }
  if (err instanceof AuthError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  const message = err instanceof Error ? err.message : "Internal server error";
  console.error("API error:", err);
  return Response.json({ error: message }, { status: 500 });
}
