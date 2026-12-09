import { formatCents, monthLabel } from "./money";
import {
  contributionsCsv,
  getContributionsForMonth,
} from "./contributions";
import { sendEmail } from "./email";
import { emailLogoHtml } from "./email-brand";
import { escapeHtml } from "./html";
import { getListSetting, getSettings } from "./settings";

export type MonthlyReportResult = {
  year: number;
  month: number;
  label: string;
  count: number;
  totalCents: number;
  recipients: string[];
};

/**
 * Emails the previous month's settled contributions to the configured owners,
 * with a CSV attachment. This is a second, independent record source alongside
 * Stripe and the app database.
 */
export async function sendMonthlyReport(
  year?: number,
  month?: number,
): Promise<MonthlyReportResult> {
  const now = new Date();
  const previous = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 1, 1),
  );
  const y = year ?? previous.getUTCFullYear();
  const m = month ?? previous.getUTCMonth() + 1;

  const rows = getContributionsForMonth(y, m);
  const totalCents = rows.reduce(
    (sum, row) => sum + row.contribution.amountCents,
    0,
  );
  const recipients = getListSetting("monthly_recipients");
  if (recipients.length === 0) {
    throw new Error("No monthly_recipients configured in settings");
  }

  const settings = getSettings();
  const label = monthLabel(y, m);
  const csv = contributionsCsv(rows);

  const lines = rows.map(
    (row) =>
      `${row.contribution.occurredOn}  ${row.contributor.repName}  ${
        row.contribution.description
      }  ${formatCents(row.contribution.amountCents)}`,
  );

  const text = [
    `${settings.org_name} — contribution activity for ${label}`,
    "",
    `Contributions: ${rows.length}`,
    `Total: ${formatCents(totalCents)}`,
    "",
    ...(lines.length ? lines : ["No settled contributions this month."]),
    "",
    "A CSV copy is attached.",
    "",
    settings.disclaimer,
  ].join("\n");

  const htmlRows = rows
    .map(
      (row) => `
      <tr>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0">${escapeHtml(row.contribution.occurredOn)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0">${escapeHtml(row.contributor.repName)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0">${escapeHtml(row.contribution.description)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e2e8f0;text-align:right">${escapeHtml(formatCents(
          row.contribution.amountCents,
        ))}</td>
      </tr>`,
    )
    .join("");

  await sendEmail({
    to: recipients,
    kind: "monthly_report",
    subject: `${settings.org_name} contributions — ${label}`,
    text,
    html: `
      <div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a">
        ${emailLogoHtml()}
        <h1 style="font-size:18px">${settings.org_name} — ${label}</h1>
        <p><strong>${rows.length}</strong> contribution(s), total <strong>${formatCents(
          totalCents,
        )}</strong>.</p>
        <table style="width:100%;border-collapse:collapse;font-size:12px">
          <thead>
            <tr style="text-align:left;background:#f1f5f9">
              <th style="padding:6px 8px">Date</th>
              <th style="padding:6px 8px">Contributor</th>
              <th style="padding:6px 8px">Description</th>
              <th style="padding:6px 8px;text-align:right">Amount</th>
            </tr>
          </thead>
          <tbody>${htmlRows || '<tr><td colspan="4" style="padding:12px 8px">No settled contributions this month.</td></tr>'}</tbody>
        </table>
        <p style="font-size:11px;color:#64748b;margin-top:20px">${settings.disclaimer}</p>
      </div>`,
    attachments: [
      {
        filename: `cspoa-contributions-${y}-${String(m).padStart(2, "0")}.csv`,
        content: Buffer.from(csv, "utf8"),
        contentType: "text/csv",
      },
    ],
  });

  return { year: y, month: m, label, count: rows.length, totalCents, recipients };
}
