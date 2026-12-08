import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { analyzeItemImage } from "@/lib/gemini/analyzer";
import { isGeminiConfigured } from "@/lib/gemini/client";
import { checkRateLimit } from "@/lib/security/rate-limit";

const AnalyzeSchema = z.object({
  imageBase64: z.string().min(50).max(8_000_000),
  mimeType: z.enum(["image/jpeg", "image/jpg", "image/png", "image/webp"]),
  contextHint: z.string().max(300).optional(),
  consentGiven: z.boolean(),
});

export async function POST(request: NextRequest) {
  try {
    const user = await authenticateRequest(request);
    const rl = checkRateLimit(`gemini-analyze:${user.uid}`, 12, 60_000);
    if (!rl.allowed) {
      return Response.json(
        { error: "AI analysis rate limit reached. Please wait a moment." },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = AnalyzeSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid image payload.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (!parsed.data.consentGiven) {
      return Response.json(
        { error: "Explicit AI processing consent is required before analyzing photographs." },
        { status: 400 }
      );
    }

    if (!isGeminiConfigured()) {
      return Response.json(
        {
          geminiAvailable: false,
          characteristics: null,
          message: "Gemini API key not configured; enter item characteristics manually.",
        },
        { status: 200 }
      );
    }

    const characteristics = await analyzeItemImage({
      imageBase64: parsed.data.imageBase64,
      mimeType: parsed.data.mimeType,
      contextHint: parsed.data.contextHint,
    });

    return Response.json({
      geminiAvailable: true,
      characteristics,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
