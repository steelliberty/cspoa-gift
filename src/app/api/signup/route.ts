import { eq } from "drizzle-orm";
import { NextResponse, type NextRequest } from "next/server";
import { db } from "@/db";
import { contributors } from "@/db/schema";
import { logAudit } from "@/lib/audit";
import { createMagicLink } from "@/lib/auth";
import { isEmailConfigured } from "@/lib/email";
import { env } from "@/lib/env";
import {
  markInvitationUsed,
  validateInvitation,
} from "@/lib/invitations";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { signupProfileSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (!origin || !host) return true;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export async function POST(req: NextRequest) {
  if (!sameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = clientIp(req.headers);
  if (!rateLimit(`signup:${ip}`, 10, 15 * 60_000)) {
    return NextResponse.json(
      { error: "Too many attempts. Please wait a few minutes." },
      { status: 429 },
    );
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const invite = typeof body.invite === "string" ? body.invite : "";
  const validation = validateInvitation(invite);
  if (!validation.ok) {
    return NextResponse.json(
      { error: "This invitation is invalid, expired, or already used." },
      { status: 400 },
    );
  }

  const { invitation } = validation;
  if (invitation.email === env.masterAdminEmail) {
    return NextResponse.json(
      { error: "This address is managed by the master admin bootstrap." },
      { status: 400 },
    );
  }

  const parsed = signupProfileSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please correct the highlighted fields.",
        fieldErrors: parsed.error.flatten().fieldErrors,
      },
      { status: 400 },
    );
  }

  const profile = parsed.data;
  const existing = db
    .select()
    .from(contributors)
    .where(eq(contributors.email, invitation.email))
    .limit(1)
    .all()[0];

  if (existing) {
    if (existing.status === "active") {
      return NextResponse.json(
        {
          error:
            "An account already exists for this email. Please sign in instead.",
        },
        { status: 409 },
      );
    }
    if (existing.status === "disabled") {
      return NextResponse.json(
        { error: "This account is disabled. Please contact CSPOA." },
        { status: 403 },
      );
    }
  }

  const values = {
    email: invitation.email,
    businessName: profile.businessName || null,
    repName: profile.repName,
    addressLine1: profile.addressLine1,
    addressLine2: profile.addressLine2 || null,
    city: profile.city,
    state: profile.state,
    postalCode: profile.postalCode,
    country: profile.country,
    phone: profile.phone,
    role: invitation.role,
    status: "pending" as const,
    isAdmin: invitation.role === "admin",
    emailVerifiedAt: null,
    updatedAt: new Date(),
  };

  let contributorId: string;
  if (existing) {
    db.update(contributors)
      .set(values)
      .where(eq(contributors.id, existing.id))
      .run();
    contributorId = existing.id;
  } else {
    const inserted = db
      .insert(contributors)
      .values(values)
      .returning()
      .all()[0];
    contributorId = inserted.id;
  }

  try {
    const link = await createMagicLink(invitation.email, "signup");
    markInvitationUsed(invitation.id);
    logAudit({
      actorId: contributorId,
      action: "invitation_signup",
      entity: "contributor",
      entityId: contributorId,
      meta: { invitationId: invitation.id, role: invitation.role },
    });
    return NextResponse.json({
      ok: true,
      devUrl: isEmailConfigured() ? undefined : link.url,
    });
  } catch (error) {
    console.error("[signup] verification email failed", error);
    return NextResponse.json(
      {
        error:
          "Your details were saved, but we could not send the verification email. Please try again or contact CSPOA.",
      },
      { status: 502 },
    );
  }
}
