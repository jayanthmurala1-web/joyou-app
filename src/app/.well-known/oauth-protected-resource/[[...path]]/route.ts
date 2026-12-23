import { APP_URL, MCP_URL, cors, json } from "@/lib/oauth";

// RFC 9728: says /api/mcp is protected by Joyou's own OAuth server. Catch-all covers the /api/mcp-suffixed form.
export function GET() {
  return json({ resource: MCP_URL, authorization_servers: [APP_URL], scopes_supported: ["joyou"], bearer_methods_supported: ["header"] });
}

export const OPTIONS = () => new Response(null, { status: 204, headers: cors });
