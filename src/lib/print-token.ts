import { createHmac, timingSafeEqual } from "node:crypto";

// A short-lived signed link that lets Joyou's own remote browser open one resume's print page without a login
// (that browser isn't signed in). The link names the user and job, expires fast, and can't be forged without the key.
export type PrintClaim = { u: string; j: string; e: number }; // user id, job id, expiry (ms since epoch)

const mac = (body: string, key: string) => createHmac("sha256", key).update(body).digest("base64url");

export function signPrint(claim: PrintClaim, key: string): string {
  const body = Buffer.from(JSON.stringify(claim)).toString("base64url");
  return `${body}.${mac(body, key)}`;
}

/** The claim if the token is genuine and not expired; otherwise null. */
export function verifyPrint(token: string, key: string, now = Date.now()): PrintClaim | null {
  const [body, sig, extra] = token.split(".");
  if (!body || !sig || extra !== undefined) return null;
  const want = Buffer.from(mac(body, key)), got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const c = JSON.parse(Buffer.from(body, "base64url").toString()) as PrintClaim;
    return typeof c.u === "string" && typeof c.j === "string" && typeof c.e === "number" && c.e > now ? c : null;
  } catch { return null; }
}
