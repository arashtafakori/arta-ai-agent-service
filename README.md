# arta-ai-agent-service

Node.js AI agent service integrated with arta-identity-service for JWT authentication.

## Identity / Auth

Protected routes require a valid Bearer token from arta-identity-service. Set in `.env`:

- `IDENTITY_AUTHORITY` — Issuer URL (default: `http://arta-identity:10090`)
- `IDENTITY_AUDIENCES` — Comma-separated audiences (default: `arta-ai-agent-service,arta-baas`)
- `IDENTITY_SIGNING_KEY` — Shared HMAC key (must match arta-identity-service `Jwt:SigningKey`)
- `DISABLE_AUTH` — Set to `true` or `1` to allow unauthenticated access (default: `false`)

With auth disabled or when signing key is unset, requests use `default-user` as userId.