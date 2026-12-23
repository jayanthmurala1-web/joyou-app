import Link from "next/link";
import OnboardingForm from "@/app/onboarding/OnboardingForm";
import AccountCard from "@/components/AccountCard";
import AiApps from "@/components/AiApps";
import AiKeys from "@/components/AiKeys";
import AutomationCard from "@/components/AutomationCard";
import DangerZone from "@/components/DangerZone";
import { isLocalMode } from "@/lib/local";
import PermissionsPanel from "@/components/PermissionsPanel";
import { Card } from "@/components/ui";
import { Cv } from "@/lib/cv";
import { db } from "@/lib/db";
import { currentUserId } from "@/lib/session";
import { templateById } from "@/lib/templates";

const Section = ({ id, title, sub, children }: { id: string; title: string; sub?: string; children: React.ReactNode }) => (
  <section id={id} className="scroll-mt-6">
    <h2 className="font-display text-xl font-bold">{title}</h2>
    {sub && <p className="mt-0.5 text-sm text-sage">{sub}</p>}
    <div className="mt-4">{children}</div>
  </section>
);

const NAV = [["profile", "Profile"], ["account", "Account"], ["resume", "Resume"], ["ai-key", "AI key"], ["ai", "AI apps"], ["permissions", "AI permissions"], ["automation", "Automation"], ["data", "Your data"]];

export const metadata = { title: "Settings" };

export default async function Settings() {
  const u = await (await db()).collection("users").findOne({ _id: (await currentUserId())! }, { projection: { profile: 1, name: 1, templateId: 1, cv: 1 } });
  const template = u?.templateId === "custom" ? "Custom" : templateById(u?.templateId).name;

  return (
    <div className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-pine via-moss to-night p-6 ring-1 ring-paper/[0.06] md:p-8">
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-lime/10 blur-3xl" />
        <h1 className="relative flex items-center gap-3 font-display text-3xl font-bold tracking-tight md:text-4xl">Settings <span aria-hidden className="text-lime">✦</span></h1>
        <p className="relative mt-1 text-sage">Your profile, login, AI access and data, in one place.</p>
      </section>

      <div className="grid gap-8 lg:grid-cols-[200px_1fr]">
        {/* Side menu on desktop, scrolling chips on mobile. */}
        <nav aria-label="Settings sections" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 text-sm lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:self-start lg:overflow-visible lg:px-0">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} className={`shrink-0 rounded-full px-3 py-1.5 ring-1 ring-paper/[0.08] hover:bg-paper/[0.05] lg:rounded-xl lg:ring-0 ${id === "data" ? "text-red-300" : ""}`}>{label}</a>
          ))}
        </nav>

        <div className="min-w-0 max-w-3xl space-y-12">
          <Section id="profile" title="Profile" sub="Used to match jobs and fill your resume header. Work authorization is never shown on resumes.">
            <OnboardingForm initial={{ name: u?.name, ...(u?.profile ?? {}), cv: Cv.parse(u?.cv ?? {}) }} inline />
          </Section>

          <Section id="account" title="Account" sub="Your login email, how you sign in, and your password.">
            <Card>{isLocalMode() ? <p className="text-sm text-sage">Joyou is running on your computer, so there is no login. Your data stays in your own database.</p> : <AccountCard />}</Card>
          </Section>

          <Section id="resume" title="Resume">
            <Card className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm">Template in use: <b>{template}</b></p>
              <Link href="/templates" className="text-sm text-lime hover:underline">Change template →</Link>
            </Card>
          </Section>

          <Section id="ai-key" title="AI key" sub="Bring your own AI key for the in-app assistant.">
            <Card><AiKeys /></Card>
          </Section>

          <Section id="ai" title="AI apps" sub="AI apps that can use your Joyou account. Revoke removes their access immediately.">
            <Card><AiApps /></Card>
          </Section>

          <Section id="permissions" title="AI permissions" sub="What your AI may do in each app you connected through Joyou. Everything starts read only; you decide per app.">
            <PermissionsPanel />
          </Section>

          <Section id="automation" title="Automation">
            <div className="space-y-4">
              <AutomationCard />
              <Card className="opacity-70">
                <h3 className="font-semibold">Coming soon</h3>
                <ul className="mt-2 space-y-1.5 text-sm text-sage">
                  <li><b className="text-paper/85">Inbox watcher:</b> reads only job-related emails from connected Gmail and updates your tracker.</li>
                  <li><b className="text-paper/85">Auto-calendar:</b> interview and assignment dates from your email go on your calendar (you confirm first).</li>
                </ul>
              </Card>
            </div>
          </Section>

          <Section id="data" title="Your data" sub="Download everything Joyou stores about you, or delete your account.">
            <div className="rounded-2xl border border-red-300/20 bg-red-900/10 p-5"><DangerZone /></div>
          </Section>
        </div>
      </div>
    </div>
  );
}
