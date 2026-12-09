import { eq } from "drizzle-orm";
import { env } from "../lib/env";
import { SETTING_DEFAULTS } from "../lib/setting-defaults";
import { db, sqlite } from "./index";
import { contributionTypes, contributors, settings } from "./schema";

const types = [
  "General contribution",
  "Program support",
  "Event sponsorship",
  "Equipment fund",
];

for (const [index, name] of types.entries()) {
  db.insert(contributionTypes)
    .values({ name, sortOrder: index * 10, active: true })
    .onConflictDoNothing()
    .run();
}

for (const [key, value] of Object.entries(SETTING_DEFAULTS)) {
  db.insert(settings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoNothing()
    .run();
}

// Ensure the master admin is always the env-designated master. Other
// ADMIN_EMAILS entries are bootstrap-only: once an account exists, the role in
// the database is authoritative, so demoting an admin in /admin/admins sticks.
if (env.masterAdminEmail) {
  const master = db
    .select()
    .from(contributors)
    .where(eq(contributors.email, env.masterAdminEmail))
    .limit(1)
    .all()[0];

  if (master) {
    db.update(contributors)
      .set({
        role: "master",
        isAdmin: true,
        status: "active",
        emailVerifiedAt: master.emailVerifiedAt ?? new Date(),
        updatedAt: new Date(),
      })
      .where(eq(contributors.id, master.id))
      .run();
  }
}

sqlite.close();
console.log(`Seeded ${types.length} contribution types and default settings.`);
