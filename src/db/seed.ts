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

// Promote existing bootstrap admins and mark them verified. The master is
// configured by MASTER_ADMIN_EMAIL (falling back to the first ADMIN_EMAILS).
for (const email of env.adminEmails) {
  const existing = db
    .select()
    .from(contributors)
    .where(eq(contributors.email, email))
    .limit(1)
    .all()[0];
  if (!existing) continue;

  const role: "admin" | "master" =
    email === env.masterAdminEmail ? "master" : "admin";
  db.update(contributors)
    .set({
      role,
      isAdmin: true,
      status: "active",
      emailVerifiedAt: existing.emailVerifiedAt ?? new Date(),
      updatedAt: new Date(),
    })
    .where(eq(contributors.id, existing.id))
    .run();
}

sqlite.close();
console.log(`Seeded ${types.length} contribution types and default settings.`);
