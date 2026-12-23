import { BUSY, PERM_KEY, browserReady, browserStatus, startBrowser, stopBrowser } from "@/lib/browser";
import { permsFor, recentActions } from "@/lib/permissions";
import { rateLimit } from "@/lib/rate-limit";
import { currentUserId, unauthorized } from "@/lib/session";

// The user's remote browser: status, start, stop.
export async function GET(req: Request) {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  if (!browserReady()) return Response.json({ ready: false, on: false });
  const status = await browserStatus(userId, !new URL(req.url).searchParams.has("light")); // ?light=1: polling, no live URL
  if (!status.on) return Response.json({ ready: true, ...status });
  const [perms, recent] = await Promise.all([permsFor(userId, PERM_KEY), recentActions(userId, 50)]);
  const actions = recent.filter(a => a.app === "Browser").slice(0, 5); // writes only: reads aren't logged
  return Response.json({ ready: true, ...status, perms: { write: perms.write, send: perms.send }, actions });
}

export async function POST() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  if (!browserReady()) return Response.json({ error: "The remote browser isn't set up on this server." }, { status: 503 });
  // Each start is a paid Browserbase session.
  if (!(await rateLimit(`browser-start:${userId}`, 6, 3600_000))) return Response.json({ error: "Too many browser starts. Try again in an hour." }, { status: 429 });
  try {
    return Response.json(await startBrowser(userId));
  } catch (e) {
    console.error("browser start failed", e);
    return Response.json({ error: e instanceof Error && e.message === BUSY ? BUSY : "Couldn't start the browser. Try again in a minute." }, { status: 502 });
  }
}

export async function DELETE() {
  const userId = await currentUserId();
  if (!userId) return unauthorized();
  await stopBrowser(userId);
  return new Response(null, { status: 204 });
}
