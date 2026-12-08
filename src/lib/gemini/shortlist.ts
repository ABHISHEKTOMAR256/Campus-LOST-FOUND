export interface ShortlistItem {
  id: string;
  category: string;
  colour: string;
  brand: string;
  model?: string;
  itemName: string;
  academicBlock: string;
  description: string;
  dateTime: string;
}

function normalize(val?: string | null): string {
  return (val || "").trim().toLowerCase();
}

function tokenize(val?: string | null): Set<string> {
  return new Set(
    normalize(val)
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3)
  );
}

export function computeShortlistScore(
  source: ShortlistItem,
  candidate: ShortlistItem
): number {
  const srcCat = normalize(source.category);
  const candCat = normalize(candidate.category);

  // Exclude clear category mismatches unless one is "Other"
  if (srcCat !== candCat && srcCat !== "other" && candCat !== "other") {
    return -1;
  }

  let score = srcCat === candCat ? 45 : 15;

  const srcColour = normalize(source.colour);
  const candColour = normalize(candidate.colour);
  if (
    srcColour &&
    candColour &&
    (srcColour.includes(candColour) || candColour.includes(srcColour))
  ) {
    score += 20;
  }

  const srcBrand = normalize(source.brand);
  const candBrand = normalize(candidate.brand);
  if (
    srcBrand &&
    candBrand &&
    srcBrand !== "unknown" &&
    candBrand !== "unknown" &&
    (srcBrand.includes(candBrand) || candBrand.includes(srcBrand))
  ) {
    score += 18;
  }

  const srcBlock = normalize(source.academicBlock);
  const candBlock = normalize(candidate.academicBlock);
  if (srcBlock && candBlock && srcBlock === candBlock) {
    score += 10;
  }

  const srcTokens = tokenize(`${source.itemName} ${source.model || ""} ${source.description}`);
  const candTokens = tokenize(
    `${candidate.itemName} ${candidate.model || ""} ${candidate.description}`
  );
  let overlap = 0;
  for (const tok of srcTokens) {
    if (candTokens.has(tok)) overlap++;
  }
  score += Math.min(15, overlap * 4);

  const srcTime = Date.parse(source.dateTime);
  const candTime = Date.parse(candidate.dateTime);
  if (!Number.isNaN(srcTime) && !Number.isNaN(candTime)) {
    const diffDays = Math.abs(candTime - srcTime) / (1000 * 60 * 60 * 24);
    if (diffDays <= 7) score += 8;
    else if (diffDays <= 30) score += 4;
  }

  return score;
}

export function shortlistCandidates<T extends ShortlistItem>(
  source: ShortlistItem,
  candidates: T[],
  maxCandidates = 5
): Array<{ candidate: T; heuristicScore: number }> {
  return candidates
    .map((candidate) => ({
      candidate,
      heuristicScore: computeShortlistScore(source, candidate),
    }))
    .filter((entry) => entry.heuristicScore >= 35)
    .sort((a, b) => b.heuristicScore - a.heuristicScore)
    .slice(0, maxCandidates);
}
