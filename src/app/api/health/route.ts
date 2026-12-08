import { connection } from "next/server";
import { getAdminDb, isFirebaseAdminConfigured } from "@/lib/firebase/admin";
import { getGeminiModel, isGeminiConfigured } from "@/lib/gemini/client";

export async function GET() {
  await connection();

  let firestoreReachable = false;
  let adminError: string | null = null;

  if (isFirebaseAdminConfigured()) {
    try {
      await getAdminDb().collection("system_settings").limit(1).get();
      firestoreReachable = true;
    } catch (err) {
      adminError = err instanceof Error ? err.message : String(err);
    }
  }

  return Response.json({
    ok: true,
    nodeVersion: process.version,
    service: "LPU Smart Lost & Found API",
    prototypeNotice: "Academic Project Prototype — Not an Official LPU Service",
    firebaseAdminConfigured: isFirebaseAdminConfigured(),
    firestoreReachable,
    adminError,
    geminiConfigured: isGeminiConfigured(),
    geminiModel: isGeminiConfigured() ? getGeminiModel() : null,
    timestamp: new Date().toISOString(),
  });
}
