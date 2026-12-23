import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { NextResponse, type NextFetchEvent, type NextRequest } from "next/server";
import { isLocalHost, isLocalMode } from "@/lib/local";

// Clerk reads the login session on each request. App pages need sign-in, and the user returns to the page they asked for.
// API routes still check auth themselves (they answer 401, not a redirect).
const appPage = createRouteMatcher(["/dashboard(.*)", "/jobs(.*)", "/resume(.*)", "/templates(.*)", "/tracker(.*)", "/shortlist(.*)",
  "/brain(.*)", "/browser(.*)", "/agent(.*)", "/connect(.*)", "/settings(.*)", "/onboarding(.*)", "/start"]);
const clerk = clerkMiddleware(async (auth, req) => {
  if (appPage(req)) await auth.protect();
}, {
  // Dev only: a PC clock a few seconds slow makes Clerk's tokens look "issued in the future", the server treats the
  // user as signed out, and pages bounce between sign-in and the app. Production (Vercel) keeps the default 5s.
  clockSkewInMs: process.env.NODE_ENV === "development" ? 60_000 : undefined,
});

// Local mode: no login, so only this computer may talk to the app. Hosted: Clerk as before.
export default function proxy(req: NextRequest, ev: NextFetchEvent) {
  if (!isLocalMode()) return clerk(req, ev);
  return isLocalHost(req.headers.get("host")) ? NextResponse.next() : new NextResponse("Joyou local mode only answers on localhost.", { status: 403 });
}

export const config = {
  // Clerk's standard matcher: every page and API route, minus static files.
  // Joyou's MCP/OAuth endpoints run through it too but never call Clerk; they check their own Bearer tokens.
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
