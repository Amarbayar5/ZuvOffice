import "./load-env";
import { closeDb, getDb } from "../src/lib/db";
import { seedDatabase } from "../src/lib/db/seed";

async function main() {
  const db = await getDb();
  await seedDatabase(db);
  console.log("Seed complete.");
  console.log("Demo accounts (development only):");
  console.log("  Admin   :", process.env.SEED_ADMIN_EMAIL || "admin@zuvoffice.mn", "/", process.env.SEED_ADMIN_PASSWORD || "ZuvOffice#2026");
  console.log("  Teacher : teacher@zuvoffice.mn /", process.env.SEED_ADMIN_PASSWORD || "ZuvOffice#2026");
  console.log("  Student : student@zuvoffice.mn /", process.env.SEED_ADMIN_PASSWORD || "ZuvOffice#2026");
  console.log("Admin first login requires setting up two-factor authentication (TOTP).");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
