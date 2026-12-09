# Data source registry

| Source | Coverage and decision |
| --- | --- |
| SABR Lahman 2025 | Implemented. Free annual release under CC BY-SA 3.0. Copyright 1996–2025 SABR, via Sean Lahman's donation. Includes AL/NL and historical AA, UA, PL, FL and NA regular seasons from 1871–2025, and reported salaries for 1985–2016. The source's separately licensed Seamheads material requires its own permissions review. |
| Retrosheet | Candidate for game-level event and historical lineup inputs. Retrosheet publishes CSV downloads and requests attribution. Requires coverage and normalization work before adoption. |
| MLB Stats API, MLB.com and Baseball Savant | Used only for linking, methodology references and verification in this release. Automated ingestion and redistribution require source-specific permission review. Public MLB digital-property terms restrict automated collection and reuse. |
| FanGraphs, Baseball Reference, Spotrac | Research and verification references. Bulk imports, contract feeds and provider-specific advanced statistics require usable redistribution terms. |
| MLB and MLBPA | Rule and CBA references. Explanatory summaries and calculation code are original. |

The pipeline uses stable Lahman IDs. It aggregates player stints by season, validates identifiers and team keys, excludes separate-license leagues, rejects duplicate teams or conflicting salary observations, and keeps missing fields explicit. Salary records are labeled reported rather than complete cash payroll. A pinned CSV build avoids runtime dependence on external feeds. Update the release commit after checking corrections, coverage, license and version metadata, then regenerate assets and verify representative player, club and salary values.

The adapted data and exports are distributed under CC BY-SA 3.0. The display label, export metadata, pinned source and license link provide attribution and reproducibility.

[SABR official release](https://sabr.org/lahman-database/) · [Official release documentation](https://sabr.box.com/shared/static/qtgh1olzcaauz5x234wqx8huixizff8l.txt) · [Pinned CSV mirror](https://github.com/corbtastik/lahman-baseball-db/tree/b5e7327707fff91ff3bdcbe1f6892c8c5015cf1d) · [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/) · [Retrosheet CSV](https://www.retrosheet.org/downloads/csvdownloads.html) · [MLB terms](https://www.mlb.com/official-information/terms-of-use)
