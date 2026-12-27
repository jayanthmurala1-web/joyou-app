<p align="center"><img src="docs/images/logo.png" alt="Joyou" width="120"></p>

<h1 align="center">Joyou</h1>

<p align="center"><b>Your AI. Your real work. A tailored resume for every open job.</b></p>

[![M8ven Score](https://m8ven.ai/badge/mcp/jayanthmurala1-web-joyou-app-6a64g8?v=838b8a99bedc4b08efdc7ccf9536ad1b)](https://m8ven.ai/mcp/jayanthmurala1-web-joyou-app-6a64g8?s=readme)

![Joyou jobs page](docs/images/jobs.png)

Joyou is an open-source job search and resume app for tech jobs in India. You bring your own AI (Claude, ChatGPT, Gemini, or a local model). Joyou gives it live jobs and verified facts about your work, and checks every resume it writes.

## Why Joyou

- **Open jobs only.** Jobs come straight from companies' own career boards (Greenhouse, Lever, Ashby) and are checked again every 6 hours. No LinkedIn or Indeed scraping.
- **Every line shows its proof.** Each resume bullet must cite a fact you own, such as a project, a role or a GitHub repo. Joyou rejects a bullet with no valid fact, or with numbers the fact doesn't have. The editor shows the fact under each bullet, so you can check the wording yourself.
- **Your own AI.** Use an API key in the app, or connect Claude Code, Claude or ChatGPT to Joyou's MCP server.
- **You stay in control.** Facts marked private are hidden from every AI. Final Submit clicks are blocked unless you allow them.
- **You can run it yourself.** One Docker command, no account needed.

## What it does

| | |
|---|---|
| **Jobs** | Search by title, city, workplace, job type and experience |
| **Facts** | Import from GitHub, a resume or a LinkedIn PDF, or type them in |
| **Resumes** | One-page A4, six templates plus your own, keyword check, PDF through your browser's print dialog, LaTeX / Overleaf export |
| **Fit check** | Tells you to apply or skip before a resume is written |
| **Tracker** | Applied, interview and offer status, with referral contacts for each job |
| **Connections** | GitHub, GitLab, Stack Overflow, LeetCode, Codeforces, Dev.to, Hugging Face, npm, Composio apps, any remote MCP server |
| **Browser** (optional) | Your AI fills in application forms in a remote browser. Needs a Browserbase key |

## Quick start (Docker)

You need [Docker](https://docs.docker.com/get-docker/) and Git.

```
git clone https://github.com/jayanthmurala1-web/joyou-app.git joyou
cd joyou
docker compose --profile jobs up -d --build
```

Open http://localhost:3000. The first build takes a few minutes, and jobs appear about a minute after the app starts. Then:

1. Add your AI key in **Settings**.
2. Add your work in **My facts**.
3. Pick a job and ask your AI for a resume.

> **This setup has no login.** It answers only on your own computer. Never expose its ports to a network.

Backups, updates, optional keys and running without Docker are covered in [docs/SETUP.md](docs/SETUP.md).

## Your data

When you run Joyou yourself, your data stays in a database on your computer. It leaves only when you use something that needs it: the AI provider you choose, the accounts you connect, and the optional remote browser. Saved AI keys and access tokens are encrypted.

## Current limits

- India only, tech jobs only, from 192 company boards.
- Reading a resume or LinkedIn PDF needs a Gemini key (add it in Settings), even if you use another AI for the rest.
- There is no one-click desktop installer yet.

## Docs

- [Setup](docs/SETUP.md): self-host, develop, deploy, connect your AI
- [Product](docs/PRODUCT.md): who it is for, principles, roadmap
- [Architecture](docs/ARCHITECTURE.md): how it works and the rules it follows
- [Jobs service](jobs/README.md): the collector and its public API
- [Contributing](CONTRIBUTING.md) and [Security](SECURITY.md)

## License

Copyright (C) 2026 Jayanth Murala. Licensed under the GNU Affero General Public License v3.0 only (AGPL-3.0-only); see [LICENSE](LICENSE). If you run a modified version as a network service, the AGPL requires you to offer its source code to that service's users.

Third-party credits are in [NOTICE](NOTICE).
