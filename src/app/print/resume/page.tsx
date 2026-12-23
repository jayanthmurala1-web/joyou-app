import { notFound } from "next/navigation";
import ResumeView from "@/components/ResumeView";
import { env } from "@/lib/env";
import { verifyPrint } from "@/lib/print-token";
import { ObjectId } from "mongodb";
import { resumeForJob } from "@/lib/resumes";

// The resume as a bare print page, opened by Joyou's own remote browser to make the PDF it attaches to an application.
// No login there, so access is a signed link that expires in minutes (lib/print-token.ts). Never indexed or cached.
export const dynamic = "force-dynamic";
export const metadata = { title: "Resume", robots: { index: false, follow: false }, referrer: "no-referrer" };

export default async function PrintResume({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const claim = verifyPrint(String((await searchParams).t ?? ""), env.TOKEN_ENC_KEY);
  if (!claim || !ObjectId.isValid(claim.u)) notFound();
  const { resume } = await resumeForJob(new ObjectId(claim.u), claim.j);
  if (!resume) notFound();
  return <div id="resume-print"><ResumeView resume={resume} /></div>;
}
