# FrontOfficeIQ

FrontOfficeIQ is a free MLB operations research workspace by Michael Vriheas for Gonzaga University's BMIS 235 final project. It combines historical player research, franchise dashboards, side-by-side comparison, custom performance rankings, lineup drafts and financial models.

## Run locally

Requires Node 22.19.0 or later, Python 3.10+ and npm.

```sh
npm ci
npm run data
npm test
npm run dev
```

The landing page and workspace are open to visitors. Scenarios, comparisons, models, named watchlists and theme are saved in the current browser. Workspace Settings offers JSON backup export, validated restore and a browser storage reset.

## Deploy to Cloudflare

The `frontofficeiq` Worker serves the static build in `public`. Its Git integration uses `npm run data` as the build command and `npx wrangler deploy` as the deploy command. To deploy from a workstation, run the build before `npm run deploy`.

## Coverage

- Regular-season data from SABR (1871–2025) and Retrosheet (2026), with Lahman salary rows from 1985–2016 plus selected 2026 AP compensation and individual contracts. The build attempts optional 2019/2024 educational salary snapshots; Data and methods reports the actual matched coverage.
- The lineup tool uses recorded season participation. Transaction proposals remain drafts when verification requires additional eligibility, contract or roster records.
- The site uses user-supplied financial inputs and keeps cash payroll, CBT payroll and estimated tax distinct.
- The source data builds locally from a pinned CSV release and is deployed as indexed static assets.

Michael's original three-part problem statement appears at the top of the public home page. The public home page includes direct links to the workspace tools and a “Did it work?” section documenting controlled development checks and Michael's confirmed presentation fix. The homepage also documents peer feedback and the resulting team abbreviation improvement.

See the [audit](AUDIT.md), [product scope](PRODUCT.md), [architecture](ARCHITECTURE.md), [design](DESIGN_SYSTEM.md), [database](DATABASE.md), [data sources](DATA_SOURCES.md), [methodology](METHODOLOGY.md), [rules](MLB_RULES.md), [security](SECURITY.md), [roadmap](ROADMAP.md), [changelog](CHANGELOG.md) and [testing](TESTING.md).

## Final presentation

[Presentation](https://frontofficeiq.michaelvriheas.workers.dev/presentation/#home) · [Live workspace](https://frontofficeiq.michaelvriheas.workers.dev/workspace/).
