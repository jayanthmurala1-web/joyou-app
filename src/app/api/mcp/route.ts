import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { buildMcpServer } from "@/lib/mcp-tools";
import { APP_URL, cors, userFromBearer } from "@/lib/oauth";

// Stateless MCP over Streamable HTTP: one server per request, user taken from the OAuth bearer token.
async function handle(req: Request) {
  const userId = await userFromBearer(req);
  if (!userId) {
    return Response.json({ error: "invalid_token", error_description: "Connect Joyou again." }, {
      status: 401,
      // Points the client at our OAuth discovery so it can start the login flow.
      headers: { ...cors, "WWW-Authenticate": `Bearer resource_metadata="${APP_URL}/.well-known/oauth-protected-resource"` },
    });
  }
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  await buildMcpServer(userId).connect(transport);
  const res = await transport.handleRequest(req);
  for (const [k, v] of Object.entries(cors)) res.headers.set(k, v);
  return res;
}

export const GET = handle;
export const POST = handle;
export const DELETE = handle;
export const OPTIONS = () => new Response(null, { status: 204, headers: { ...cors, "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS", "Access-Control-Expose-Headers": "WWW-Authenticate, Mcp-Session-Id" } });
