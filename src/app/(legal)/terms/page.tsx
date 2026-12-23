const CONTACT = "jayanthmurala@gmail.com";

export const metadata = { title: "Terms" };

export default function Terms() {
  return (
    <>
      <h1>Terms of Service</h1>
      <p className="text-sm text-slate-500">Last updated: November 5, 2026</p>
      <p>By using Joyou you agree to these terms. If you don&apos;t agree, don&apos;t use it.</p>

      <h2>What Joyou is</h2>
      <p>Joyou collects public job listings and helps you and your AI write resumes from facts you provide or connect. It is an early product and is provided &quot;as is&quot;. Features may change or break.</p>

      <h2>Your responsibilities</h2>
      <ul>
        <li>Only add facts that are true. You are responsible for every resume you send.</li>
        <li>Only connect accounts that belong to you.</li>
        <li>Keep your login secure.</li>
        <li>Don&apos;t abuse the service: no scraping, reselling, overloading it, or trying to access other users&apos; data.</li>
      </ul>

      <h2>Job listings</h2>
      <p>Listings come from companies&apos; own job boards. We check them, but we don&apos;t guarantee a job is still open, accurate, or right for you. We are not the employer and have no say in hiring.</p>

      <h2>Your content</h2>
      <p>You own your facts and resumes. You let us store and process them only to run Joyou for you. You can delete them at any time.</p>

      <h2>Ending your account</h2>
      <p>You can delete your account whenever you want. We may suspend accounts that break these terms.</p>

      <h2>Liability</h2>
      <p>To the extent the law allows, Joyou is not liable for lost job opportunities, indirect damages, or losses from using the service. Joyou is free right now, and our total liability is limited to what you paid us in the last 12 months.</p>

      <h2>Changes and contact</h2>
      <p>We may update these terms and will tell you in the app if the change matters. Questions: <a className="text-indigo-600" href={`mailto:${CONTACT}`}>{CONTACT}</a>.</p>
    </>
  );
}
