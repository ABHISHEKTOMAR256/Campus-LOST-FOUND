import { GoogleGenAI } from "@google/genai";

const DEFAULT_MODEL = "gemini-4-hydrogen";
const REQUEST_TIMEOUT_MS = 25000;
const MAX_RETRIES = 2;

let cachedClient: GoogleGenAI | null = null;

// Simple in-memory sliding window limiter for Gemini calls (server-side protection)
const geminiCallTimestamps: number[] = [];
const GEMINI_MAX_CALLS_PER_MINUTE = 45;

export function isGeminiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 10);
}

export function getGeminiModel(): string {
  return process.env.GEMINI_MODEL?.trim() || DEFAULT_MODEL;
}

export function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  if (!cachedClient) {
    cachedClient = new GoogleGenAI({ apiKey });
  }
  return cachedClient;
}

function checkGeminiRateLimit() {
  const now = Date.now();
  while (geminiCallTimestamps.length > 0 && now - geminiCallTimestamps[0]! > 60_000) {
    geminiCallTimestamps.shift();
  }
  if (geminiCallTimestamps.length >= GEMINI_MAX_CALLS_PER_MINUTE) {
    throw new Error("Gemini API rate limit reached. Please retry in a few seconds.");
  }
  geminiCallTimestamps.push(now);
}

function isRetryableError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return (
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("500") ||
    msg.includes("timeout") ||
    msg.includes("ECONNRESET") ||
    msg.includes("ETIMEDOUT")
  );
}

export type GeminiInputPart =
  | { type: "text"; text: string }
  | { type: "image"; data: string; mime_type: string };

export async function generateStructuredJsonWithGemini<T>(params: {
  systemInstruction: string;
  input: GeminiInputPart[];
  schema: Record<string, unknown>;
  parse: (raw: unknown) => T;
}): Promise<T> {
  checkGeminiRateLimit();
  const client = getGeminiClient();
  const model = getGeminiModel();

  let lastError: unknown;
  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    try {
      const interactionPromise = client.interactions.create({
        model,
        system_instruction: params.systemInstruction,
        input: params.input,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: params.schema,
        },
        store: false,
      });

      const timeoutPromise = new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error("Gemini request timeout")), REQUEST_TIMEOUT_MS)
      );

      const response = await Promise.race([interactionPromise, timeoutPromise]);
      const rawText = response.output_text;
      if (!rawText) {
        throw new Error("Gemini returned empty output_text.");
      }

      const parsedJson = JSON.parse(rawText);
      return params.parse(parsedJson);
    } catch (err) {
      lastError = err;
      if (attempt < MAX_RETRIES && isRetryableError(err)) {
        const backoffMs = 700 * Math.pow(2, attempt);
        await new Promise((r) => setTimeout(r, backoffMs));
        continue;
      }
      break;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

export async function fetchImageUrlAsBase64(
  url: string
): Promise<{ base64: string; mimeType: string } | null> {
  if (!url) return null;

  // Support data URLs safely if passed in local/demo tests
  if (url.startsWith("data:image/")) {
    const match = url.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (match) {
      return { mimeType: match[1]!, base64: match[2]! };
    }
    return null;
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    return null;
  }

  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    return null;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 12000);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    const contentType = res.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) return null;
    const buffer = Buffer.from(await res.arrayBuffer());
    if (buffer.byteLength === 0 || buffer.byteLength > 6 * 1024 * 1024) {
      return null;
    }
    return {
      base64: buffer.toString("base64"),
      mimeType: contentType.split(";")[0] || "image/jpeg",
    };
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
