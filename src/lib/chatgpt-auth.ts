import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import type { ObjectId } from "mongodb";
import { createRemoteJWKSet, jwtVerify } from "jose";
import { z } from "zod";
import { saveChatGptCredential } from "./ai-keys";
import { ISSUER, PLAN_SCOPE, RESOURCE, authorizeUrl, parseCallback, random } from "./chatgpt-core";

// Local mode only. Starts a one-shot listener on 127.0.0.1, sends the user to OpenAI, and saves the tokens when they come back.
// Design follows n8n's Nod (Apache-2.0), see NOTICE. Not tested against a live OpenAI account.
export type ChatGptCredential = { access: string; refresh: string; expires: number; clientId: string; sub: string; email?: string };

const jwks = createRemoteJWKSet(new URL(`${ISSUER}/.well-known/jwks.json`));
const Token = z.object({ access_token: z.string().min(1).max(32000), refresh_token: z.string().min(1).max(32000), id_token: z.string().max(32000).optional(), expires_in: z.number().positive().max(31536000), scope: z.string().max(2000) });

async function tokenCall(body: Record<string, string>) {
  const res = await fetch(`${ISSUER}/api/accounts/oauth/token`, {
    method: "POST", headers: { accept: "application/json", "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...body, resource: RESOURCE }), redirect: "error", signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw Object.assign(new Error("ChatGPT token request rejected"), { status: res.status });
  const t = Token.parse(await res.json());
  if (!t.scope.split(/\s+/).includes(PLAN_SCOPE)) throw new Error("Your ChatGPT plan wasn't allowed. Use ChatGPT Plus or Pro, or add an API key.");
  return t;
}

/** A new access token. The refresh token rotates, so the caller must save what this returns. */
export async function refreshChatGpt(c: ChatGptCredential): Promise<ChatGptCredential> {
  const t = await tokenCall({ grant_type: "refresh_token", client_id: c.clientId, refresh_token: c.refresh });
  return { ...c, access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000 };
}

// JOYOU_OAUTH_BIND: the Docker setup sets 0.0.0.0 so the browser can reach this listener through the published port (the host side stays on 127.0.0.1).
const g = globalThis as unknown as { _chatgptSignIn?: Map<string, () => void> };
const page = (ok: boolean) => `<!doctype html><meta charset=utf-8><title>Joyou</title><body style="font:16px system-ui;padding:3rem"><h2>${ok ? "ChatGPT connected" : "Sign-in didn't finish"}</h2><p>${ok ? "You can close this tab and go back to Joyou." : "Go back to Joyou and try again."}</p>`;

/** Returns the OpenAI sign-in URL to open in the browser. Only one sign-in per user at a time; it expires after 5 minutes. */
export async function startChatGptSignIn(userId: ObjectId, hostId: string): Promise<string> {
  const map = (g._chatgptSignIn ??= new Map());
  map.get(String(userId))?.(); // cancel an older attempt
  const state = random(), nonce = random(), verifier = random();
  const redirect = new URL("http://127.0.0.1:1455/auth/callback");
  let server: Server | undefined;
  let done = false;
  const close = () => { if (done) return; done = true; clearTimeout(timer); map.delete(String(userId)); server?.close(); server?.closeAllConnections(); };
  const timer = setTimeout(close, 5 * 60_000);
  map.set(String(userId), close);

  server = createServer(async (req, res) => {
    const cb = new URL(req.url ?? "/", redirect);
    if (req.method !== "GET" || cb.pathname !== redirect.pathname || done) { res.writeHead(404).end(); return; }
    const got = parseCallback(cb, redirect, state);
    let ok = false;
    if (!("error" in got)) {
      try {
        const t = await tokenCall({ grant_type: "authorization_code", client_id: got.clientId, code: got.code, code_verifier: verifier, redirect_uri: redirect.href });
        if (!t.id_token) throw new Error("no id token");
        const { payload } = await jwtVerify(t.id_token, jwks, { issuer: ISSUER, audience: got.clientId, algorithms: ["RS256"], requiredClaims: ["sub", "exp"] });
        if (payload.nonce !== nonce || typeof payload.sub !== "string") throw new Error("bad id token");
        await saveChatGptCredential(userId, { access: t.access_token, refresh: t.refresh_token, expires: Date.now() + t.expires_in * 1000, clientId: got.clientId, sub: payload.sub, email: typeof payload.email === "string" ? payload.email : undefined });
        ok = true;
      } catch (e) { console.error("chatgpt sign-in failed", (e as Error).message); }
    }
    res.writeHead(ok ? 200 : 400, { "content-type": "text/html; charset=utf-8", "cache-control": "no-store", connection: "close" }).end(page(ok));
    close();
  });
  // Prefer port 1455 (the usual one for this flow); any free local port also works because the client is registered per sign-in.
  const listen = (port: number) => new Promise<void>((ok, bad) => { server!.once("error", bad); server!.listen(port, process.env.JOYOU_OAUTH_BIND ?? "127.0.0.1", () => { server!.off("error", bad); ok(); }); });
  try { await listen(1455).catch(() => listen(0)); } catch (e) { close(); throw e; }
  redirect.port = String((server.address() as AddressInfo).port);
  return authorizeUrl({ redirect: redirect.href, state, nonce, verifier, hostId });
}
