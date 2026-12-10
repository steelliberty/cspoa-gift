import { NextResponse } from "next/server";
import { sqlite } from "@/db";
import { env } from "@/lib/env";
import { isMockPayments } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    sqlite.prepare("select 1").get();
    return NextResponse.json({
      ok: true,
      payments: isMockPayments() ? "mock" : "stripe",
      minContributionCents: env.minContributionCents,
    });
  } catch (error) {
    return NextResponse.json(
      { ok: false, error: error instanceof Error ? error.message : "db error" },
      { status: 500 },
    );
  }
}
