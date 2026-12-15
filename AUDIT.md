# FrontOfficeIQ audit

The preserved public workspace baseline is `d3d0c43`. This release focuses on reproducible data, finance correctness and recovery of saved work. It retains the Cloudflare Worker, the historical archive, the analytics-terminal layout and browser-local saves. The public landing and tools remain open without registration.

## Findings and changes

| Priority | Finding | Release result |
| --- | --- | --- |
| Data accuracy and freshness | The historical build ended in 2025 and a team filter could return a traded player's full season line. | A pinned and attributed Retrosheet archive adds the 2026 regular season. Team filters and exports use the selected club stint. Franchise pages display dated 2026 game appearances with their source and coverage. |
| Financial correctness | Blank salary, WAR and CBT inputs could appear as zeros. Historical scenarios could inherit a modern CBT year. | Blank inputs stay unavailable. Explicit zero and negative WAR are preserved. CBT uses the scenario year within the supported 2022–2026 window. The finance view shows the applicable Rule 4 draft consequence alongside the tax estimate. |
| Roster and transactions | Season participants and game appearances cannot establish official dated eligibility. The data cannot verify current control, options, consent or assignment status. | Roster-related views identify observed participation. The existing lineup checks prevent duplicate assignments. The transaction model retains its fail-closed draft behavior. |
| Workspace recovery | Backups could be downloaded but lacked a restoration path. | Settings validates Version 1 JSON before storage writes. Users can add missing entries by ID or confirm full replacement. Saved scenarios can be compared side by side. |
| Player analytics | Existing comparison was confined to one season. Pitching FIP inputs and two-way display were limited. | Compare two to four careers, seasons or periods, including repeat selections for the same player. Profiles expose both recorded roles. The stat registry adds FIP and expanded batting, pitching and 2026 defensive fields. FIP is also available as a valuation weight. |
| Navigation and accessibility | Multiple tools share a season and club, and several views contain wide tables. | The audit checked desktop and narrow-screen workspaces, navigation, sortable tables and browser-local persistence. Existing controls still use the workspace's established layout. A full assistive-technology and cross-browser audit remains open. |

## Evidence and coverage

- The combined build produces 156 regular-season files. The 2026 archive contains 2,429 games across 30 clubs. Two clubs have 161 recorded games. The build was reconciled against MLB standings for the Yankees, Orioles, Dodgers and Giants.
- Aaron Judge's 2025 53 home runs and Babe Ruth's 1927 60 home runs were checked in the historical build. Luis Arraez's 2026 655 PA split into 464 with San Francisco and 191 with Philadelphia. Shohei Ohtani has both batting and pitching records for 2026.
- Source release dates and coverage are shown in the workspace and recorded in the data manifest. This is an annual release workflow. A future season needs a published archive and validation before inclusion.
- Reported historical salaries reflect available observations from 1985–2016. The model computes guarantee and average cash value from explicit cash years. The CBT calculation requires its adjusted payroll base, applicable season and consecutive payor status.

[Source registry](DATA_SOURCES.md) · [Statistical and financial methodology](METHODOLOGY.md) · [Test coverage](TESTING.md) · [Official 2026 standings](https://www.mlb.com/standings/2026)

## Remaining development

| Area | Dependency and next check |
| --- | --- |
| Salaries, contracts, eligibility and team control | Establish the terms and coverage of a reproducible source before importing. This review did not establish a free, authorized bulk redistribution source for current terms, options, service time, arbitration, free agency or control. Historical reported salary rows cannot fill those fields. |
| Official 26-man and 40-man snapshots | Verify a dated source that covers active, reserve and relevant inactive states. Keep an explicit effective date and source on each official record. The game-participation files remain useful for historical research. |
| Applied roster moves and multiplayer transactions | Add verified team control, roster status, contract terms, assignments and approvals as applicable. Extend draft modeling for multiplayer packages. Then validate trades, signings, extensions, releases and assignments through a centralized dated rules engine before applying an atomic scenario change to roster, depth chart, cash, CBT and history. |
| Club finance and contract evaluation | Add a complete cash schedule, guarantees, options, retention and relevant CBT adjustments once verified terms are available. Connect them to player, roster and move views. Keep user models visibly distinct from confirmed commitments. |
| Expanded statistics | Verify reuse terms and formulas before publishing WAR, wRC+, historically comparable wOBA, ERA+ or Statcast. These require additional inputs such as annual weights, park and league factors, runs or batted-ball observations. Historical and defensive coverage will remain uneven. |
| Saved work and design | Expand named watchlists, persist period comparisons, improve franchise tab structure and test complete keyboard and screen-reader flows. Further functional checks should include every export, editable roster state and deletion path as those features ship. |

[Rules and supported years](MLB_RULES.md) · [Development sequence](ROADMAP.md)
