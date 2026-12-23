// Apps that come through the Composio connector (Joyou's own Composio account; users just click Connect).
// Read-only by default, so hidden instructions in a job ad or email can't make the AI send or post anything.
// Apps with an official MCP server that lets Joyou register itself: connected directly, no Composio.
// Their login page says "Joyou". Tested live 2026-11-06.
export const MCP_APPS: { id: string; name: string; url: string; reads: string }[] = [
  { id: "notion", name: "Notion", url: "https://mcp.notion.com/mcp", reads: "job-hunt notes and docs" },
  { id: "linear", name: "Linear", url: "https://mcp.linear.app/mcp", reads: "issues and projects you shipped" },
  { id: "jira", name: "Jira & Confluence", url: "https://mcp.atlassian.com/v1/mcp", reads: "tickets and docs you worked on" },
  { id: "sentry", name: "Sentry", url: "https://mcp.sentry.dev/mcp", reads: "projects and issues you fixed" },
  { id: "vercel", name: "Vercel", url: "https://mcp.vercel.com", reads: "projects you deployed" },
];

export const COMPOSIO_APPS: { toolkit: string; name: string; reads: string }[] = [
  { toolkit: "gmail", name: "Gmail", reads: "recruiter replies, interview invites" },
  { toolkit: "outlook", name: "Outlook", reads: "recruiter replies, interview invites" },
  { toolkit: "googlecalendar", name: "Google Calendar", reads: "events; can add interviews" },
  { toolkit: "googledrive", name: "Google Drive", reads: "old resumes, cover letters" },
  { toolkit: "figma", name: "Figma", reads: "design files" },
  { toolkit: "dribbble", name: "Dribbble", reads: "design shots" },
  { toolkit: "kaggle", name: "Kaggle", reads: "competitions, notebooks" },
  { toolkit: "youtube", name: "YouTube", reads: "your videos" },
  { toolkit: "twitter", name: "X (Twitter)", reads: "your posts" },
  { toolkit: "linkedin", name: "LinkedIn", reads: "name and headline" },
];
