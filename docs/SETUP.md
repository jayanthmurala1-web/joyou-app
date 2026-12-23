# Setup

- [Run it with Docker](#run-it-with-docker): easiest, for using Joyou yourself
- [Run it from source](#run-it-from-source): for developing
- [Optional keys](#optional-keys)
- [Connect your AI](#connect-your-ai)
- [Host it for other people](#host-it-for-other-people)

Never commit keys or paste them into a chat.

## Run it with Docker

In the `joyou` folder:

```
docker compose --profile jobs up -d --build
```

Open http://localhost:3000. This starts Joyou, a MongoDB database, the jobs API and the job collector. No `.env` file is needed.

- **No login.** Ports are published on `127.0.0.1` only. Never expose them to a network.
- **Port 3000 is busy:** put `JOYOU_PORT=3100` in a `.env` file next to `docker-compose.yml`.
- **Use another jobs API:** set `JOBS_API_URL` in that `.env` file and leave out `--profile jobs`.
- **Update:** run `git pull`, then the same command again.
- **Stop:** `docker compose --profile jobs down`. Your data is kept.
- **Back up** both volumes: `joyou_mongo-data` (database) and `joyou_joyou-data` (encryption key). Without the key, saved AI keys and connections can't be read.

> `docker compose down -v` permanently deletes all your data.

## Run it from source

You need Node 24 and a MongoDB database.

1. Start the jobs API by following [jobs/README.md](../jobs/README.md). It runs on http://localhost:8787.
2. In the main folder, run `npm install` and copy `.env.example` to `.env.local`.
3. Fill in:

   | Variable | Value |
   |---|---|
   | `JOYOU_LOCAL` | `1` (no login) |
   | `MONGODB_URI`, `MONGODB_DB` | Your database |
   | `TOKEN_ENC_KEY` | Output of the command below |
   | `APP_URL` | `http://localhost:3000` |
   | `JOBS_API_URL` | `http://localhost:8787` |

   ```
   node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
   ```

4. Run `npm run dev` and open http://localhost:3000.

To work on login, leave `JOYOU_LOCAL` empty and set the two Clerk keys.

## Optional keys

With Docker, these go in `.env` next to `docker-compose.yml`. From source, they go in `.env.local`. Restart afterwards.

| Feature | Variables | Where to get them |
|---|---|---|
| Read resume and LinkedIn PDFs (or add a Gemini key in Settings) | `GEMINI_API_KEY` | Google AI Studio |
| Connect GitHub | `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | GitHub → Settings → Developer settings → OAuth Apps. Callback: `<APP_URL>/api/connect/github/callback` |
| Gmail, Calendar, Notion and more | `COMPOSIO_API_KEY` | Composio dashboard. Use a project key (`ak_...`) |
| Remote browser | `BROWSERBASE_API_KEY`, `BROWSERBASE_PROJECT_ID` | Browserbase. Needs a plan with keep-alive sessions |

GitLab, Stack Overflow, LeetCode, Codeforces, Dev.to, Hugging Face and npm need no keys, only your public username or user ID.

## Connect your AI

**Inside Joyou:** add a key in **Settings → AI key**. When running locally you can also use a local model (Ollama, LM Studio) or sign in with ChatGPT.
For Ollama, use `http://localhost:11434/v1`. On Linux with Docker, start Ollama with `OLLAMA_HOST=0.0.0.0` so the container can reach it, and keep port 11434 blocked in your firewall.

**From your AI app:** use Joyou's MCP address, `<APP_URL>/api/mcp`.

| App | Works with localhost | How |
|---|---|---|
| Claude Code | Yes | `claude mcp add --transport http joyou http://localhost:3000/api/mcp`, then `/mcp` → joyou → Authenticate |
| Claude (web, desktop) | No, needs public `https://` | Settings → Connectors → Add custom connector |
| ChatGPT | No, needs public `https://` | Settings → Apps & Connectors → Advanced → Developer mode → Create, with OAuth |

Menus and plan limits change, so check your AI app's help page if a step looks different.

**Add other MCP servers to Joyou:** **Connections → Custom connectors**. The server needs a public `https://` URL. Joyou uses only its read-only tools. Add only servers you trust.

## Host it for other people

Joyou is made to run on your own computer. You can also host it, but that is less tested: email sign-up can stop at an extra Clerk security check (`protect_check`) that the form does not handle yet.

Hosted mode needs login, so never set `JOYOU_LOCAL` on a server.

1. **Jobs API:** deploy the `jobs` folder first (see [jobs/README.md](../jobs/README.md#deploy)) and check that `/health` returns `"ok":true`.
2. **Database:** create a MongoDB Atlas database and allow your host to connect. Vercel's addresses change, so that usually means `0.0.0.0/0` with a strong password.
3. **Login:** create a Clerk production instance with email, Google and GitHub sign-in. It needs your own domain.
4. **Vercel:** import the repo and set these variables:
   - `APP_URL`: your public address, no trailing slash
   - `MONGODB_URI`, `MONGODB_DB`, `TOKEN_ENC_KEY`, `JOBS_API_URL`
   - `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`, `CLERK_SECRET_KEY`
   - `NEXT_PUBLIC_CLERK_SIGN_IN_URL=/sign-in`, `NEXT_PUBLIC_CLERK_SIGN_UP_URL=/sign-up`
   - any [optional keys](#optional-keys)
5. **Account deletion:** in Clerk → Webhooks, add `<APP_URL>/api/webhooks/clerk` for `user.deleted`, and set its secret as `CLERK_WEBHOOK_SIGNING_SECRET`.
6. **Redeploy**, because variable changes apply only to new deployments.
7. **Check** that `<APP_URL>/.well-known/oauth-authorization-server` shows your address as `issuer`. If it shows `localhost`, `APP_URL` is wrong.

Before inviting users, replace the privacy policy, terms and contact address with your own.
