"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/db";
import { contributionTypes } from "@/db/schema";
import { requireAdmin } from "@/lib/auth";
import { sendMonthlyReport } from "@/lib/monthly";
import { SETTING_DEFAULTS, setSetting, type SettingKey } from "@/lib/settings";

export async function addType(formData: FormData) {
  await requireAdmin();

  const name = String(formData.get("name") ?? "").trim();
  const sortOrder = Number(formData.get("sortOrder") ?? 0) || 0;

  if (name.length < 2) redirect("/admin/types?error=name");

  let duplicate = false;
  try {
    db.insert(contributionTypes).values({ name, sortOrder }).run();
  } catch {
    duplicate = true;
  }

  if (duplicate) redirect("/admin/types?error=duplicate");

  revalidatePath("/admin/types");
  revalidatePath("/contribute");
  redirect("/admin/types?added=1");
}

export async function toggleType(formData: FormData) {
  await requireAdmin();

  const id = String(formData.get("id") ?? "");
  const active = String(formData.get("active") ?? "") === "1";
  if (!id) redirect("/admin/types");

  db.update(contributionTypes)
    .set({ active })
    .where(eq(contributionTypes.id, id))
    .run();

  revalidatePath("/admin/types");
  revalidatePath("/contribute");
  redirect("/admin/types");
}

export async function saveSettings(formData: FormData) {
  await requireAdmin();

  for (const key of Object.keys(SETTING_DEFAULTS) as SettingKey[]) {
    if (key === "allow_other_type") {
      setSetting(key, formData.get(key) ? "1" : "0");
      continue;
    }
    const value = formData.get(key);
    if (typeof value === "string") {
      setSetting(key, value.trim());
    }
  }

  revalidatePath("/", "layout");
  redirect("/admin/settings?saved=1");
}

export async function sendReportNow(formData: FormData) {
  await requireAdmin();

  const monthValue = String(formData.get("month") ?? "");
  const [year, month] = monthValue.split("-").map(Number);

  if (!year || !month || month < 1 || month > 12) {
    redirect("/admin/contributions?report=invalid");
  }

  let ok = true;
  try {
    await sendMonthlyReport(year, month);
  } catch (error) {
    console.error("[admin] monthly report failed", error);
    ok = false;
  }

  redirect(`/admin/contributions?report=${ok ? "sent" : "error"}`);
}
