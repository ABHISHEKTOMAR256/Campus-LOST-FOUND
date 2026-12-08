import { FieldValue } from "firebase-admin/firestore";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { PROTOTYPE_COLLECTION_POINTS_DEFAULT } from "@/lib/constants/lpu";

export const DEMO_ACCOUNTS = [
  {
    key: "student_a",
    email: "student.owner@lpu-demo.edu.in",
    password: "DemoOwner@2026!",
    name: "Aarav Sharma (Demo Student A - Owner)",
    registrationNumber: "12304512",
    department: "B.Tech CSE (INT335 Prototype)",
    role: "student" as const,
  },
  {
    key: "student_b",
    email: "student.finder@lpu-demo.edu.in",
    password: "DemoFinder@2026!",
    name: "Priya Verma (Demo Student B - Finder)",
    registrationNumber: "12308841",
    department: "B.Tech ECE (INT335 Prototype)",
    role: "student" as const,
  },
  {
    key: "admin",
    email: "admin.portal@lpu-demo.edu.in",
    password: "DemoAdmin@2026!",
    name: "Dr. Rajesh Kumar (Demo Portal Admin)",
    registrationNumber: "EMP-DEMO-01",
    department: "Campus Recovery Prototype Cell",
    role: "admin" as const,
  },
  {
    key: "security",
    email: "security.desk@lpu-demo.edu.in",
    password: "DemoSecurity@2026!",
    name: "Vikram Singh (Demo Security Staff)",
    registrationNumber: "SEC-DEMO-04",
    department: "Prototype Collection Desk Staff",
    role: "security" as const,
  },
];

async function upsertDemoUser(account: (typeof DEMO_ACCOUNTS)[number]) {
  const auth = getAdminAuth();
  const db = getAdminDb();

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(account.email);
  } catch {
    userRecord = await auth.createUser({
      email: account.email,
      password: account.password,
      displayName: account.name,
      emailVerified: true,
    });
  }

  await auth.setCustomUserClaims(userRecord.uid, { role: account.role });

  await db
    .collection("users")
    .doc(userRecord.uid)
    .set(
      {
        uid: userRecord.uid,
        email: account.email,
        name: account.name,
        registrationNumber: account.registrationNumber,
        department: account.department,
        role: account.role,
        isDemoAccount: true,
        disabled: false,
        createdAt: FieldValue.serverTimestamp(),
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  return userRecord.uid;
}

export async function seedDemoEnvironment(includeSampleRecords = true) {
  const db = getAdminDb();
  const createdUids: Record<string, string> = {};

  for (const acc of DEMO_ACCOUNTS) {
    createdUids[acc.key] = await upsertDemoUser(acc);
  }

  // Seed prototype collection points
  for (const cp of PROTOTYPE_COLLECTION_POINTS_DEFAULT) {
    await db
      .collection("collection_points")
      .doc(cp.id)
      .set(
        {
          ...cp,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  }

  // Seed default system settings
  await db
    .collection("system_settings")
    .doc("matching_thresholds")
    .set(
      {
        strongMatchMin: 85,
        possibleMatchMin: 65,
        maxCandidatesPerRun: 5,
        geminiEnabled: true,
        updatedAt: FieldValue.serverTimestamp(),
      },
      { merge: true }
    );

  if (includeSampleRecords) {
    const ownerUid = createdUids.student_a!;
    const finderUid = createdUids.student_b!;
    const nowIso = new Date().toISOString();

    // Sample active found item (without hardcoding any AI similarity score)
    await db
      .collection("found_items")
      .doc("demo-found-bottle-01")
      .set(
        {
          finderUid,
          itemName: "Matte Blue Insulated Steel Bottle",
          category: "Water Bottle",
          brand: "Milton",
          colour: "Navy Blue",
          model: "Thermosteel 750ml",
          condition: "Good",
          foundLocation: "Near Block 32 Auditorium Stairs",
          academicBlock: "Block 32 - Computer Science & Engineering",
          foundDateTime: nowIso,
          description:
            "Navy blue stainless steel water bottle found on bench outside Block 32.",
          intendedDepositLocation:
            "Prototype Desk C — Block 32 Security Counter",
          depositConfirmed: true,
          depositedAtPointId: "cp-block32-security",
          photoUrls: ["/demo/blue-bottle-demo.svg"],
          aiConsentGiven: true,
          aiCharacteristics: null,
          status: "Available for Claim",
          matchedLostReportIds: [],
          isDemo: true,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    await db
      .collection("found_items")
      .doc("demo-found-bottle-01")
      .collection("private_details")
      .doc("info")
      .set(
        {
          sensitiveDetailsConcealed:
            "Small circular NASA sticker near the bottom rim and slight dent on cap.",
          finderName: "Priya Verma (Demo Student B - Finder)",
          finderRegNo: "12308841",
          createdAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    // Sample open lost report ready for live AI matching during demo
    await db
      .collection("lost_reports")
      .doc("demo-lost-earphones-01")
      .set(
        {
          complaintId: "LPU-LF-2026-0001",
          reporterUid: ownerUid,
          reporterName: "Aarav Sharma (Demo Student A - Owner)",
          reporterRegNo: "12304512",
          itemName: "Black boAt Airdopes Charging Case",
          category: "Earphones",
          brand: "boAt",
          colour: "Black",
          model: "Airdopes 141",
          uniqueIdentificationMarks:
            "Diagonal scratch across front lid and faint white scuff near USB-C port",
          description:
            "Lost my matte black boAt wireless earphones charging case inside Block 26 Central Library 2nd floor study desk.",
          lastSeenLocation: "2nd Floor Quiet Reading Zone",
          academicBlock: "Block 26 - Central Library",
          roomNumber: "204",
          lostDateTime: nowIso,
          additionalInfo: "Demo complaint seeded for INT335 live demonstration.",
          photoUrls: [],
          aiConsentGiven: true,
          aiCharacteristics: null,
          status: "Searching for Match",
          timeline: [
            {
              status: "Complaint Submitted",
              timestamp: nowIso,
              note: "Demo complaint LPU-LF-2026-0001 seeded.",
              actorRole: "system",
            },
            {
              status: "Searching for Match",
              timestamp: nowIso,
              note: "Ready for live Gemini AI matching when a matching found item is uploaded.",
              actorRole: "system",
            },
          ],
          matchedFoundItemIds: [],
          isDemo: true,
          createdAt: FieldValue.serverTimestamp(),
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );

    await db
      .collection("system_settings")
      .doc("counters")
      .set(
        {
          lostReportSeq_2026: 1,
          updatedAt: FieldValue.serverTimestamp(),
        },
        { merge: true }
      );
  }

  return {
    accounts: DEMO_ACCOUNTS.map((a) => ({
      key: a.key,
      email: a.email,
      password: a.password,
      role: a.role,
      uid: createdUids[a.key],
    })),
    collectionPointsSeeded: PROTOTYPE_COLLECTION_POINTS_DEFAULT.length,
  };
}
