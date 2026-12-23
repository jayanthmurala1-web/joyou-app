import { Suspense } from "react";
import { redirect } from "next/navigation";
import { auth } from "@clerk/nextjs/server";
import { safeDest } from "@/lib/safeDest";
import { isLocalMode } from "@/lib/local";
import AuthForm from "../../AuthForm";

// Our own form; ?redirect_url=... still works so the AI-app consent page can send people back after sign-in.
// Already signed in: skip the form (Clerk would only say "You're already signed in") and go where they were headed.
export default async function Page({ searchParams }: { searchParams: Promise<{ redirect_url?: string }> }) {
  // Computed once on the server so server and browser render the same links (no hydration mismatch).
  const dest = safeDest((await searchParams).redirect_url ?? null, new URL(process.env.APP_URL!).origin);
  if (isLocalMode() || (await auth()).userId) redirect(dest); // local mode has no login
  return <Suspense><AuthForm mode="sign-in" dest={dest} /></Suspense>;
}
