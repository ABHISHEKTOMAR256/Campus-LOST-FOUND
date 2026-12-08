import { NextRequest } from "next/server";
import { authenticateRequest, handleApiError } from "@/lib/auth/server";
import { seedDemoEnvironment } from "@/lib/demo/seed";

export async function POST(request: NextRequest) {
  try {
    const secretHeader = request.headers.get("x-demo-seed-secret");
    const envSecret = process.env.DEMO_SEED_SECRET;

    let authorized = false;
    if (envSecret && secretHeader === envSecret) {
      authorized = true;
    } else {
      const user = await authenticateRequest(request);
      if (user.role === "admin") authorized = true;
    }

    if (!authorized) {
      return Response.json(
        { error: "Unauthorized. Provide x-demo-seed-secret or admin auth." },
        { status: 403 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const includeSampleRecords = body.includeSampleRecords !== false;
    const summary = await seedDemoEnvironment(includeSampleRecords);

    return Response.json({ ok: true, ...summary });
  } catch (err) {
    return handleApiError(err);
  }
}
