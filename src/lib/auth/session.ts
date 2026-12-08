import crypto from "node:crypto";
import type { UserRole } from "@/types/domain";

export interface SessionPayload {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  registrationNumber?: string;
  department?: string;
  isDemoAccount?: boolean;
  exp: number;
}

function getSessionSecret(): string {
  return (
    process.env.SESSION_SECRET ||
    process.env.DEMO_SEED_SECRET ||
    process.env.GEMINI_API_KEY ||
    "lpu-int335-demo-session-signing-secret"
  );
}

export function signSessionToken(
  payload: Omit<SessionPayload, "exp">,
  ttlMs = 7 * 24 * 60 * 60 * 1000
): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), "utf8").toString(
    "base64url"
  );
  const sig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac("sha256", getSessionSecret())
    .update(encoded)
    .digest("base64url");

  const a = Buffer.from(sig, "utf8");
  const b = Buffer.from(expectedSig, "utf8");
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8")
    ) as SessionPayload;
    if (!parsed.uid || !parsed.role || !parsed.exp || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function hashDemoPassword(password: string): string {
  return crypto
    .createHmac("sha256", getSessionSecret())
    .update(password)
    .digest("hex");
}
