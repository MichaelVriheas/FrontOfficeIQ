# Changelog

## Workspace UI 2.0

- Refreshed dark/light design system, navigation, tables, dashboard and forms; added full-width tabbed player dossiers with season selection and real-data charts, franchise cards and leaders, comparison cards, weight sliders, lineup visualization, trade packages and financial charts. Existing local storage, data sources and validation logic remain unchanged.


## Baseball Savant links only

- Removed Statcast CSV import, tracking data overlays, percentile panels and metric options. Kept the MLBAM crosswalk and direct player profile links, with a search fallback for unmatched modern players. Existing non-Statcast analytics and financial tools unchanged. Older saved comparisons/models drop retired Statcast fields; if no usable weights remain, OPS or ERA is the fallback. Older imported CSV data is ignored.


## Statcast integration

- Added optional MLBAM ID crosswalk, local Savant leaderboard CSV import with validation, source-separated player profile analytics and pitch arsenal tables, and single-season Statcast metrics in database, comparison and valuation tools. No public data snapshot bundled.


## Expanded player analytics

- Added independent batting, baserunning and pitching analytics; wOBA/wRAA/wRC (2008–2026 with complete inputs); season-relative non-park-adjusted indexes; historical fielding and descriptive defensive rates.
- Added detailed current-season and season-by-season analytics panels to player profiles, expanded player database and comparison columns, and custom valuation inputs. No unsupported WAR or tracking estimates.


## Expanded salary snapshots

- Added 248 selected 2026 AP compensation observations across all 30 organizations for identity-matched import, optional 2019/2024 educational salary ingestion, transparent coverage counts, and player-specific Spotrac research links. Sources and user inputs remain separate.


## Player profile salary and contract display

- Moved source-linked salary and contract information above career tables; unified historical and newer salary records into one payment history.
- Added 12 selected original contract summaries and Crow-Armstrong's salary history, bonuses and extension payment schedule. No bulk modern salary feed or unsupported inferred salary values.


## Financial references and local ledger

- Added 120 recent team payroll observations, selected contract references, Ohtani cash/CBT schedule, source-linked player financial records and validated local CSV import/export.
- Added separate partial future cash subtotals on franchise and finance pages; no automatic cash/CBT substitutions or transaction application.


## Trade drafts and watchlists

- Added two-club, multi-player trade packages to scenario drafts. Proposals remain unapplied until required evidence is available.
- Added named watchlists and saved the active list in browser preferences. The existing list becomes the default.
- Updated Wrangler and its locked build dependencies to address npm audit findings.

## Correctness and 2026 coverage

- Added the attributed 2026 regular season, dated game participation, club-specific splits, FIP and additional recorded metrics.
- Corrected blank financial inputs and season-specific CBT behavior. Added a Rule 4 flag and clarified modeled versus reported financial values.
- Added validated browser backup restoration, side-by-side scenario comparison and career and period player comparisons.

## Public workspace

- Opened the workspace directly and moved saved work and preferences into the current browser.

## 0.1.0

- Preserved the original roster-room checkpoint locally and kept Michael's three course statements verbatim.
- Built an authenticated research workspace using an attributed SABR archive, indexed across 155 seasons.
- Added player search and export, comparisons, watchlists, career profiles, franchise dashboards, lineup checks, transaction drafts, weighted valuation, and payroll and contract calculation.
- Added Auth.js session integration, owner-scoped D1 savings, data export, deletion and per-entry concurrency checks.
