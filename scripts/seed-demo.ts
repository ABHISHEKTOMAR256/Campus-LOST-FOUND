import { DEMO_ACCOUNTS, seedDemoEnvironment } from "../src/lib/demo/seed";

try {
  process.loadEnvFile?.(".env.local");
} catch {
  // .env.local may not exist if environment variables are already exported
}

async function main() {
  console.log("Seeding LPU Smart Lost & Found INT335 Demo Environment...");
  const result = await seedDemoEnvironment(true);
  console.log("\nDemo seeding completed successfully:");
  console.table(
    DEMO_ACCOUNTS.map((a) => ({
      Role: a.role,
      Email: a.email,
      Password: a.password,
      Name: a.name,
    }))
  );
  console.log(
    `Seeded ${result.collectionPointsSeeded} prototype collection points and sample demo records.`
  );
  process.exit(0);
}

main().catch((err) => {
  console.error("Demo seed failed:", err);
  process.exit(1);
});
