import { requireAdmin } from "@/lib/auth";
import {
  contributionsCsv,
  getAllContributions,
} from "@/lib/contributions";
import { csvResponse } from "@/lib/csv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  await requireAdmin();
  const rows = getAllContributions();
  const date = new Date().toISOString().slice(0, 10);

  return csvResponse(`cspoa-all-contributions-${date}.csv`, contributionsCsv(rows));
}
