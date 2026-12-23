import { canUseAgent } from "@/lib/ai-keys";
import { db } from "@/lib/db";
import { currentUserId } from "@/lib/session";
import { Card, PageTitle } from "@/components/ui";
import Chat from "./Chat";

export const metadata = { title: "Agent" };

export default async function AgentPage() {
  const userId = (await currentUserId())!; // the (app) layout already redirected signed-out users
  const user = await (await db()).collection("users").findOne({ _id: userId }, { projection: { agentAccess: 1, name: 1, "profile.name": 1 } });
  if (!(await canUseAgent(userId, user?.agentAccess))) return (
    <>
      <PageTitle title="Agent" sub="Joyou's built-in AI." />
      <Card><p className="text-slate-600">The in-app agent is part of the top plan. You can still connect your own AI (Claude or ChatGPT) on the Connections page.</p></Card>
    </>
  );
  const first = String(user?.profile?.name ?? user?.name ?? "there").split(" ")[0];
  return <Chat name={first} />;
}
