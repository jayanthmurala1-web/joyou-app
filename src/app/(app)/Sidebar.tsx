"use client";
import Logo from "@/components/Logo";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { SignOutButton } from "@clerk/nextjs";
import { useAgent } from "./agent/AgentProvider";

const groups: [string, [string, string][]][] = [
  ["Find", [["/agent", "Agent"], ["/dashboard", "Dashboard"], ["/shortlist", "Shortlist"], ["/jobs", "All jobs"], ["/tracker", "Tracker"], ["/browser", "Browser"]]],
  ["Build", [["/brain", "My facts"], ["/templates", "Templates"], ["/connect", "Connections"]]],
  ["Account", [["/settings", "Settings"]]],
];

// Local mode has no login, so no Clerk provider: the sign-out button would crash there.
const SignOut = ({ local, className }: { local: boolean; className: string }) => local ? null : <SignOutButton redirectUrl="/"><button className={className}>Sign out</button></SignOutButton>;

export default function Sidebar({ name, agent, local }: { name: string; agent: boolean; local: boolean }) {
  const path = usePathname();
  const agentState = useAgent();
  return (
    <aside className="flex flex-col text-paper md:fixed md:inset-y-0 md:w-60 md:p-4">
      <div className="flex items-center justify-between p-4 md:px-2 md:pb-8 md:pt-2">
        <Link href="/dashboard" aria-label="Joyou dashboard"><Logo size={24} /></Link>
        <SignOut local={local} className="text-xs text-sage md:hidden" />
      </div>
      <nav className="flex gap-1 overflow-x-auto px-3 pb-3 [scrollbar-width:none] md:flex-col md:gap-6 md:overflow-visible md:p-0">
        {groups.map(([title, links]) => (
          <div key={title} className="flex gap-1 md:flex-col">
            <p className="mb-1 hidden px-3 font-mono text-[10px] uppercase tracking-[0.2em] text-sage/60 md:block">{title}</p>
            {links.filter(([href]) => agent || href !== "/agent").map(([href, label]) => {
              const on = path.startsWith(href);
              return (
                <Link key={href} href={href} aria-current={on ? "page" : undefined}
                  className={`flex items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-sm transition ${on ? "bg-moss font-medium text-paper ring-1 ring-paper/10" : "text-sage hover:bg-moss/60 hover:text-paper"}`}>
                  <span className={`size-1.5 rounded-full ${on ? "bg-lime shadow-[0_0_8px_#C6F432]" : "bg-sage/30"}`} />
                  {label}
                  {href === "/agent" && agentState?.busy && <span className="text-xs text-sage">working…</span>}
                  {href === "/agent" && !agentState?.busy && agentState?.unread && <span aria-label="New answer" className="size-2 rounded-full bg-lime" />}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <div className="mt-auto hidden items-center gap-3 rounded-2xl bg-moss p-3 ring-1 ring-paper/10 md:flex">
        <span className="grid size-9 place-items-center rounded-full bg-pine font-display font-bold text-lime">{name.charAt(0).toUpperCase()}</span>
        <div className="min-w-0">
          <p className="truncate text-sm font-medium">{name}</p>
          <SignOut local={local} className="text-xs text-sage hover:text-lime" />
        </div>
      </div>
    </aside>
  );
}
