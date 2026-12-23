import Logo from "@/components/Logo";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Card, btn, btnGhost } from "@/components/ui";
import { checkAuthorizeRequest, issueCode } from "@/lib/oauth";
import { currentUserId } from "@/lib/session";

type Params = Record<string, string | undefined>;

const Shell = ({ children }: { children: React.ReactNode }) => (
  // `app`: dark theme wrapper, so the dark Card gets readable text colors (this page sits outside the (app) layout).
  <div className="app min-h-screen bg-night text-paper"><div className="mx-auto max-w-md p-4 py-16"><div className="mb-6"><Logo /></div><Card>{children}</Card></div></div>
);

// Server action: everything is re-checked here; hidden form fields are never trusted.
async function decide(formData: FormData) {
  "use server";
  const p = Object.fromEntries([...formData.entries()].map(([k, v]) => [k, String(v)])) as Params;
  const userId = await currentUserId();
  const req = await checkAuthorizeRequest(p);
  if (!userId || "error" in req) redirect("/");
  const back = new URL(req.redirectUri);
  if (p.decision === "allow") back.searchParams.set("code", await issueCode(userId, req.client._id as unknown as string, req.redirectUri, req.codeChallenge));
  else back.searchParams.set("error", "access_denied");
  if (req.state) back.searchParams.set("state", req.state);
  redirect(back.toString());
}

export default async function Authorize({ searchParams }: { searchParams: Promise<Params> }) {
  const p = await searchParams;
  const req = await checkAuthorizeRequest(p);
  if ("error" in req) return <Shell><h1 className="font-semibold">Can&apos;t connect</h1><p className="mt-2 text-sm text-slate-600">{req.error}</p></Shell>;

  if (!(await currentUserId())) {
    const here = `/oauth/authorize?${new URLSearchParams(p as Record<string, string>)}`;
    return (
      <Shell>
        <h1 className="font-semibold">Sign in to connect {req.client.client_name}</h1>
        <p className="mb-4 mt-2 text-sm text-slate-600">Sign in to Joyou first, then approve the connection.</p>
        <Link className={btn} href={`/sign-in?redirect_url=${encodeURIComponent(here)}`}>Sign in to Joyou</Link>
      </Shell>
    );
  }

  return (
    <Shell>
      <h1 className="text-lg font-semibold">Allow <b>{req.client.client_name}</b> to use your Joyou account?</h1>
      {/* The name is self-chosen by whoever registered the app; the redirect host is what actually receives access. */}
      <p className="mt-2 rounded border border-amber-300 bg-amber-50 p-2 text-sm text-amber-900">
        Access will be sent to <b>{new URL(req.redirectUri).host}</b>. The app name is not verified by Joyou. Only allow if you started this from your AI app (for example claude.ai).
      </p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-slate-600">
        <li>Read your profile and facts</li>
        <li>Search open jobs and read job details</li>
        <li>Read your imported public GitHub repos</li>
        <li>Save tailored resumes to your account</li>
      </ul>
      <p className="mt-3 text-xs text-slate-500">It can&apos;t delete anything or apply to jobs. You can revoke access any time on the Connections page.</p>
      <form action={decide} className="mt-6 flex gap-2">
        {Object.entries(p).map(([k, v]) => v !== undefined && <input key={k} type="hidden" name={k} value={v} />)}
        <button name="decision" value="allow" className={btn}>Allow</button>
        <button name="decision" value="deny" className={btnGhost}>Deny</button>
      </form>
    </Shell>
  );
}
