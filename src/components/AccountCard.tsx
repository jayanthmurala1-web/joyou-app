"use client";
import { useClerk, useUser } from "@clerk/nextjs";
import { useState } from "react";
import { btn, btnGhost, input } from "./ui";

// Our own account panel (no third-party branded widget): email, login methods, password change, sign out.
export default function AccountCard() {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  const [open, setOpen] = useState(false);
  const [cur, setCur] = useState("");
  const [next, setNext] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  if (!isLoaded) return <p className="text-sm text-sage">Loading…</p>;
  if (!user) return null;

  const providers = user.externalAccounts.map(a => a.provider.replace(/^oauth_/, ""));
  const changePassword = async () => {
    setBusy(true); setMsg(null);
    try {
      await user.updatePassword({ currentPassword: user.passwordEnabled ? cur : undefined, newPassword: next, signOutOfOtherSessions: true });
      setMsg({ ok: true, text: "Password updated. Other devices were signed out." });
      setCur(""); setNext(""); setOpen(false);
    } catch (e) {
      // Login provider errors carry a readable message; fall back to a plain one.
      const m = (e as { errors?: { longMessage?: string; message?: string }[] }).errors?.[0];
      setMsg({ ok: false, text: m?.longMessage ?? m?.message ?? "Couldn't update the password. Try again." });
    } finally { setBusy(false); }
  };

  return (
    <div className="space-y-5 text-sm">
      <dl className="grid gap-4 sm:grid-cols-2">
        <div><dt className="text-xs text-sage/80">Email</dt><dd className="mt-0.5 break-all">{user.primaryEmailAddress?.emailAddress ?? "—"}</dd></div>
        <div>
          <dt className="text-xs text-sage/80">Sign-in methods</dt>
          <dd className="mt-1 flex flex-wrap gap-1.5">
            {user.passwordEnabled && <span className="rounded-full bg-paper/[0.08] px-2.5 py-0.5 text-xs">Email + password</span>}
            {providers.map(p => <span key={p} className="rounded-full bg-paper/[0.08] px-2.5 py-0.5 text-xs capitalize">{p}</span>)}
            {!user.passwordEnabled && !providers.length && <span className="text-sage">Email code</span>}
          </dd>
        </div>
      </dl>

      {open ? (
        <div className="space-y-2 rounded-xl bg-night/40 p-4 ring-1 ring-paper/[0.06]">
          {user.passwordEnabled && <input type="password" autoComplete="current-password" aria-label="Current password" placeholder="Current password" className={input} value={cur} onChange={e => setCur(e.target.value)} />}
          <input type="password" autoComplete="new-password" aria-label="New password" placeholder="New password (8+ characters)" className={input} value={next} onChange={e => setNext(e.target.value)} />
          <div className="flex gap-2">
            <button className={btn} disabled={busy || next.length < 8 || (user.passwordEnabled && !cur)} onClick={changePassword}>{busy ? "Saving…" : "Save password"}</button>
            <button className={btnGhost} onClick={() => { setOpen(false); setMsg(null); }}>Cancel</button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap gap-2">
          <button className={btnGhost} onClick={() => setOpen(true)}>{user.passwordEnabled ? "Change password" : "Set a password"}</button>
          <button className={btnGhost} onClick={() => signOut({ redirectUrl: "/" })}>Sign out</button>
        </div>
      )}
      {msg && <p role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-lime" : "text-red-300"}>{msg.text}</p>}
    </div>
  );
}
