import PDFDocument from "pdfkit";
import { escapeHtml } from "./html";
import { formatCents } from "./money";

export type ReceiptData = {
  receiptNumber: string;
  contributedOn: string;
  issuedOn: string;
  contributor: {
    businessName?: string | null;
    repName: string;
    email: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string | null;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  typeName: string;
  description: string;
  amountCents: number;
  currency: string;
  method: string;
  status: string;
  providerRef?: string | null;
};

export function methodLabel(method: string): string {
  switch (method) {
    case "ach":
      return "ACH bank transfer";
    case "card":
      return "Card";
    default:
      return method;
  }
}

export function statusLabel(status: string): string {
  switch (status) {
    case "succeeded":
      return "Paid";
    case "pending":
      return "Processing";
    case "failed":
      return "Failed";
    case "refunded":
      return "Refunded";
    case "canceled":
      return "Canceled";
    default:
      return status;
  }
}

function addressLines(contributor: ReceiptData["contributor"]): string[] {
  return [
    contributor.businessName || undefined,
    contributor.repName,
    contributor.addressLine1,
    contributor.addressLine2 || undefined,
    `${contributor.city}, ${contributor.state} ${contributor.postalCode}`,
    contributor.country,
    contributor.email,
    contributor.phone,
  ].filter((line): line is string => Boolean(line && line.trim()));
}

export function receiptText(
  data: ReceiptData,
  orgName: string,
  disclaimer: string,
): string {
  return [
    orgName,
    "CONTRIBUTION RECEIPT",
    "",
    `Receipt number: ${data.receiptNumber}`,
    `Date of contribution: ${data.contributedOn}`,
    `Issued: ${data.issuedOn}`,
    "",
    "CONTRIBUTOR",
    ...addressLines(data.contributor),
    "",
    "DETAILS",
    `Description: ${data.description}`,
    `Contribution type: ${data.typeName}`,
    `Payment method: ${methodLabel(data.method)}`,
    `Status: ${statusLabel(data.status)}`,
    ...(data.providerRef ? [`Reference: ${data.providerRef}`] : []),
    "",
    `AMOUNT: ${formatCents(data.amountCents, data.currency)}`,
    "",
    disclaimer,
  ].join("\n");
}

export function receiptHtml(
  data: ReceiptData,
  orgName: string,
  disclaimer: string,
): string {
  const rows = [
    ["Receipt number", data.receiptNumber],
    ["Date of contribution", data.contributedOn],
    ["Contribution type", data.typeName],
    ["Payment method", methodLabel(data.method)],
    ["Status", statusLabel(data.status)],
    ...(data.providerRef ? [["Reference", data.providerRef]] : []),
  ];

  return `
  <div style="font-family:Arial,Helvetica,sans-serif;color:#0f172a;max-width:640px;margin:0 auto">
    <h1 style="font-size:20px;margin:0 0 4px">${escapeHtml(orgName)}</h1>
    <p style="margin:0 0 24px;color:#475569">Contribution Receipt</p>
    <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
      ${rows
        .map(
          ([label, value]) =>
            `<tr><td style="padding:6px 0;color:#64748b;width:45%">${escapeHtml(
              label,
            )}</td><td style="padding:6px 0;font-weight:600">${escapeHtml(
              value,
            )}</td></tr>`,
        )
        .join("")}
    </table>
    <h2 style="font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#64748b;margin:0 0 8px">Contributor</h2>
    <p style="margin:0 0 20px;line-height:1.6">${addressLines(data.contributor)
      .map((line) => escapeHtml(line))
      .join("<br/>")}</p>
    <h2 style="font-size:13px;text-transform:uppercase;letter-spacing:.06em;color:#64748b;margin:0 0 8px">Contribution</h2>
    <p style="margin:0 0 4px">${escapeHtml(data.description)}</p>
    <p style="font-size:24px;font-weight:700;margin:12px 0 24px">${escapeHtml(
      formatCents(data.amountCents, data.currency),
    )}</p>
    <p style="font-size:11px;color:#64748b;line-height:1.6;border-top:1px solid #e2e8f0;padding-top:12px">${escapeHtml(
      disclaimer,
    )}</p>
  </div>`;
}

export function buildReceiptPdf(
  data: ReceiptData,
  orgName: string,
  disclaimer: string,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({ size: "LETTER", margin: 54 });
    const chunks: Buffer[] = [];

    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);

    const left = 54;
    const right = 612 - 54;
    let y = 54;

    doc.font("Helvetica-Bold").fontSize(20).fillColor("#0f172a");
    doc.text(orgName, left, y);
    y += 26;
    doc.font("Helvetica").fontSize(12).fillColor("#475569");
    doc.text("Contribution Receipt", left, y);
    y += 30;

    doc.fontSize(10).fillColor("#0f172a");
    doc.text(`Receipt number: ${data.receiptNumber}`, left, y);
    doc.text(`Date of contribution: ${data.contributedOn}`, right - 200, y, {
      width: 200,
      align: "right",
    });
    y += 24;

    doc
      .moveTo(left, y)
      .lineTo(right, y)
      .strokeColor("#e2e8f0")
      .lineWidth(1)
      .stroke();
    y += 16;

    doc.font("Helvetica-Bold").fontSize(11).text("Contributor", left, y);
    y += 16;
    doc.font("Helvetica").fontSize(10);
    for (const line of addressLines(data.contributor)) {
      doc.text(line, left, y, { width: right - left });
      y += 14;
    }

    y += 12;
    doc.font("Helvetica-Bold").fontSize(11);
    doc.text("Description", left, y);
    doc.text("Amount", right - 120, y, { width: 120, align: "right" });
    y += 16;

    doc.font("Helvetica").fontSize(10);
    doc.text(data.description, left, y, { width: 320 });
    doc.text(formatCents(data.amountCents, data.currency), right - 120, y, {
      width: 120,
      align: "right",
    });
    y += 22;

    doc.text(`Contribution type: ${data.typeName}`, left, y);
    y += 14;
    doc.text(`Payment method: ${methodLabel(data.method)}`, left, y);
    y += 14;
    doc.text(`Status: ${statusLabel(data.status)}`, left, y);
    y += 14;
    if (data.providerRef) {
      doc.text(`Reference: ${data.providerRef}`, left, y);
      y += 14;
    }

    y += 12;
    doc.rect(left, y, right - left, 36).fill("#f1f5f9");
    doc
      .fillColor("#0f172a")
      .font("Helvetica-Bold")
      .fontSize(12)
      .text("Total contribution", left + 12, y + 12);
    doc.text(formatCents(data.amountCents, data.currency), right - 132, y + 12, {
      width: 120,
      align: "right",
    });

    y += 52;
    doc
      .font("Helvetica")
      .fontSize(9)
      .fillColor("#475569")
      .text(disclaimer, left, y, { width: right - left });

    doc
      .fontSize(8)
      .fillColor("#94a3b8")
      .text(`Issued ${data.issuedOn} · CSPOA Contributions`, left, 720);

    doc.end();
  });
}
