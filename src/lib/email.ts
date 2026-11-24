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
  return Boolean(env.email.smtpUrl || env.email.host);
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

/**
 * Sends an email through SMTP when configured. With no SMTP config the message
 * is logged to stdout and recorded in email_log, so local development and the
 * first deployment can be exercised without a mail provider.
 */
export async function sendEmail(mail: Mail): Promise<{ logged: boolean }> {
  const to = [...new Set(mail.to.map((item) => item.trim()).filter(Boolean))];
  if (to.length === 0) {
    logEmail(mail, "failed", "No recipients");
    throw new Error("No email recipients");
  }

  const transport = getTransport();

  if (!transport) {
    console.info(
      `\n[email:logged] kind=${mail.kind}\n  to: ${to.join(", ")}\n  subject: ${mail.subject}\n  text:\n${mail.text}\n`,
    );
    logEmail(mail, "logged");
    return { logged: true };
  }

  try {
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
