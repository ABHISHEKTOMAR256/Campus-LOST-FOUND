import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { getSystemSettings } from "@/lib/gemini/matching-engine";
import { writeAuditLog } from "@/lib/audit/logger";

const SettingsSchema = z.object({
  strongMatchMin: z.number().min(70).max(99),
  possibleMatchMin: z.number().min(40).max(84),
  maxCandidatesPerRun: z.number().min(1).max(15),
  geminiEnabled: z.boolean(),
});

export async function GET(request: NextRequest) {
  try {
    await requireRole(request, ["admin", "security"]);
    const settings = await getSystemSettings();
    return Response.json({ settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const admin = await requireRole(request, ["admin"]);
    const body = await request.json();
    const parsed = SettingsSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Invalid settings.", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    if (parsed.data.possibleMatchMin >= parsed.data.strongMatchMin) {
      return Response.json(
        { error: "Possible match threshold must be lower than Strong match threshold." },
        { status: 400 }
      );
    }

    const db = getAdminDb();
    await db
      .collection("system_settings")
      .doc("matching_thresholds")
      .set(
        {
          ...parsed.data,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    await writeAuditLog({
      actorUid: admin.uid,
      actorRole: "admin",
      action: "SYSTEM_SETTINGS_UPDATED",
      targetCollection: "system_settings",
      targetId: "matching_thresholds",
      details: parsed.data,
    });

    return Response.json({ settings: parsed.data });
  } catch (err) {
    return handleApiError(err);
  }
}
