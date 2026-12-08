import { FieldValue } from "firebase-admin/firestore";
import { getAdminDb } from "@/lib/firebase/admin";

export async function generateNextComplaintId(): Promise<string> {
  const db = getAdminDb();
  const year = new Date().getFullYear();
  const counterKey = `lostReportSeq_${year}`;
  const counterRef = db.collection("system_settings").doc("counters");

  const nextSeq = await db.runTransaction(async (tx) => {
    const snap = await tx.get(counterRef);
    const current = snap.exists ? Number(snap.data()?.[counterKey] || 0) : 0;
    const updated = current + 1;
    tx.set(
      counterRef,
      {
        [counterKey]: updated,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );
    return updated;
  });

  const padded = String(nextSeq).padStart(4, "0");
  return `LPU-LF-${year}-${padded}`;
}
