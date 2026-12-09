import { sendEmail } from "./email";
import { emailLogoHtml } from "./email-brand";
import { env } from "./env";
import { escapeHtml } from "./html";
import { getSetting } from "./settings";

type RoleNotice = {
  email: string;
  name?: string | null;
  actorEmail: string;
};

function greeting(name?: string | null): string {
  const clean = name?.trim();
  return clean ? `Hello ${clean},` : "Hello,";
}

async function sendRoleNotice(input: {
  to: string;
  name?: string | null;
  actorEmail: string;
  kind: string;
  subject: string;
  paragraphs: string[];
}): Promise<boolean> {
  const org = getSetting("org_name");
  const name = input.name?.trim() || null;
  const body = [greeting(name), ...input.paragraphs];

  try {
    await sendEmail({
      to: [input.to],
      kind: input.kind,
      subject: input.subject,
      text: [
        ...body,
        "",
        `This change was made by ${input.actorEmail}.`,
        `If you were not expecting it, contact ${org} immediately.`,
        "",
        env.appUrl,
      ].join("\n"),
      html: `
        ${emailLogoHtml()}
        ${body.map((line) => `<p>${escapeHtml(line)}</p>`).join("\n")}
        <p>This change was made by <strong>${escapeHtml(input.actorEmail)}</strong>.</p>
        <p>If you were not expecting it, contact ${escapeHtml(org)} immediately.</p>
        <p><a href="${escapeHtml(env.appUrl)}">${escapeHtml(env.appUrl)}</a></p>
      `,
    });
    return true;
  } catch (error) {
    console.error(`[role-notice] ${input.kind} email failed`, error);
    return false;
  }
}

export function notifyAdminPromoted(input: RoleNotice): Promise<boolean> {
  return sendRoleNotice({
    to: input.email,
    name: input.name,
    actorEmail: input.actorEmail,
    kind: "admin_promoted_notice",
    subject: "You now have admin access to CSPOA Contributions",
    paragraphs: [
      "Your CSPOA Contributions account has been granted administrator access.",
      "Administrator accounts require two-factor authentication. The next time you sign in, you will be asked to set up 2FA before you can open the admin area. Add the setup key to your authenticator or password manager, then enter the 6-digit code.",
      "As an administrator you can create invitations, review contributions, and manage settings. Contributor accounts remain magic-link only and do not use 2FA.",
    ],
  });
}

export function notifyAdminDemoted(input: RoleNotice): Promise<boolean> {
  return sendRoleNotice({
    to: input.email,
    name: input.name,
    actorEmail: input.actorEmail,
    kind: "admin_demoted_notice",
    subject: "Your admin access to CSPOA Contributions was removed",
    paragraphs: [
      "Your CSPOA Contributions account no longer has administrator access.",
      "Any two-factor authentication enrollment for the admin area was also cleared.",
      "You can still sign in as a contributor with your email link. If you believe this was a mistake, contact the organization.",
    ],
  });
}

export function notifyTotpReset(input: RoleNotice): Promise<boolean> {
  return sendRoleNotice({
    to: input.email,
    name: input.name,
    actorEmail: input.actorEmail,
    kind: "admin_totp_reset_notice",
    subject: "Your CSPOA Contributions admin 2FA was reset",
    paragraphs: [
      "Two-factor authentication for your CSPOA Contributions admin account has been reset.",
      "On your next sign-in you will be asked to enroll an authenticator again before you can open the admin area.",
      "If you did not request this, contact the organization immediately.",
    ],
  });
}
