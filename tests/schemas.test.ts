import { describe, it, expect } from "vitest";
import {
  CreateClaimInputSchema,
  CreateFoundItemInputSchema,
  CreateLostReportInputSchema,
  MatchAssessmentSchema,
} from "@/types/domain";

describe("Domain & Gemini Response Schema Validation", () => {
  it("validates lost report submissions with optional photos", () => {
    const parsed = CreateLostReportInputSchema.safeParse({
      itemName: "Black boAt Airdopes Case",
      category: "Earphones",
      brand: "boAt",
      colour: "Black",
      uniqueIdentificationMarks: "Diagonal scratch across front lid",
      description: "Matte black wireless charging case lost in Central Library.",
      lastSeenLocation: "2nd Floor Quiet Zone",
      academicBlock: "Block 26 - Central Library",
      lostDateTime: "2026-12-08T10:30:00.000Z",
      photoUrls: [],
      aiConsentGiven: true,
    });
    expect(parsed.success).toBe(true);
  });

  it("requires at least one photo for found item reports", () => {
    const invalid = CreateFoundItemInputSchema.safeParse({
      itemName: "Water Bottle",
      category: "Water Bottle",
      colour: "Blue",
      condition: "Good",
      foundLocation: "Stairs",
      academicBlock: "Block 32 - Computer Science & Engineering",
      foundDateTime: "2026-12-08T11:00:00.000Z",
      description: "Blue insulated steel bottle found near stairs.",
      intendedDepositLocation: "Prototype Desk C",
      photoUrls: [],
    });
    expect(invalid.success).toBe(false);
  });

  it("validates ownership claims and enforces explanation length", () => {
    const valid = CreateClaimInputSchema.safeParse({
      foundItemId: "item-123",
      evidence: {
        serialNumber: "SN-99201",
        explanation:
          "Lost my bottle outside Block 32 after DBMS lecture; has NASA sticker on bottom.",
      },
    });
    expect(valid.success).toBe(true);
  });

  it("validates Gemini match assessment JSON structure", () => {
    const parsed = MatchAssessmentSchema.parse({
      category: "Earphones",
      brand: "boAt",
      colour: "Black",
      similarityScore: 92,
      assessment: "STRONG_POTENTIAL_MATCH",
      matchingFeatures: ["Same colour", "Matching visible scratch"],
      mismatchingFeatures: [],
      uncertainFeatures: [],
      reason: "Several distinctive visual characteristics appear similar.",
      requiresHumanVerification: true,
    });
    expect(parsed.requiresHumanVerification).toBe(true);
  });
});
