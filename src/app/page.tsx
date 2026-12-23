import { auth } from "@clerk/nextjs/server";
import Landing from "./Landing";
import { isLocalMode } from "@/lib/local";

// Signed-in visitors see "Open Joyou" instead of Sign in / Get started.
export default async function Home() {
  return <Landing signedIn={isLocalMode() || !!(await auth()).userId} />;
}
