# Architecture

Cloudflare Workers serves the landing and protects the analytical HTML, baseball data and private APIs. Auth.js handles OAuth and database sessions. D1 holds account and workspace data. Plain JavaScript modules render the authenticated terminal, share calculation functions with tests and progressively load licensed season, career and franchise assets.

A reproducible Python job indexes a pinned SABR release. A season load is independent of other seasons. A career load requests the corresponding two-character player bucket. The player directory is available to authenticated global search. Static build assets contain public baseball observations. User assumptions are saved in owner-scoped D1 entries.

Cloudflare Workers Free allows 100,000 dynamic requests per day and 10 ms CPU per invocation. D1 Free supplies 5 million rows read and 100,000 rows written per day and up to 500 MB in one database. Local decisions and percentile calculations run in the browser. Monitor D1 use, error rates and Workers CPU when usage grows.

[Workers limits](https://developers.cloudflare.com/workers/platform/limits/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/) · [D1 limits](https://developers.cloudflare.com/d1/platform/limits/)
