# suk-admin

Admin console for **SUK Marketplace** (React 19 + Vite SPA). Deploys to **Vercel**. It talks to
[suk-api](../suk-api) (Render); the storefront is [suk-web](../suk-web).

## Shared code

`src/shared/` holds the validation schemas, API types, Nigeria locations and helpers. **The same folder
exists in suk-api and suk-web**: when you change it in one repo, copy the change to the other two so
validation and types stay identical.

## Local development

Requires the API running locally (see suk-api).

```bash
npm install
cp .env.example .env.local
npm run dev                  # http://localhost:5173 (Vite proxies /api/v1 to the API)
```

Tests:

```bash
npm test                     # unit tests (API relay)
npm run test:e2e             # browser tests; create the test admins listed in playwright.config.ts first
```

Admin accounts are created from suk-api (`npm run admin:create` locally, `npm run ops:create-admin` in the
Render Shell); there is no public sign-up. In production every admin must set up two-factor
authentication (an authenticator app) at first sign-in.

## Deployment → Vercel

1. Push this repo to GitHub, then Vercel → **Add New Project** → import it (framework: Vite). `vercel.json`
   sets the build, SPA routing, security headers and the API relay.
2. Environment variables:

   | Variable | Value |
   |---|---|
   | `API_ORIGIN` | Render API URL (server-only; used by the `api/proxy.ts` function) |
   | `SUK_PROXY_SECRET` | Same value as `PROXY_SHARED_SECRET` on Render (server-only) |
   | `VITE_STOREFRONT_URL` | Public storefront URL, for "view on storefront" links |

3. On Render (suk-api), set `ADMIN_APP_URL` to the console URL and include it in `CORS_ORIGINS`.

How requests flow: the console calls `/api/v1/*` on its own domain; `vercel.json` rewrites that to the
`api/proxy.ts` Vercel Function, which relays to Render with the proxy secret and the admin's IP and passes
cookies back. The admin refresh cookie is therefore first-party and separate from storefront sessions.
