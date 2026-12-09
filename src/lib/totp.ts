import crypto from "node:crypto";
import QRCode from "qrcode";
import { generateSecret, generateURI, verify } from "otplib";
import { env } from "./env";

const key = crypto
  .createHash("sha256")
  .update(`cspoa-totp:${env.sessionSecret}`)
  .digest();

export function generateTotpSecret(): string {
  return generateSecret();
}

export function totpKeyUri(email: string, secret: string): string {
  return generateURI({
    issuer: "CSPOA Contributions",
    label: email,
    secret,
    strategy: "totp",
  });
}

export function totpQrDataUrl(uri: string): Promise<string> {
  return QRCode.toDataURL(uri, { margin: 1, width: 240 });
}

export async function verifyTotpCode(
  secret: string,
  code: string,
): Promise<boolean> {
  const token = code.replace(/[\s-]/g, "");
  if (!/^\d{6}$/.test(token)) return false;
  const result = await verify({ secret, token, epochTolerance: 30 });
  return result.valid;
}

/** AES-256-GCM at rest. The key is derived from SESSION_SECRET. */
export function encryptTotpSecret(secret: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([
    cipher.update(secret, "utf8"),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return [iv, tag, encrypted].map((part) => part.toString("base64")).join(".");
}

export function decryptTotpSecret(value: string): string {
  const [ivB64, tagB64, dataB64] = value.split(".");
  if (!ivB64 || !tagB64 || !dataB64) {
    throw new Error("Invalid TOTP secret");
  }
  const decipher = crypto.createDecipheriv(
    "aes-256-gcm",
    key,
    Buffer.from(ivB64, "base64"),
  );
  decipher.setAuthTag(Buffer.from(tagB64, "base64"));
  return Buffer.concat([
    decipher.update(Buffer.from(dataB64, "base64")),
    decipher.final(),
  ]).toString("utf8");
}
