"use client";
import Link from "next/link";
import { useState } from "react";
import { useSignIn, useSignUp } from "@clerk/nextjs/legacy";
import { useAuth } from "@clerk/nextjs";

// Our own sign-in/up UI. Clerk still does the security work (codes, sessions, Google/GitHub) underneath.
type Step = "email" | "password" | "code";

const errMsg = (e: unknown) =>
  (e as { errors?: { longMessage?: string; message?: string }[] })?.errors?.[0]?.longMessage
  ?? (e as { errors?: { message?: string }[] })?.errors?.[0]?.message ?? "Something went wrong. Try again.";

const field = "w-full rounded-full border border-night/15 bg-white px-5 py-3 text-night outline-none placeholder:text-night/40 focus:border-fern focus:ring-4 focus:ring-fern/15";
const primary = "w-full rounded-full bg-night py-3 font-semibold text-paper transition hover:bg-pine disabled:opacity-50";
const social = "flex w-full items-center justify-center gap-3 rounded-full border border-night/15 bg-white py-3 font-medium text-night transition hover:border-night/30 disabled:opacity-50";

export default function AuthForm({ mode, dest }: { mode: "sign-in" | "sign-up"; dest: string }) {
  const si = useSignIn(), su = useSignUp();
  const { isSignedIn, signOut } = useAuth();
  const [step, setStep] = useState<Step>("email");
  const [email, setEmail] = useState(""), [password, setPassword] = useState(""), [code, setCode] = useState("");
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const loaded = si.isLoaded && su.isLoaded;
  const isUp = mode === "sign-up";

  async function run(fn: () => Promise<void>) {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError(errMsg(e)); } finally { setBusy(false); }
  }

  // The server only shows this form to signed-out users. If the browser still holds a Clerk session, the two disagree
  // (expired cookie, or a wrong computer clock). Auto-redirecting here caused an endless sign-in <-> page loop,
  // so let the user choose instead.
  if (isSignedIn) return (
    <div className="w-full max-w-sm text-night">
      <h1 className="font-display text-3xl font-bold tracking-tight">Almost there</h1>
      <p className="mt-3 text-night/70">This browser says you&apos;re signed in, but Joyou couldn&apos;t confirm it. This usually means the session expired or your computer&apos;s clock is wrong.</p>
      <div className="mt-6 space-y-3">
        <button className={primary} onClick={() => signOut({ redirectUrl: `/sign-in${dest !== "/start" ? `?redirect_url=${encodeURIComponent(dest)}` : ""}` })}>Sign out and sign in again</button>
        <button className={social} onClick={() => window.location.assign(dest)}>Try continuing</button>
      </div>
    </div>
  );

  const oauth = (strategy: "oauth_google" | "oauth_github") => run(async () => {
    // Clerk turns a sign-in for a new account into a sign-up on the callback page, so one button works for both.
    await si.signIn!.authenticateWithRedirect({ strategy, redirectUrl: "/sso-callback", redirectUrlComplete: dest });
  });

  const finish = async (sessionId: string | null) => {
    await (isUp ? su.setActive! : si.setActive!)({ session: sessionId });
    window.location.assign(dest);
  };

  const submitEmail = () => run(async () => {
    if (isUp) {
      const res = await su.signUp!.create({ emailAddress: email });
      if (res.missingFields.includes("password")) return setStep("password");
      await su.signUp!.prepareEmailAddressVerification({ strategy: "email_code" });
      return setStep("code");
    }
    const res = await si.signIn!.create({ identifier: email });
    const f = res.supportedFirstFactors?.find(x => x.strategy === "email_code");
    if (f && "emailAddressId" in f) {
      await si.signIn!.prepareFirstFactor({ strategy: "email_code", emailAddressId: f.emailAddressId });
      return setStep("code");
    }
    if (res.supportedFirstFactors?.some(x => x.strategy === "password")) return setStep("password");
    throw { errors: [{ message: "Use Google or GitHub to sign in to this account." }] };
  });

  const submitPassword = () => run(async () => {
    if (isUp) {
      await su.signUp!.update({ password });
      await su.signUp!.prepareEmailAddressVerification({ strategy: "email_code" });
      return setStep("code");
    }
    const res = await si.signIn!.attemptFirstFactor({ strategy: "password", password });
    if (res.status !== "complete") throw { errors: [{ message: "One more check is needed that this form doesn't support yet. Use Google or GitHub." }] };
    await finish(res.createdSessionId);
  });

  const submitCode = () => run(async () => {
    const res = isUp
      ? await su.signUp!.attemptEmailAddressVerification({ code })
      : await si.signIn!.attemptFirstFactor({ strategy: "email_code", code });
    if (res.status !== "complete") throw { errors: [{ message: "That didn't finish the sign-in. Try again or use Google." }] };
    await finish(res.createdSessionId);
  });

  const onSubmit = (e: React.FormEvent) => { e.preventDefault(); (step === "email" ? submitEmail : step === "password" ? submitPassword : submitCode)(); };

  return (
    <div className="w-full max-w-sm text-night">
      <h1 className="font-display text-4xl font-bold tracking-tight">{isUp ? <>Join Joyou<span className="text-fern">!</span></> : <>Welcome back<span className="text-fern">!</span></>}</h1>
      <p className="mt-2 text-night/60">
        {step === "code" ? <>We sent a 6-digit code to <b className="text-night">{email}</b>.</> : isUp ? "Free. Takes a minute." : "Sign in to find your next job."}
      </p>

      {step === "email" && (
        <div className="mt-8 space-y-3">
          <button type="button" className={social} disabled={!loaded || busy} onClick={() => oauth("oauth_google")}><Google />Continue with Google</button>
          <button type="button" className={social} disabled={!loaded || busy} onClick={() => oauth("oauth_github")}><GitHub />Continue with GitHub</button>
          <div className="flex items-center gap-3 py-2 font-mono text-[11px] uppercase tracking-widest text-night/40"><span className="h-px flex-1 bg-night/10" />or<span className="h-px flex-1 bg-night/10" /></div>
        </div>
      )}

      <form onSubmit={onSubmit} className={`space-y-3 ${step === "email" ? "" : "mt-8"}`}>
        {step === "email" && <input className={field} type="email" required autoFocus autoComplete="email" placeholder="you@email.com" aria-label="Email address" value={email} onChange={e => setEmail(e.target.value)} />}
        {step === "password" && <input className={field} type="password" required autoFocus autoComplete={isUp ? "new-password" : "current-password"} placeholder={isUp ? "Create a password" : "Password"} aria-label="Password" value={password} onChange={e => setPassword(e.target.value)} />}
        {step === "code" && <input className={`${field} text-center font-mono text-2xl tracking-[0.5em]`} inputMode="numeric" autoComplete="one-time-code" required autoFocus maxLength={6} placeholder="······" aria-label="Verification code" value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ""))} />}
        {error && <p role="alert" className="rounded-2xl bg-red-50 px-4 py-2 text-sm text-red-700">{error}</p>}
        <button className={primary} disabled={!loaded || busy}>{busy ? "One sec…" : step === "code" ? "Verify" : "Continue"}</button>
        {/* Clerk's bot check mounts here during sign-up. */}
        {isUp && <div id="clerk-captcha" />}
      </form>

      {step !== "email" && <button type="button" className="mt-4 text-sm text-night/60 hover:text-night" onClick={() => { setStep("email"); setCode(""); setPassword(""); setError(""); }}>← Use a different email</button>}

      <p className="mt-8 text-sm text-night/60">
        {isUp ? "Already have an account? " : "New to Joyou? "}
        <Link href={`${isUp ? "/sign-in" : "/sign-up"}${dest !== "/start" ? `?redirect_url=${encodeURIComponent(dest)}` : ""}`} className="font-semibold text-fern hover:underline">{isUp ? "Sign in" : "Create an account"}</Link>
      </p>
      {isUp && <p className="mt-3 text-xs text-night/45">By continuing you agree to our <Link href="/terms" className="underline">Terms</Link> and <Link href="/privacy" className="underline">Privacy Policy</Link>.</p>}
    </div>
  );
}

const Google = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden>
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);
const GitHub = () => (
  <svg viewBox="0 0 24 24" className="size-5" aria-hidden fill="currentColor"><path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.8 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z" /></svg>
);
