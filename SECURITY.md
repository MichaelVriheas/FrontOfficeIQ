# Security and privacy

Auth.js validates Google or GitHub OAuth and requires a verified email. The application ties the account to the provider's stable subject. It uses revocable database sessions, HttpOnly cookies and secure cookies over HTTPS. The adapter retains provider linkage and discards provider access and refresh tokens. Credentials belong in Worker secrets or ignored local development configuration.

Private routes validate the session server-side. Entry data is owner-scoped from that session. Writes enforce the same origin, typed inputs, payload size and optimistic concurrency. The browser escapes text before HTML insertion. Authenticated data is non-cacheable in shared caches. Account deletion requires explicit confirmation and revokes sessions by deleting the owning record.

There are no application passwords, advertising or tracking scripts. The sign-in provider handles verification and account recovery. Free-tier infrastructure limits and the per-workspace entry limit constrain usage. Review production OAuth, routing, D1 logs and resource limits before a public announcement.
