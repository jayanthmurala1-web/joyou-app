import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { isLocalMode } from "@/lib/local";

// Google/GitHub send people back here; Clerk finishes the sign-in (or sign-up) and moves on.
export default function Page() {
  if (isLocalMode()) redirect("/dashboard"); // no login locally, and Clerk is not loaded
  return (
    <div className="text-center text-night/60">
      <p className="font-display text-2xl font-bold text-night">Signing you in<span className="text-fern">…</span></p>
      <AuthenticateWithRedirectCallback signInFallbackRedirectUrl="/start" signUpFallbackRedirectUrl="/start" />
      <div id="clerk-captcha" />
    </div>
  );
}
