import { describe, it, expect } from "vitest";
import {
  generateCollectionOtp,
  hashCollectionToken,
  verifyCollectionTokenHash,
} from "@/lib/security/tokens";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { signSessionToken, verifySessionToken } from "@/lib/auth/session";

describe("Security Tokens & Rate Limiting", () => {
  it("generates single-use OTPs and verifies SHA-256 hashes safely", () => {
    const otp = generateCollectionOtp();
    expect(otp).toMatch(/^\d{6}-[A-F0-9]{4}$/);

    const hash = hashCollectionToken(otp);
    expect(verifyCollectionTokenHash(otp, hash)).toBe(true);
    expect(verifyCollectionTokenHash(` ${otp.toLowerCase()} `, hash)).toBe(true);
    expect(verifyCollectionTokenHash("000000-FFFF", hash)).toBe(false);
  });

  it("enforces sliding-window rate limits per key", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(false);
  });

  it("signs and verifies HMAC demo session tokens", () => {
    const token = signSessionToken({
      uid: "demo-student-a",
      email: "student.owner@lpu-demo.edu.in",
      name: "Aarav Sharma",
      role: "student",
      isDemoAccount: true,
    });
    const decoded = verifySessionToken(token);
    expect(decoded?.uid).toBe("demo-student-a");
    expect(decoded?.role).toBe("student");
    expect(verifySessionToken(`${token}tamper`)).toBeNull();
  });
});
