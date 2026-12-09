# Database

`users` stores identity and display fields. `accounts` associates a provider subject with an internal user ID. `sessions` stores opaque session IDs and expiration times. `verification_tokens` is the Auth.js adapter schema. The sign-in provider handles identity verification and recovery.

`workspace_entries` uses a composite primary key on owner and entry ID. It stores a typed, validated payload and revision. Each account may save up to 150 entries, including singleton watchlist and theme preference records. Scenario entries hold their season and club, lineup, proposed moves and finance assumptions. Comparison entries store season, role, player IDs and visible metrics. Model entries store role, playing time, position and weights.

User deletion cascades to sessions, linked accounts and saved data. Writes use per-entry revision checks. A stale write returns 409. D1 Time Travel can retain records during the free plan's documented recovery window. Nightly maintenance removes expired sessions.
