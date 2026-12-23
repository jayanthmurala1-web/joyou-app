const CONTACT = "jayanthmurala@gmail.com";

export const metadata = { title: "Privacy" };

export default function Privacy() {
  return (
    <>
      <h1>Privacy Policy</h1>
      <p className="text-sm text-slate-500">Last updated: December 23, 2026</p>
      <p>Joyou helps you build job-specific resumes from your real work. This page explains what we store, why, and how to remove it. It covers the hosted Joyou website. If you run Joyou on your own computer, your data stays in your own database and we never receive it.</p>

      <h2>What we collect</h2>
      <ul>
        <li><b>Account:</b> your name and email, through our login provider (Clerk).</li>
        <li><b>Your work history (&quot;facts&quot;):</b> what you type in, what we read from resumes or LinkedIn PDFs you upload, and public data from accounts you connect (GitHub, GitLab, Stack Overflow, LeetCode, Codeforces, Dev.to, Hugging Face, npm, and apps connected through Composio).</li>
        <li><b>Access tokens and AI keys</b> for accounts and AI providers you connect. They are encrypted before we store them, and never shown again in full.</li>
        <li><b>Your job activity:</b> saved jobs, generated resumes, application status, referral contacts you add, and your profile settings.</li>
        <li><b>AI connections:</b> which AI apps (like Claude or ChatGPT) you have allowed to use your Joyou account.</li>
        <li><b>Login cookies,</b> set by Clerk to keep you signed in. We use no advertising cookies.</li>
      </ul>

      <h2>How we use it</h2>
      <p>Only to run Joyou for you: build your facts, match you to jobs, and generate resumes. We process it because you ask us to, by signing up and adding or connecting it. We do not sell your data, show ads, or share it with employers unless you send them a resume yourself.</p>

      <h2>Services that process your data</h2>
      <ul>
        <li>Clerk (login), MongoDB Atlas (database), Vercel (hosting).</li>
        <li>Google Gemini, to read uploaded resume and LinkedIn PDFs.</li>
        <li>The AI provider whose key you add (Google, OpenAI, Anthropic or another you choose), when you use the assistant inside Joyou.</li>
        <li>Composio, if you connect apps through it.</li>
        <li>Browserbase, if you use the remote browser. It runs the browser session, so it handles the pages you open and what is typed into them, including your resume.</li>
        <li>Any custom connector (MCP server) you add.</li>
        <li>The AI app you connect gets the data it asks Joyou for, under that app&apos;s own privacy policy.</li>
      </ul>
      <p>Some of these services store or process data outside India. Facts you mark private are never sent to an AI.</p>

      <h2>Your control</h2>
      <ul>
        <li>Export everything as a file from Settings.</li>
        <li>Disconnect any account or AI app at any time.</li>
        <li>Delete your account from Settings. This removes your data from our database.</li>
        <li>Correct any fact or profile detail yourself.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>Until you delete it or your account. Activity used for your streak is removed after 90 days.</p>

      <h2>Your rights in India</h2>
      <p>Under the Digital Personal Data Protection Act, 2023, you can ask what data we hold and who we share it with, have it corrected or erased, withdraw your consent, name someone to act for you, and raise a complaint. Write to the address below. If we don&apos;t resolve it, you can complain to the Data Protection Board of India.</p>

      <h2>Security</h2>
      <p>Data is sent over HTTPS and access tokens and AI keys are encrypted at rest. No system is perfectly secure; if we learn of a breach affecting you, we will tell you.</p>

      <h2>Children</h2>
      <p>Joyou is not for anyone under 18.</p>

      <h2>Changes and contact</h2>
      <p>If this policy changes in a way that matters, we will tell you in the app. Questions or deletion requests: <a className="text-indigo-600" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
    </>
  );
}
