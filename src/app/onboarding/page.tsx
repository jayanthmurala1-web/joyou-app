import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { currentUserId } from "@/lib/session";
import OnboardingForm from "./OnboardingForm";
import { Cv } from "@/lib/cv";

// Pre-fill with saved answers so "Edit profile" never wipes them.
export const metadata = { title: "Your resume" };

export default async function Onboarding() {
  const userId = await currentUserId();
  if (!userId) redirect("/sign-in?redirect_url=/onboarding");
  const u = await (await db()).collection("users").findOne({ _id: userId }, { projection: { profile: 1, name: 1, cv: 1 } });
  return <OnboardingForm initial={{ name: u?.name, ...(u?.profile ?? {}), cv: Cv.parse(u?.cv ?? {}) }} />;
}
