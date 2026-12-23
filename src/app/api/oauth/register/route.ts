import { db } from "@/lib/db";
import { ClientRegistration, cors, json, oauthError } from "@/lib/oauth";
import { randomToken } from "@/lib/oauth-core";
import { clientIp, rateLimit } from "@/lib/rate-limit";

// RFC 7591 dynamic registration: Claude registers itself, so nobody creates apps by hand.
export async function POST(req: Request) {
  if (!(await rateLimit(`oauth-register:${clientIp(req)}`, 10, 3600_000))) return Response.json({ error: "slow_down", error_description: "Too many registrations. Try again later." }, { status: 429 });
  const parsed = ClientRegistration.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return oauthError("invalid_redirect_uri", parsed.error.issues[0].message);

  const clientId = randomToken();
  // Unapproved registrations expire after a day (TTL index); approving one extends it (issueCode).
  const now = new Date();
  const { redirect_uris, client_name } = parsed.data;
  await (await db()).collection("oauth_clients").insertOne({ _id: clientId as never, redirect_uris, client_name: client_name ?? "AI app", createdAt: now, expiresAt: new Date(now.getTime() + 24 * 3600_000) });
  return json({
    client_id: clientId, client_id_issued_at: Math.floor(now.getTime() / 1000), client_name: client_name ?? "AI app", redirect_uris,
    token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"],
  }, 201);
}

export const OPTIONS = () => new Response(null, { status: 204, headers: cors });
