# Workspace storage

Saved work lives in the site's browser storage under a versioned key. Entries hold a validated payload and revision. Scenario entries hold season and club, lineup, proposed moves and finance assumptions. Trade packages store outgoing and incoming player IDs. Comparison entries store season, role, player IDs and visible metrics. Model entries store role, playing time, position and weights. The original watchlist keeps its singleton ID. Named watchlists use their own IDs. Preferences store the theme and the active list.

Settings exports version 1 JSON and can validate an export before adding missing entries or replacing the browser’s saved workspace. The existing storage key and entry formats are preserved. Replacing saved work requires a separate confirmation. Browser profiles and site origins maintain separate records. The earlier D1 schema is retained under `migrations` for future account work.
