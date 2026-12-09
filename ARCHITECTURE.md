# Architecture

Cloudflare Workers Static Assets serves the landing page, the analytical workspace, and the indexed baseball data. Plain JavaScript modules share calculation functions with the tests and progressively load licensed season, career and franchise data.

A reproducible Python job indexes a pinned SABR release. A season load is independent of other seasons. A career load requests the corresponding two-character player bucket. Global search uses the player directory. Calculations, saves and user assumptions stay in the browser.

The earlier OAuth and D1 backend source is retained outside the deployed assets for future development.

[Workers Static Assets](https://developers.cloudflare.com/workers/static-assets/)
