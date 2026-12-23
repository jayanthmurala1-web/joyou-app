import { atsCheck } from "@/lib/ats";
import type { Resume } from "@/lib/types";
import { Badge, Card } from "./ui";

export default function AtsPanel({ resume, jd }: { resume: Resume; jd: string }) {
  const { score, found, missing, issues } = atsCheck(resume, jd);
  return (
    <Card>
      <div className="flex items-center justify-between">
        <h3 className="font-semibold">ATS readiness</h3>
        <span className={`text-2xl font-bold ${score >= 80 ? "text-green-600" : score >= 60 ? "text-amber-600" : "text-red-600"}`}>{score}%</span>
      </div>
      <p className="mt-1 text-xs text-slate-500">Keyword match against this job, plus format and writing checks. No tool can promise how every ATS reads a resume.</p>
      <div className="mt-3 flex flex-wrap gap-1">
        {found.map(k => <Badge key={k} tone="green">✓ {k}</Badge>)}
        {missing.map(k => <Badge key={k} tone="red">✗ {k}</Badge>)}
      </div>
      <ul className="mt-3 space-y-1 text-sm">
        <li className="text-green-700">✓ One column, standard headings, no tables or images</li>
        {issues.filter(i => i.level !== "tip").map((i, n) => <li key={n} className={i.level === "fail" ? "text-red-600" : "text-amber-700"}>{i.level === "fail" ? "✗" : "!"} {i.msg}</li>)}
        {!issues.some(i => i.level !== "tip") && <li className="text-green-700">✓ Contact details and bullets look ATS-safe</li>}
      </ul>
      <ul className="mt-2 space-y-1 text-xs text-slate-500">
        {issues.filter(i => i.level === "tip").map((i, n) => <li key={n}>{i.msg}</li>)}
      </ul>
    </Card>
  );
}
