# Architecture

## Two services, one repo

| Service | Job | Data |
|---|---|---|
| App (repo root) | The app: UI, API routes, MCP server | User data, in its own MongoDB database |
| Jobs service (`jobs/`) | Collects jobs and serves a public read-only API | Public job data only, in a separate database |

Joyou reads jobs only through that API (`JOBS_API_URL`, `src/lib/jobs.ts`). Every saved resume keeps its own copy of the job (`resumes.job`), so saved work survives a closed job or an API outage.

## Stack

- Next.js 16, React 19, TypeScript and MongoDB. Zod validates input.
- Clerk handles login when hosted. Local mode has no login.
- The MCP server is a route in the app (`/api/mcp`, Streamable HTTP, OAuth).
- The jobs service uses Hono and Node. A GitHub Action, or a Docker container when self-hosted, runs the collector every 6 hours.
- No microservices, no queues, no PDF server.

## Hosted and local mode

| | Hosted | Local (`JOYOU_LOCAL=1`) |
|---|---|---|
| Login | Clerk | None: one built-in user |
| Reachable from | The internet | `localhost` only; other `Host` headers get a 403 |
| Local models, ChatGPT sign-in | Off | On |

Local mode refuses to start on Vercel. `currentUserId()` in `src/lib/session.ts` is the only source of the user id, in both modes.

## Rules

1. **Facts, not blobs.** Every resume bullet cites a `fact_id` that belongs to that user. The server rejects the rest.
2. **The AI sends JSON, never HTML.** The server fills a fixed template.
3. **One rule set for every AI.** `RESUME_RULES` and `resumeProblems` in `src/lib/resume.ts` apply to MCP clients and the in-app agent alike.
4. **Private facts never reach an AI.**
5. **Job descriptions are untrusted.** They can carry prompt injection, so they are passed to the AI as data.
6. **Submit clicks are blocked** in the remote browser unless the user allows them.
7. **Custom MCP servers are limited** to read-only tools, and private-network addresses are refused (SSRF).
8. **Users own their data.** They can export it, edit any fact and delete everything.
9. **Tokens and AI keys are encrypted** at rest (AES-256-GCM, `TOKEN_ENC_KEY`).
10. **Official job APIs only.** Never scrape LinkedIn or Indeed.

## Resumes

Resumes are HTML, printed to A4 by the user's browser. Page-fit checks also run in the browser. Never run Chromium in a serverless function.

`check_fit` → `save_resume` (rules, fact ids, spelling) → render in a template → one-page check → print, or export LaTeX.

## MCP tools

| Group | Tools |
|---|---|
| Profile and jobs | `get_profile`, `search_jobs`, `get_job`, `check_fit` |
| Resumes | `get_job_playbook`, `get_resume_rules`, `save_resume` |
| Tracking | `get_applications`, `update_application`, `save_contacts` |
| Live proof | `list_my_repos`, `get_repo_details`, `get_connected_activity` |
| Connected apps | `list_app_tools`, `call_app_tool`, `list_custom_tools`, `call_custom_tool` |
| Browser | `browser_open`, `browser_open_application`, `browser_read`, `browser_tabs`, `browser_click`, `browser_type`, `browser_upload_resume`, `browser_mark_ready` |

All of them are defined in `src/lib/mcp-tools.ts`.

## Fact

```
{ userId, text, kind, source: { type, ref }, editedByUser, private }
kind: experience | project | skill | education | achievement | post
```
