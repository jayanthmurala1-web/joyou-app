# Joyou Jobs

Collects open tech jobs from companies' own job boards (Greenhouse, Lever, Ashby) and serves them through a public, read-only API. It is the jobs backend for [Joyou](../README.md).

It holds public job data only. Never put user data in this project or its database.

## Run it

You need Node 24 and a MongoDB database. To run it together with Joyou, use the [Docker setup](../docs/SETUP.md#run-it-with-docker) instead. From source, run these in this folder:

```
npm install
cp .env.example .env.local                         # then set MONGODB_URI
node --env-file=.env.local src/collector/run.ts    # fetch jobs, about a minute
node --env-file=.env.local src/api/dev.ts          # API on http://localhost:8787
npm test
```

## API

No key needed. Errors return `{ "error": "..." }`.

| Endpoint | Returns |
|---|---|
| `GET /v1/jobs` | `{ jobs, next_cursor, total? }`, newest first |
| `GET /v1/jobs/:id` | One job with its description. Closed jobs have `open: false` |
| `GET /health` | Collector status. 503 if it hasn't run for 36 hours |

Filters for `/v1/jobs`:

| Parameter | Meaning |
|---|---|
| `country` | `IN` (default), `US` or `ALL` |
| `q` | Searches title, company, location and description |
| `location`, `company` | Text match |
| `level` | `entry`, `mid`, `senior` (comma list) |
| `workplace`, `employment` | Comma lists, e.g. `Remote,Hybrid` |
| `min_experience_years`, `max_experience_years` | Years the job asks for |
| `sponsors_visa` | `true` |
| `ids` | Fetch specific jobs |
| `full` | `1` adds descriptions |
| `limit` | Up to 50, or 200 with `full=1` |
| `page` or `cursor` | Paging. Use one, not both. `page` also returns `total` |

Example: `/v1/jobs?q=engineer&location=Bengaluru&level=entry`

The API covers the countries the collector was run for (`COLLECT_COUNTRIES`).

## Add a company

Add one line to `src/shared/job-sources.ts`. Check first that its public board returns jobs. Official job-board APIs only: no LinkedIn or Indeed scraping.

## Deploy

1. **Collector:** add `MONGODB_URI` as a GitHub Actions secret (plus `MONGODB_DB` and `COLLECT_COUNTRIES` if you change the defaults). Set the repository variable `COLLECT_ENABLED` to `true` and run the **Collect jobs** workflow once. It then runs every 6 hours.
2. **API:** import the repo into Vercel as its own project, set **Root Directory** to `jobs`, and add the same database variables. This entry point has not been tested on Vercel yet.
3. Check that `/health` returns `"ok":true`, then set `JOBS_API_URL` in Joyou to this address.

## License

Copyright (C) 2026 Jayanth Murala. Licensed under the GNU Affero General Public License v3.0 only (AGPL-3.0-only); see [LICENSE](LICENSE). If you run a modified version as a network service, the AGPL requires you to offer its source code to that service's users.
