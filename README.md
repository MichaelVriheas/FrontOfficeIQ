# FrontOfficeIQ

FrontOfficeIQ is a free MLB operations research workspace by Michael Vriheas for Gonzaga University's BMIS 235 final project. It combines historical player research, franchise dashboards, side-by-side comparison, custom performance rankings, lineup drafts and financial models.

## Run locally

Requires Node 22+, Python 3.10+ and npm.

```sh
npm ci
npm run data
npm run db:local
npm test
cp .dev.vars.example .dev.vars
npm run dev
```

The public home page loads before sign-in is configured. Use a Google OAuth web client with an authorized localhost callback ending in `/api/auth/callback/google`. Fill in `.dev.vars` locally and generate a random Auth.js secret with `openssl rand -base64 32`. Use the same hostname for the callback, browser and `PUBLIC_ORIGIN`.

## Deploy to Cloudflare

The `frontofficeiq` Worker config binds the production D1 database. The initial schema is available as a repeatable migration. For a fresh database, create it on the Free plan, use its ID in `wrangler.jsonc` and run `npx wrangler d1 migrations apply frontofficeiq --remote`. Link the GitHub repository under the Worker's Builds settings. Set the build command to `npm run data` and the deploy command to `npx wrangler deploy`. To deploy from a workstation, run the build before `npm run deploy`.

Add `AUTH_SECRET` and either provider's credentials as Worker secrets. Register the provider app with the homepage URL and exact callback.

| Provider | Worker secrets | Callback path |
| --- | --- | --- |
| GitHub | `AUTH_GITHUB_ID`, `AUTH_GITHUB_SECRET` | `/api/auth/callback/github` |
| Google | `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET` | `/api/auth/callback/google` |

Use `https://frontofficeiq.michaelvriheas.workers.dev` as the production origin. GitHub requests profile and email scopes only. For Google, use an external OAuth audience and publish it so instructors can sign in. Test a fresh account before announcing the workspace.

## Coverage

- Licensed regular-season data from 1871–2025 and recorded salary rows from 1985–2016.
- The lineup tool uses recorded season participation. Transaction proposals remain drafts when verification requires additional eligibility, contract or roster records.
- The site uses user-supplied financial inputs and keeps cash payroll, CBT payroll and estimated tax distinct.
- The source data builds locally from a pinned CSV release and is deployed as indexed static assets.

Michael's original three-part problem statement appears at the top of the public home page. The “Did it work?” section is reserved for his own account of real use and changes made after feedback.

See [product scope](PRODUCT.md), [architecture](ARCHITECTURE.md), [design](DESIGN_SYSTEM.md), [database](DATABASE.md), [data sources](DATA_SOURCES.md), [methodology](METHODOLOGY.md), [rules](MLB_RULES.md), [security](SECURITY.md), [roadmap](ROADMAP.md), [changelog](CHANGELOG.md) and [testing](TESTING.md).
