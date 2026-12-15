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

## Statcast import

`tests/savant.test.mjs` covers exact ID matches, year and range checks, percentage conversion, duplicate rejection, local storage, source precedence, pitch-level records and role-aware metric direction. Targeted V8 fixtures were run in development; the full Python/Node production build, real Savant CSV import, Chadwick download and deployed browser tests remain unverified. The crosswalk fails closed on missing data; published Statcast data is not bundled.
