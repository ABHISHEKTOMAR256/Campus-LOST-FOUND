import crypto from "node:crypto";

export function generateCollectionOtp(): string {
  // 6-digit numeric OTP + 4-char uppercase suffix for clarity & entropy (e.g. "482913-LPU7")
  const digits = crypto.randomInt(100000, 999999).toString();
  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${digits}-${suffix}`;
}

export function hashCollectionToken(rawToken: string): string {
  return crypto
    .createHash("sha256")
    .update(rawToken.trim().toUpperCase())
    .digest("hex");
}

export function verifyCollectionTokenHash(
  rawToken: string,
  expectedHash: string
): boolean {
  const actualHash = hashCollectionToken(rawToken);
  const a = Buffer.from(actualHash, "hex");
  const b = Buffer.from(expectedHash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
