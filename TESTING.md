# Testing

## Current public workspace

Run `npm test` for automated coverage of CBT rates and boundaries, explicit zero and negative WAR, missing contract inputs, lineup conflicts, incomplete transactions, compatibility of multi-player and legacy drafts, valuation ties and incomplete inputs, period aggregation, and workspace backup validation and merge behavior.

Run `npm run data` to build the pinned archives. Checks include 156 regular-season files, 30 clubs in 2026, 2,429 recorded 2026 games, representative MLB standings, traded-player stint totals, historical home run records and a 2026 two-way player.

A fresh Chromium context exercised public navigation, 2026 and 1927 season selection, player filtering and sorting, club-specific CSV values and attribution, dated game appearances, FIP valuation, missing and explicit zero finance inputs, negative WAR, the Rule 4 flag, out-of-range historical CBT, and career and period comparisons. It checked narrow-screen horizontal overflow and captured uncaught application errors and failed baseball data requests.

Chromium also tested the keyboard search shortcut, two-way player profiles, watchlist creation, switching, player saves, rename, reload and confirmed deletion, editable comparison columns, duplicate lineup assignments, same-club trade rejection and a three-player package through a saved-scenario reload.

A separate browser context checked scenario reloads and comparison, backup download, malformed JSON rejection, merge, collision handling, confirmed replacement, and restoration across reloads. A storage test restores named and default watchlists alongside the active selection. Browser checks used isolated test data. The live baseline check reproduced blank contract fields becoming zeros and historical CBT defaults before the fixes.

## Previous release

Historical test-account checks covered account redirects, D1 session isolation, stale writes, export and deletion. The current public build persists workspace entries in local storage. Michael's own course feedback remains in the public “Did it work?” section.

[MLB 2026 standings](https://www.mlb.com/standings/2026) · [MLB 2025 awards](https://www.mlb.com/awards/2025) · [MLB Yankees season home run records](https://www.mlb.com/stats/new-york-yankees/home-runs/all-time-by-season)

## Expanded salary snapshots

`tests/salary-matching.test.mjs` covers conservative club/name matching, duplicate rejection, CSV count checks, dollar conversion and future contracts with distinct signing clubs. Targeted V8 fixture checks and application-module syntax checks were performed, not a complete npm or browser run. The build must verify actual matched counts and report any unavailable optional 2019/2024 educational CSV downloads. No claim of full modern salary coverage.

## Baseball Savant profile links

Targeted checks verify mapped direct URLs, unmatched search fallback, historical profiles without Statcast coverage, removal of tracking columns, and migration of saved comparisons and models. Production crosswalk and browser deployment not independently verified.

## Workspace UI 2.0

`tests/ui-redesign.test.mjs` exercises chart gaps and negative/zero values, profile tabs and season selection markup, franchise cards, comparison cards, sliders, lineup and financial chart output. Fifteen targeted V8 rendering/validation checks and nine individual module syntax checks passed. Full Node test runner, production data build, browser/mobile checks and Cloudflare deployment not independently verified. The test fixtures use sample players; they do not constitute live player-stat verification.

## December 14, 2026 — final project verification

Twelve targeted checks against the current JavaScript modules passed in a V8 fixture environment: 2026 first-year CBT at $244M, $264M and $284M ($0, $4M and $10.4M respectively); unknown CBT input; $12M undiscounted modeled surplus for a $20M salary and 4 WAR at $8M/WAR; unknown contract input; pooled .220 AVG and .440 OPS for the 22-single/100-AB fixture; ERA ranking with ties and missing input; same-club trade invalidity; cross-club draft remaining unverified; new scenario validation; profile contract-tab markup. These are targeted checks, not a full Node test suite or deployed browser test. Michael reported that the presentation displayed without styling; after moving the CSS and JS into same-origin files, he confirmed the presentation worked. Classmate testing is not established by these checks.

## Peer feedback and team labels

Michael reported that a friend tested FrontOfficeIQ and liked it overall, but suggested more recognizable club abbreviations, including CHC rather than CHN. Added display-only aliases for common historical database codes across player research, club monograms, comparisons, saved scenarios and financial views. Original team keys, ledger CSV schema and joins are unchanged. Historical codes without aliases remain as recorded. Targeted checks verify aliases, unknown-code fallback and preservation of team IDs in navigation. Live deployment not independently checked.
