import { redirect } from "next/navigation";
import { currentUserId } from "@/lib/session";

export default async function OnboardingLayout({ children }: { children: React.ReactNode }) {
  if (!(await currentUserId())) redirect("/sign-in");
  // Same dark theme wrapper as the app, so the shared dark Card gets readable text colors.
  return <div className="app min-h-screen bg-night text-paper">{children}</div>;
}
