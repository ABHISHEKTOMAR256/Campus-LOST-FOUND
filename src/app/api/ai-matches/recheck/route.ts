import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError, requireRole } from "@/lib/auth/server";
import {
  runBidirectionalMatchingForFoundItem,
  runBidirectionalMatchingForLostReport,
} from "@/lib/gemini/matching-engine";

const RecheckSchema = z.object({
  type: z.enum(["lost", "found"]),
  id: z.string().min(3).max(128),
});

export async function POST(request: NextRequest) {
  try {
    await requireRole(request, ["admin"]);
    const body = await request.json();
    const parsed = RecheckSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json({ error: "Invalid recheck request." }, { status: 400 });
    }

    const result =
      parsed.data.type === "lost"
        ? await runBidirectionalMatchingForLostReport(parsed.data.id, "manual_recheck")
        : await runBidirectionalMatchingForFoundItem(parsed.data.id, "manual_recheck");

    return Response.json({ ok: true, result });
  } catch (err) {
    return handleApiError(err);
  }
}
