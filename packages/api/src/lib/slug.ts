import { randomBytes } from "node:crypto";

const SLUG_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";

export function generateSlug(length = 6): string {
  const bytes = randomBytes(length);
  let slug = "";
  for (let i = 0; i < length; i++) {
    slug += SLUG_CHARS[bytes[i]! % SLUG_CHARS.length];
  }
  return slug;
}

export function generateToken(bytes = 24): string {
  return randomBytes(bytes).toString("hex");
}