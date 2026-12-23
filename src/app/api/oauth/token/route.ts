import { cors, exchangeCode, json, oauthError, refreshTokens } from "@/lib/oauth";

export async function POST(req: Request) {
  const form = Object.fromEntries(new URLSearchParams(await req.text())) as Record<string, string | undefined>;
  if (form.grant_type === "authorization_code") {
    const tokens = await exchangeCode(form);
    return tokens ? json(tokens) : oauthError("invalid_grant", "Code is invalid, expired, already used, or PKCE failed.");
  }
  if (form.grant_type === "refresh_token") {
    const tokens = await refreshTokens(form);
    return tokens ? json(tokens) : oauthError("invalid_grant", "Refresh token is invalid or expired.");
  }
  return oauthError("unsupported_grant_type", "Use authorization_code or refresh_token.");
}

export const OPTIONS = () => new Response(null, { status: 204, headers: cors });
