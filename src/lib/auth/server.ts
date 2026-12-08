import type { NextRequest } from "next/server";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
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

  const idToken = authHeader.slice("Bearer ".length).trim();
  if (!idToken) {
    throw new AuthError("Empty authentication token.", 401);
  }

  let decoded;
  try {
    decoded = await getAdminAuth().verifyIdToken(idToken);
  } catch {
    throw new AuthError("Invalid or expired authentication token.", 401);
  }

  const db = getAdminDb();
  const userDoc = await db.collection("users").doc(decoded.uid).get();

  if (!userDoc.exists) {
    throw new AuthError("User profile not registered in system.", 403);
  }

  const profile = serializeDoc<UserProfile>(userDoc.id, userDoc.data()!);
  if (profile.disabled) {
    throw new AuthError("Account has been disabled by an administrator.", 403);
  }

  return {
    uid: decoded.uid,
    email: decoded.email || profile.email,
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
