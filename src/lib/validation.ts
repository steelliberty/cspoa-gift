import { z } from "zod";
import { formatCents, isValidIsoDate, parseAmountToCents, todayIso } from "./money";
import { env } from "./env";

export const contributionInputSchema = z.object({
  businessName: z.string().trim().max(200).optional().default(""),
  repName: z.string().trim().min(2, "Enter the contributor or representative name").max(200),
  addressLine1: z.string().trim().min(3, "Enter a street address").max(200),
  addressLine2: z.string().trim().max(200).optional().default(""),
  city: z.string().trim().min(2, "Enter a city").max(120),
  state: z.string().trim().min(2, "Enter a state").max(120),
  postalCode: z.string().trim().min(3, "Enter a postal code").max(20),
  country: z.string().trim().min(2).max(2).default("US"),
  phone: z.string().trim().min(7, "Enter a contact phone").max(40),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  typeId: z.string().trim().min(1, "Select a contribution type"),
  typeOther: z.string().trim().max(200).optional().default(""),
  occurredOn: z
    .string()
    .refine(isValidIsoDate, "Enter a valid contribution date")
    .refine((value) => value <= todayIso(), "Date cannot be in the future"),
  amount: z
    .string()
    .trim()
    .min(1, "Enter an amount")
    .refine(
      (value) => parseAmountToCents(value) !== null,
      "Enter a valid amount",
    )
    .refine(
      (value) => {
        const cents = parseAmountToCents(value);
        return cents !== null && cents >= env.minContributionCents;
      },
      `Enter at least ${formatCents(env.minContributionCents)}`,
    ),
  description: z.string().trim().min(2, "Enter a description").max(500),
  methods: z
    .array(z.enum(["card", "ach"]))
    .min(1, "Choose at least one payment method"),
  agree: z.boolean().refine((value) => value === true, {
    message: "Please acknowledge the contribution statement",
  }),
});

export type ContributionInput = z.infer<typeof contributionInputSchema>;

export const signupProfileSchema = contributionInputSchema.pick({
  businessName: true,
  repName: true,
  addressLine1: true,
  addressLine2: true,
  city: true,
  state: true,
  postalCode: true,
  country: true,
  phone: true,
});

export type SignupProfile = z.infer<typeof signupProfileSchema>;
