"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { requireContributor } from "@/lib/auth";

const profileSchema = z.object({
  businessName: z.string().trim().max(200).optional().default(""),
  repName: z.string().trim().min(2, "Required").max(200),
  addressLine1: z.string().trim().min(3, "Required").max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2, "Required").max(120),
  state: z.string().trim().min(2, "Required").max(120),
  postalCode: z.string().trim().min(3, "Required").max(20),
  country: z.string().trim().min(2).max(2).default("US"),
  phone: z.string().trim().min(7, "Required").max(40),
});

export async function updateProfile(formData: FormData) {
  const contributor = await requireContributor();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));

  if (!parsed.success) {
    redirect("/account/profile?error=invalid");
  }

  const data = parsed.data;
  db.update(contributors)
    .set({
      businessName: data.businessName || null,
      repName: data.repName,
      addressLine1: data.addressLine1,
      addressLine2: data.addressLine2 || null,
      city: data.city,
      state: data.state,
      postalCode: data.postalCode,
      country: data.country,
      phone: data.phone,
      updatedAt: new Date(),
    })
    .where(eq(contributors.id, contributor.id))
    .run();

  revalidatePath("/account");
  redirect("/account?updated=1");
}
