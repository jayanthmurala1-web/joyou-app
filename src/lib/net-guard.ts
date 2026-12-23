import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

// SSRF guard for user-supplied URLs: Joyou's server must never be steered into private/internal networks
// (cloud metadata at 169.254.169.254, localhost services, office LANs).

const v4 = (ip: string) => ip.split(".").map(Number);
export function isPrivateIp(ip: string): boolean {
  ip = ip.toLowerCase();
  // IPv4-mapped IPv6, dotted (::ffff:10.0.0.5) or hex as the URL parser writes it (::ffff:a00:5).
  const hex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/);
  if (hex) { const [h, l] = [parseInt(hex[1], 16), parseInt(hex[2], 16)]; ip = `${h >> 8}.${h & 255}.${l >> 8}.${l & 255}`; }
  else if (ip.startsWith("::ffff:")) ip = ip.slice(7);
  if (isIP(ip) === 4) {
    const [a, b] = v4(ip);
    return a === 0 || a === 10 || a === 127 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) || a >= 224;
  }
  const x = ip;
  // Unspecified, loopback, unique-local (fc/fd), link/site-local (fe8-fef), multicast, NAT64 and 6to4 (both can embed IPv4).
  return x === "::" || x === "::1" || /^(fc|fd|fe[89a-f]|ff)/.test(x) || x.startsWith("64:ff9b:") || x.startsWith("2002:") || isIP(x) === 0;
}

const devLocalhost = () => /^http:\/\/localhost(:\d+)?$/.test(process.env.APP_URL ?? "");

/** Throws if the URL isn't a public https address (http://localhost allowed only when Joyou itself runs on localhost). */
export async function assertPublicUrl(raw: string | URL) {
  const u = new URL(raw);
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
  if (local && devLocalhost()) return u;
  if (u.protocol !== "https:") throw new Error("Only https:// MCP servers are allowed.");
  const host = u.hostname.replace(/^\[|\]$/g, "");
  const ips = isIP(host) ? [host] : (await lookup(host, { all: true })).map(a => a.address);
  if (!ips.length || ips.some(isPrivateIp)) throw new Error("That address points to a private network.");
  return u;
}

// shortcut: checks DNS before each request but not DNS rebinding between check and connect; pin resolved IPs before scale.
// Redirects are refused, so a public server can't bounce Joyou to an internal address.
export const guardedFetch = async (input: string | URL | Request, init?: RequestInit) => {
  const url = input instanceof Request ? input.url : input;
  await assertPublicUrl(url);
  return fetch(input, { ...init, redirect: "error", signal: init?.signal ?? AbortSignal.timeout(20_000) });
};
