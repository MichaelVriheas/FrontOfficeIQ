# Workspace storage

Saved work lives in the site's browser storage under a versioned key. Entries hold a validated payload and revision. Scenario entries hold season and club, lineup, proposed moves and finance assumptions. Comparison entries store season, role, player IDs and visible metrics. Model entries store role, playing time, position and weights. The watchlist and theme use singleton entries.

Settings supports exporting these records and clearing the site's workspace data. Browser profiles and site origins maintain separate records. The earlier D1 schema is retained under `migrations` for future account work.
