import { env } from "./env";
import { escapeHtml } from "./html";

/**
 * Absolute URL on purpose: email clients cannot resolve relative image paths.
 * The light logo has a white background and reads well in the white email body.
 */
export function emailLogoHtml(): string {
  const src = `${env.appUrl}/cspoa-logo-light.png`;
  return `<div style="margin:0 0 20px 0;padding:0;background:#ffffff">
    <img src="${escapeHtml(src)}" alt="CSPOA" width="112" style="display:block;width:112px;max-width:100%;height:auto;border:0;outline:none;text-decoration:none" />
  </div>`;
}
