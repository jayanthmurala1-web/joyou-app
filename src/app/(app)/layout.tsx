import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUserId } from "@/lib/session";
import Sidebar from "./Sidebar";
import SetupBar from "./SetupBar";
import SessionGuard from "@/components/SessionGuard";
import AgentProvider from "./agent/AgentProvider";
import { canUseAgent } from "@/lib/ai-keys";
import { isLocalMode } from "@/lib/local";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const userId = await currentUserId();
  if (!userId) redirect("/sign-in");
  const user = await (await db()).collection("users").findOne({ _id: userId }, { projection: { name: 1, "profile.name": 1, agentAccess: 1 } });
  return (
    <div className="app min-h-screen bg-night text-paper">
      <SessionGuard />
      {/* AgentProvider sits above every app page so an agent run survives page changes. */}
      <AgentProvider>
        <Sidebar name={user?.profile?.name ?? user?.name ?? "You"} agent={await canUseAgent(userId, user?.agentAccess)} local={isLocalMode()} />
        <div className="md:py-3 md:pl-60 md:pr-3">
          {/* overflow-clip, not overflow-hidden: hidden makes <main> a scroll container and breaks every `sticky` inside it */}
          <main className="relative min-h-[calc(100vh-24px)] overflow-clip bg-[#131b15] md:rounded-[28px] md:ring-1 md:ring-paper/[0.06]">
            {/* soft aurora glow, the brand's signature */}
            <div aria-hidden className="pointer-events-none absolute -top-40 right-0 h-80 w-[60%] rounded-full bg-fern/20 blur-3xl" />
            <div className="relative mx-auto max-w-[1440px] p-4 md:p-10"><SetupBar userId={userId} />{children}</div>
          </main>
        </div>
      </AgentProvider>
    </div>
  );
}
