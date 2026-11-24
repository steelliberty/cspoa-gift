import { requireContributor } from "@/lib/auth";
import {
  contributionsCsv,
  getContributorContributions,
} from "@/lib/contributions";
import { csvResponse } from "@/lib/csv";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const contributor = await requireContributor();
  const rows = getContributorContributions(contributor.id);
  const date = new Date().toISOString().slice(0, 10);

  return csvResponse(
    `cspoa-contributions-${date}.csv`,
    contributionsCsv(rows),
  );
}
