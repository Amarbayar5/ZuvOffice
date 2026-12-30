import "./load-env";
import { closeDb, getDb } from "../src/lib/db";

async function main() {
  const db = await getDb();
  const roles = await db.execute(
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    "select count(*)::int as count from roles" as any,
  );
  console.log("Database ready. Roles:", (roles as unknown as { rows?: { count: number }[] }).rows?.[0]?.count ?? "ok");
}

main()
  .catch((err) => {
    console.error("Database setup failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
