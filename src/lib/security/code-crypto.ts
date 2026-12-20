import { createCipheriv, createDecipheriv, randomBytes, randomInt, timingSafeEqual } from "node:crypto";

export function validateCode(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}$/.test(value);
}
export function generateCode(): string {
  return String(randomInt(10000)).padStart(4, "0");
}
function key(): Buffer {
  const value = process.env.ACCOUNT_CODE_ENCRYPTION_KEY ?? "";
  if (!/^[a-fA-F0-9]{64}$/.test(value)) throw new Error("Account code encryption is not configured");
  return Buffer.from(value, "hex");
}
export function encryptCode(code: string, userId: string): string {
  if (!validateCode(code)) throw new Error("Use exactly four digits");
  const nonce = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), nonce);
  cipher.setAAD(Buffer.from(`axis:account-code:v1:${userId}`));
  const ciphertext = Buffer.concat([cipher.update(code, "utf8"), cipher.final()]);
  return ["v1", nonce.toString("base64"), cipher.getAuthTag().toString("base64"), ciphertext.toString("base64")].join(":");
}
export function decryptCode(value: string, userId: string): string {
  const [version, iv, tag, data] = value.split(":");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Invalid encrypted code");
  const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64"));
  decipher.setAAD(Buffer.from(`axis:account-code:v1:${userId}`));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  const code = Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
  if (!validateCode(code)) throw new Error("Invalid encrypted code");
  return code;
}
export function matchesCode(input: string, encrypted: string, userId: string): boolean {
  if (!validateCode(input)) return false;
  return timingSafeEqual(Buffer.from(input), Buffer.from(decryptCode(encrypted, userId)));
}
