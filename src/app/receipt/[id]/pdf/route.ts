import { redirect } from "next/navigation";
import {
  buildReceiptData,
  getContributionWithContributor,
} from "@/lib/contributions";
import { buildReceiptPdf } from "@/lib/receipt";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  const session = await getSession();
  if (!session) redirect("/login");

  const row = getContributionWithContributor(id);
  if (!row) return new Response("Not found", { status: 404 });
  if (row.contributor.id !== session.contributorId && !session.isAdmin) {
    return new Response("Not found", { status: 404 });
  }
  if (!row.contribution.receiptNumber) {
    return new Response("Receipt not available", { status: 404 });
  }

  const settings = getSettings();
  const data = buildReceiptData(row.contribution, row.contributor);
  const pdf = await buildReceiptPdf(
    data,
    settings.org_name,
    settings.disclaimer,
  );

  return new Response(new Uint8Array(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="${data.receiptNumber}.pdf"`,
      "Cache-Control": "no-store",
    },
  });
}
