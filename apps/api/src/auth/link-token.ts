import { createHash, randomBytes } from "node:crypto";

/**
 * The hash an Invite's or a Reset link's token is stored as (ADR-0037): its
 * SHA-256, in hex. A token is 32 random bytes, so a plain hash is as good as
 * a slow one, and a lookup by it is a single indexed read.
 */
export const hashLinkToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** A fresh link token, 32 random bytes in base64url, and the hash it is stored as. */
export function newLinkToken(): { token: string; hash: string } {
  const token = randomBytes(32).toString("base64url");
  return { token, hash: hashLinkToken(token) };
}
