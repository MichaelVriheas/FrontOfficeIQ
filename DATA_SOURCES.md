# Data source registry

| Source | Coverage and decision |
| --- | --- |
| SABR Lahman 2025 | Implemented. Free annual release under CC BY-SA 3.0. Copyright 1996–2025 SABR, via Sean Lahman's donation. Includes AL/NL and historical AA, UA, PL, FL and NA regular seasons from 1871–2025, and reported salaries for 1985–2016. The source's separately licensed Seamheads material requires its own permissions review. |
| Retrosheet | Implemented for 2026 regular-season game logs, team records, defensive counts and dated game participants. The December 11, 2026 release may be reused with prominent attribution. This archive records appearances and omits official 26-man and 40-man status, option years, contract details and consent. |
| MLB Stats API, MLB.com and Baseball Savant | Used only for linking, methodology references and verification in this release. Automated ingestion and redistribution require source-specific permission review. Public MLB digital-property terms restrict automated collection and reuse. |
| FanGraphs / RosterResource | Public research reference for service, control and contracts. FanGraphs limits data exports and protected-content reuse. No automated ingestion. |
| Baseball Reference and Baseball Prospectus / Cot’s | Research references for WAR and historical contracts. A usable bulk redistribution license has not been confirmed. No automated ingestion. |
| Spotrac | Research reference for current salary and contract terms. No authorized free, reproducible redistribution feed was found. |
| Chadwick Persons Register | ODC-BY 1.0 crosswalk candidate when the pinned Lahman Retrosheet identifiers are insufficient. Release entries without an existing Lahman match are assigned a stable prefixed Retrosheet ID. |
| MLB and MLBPA | Rule and CBA references. Explanatory summaries and calculation code are original. |

The pipeline uses stable Lahman IDs. It aggregates player stints by season, validates identifiers and team keys, excludes separate-license leagues, rejects duplicate teams or conflicting salary observations, and keeps missing fields explicit. Salary records are labeled reported rather than complete cash payroll. A pinned CSV build avoids runtime dependence on external feeds. Update the release commit after checking corrections, coverage, license and version metadata, then regenerate assets and verify representative player, club and salary values.

The historical SABR adaptations are distributed under CC BY-SA 3.0. The 2026 observations retain Retrosheet attribution and separate release metadata. The display label, export metadata, pinned source and license link provide attribution and reproducibility.

[SABR official release](https://sabr.org/lahman-database/) · [Official release documentation](https://sabr.box.com/shared/static/qtgh1olzcaauz5x234wqx8huixizff8l.txt) · [Pinned CSV mirror](https://github.com/corbtastik/lahman-baseball-db/tree/b5e7327707fff91ff3bdcbe1f6892c8c5015cf1d) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [Retrosheet CSV](https://www.retrosheet.org/downloads/csvdownloads.html) · [MLB terms](https://www.mlb.com/official-information/terms-of-use)

## Retrosheet update procedure

The information used here was obtained free of charge from and is copyrighted by Retrosheet. Interested parties may contact Retrosheet at "www.retrosheet.org".

Use the per-season CSV archive from a published Retrosheet release. The build checks the archive digest and keeps only regular-season game records. It reconciles exact Lahman Retrosheet IDs and maps clubs using Lahman franchise identifiers. Current-season salary, service, control, transactions and official roster status require a separate authorized source. Dated appearance counts cannot establish roster eligibility.

For a future season, confirm the release and reuse notice, pin the archive and verify IDs, games, standings and representative player stats against primary records. Change supported year metadata and coverage copy together. If the pinned archive changes unexpectedly, the build fails and the prior deployment can continue serving.

[Retrosheet 2026 release](https://www.retrosheet.org/fall2026release.html) · [Retrosheet permission notice](https://www.retrosheet.org/notice.txt) · [Official MLB standings](https://www.mlb.com/standings/2026) · [FanGraphs export guidance](https://blogs.fangraphs.com/contact/) · [Baseball Prospectus terms](https://www.baseballprospectus.com/terms-and-conditions/) · [Chadwick license](https://github.com/chadwickbureau/register)

## Financial references and local ledger

Published team observations cover 2023–25 final 40-man payrolls from [AP 2023/24](https://www.thescore.com/mlb/news/3233651) and [AP 2024/25](https://www.thescore.com/mlb/news/3524306), plus a different [September 2026 LRD measure](https://www.latimes.com/sports/story/2026-09-28/woeful-mets-outspend-dodgers-payrolls-guardians-rays-white-sox-win-cheap) rounded to $0.1M. Club sums are $5,065,177,215 and $5,158,238,370 in 2023 and 2024; published aggregate rows differ by $2,023 and $2,024 respectively. The 2026 Mets amount uses the ranked table ($346.8M), which conflicts with the article body ($345.8M); it remains a labeled reported snapshot, not reconciled final payroll. Selected AP opening-day compensation and four MLB-reported original contracts are attributed on profiles; Ohtani's original cash schedule and approximate CBT charge are kept separate. No current complete player salary feed or complete team cash obligations are established. Historical Lahman remains unchanged. SABR's Doug Pappas 1977–2004 payroll archive is a research candidate, not imported. Local CSV records require stable player IDs, club codes, explicit type, year, nonnegative integer dollars and source URLs; user imports are unverified and stored separately from published facts and scenario assumptions. Import/export is separate from workspace backups. No future labor rules assumed.
