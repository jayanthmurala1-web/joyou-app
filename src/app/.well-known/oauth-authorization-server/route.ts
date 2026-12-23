import { APP_URL, cors, json } from "@/lib/oauth";

// RFC 8414: tells MCP clients where to register, log in and get tokens.
export function GET() {
  return json({
    issuer: APP_URL,
    authorization_endpoint: `${APP_URL}/oauth/authorize`,
    token_endpoint: `${APP_URL}/api/oauth/token`,
    registration_endpoint: `${APP_URL}/api/oauth/register`,
    response_types_supported: ["code"],
    grant_types_supported: ["authorization_code", "refresh_token"],
    code_challenge_methods_supported: ["S256"],
    token_endpoint_auth_methods_supported: ["none"],
    scopes_supported: ["joyou"],
  });
}

export const OPTIONS = () => new Response(null, { status: 204, headers: cors });
