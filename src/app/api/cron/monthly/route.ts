import { NextResponse, type NextRequest } from "next/server";
import { env } from "@/lib/env";
import { sendMonthlyReport } from "@/lib/monthly";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function authorized(req: NextRequest): boolean {
  if (!env.cronSecret) return false;
  const header = req.headers.get("authorization") ?? "";
  return header === `Bearer ${env.cronSecret}`;
}

async function run(req: NextRequest) {
  if (!authorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const yearParam = req.nextUrl.searchParams.get("year");
  const monthParam = req.nextUrl.searchParams.get("month");
  const year = yearParam ? Number(yearParam) : undefined;
  const month = monthParam ? Number(monthParam) : undefined;

  if (
    (year !== undefined && (!Number.isInteger(year) || year < 2000)) ||
    (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12))
  ) {
    return NextResponse.json({ error: "Invalid year/month" }, { status: 400 });
  }

  try {
    const result = await sendMonthlyReport(year, month);
    return NextResponse.json(result);
  } catch (error) {
    console.error("[cron/monthly] failed", error);
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Failed" },
      { status: 500 },
    );
  }
}

export async function GET(req: NextRequest) {
  return run(req);
}

export async function POST(req: NextRequest) {
  return run(req);
}
