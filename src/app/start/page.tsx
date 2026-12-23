import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUserId } from "@/lib/session";

// Where sign-in lands: new users finish onboarding, returning users go to their dashboard.
export default async function Start() {
  const userId = await currentUserId();
  if (!userId) redirect("/");
  const user = await (await db()).collection("users").findOne({ _id: userId }, { projection: { onboardedAt: 1 } });
  redirect(user?.onboardedAt ? "/dashboard" : "/onboarding");
}
