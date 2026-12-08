import { describe, it, expect } from "vitest";
import { shortlistCandidates, computeShortlistScore } from "@/lib/gemini/shortlist";

describe("Candidate Shortlisting Algorithm", () => {
  const lostWallet = {
    id: "lost-1",
    category: "Wallet",
    colour: "Black",
    brand: "Wildcraft",
    model: "Bi-fold",
    itemName: "Black Leather Wallet",
    academicBlock: "Block 26 - Central Library",
    description: "Matte black wallet with diagonal scratch and LPU ID pocket",
    dateTime: "2026-12-08T10:00:00.000Z",
  };

  it("excludes items from completely different categories", () => {
    const score = computeShortlistScore(lostWallet, {
      id: "found-bottle",
      category: "Water Bottle",
      colour: "Black",
      brand: "Milton",
      itemName: "Black Steel Bottle",
      academicBlock: "Block 26 - Central Library",
      description: "Insulated water bottle",
      dateTime: "2026-12-08T12:00:00.000Z",
    });
    expect(score).toBe(-1);
  });

  it("ranks exact category + colour + brand + block candidates highest", () => {
    const results = shortlistCandidates(
      lostWallet,
      [
        {
          id: "found-unrelated",
          category: "Water Bottle",
          colour: "Blue",
          brand: "Milton",
          itemName: "Blue Bottle",
          academicBlock: "Block 32",
          description: "Water bottle",
          dateTime: "2026-12-08T11:00:00.000Z",
        },
        {
          id: "found-different-wallet",
          category: "Wallet",
          colour: "Brown",
          brand: "Woodland",
          itemName: "Brown Leather Wallet",
          academicBlock: "Block 13",
          description: "Brown wallet",
          dateTime: "2026-12-01T11:00:00.000Z",
        },
        {
          id: "found-matching-wallet",
          category: "Wallet",
          colour: "Black",
          brand: "Wildcraft",
          itemName: "Black Wildcraft Wallet",
          academicBlock: "Block 26 - Central Library",
          description: "Black wallet with diagonal scratch found on 2nd floor",
          dateTime: "2026-12-08T11:30:00.000Z",
        },
      ],
      5
    );

    expect(results.length).toBeGreaterThanOrEqual(1);
    expect(results[0]!.candidate.id).toBe("found-matching-wallet");
    expect(results.some((r) => r.candidate.id === "found-unrelated")).toBe(false);
  });
});
