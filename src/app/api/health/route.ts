import { isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getGeminiModel, isGeminiConfigured } from "@/lib/gemini/client";

export async function GET() {
  return Response.json({
    ok: true,
    service: "LPU Smart Lost & Found API",
    prototypeNotice: "Academic Project Prototype — Not an Official LPU Service",
    firebaseAdminConfigured: isFirebaseAdminConfigured(),
    geminiConfigured: isGeminiConfigured(),
    geminiModel: isGeminiConfigured() ? getGeminiModel() : null,
    timestamp: new Date().toISOString(),
  });
}
