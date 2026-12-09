import { NextResponse, type NextRequest } from "next/server";
import { logAudit } from "@/lib/audit";
import { getAdminContext } from "@/lib/auth";
import { createInvitation, type InvitationRole } from "@/lib/invitations";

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

  const context = await getAdminContext();
  if (!context) {
    return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role: InvitationRole =
    body.role === "admin" ? "admin" : "contributor";
  const days =
    typeof body.days === "number" && body.days >= 1 && body.days <= 30
      ? Math.floor(body.days)
      : 3;
  const note = typeof body.note === "string" ? body.note.trim() : "";

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  try {
    const result = await createInvitation({
      email,
      role,
      createdBy: context.contributor.id,
      days,
      note,
    });

    logAudit({
      actorId: context.contributor.id,
      action: "invitation_created",
      entity: "invitation",
      entityId: result.invitation.id,
      meta: { email, role, days, emailSent: result.emailSent },
    });

    return NextResponse.json({
      ok: true,
      url: result.url,
      emailSent: result.emailSent,
    });
  } catch (error) {
    console.error("[admin/invitations] failed", error);
    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Could not create the invitation.",
      },
      { status: 400 },
    );
  }
}
