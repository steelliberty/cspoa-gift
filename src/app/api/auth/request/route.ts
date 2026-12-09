import { NextResponse, type NextRequest } from "next/server";
import { createMagicLink, normalizeEmail } from "@/lib/auth";
import { isEmailConfigured } from "@/lib/email";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import { z } from "zod";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const schema = z.object({
  email: z.string().trim().email(),
});

export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const ip = clientIp(req.headers);
  if (!rateLimit(`login:${ip}`, 8, 15 * 60_000)) {
    return NextResponse.json(
      { error: "Too many sign-in attempts. Please wait a few minutes." },
      { status: 429 },
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  const email = normalizeEmail(parsed.data.email);

  if (!rateLimit(`login-email:${email}`, 5, 15 * 60_000)) {
    return NextResponse.json(
      { error: "Too many sign-in attempts for this email. Please wait a few minutes." },
      { status: 429 },
    );
  }

  const { url } = await createMagicLink(email);

  return NextResponse.json({
    ok: true,
    // In local/no-SMTP mode, surface the link so the flow is testable.
    devUrl: isEmailConfigured() ? undefined : url,
  });
}
