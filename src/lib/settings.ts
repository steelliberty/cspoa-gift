import { eq } from "drizzle-orm";
import { db } from "@/db";
import { settings } from "@/db/schema";
import {
  SETTING_DEFAULTS,
  type SettingKey,
} from "./setting-defaults";

export { SETTING_DEFAULTS, type SettingKey } from "./setting-defaults";

export function getSetting(key: SettingKey): string {
  const row = db
    .select()
    .from(settings)
    .where(eq(settings.key, key))
    .limit(1)
    .all()[0];
  return row?.value ?? SETTING_DEFAULTS[key];
}

export function getSettings(): Record<SettingKey, string> {
  const rows = db.select().from(settings).all();
  const map = new Map(rows.map((row) => [row.key, row.value]));
  const result = {} as Record<SettingKey, string>;
  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    result[key] = map.get(key) ?? SETTING_DEFAULTS[key];
  }
  return result;
}

export function setSetting(key: SettingKey, value: string) {
  db.insert(settings)
    .values({ key, value, updatedAt: new Date() })
    .onConflictDoUpdate({
      target: settings.key,
      set: { value, updatedAt: new Date() },
    })
    .run();
}

/** Parse a comma/newline/semicolon separated setting into a clean list. */
export function getListSetting(key: SettingKey): string[] {
  return getSetting(key)
    .split(/[,\n;]/)
    .map((item) => item.trim())
    .filter(Boolean);
}
