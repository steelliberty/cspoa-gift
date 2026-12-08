import nodemailer, { type Transporter } from "nodemailer";
import { db } from "@/db";
import { emailLog } from "@/db/schema";
import { env } from "./env";

let transporter: Transporter | null | undefined;

function getTransport(): Transporter | null {
  if (transporter !== undefined) return transporter;

  if (env.email.smtpUrl) {
    transporter = nodemailer.createTransport(env.email.smtpUrl);
  } else if (env.email.host) {
    transporter = nodemailer.createTransport({
      host: env.email.host,
      port: env.email.port,
      secure: env.email.secure,
      auth: env.email.user
        ? { user: env.email.user, pass: env.email.pass }
        : undefined,
    });
  } else {
    transporter = null;
  }

  return transporter;
}

export function isEmailConfigured(): boolean {
  return Boolean(env.sendgridApiKey || env.email.smtpUrl || env.email.host);
}

export type MailAttachment = {
  filename: string;
  content: Buffer;
  contentType?: string;
};

export type Mail = {
  to: string[];
  subject: string;
  html: string;
  text: string;
  replyTo?: string;
  attachments?: MailAttachment[];
  kind: string;
  contributionId?: string;
};

function logEmail(mail: Mail, status: "sent" | "failed" | "logged", error?: string) {
  try {
    db.insert(emailLog)
      .values({
        kind: mail.kind,
        recipients: mail.to.join(", "),
        subject: mail.subject,
        status,
        error: error ?? null,
        contributionId: mail.contributionId ?? null,
      })
      .run();
  } catch (logError) {
    console.error("[email] failed to write email_log", logError);
  }
}

/** Parse `Name <email>` or a bare address, tolerating quotes in env files. */
function parseFrom(value: string): { email: string; name?: string } {
  const cleaned = value.trim().replace(/^"(.*)"$/, "$1").trim();
  const match = cleaned.match(/^(.*?)<([^>]+)>$/);
  if (match) {
    return { email: match[2].trim(), name: match[1].trim() || undefined };
  }
  return { email: cleaned };
}

/**
 * SendGrid's HTTP API is used when SENDGRID_API_KEY is set. This is the
 * preferred path on hosts where outbound SMTP ports are blocked.
 */
async function sendViaSendGrid(mail: Mail, to: string[]): Promise<void> {
  const from = parseFrom(env.email.from);
  const replyTo = (mail.replyTo || env.email.replyTo || "").trim();

  const body: Record<string, unknown> = {
    personalizations: [{ to: to.map((email) => ({ email })) }],
    from,
    subject: mail.subject,
    // SendGrid requires text/plain before text/html when both are present.
    content: [
      { type: "text/plain", value: mail.text },
      { type: "text/html", value: mail.html },
    ],
  };

  if (replyTo) body.reply_to = { email: replyTo };

  if (mail.attachments?.length) {
    body.attachments = mail.attachments.map((attachment) => ({
      content: attachment.content.toString("base64"),
      filename: attachment.filename,
      type: attachment.contentType || "application/octet-stream",
      disposition: "attachment",
    }));
  }

  const response = await fetch("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.sendgridApiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`SendGrid ${response.status}: ${text.slice(0, 500)}`);
  }
}

/**
 * Sends email through SendGrid's API, SMTP, or the local log fallback.
 * The fallback keeps development and first-run testing usable without a
 * provider; with no provider, sign-in links are surfaced by the login page.
 */
export async function sendEmail(mail: Mail): Promise<{ logged: boolean }> {
  const to = [...new Set(mail.to.map((item) => item.trim()).filter(Boolean))];
  if (to.length === 0) {
    logEmail(mail, "failed", "No recipients");
    throw new Error("No email recipients");
  }

  try {
    if (env.sendgridApiKey) {
      await sendViaSendGrid(mail, to);
      logEmail(mail, "sent");
      return { logged: false };
    }

    const transport = getTransport();

    if (!transport) {
      console.info(
        `\n[email:logged] kind=${mail.kind}\n  to: ${to.join(", ")}\n  subject: ${mail.subject}\n  text:\n${mail.text}\n`,
      );
      logEmail(mail, "logged");
      return { logged: true };
    }

    await transport.sendMail({
      from: env.email.from,
      to: to.join(", "),
      subject: mail.subject,
      text: mail.text,
      html: mail.html,
      replyTo: mail.replyTo || env.email.replyTo || undefined,
      attachments: mail.attachments,
    });
    logEmail(mail, "sent");
    return { logged: false };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logEmail(mail, "failed", message);
    throw error;
  }
}
