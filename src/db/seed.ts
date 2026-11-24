import { SETTING_DEFAULTS } from "../lib/setting-defaults";
import { db, sqlite } from "./index";
import { contributionTypes, settings } from "./schema";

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

sqlite.close();
console.log(`Seeded ${types.length} contribution types and default settings.`);
