import "./load-env";
import { eq } from "drizzle-orm";
import { closeDb, getDb } from "../src/lib/db";
import { users } from "../src/lib/db/schema";
import { decryptSecret } from "../src/lib/security/crypto";
import { currentTotp } from "../src/lib/security/totp";

async function main() {
  const email = (process.env.SEED_ADMIN_EMAIL || "admin@zuvoffice.mn").toLowerCase();
  const db = await getDb();
  const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
  if (!user) {
    console.log("Admin user not found:", email);
    return;
  }
  if (!user.twoFactorEnabled || !user.twoFactorSecret) {
    console.log("Admin 2FA is not enabled yet. Log in once in the browser to complete TOTP setup.");
    return;
  }
  const secret = decryptSecret(user.twoFactorSecret);
  const code = currentTotp(secret);
  const secondsLeft = 30 - (Math.floor(Date.now() / 1000) % 30);
  console.log(`Current admin TOTP code for ${email}: ${code} (valid ~${secondsLeft}s)`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await closeDb();
  });
