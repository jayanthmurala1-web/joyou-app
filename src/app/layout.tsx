import { ClerkProvider } from "@clerk/nextjs";
import { isLocalMode } from "@/lib/local";
import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const display = Bricolage_Grotesque({ subsets: ["latin"], variable: "--font-bricolage" });
const sans = Geist({ subsets: ["latin"], variable: "--font-geist" });
const mono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

export const metadata = { title: { default: "Joyou · Find the job. Feel the joy.", template: "%s · Joyou" }, description: "Only jobs still open. A resume built from your real work. Works with Claude and ChatGPT." };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const page = (
    <html lang="en" className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      {/* Extensions like Grammarly add attributes to <body> before React loads. */}
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
  return isLocalMode() ? page : <ClerkProvider>{page}</ClerkProvider>; // no login, no Clerk, on your own computer
}
