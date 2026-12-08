import { NextRequest } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { z } from "zod";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { getAdminDb } from "@/lib/firebase/admin";
import { serializeDoc } from "@/lib/firebase/serializers";
import { writeAuditLog } from "@/lib/audit/logger";
import { COMPLAINT_STATUSES, type LostReport } from "@/types/domain";

const PatchSchema = z.object({
  action: z.enum(["CANCEL", "UPDATE_STATUS"]).optional(),
  status: z.enum(COMPLAINT_STATUSES).optional(),
  note: z.string().max(400).optional(),
});

export async function GET(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await ctx.params;
    const db = getAdminDb();

    const snap = await db.collection("lost_reports").doc(id).get();
    if (!snap.exists) {
      return Response.json({ error: "Lost report not found." }, { status: 404 });
    }

    const report = serializeDoc<LostReport>(snap.id, snap.data()!);
    if (
      user.role === "student" &&
      report.reporterUid !== user.uid
    ) {
      return Response.json({ error: "Forbidden." }, { status: 403 });
    }

    return Response.json({ report });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: NextRequest,
  ctx: { params: Promise<{ id: string }> }
) {
  try {
    const user = await authenticateRequest(request);
    const { id } = await ctx.params;
    const body = await request.json();
    const parsed = PatchSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Invalid request payload." }, { status: 400 });
    }

    const db = getAdminDb();
    const ref = db.collection("lost_reports").doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      return Response.json({ error: "Lost report not found." }, { status: 404 });
    }

    const existing = snap.data()!;
    if (user.role === "student") {
      if (existing.reporterUid !== user.uid) {
        return Response.json({ error: "Forbidden." }, { status: 403 });
      }
      if (parsed.data.action !== "CANCEL") {
        return Response.json(
          { error: "Students can only cancel their own active reports." },
          { status: 403 }
        );
      }
      if (
        ["Claim Approved", "Ready for Collection", "Successfully Returned", "Complaint Closed"].includes(
          String(existing.status)
        )
      ) {
        return Response.json(
          { error: "Cannot cancel a report that is already approved or returned." },
          { status: 400 }
        );
      }

      await ref.update({
        status: "Complaint Cancelled",
        timeline: FieldValue.arrayUnion({
          status: "Complaint Cancelled",
          timestamp: new Date().toISOString(),
          note: parsed.data.note || "Cancelled by student.",
          actorRole: "student",
        }),
        updatedAt: FieldValue.serverTimestamp(),
      });

      await writeAuditLog({
        actorUid: user.uid,
        actorRole: "student",
        action: "LOST_REPORT_CANCELLED",
        targetCollection: "lost_reports",
        targetId: id,
      });

      const updated = await ref.get();
      return Response.json({ report: serializeDoc<LostReport>(updated.id, updated.data()!) });
    }

    // Admin / Security status update
    if (!parsed.data.status) {
      return Response.json({ error: "Target status is required." }, { status: 400 });
    }

    await ref.update({
      status: parsed.data.status,
      timeline: FieldValue.arrayUnion({
        status: parsed.data.status,
        timestamp: new Date().toISOString(),
        note: parsed.data.note || `Status updated by ${user.role}.`,
        actorRole: user.role,
      }),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await writeAuditLog({
      actorUid: user.uid,
      actorRole: user.role,
      action: "LOST_REPORT_STATUS_UPDATED",
      targetCollection: "lost_reports",
      targetId: id,
      details: { status: parsed.data.status },
    });

    const updated = await ref.get();
    return Response.json({ report: serializeDoc<LostReport>(updated.id, updated.data()!) });
  } catch (err) {
    return handleApiError(err);
  }
}
