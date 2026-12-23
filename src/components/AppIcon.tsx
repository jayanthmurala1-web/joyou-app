import { siJira, siLinear, siSentry, siVercel, siClaude, siCodeforces, siDevdotto, siDribbble, siFigma, siGithub, siGitlab, siGmail, siGooglecalendar, siGoogledrive, siHuggingface, siKaggle, siLeetcode, siNotion, siNpm, siStackoverflow, siX, siYoutube } from "simple-icons";

// Official brand marks (simple-icons, bundled, no third-party requests). LinkedIn and Microsoft don't allow theirs there, so they get a letter tile.
const ICONS: Record<string, { path: string; hex: string }> = {
  github: siGithub, leetcode: siLeetcode, gitlab: siGitlab, codeforces: siCodeforces, stackoverflow: siStackoverflow,
  devto: siDevdotto, huggingface: siHuggingface, npm: siNpm, gmail: siGmail, googlecalendar: siGooglecalendar,
  googledrive: siGoogledrive, notion: siNotion, figma: siFigma, dribbble: siDribbble, kaggle: siKaggle, youtube: siYoutube, twitter: siX, claude: siClaude, linear: siLinear, jira: siJira, sentry: siSentry, vercel: siVercel,
};
const LETTERS: Record<string, [string, string]> = { linkedin: ["in", "#0A66C2"], outlook: ["O", "#0078D4"], chatgpt: ["AI", "#10A37F"] };

export default function AppIcon({ id, name }: { id: string; name: string }) {
  const icon = ICONS[id];
  const [txt, bg] = LETTERS[id] ?? [name.charAt(0).toUpperCase(), "#24402C"];
  return (
    <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white shadow-sm ring-1 ring-black/5" aria-hidden>
      {icon
        ? <svg viewBox="0 0 24 24" className="size-7" fill={`#${icon.hex}`}><path d={icon.path} /></svg>
        : <span className="grid size-8 place-items-center rounded-md font-display text-sm font-bold text-white" style={{ background: bg }}>{txt}</span>}
    </span>
  );
}
