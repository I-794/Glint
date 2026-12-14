# Glint backend

Glint runs the editor in the browser. Vercel deploys the [API functions](../api/) alongside the frontend for URL imports, hosted AI, sharing, accounts, and billing. For setup instructions, see the [deployment guide](DEPLOY.md).

Local editing works without these functions. For supported AI tools, visitors can also use their own provider key.

## Routes

| Route | Purpose |
| --- | --- |
| `GET /api/fetch-url` | Load remote media for use on the canvas. |
| `GET /api/scrape-page` | Find a page title and images for Open Canvas. |
| `POST /api/brand-extract` | Extract brand details from a page. |
| `POST /api/ai-text` | Generate text or JSON from a prompt. |
| `POST /api/ai-agent` | Run one turn of the design agent. |
| `POST /api/ai-vision` | Vision prompt against the current image. Returns `{ text }`. |
| `POST /api/ai-enhance` | Suggests CSS filter values. Returns `{ filters }`. |
| `POST /api/image-generate` | Generates a PNG. Returns `{ b64 }`. |
| `POST /api/image-edit` | Inpaints/outpaints a PNG. Returns `{ b64 }`. |
| `GET /api/account?op=me` | Accounts. With a Clerk session token: `{ plan, used, limit, resets }` for this month's hosted AI credits. `{ enabled: false }` when metering is not set up. |
| `/api/account?op=…` | Billing operations include `checkout`, `confirm`, `portal`, and `webhook`. See [the account router](../api/account.js). |
| `GET /api/share-status` | Share links. Returns `{ enabled }`. |
| `POST /api/share-create` | Reserves a share id; returns the owner key and the planned file paths. |
| `POST /api/share-upload` | The Blob client's upload handshake: a presigned PUT for one planned file. |
| `POST /api/share-commit` | Checks the manifest and uploads, then publishes `manifest.json`. |
| `GET /api/share-manifest?id=` | The published manifest plus the folder URL its images live in. |
| `POST /api/share-delete` | Deletes a share. Needs the owner key. |
| `GET /s/<id>` | Serves the share viewer with link-preview tags (rewritten to `/api/share?op=page`). |
| `GET /api/share-sweep` | Daily cron. Removes uploads that were never published. |
| `POST /api/waitlist` | Glint Pro waitlist. Stores `{ email, at, source }` encrypted under `waitlist/` in the share Blob store. Always answers `{ ok: true }` for a valid email. |
| `GET /api/waitlist-export` | The waitlist for the site owner, as JSON or `?format=csv`. Needs `Authorization: Bearer <CRON_SECRET>`. |

All share routes run in one function, `api/share.js`: `vercel.json` rewrites
`/api/share-<op>` to `/api/share?op=<op>`, and the route code lives in
`api/_share-<op>.js`. The Hobby plan allows 12 functions per deployment, and
every file in `api/` without a leading underscore counts as one.

## Environment variables

| Name | Required | Purpose |
| --- | --- | --- |
| `OPENAI_API_KEY` | Yes for hosted AI | Server-side OpenAI key used by `/api/*` AI routes. |
| `OPENAI_TEXT_MODEL` | No | Overrides the default model for text and agent calls. |
| `OPENAI_VISION_MODEL` | No | Overrides the default vision model for `/api/ai-vision`. |
| `OPENAI_ENHANCE_MODEL` | No | Overrides the model for `/api/ai-enhance`. |
| `BLOB_STORE_ID` or `BLOB_READ_WRITE_TOKEN` | Yes for share links | Added by Vercel when a Blob store is connected to the project. Newer stores add `BLOB_STORE_ID` (the SDK signs in with the deployment's OIDC token); older ones add `BLOB_READ_WRITE_TOKEN`. Either works. |
| `SHARE_SIGNING_SECRET` | Yes for share links | 32+ random bytes (base64). Signs the owner key that lets someone delete their link. Changing it orphans every existing key. |
| `SHARE_REPORT_EMAIL` | No | Shows a "Report this link" mailto on shared pages. |
| `CRON_SECRET` | Yes for the sweep and the waitlist export | A long random string you add yourself; Vercel then sends it with cron requests. Authorizes the daily `/api/share-sweep` run and `/api/waitlist-export`. Without it both answer 401. |
| `SHARE_STORE` | Tests only | `memory` swaps Blob for an in-process store. |
| `CLERK_SECRET_KEY` | Yes for AI credits | Added by the Clerk Marketplace install. The server verifies session tokens with it. |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Yes for sign-in | Added by Clerk. Read at build time by the editor (`VITE_CLERK_PUBLISHABLE_KEY` also works). |
| `CLERK_JWT_KEY` | No | Clerk's PEM public key. Lets the server verify tokens without a network call. |
| `DATABASE_URL` | Yes for AI credits | Added by the Neon Marketplace install (`POSTGRES_URL` also works). Clerk plus a database turns metering on. |
| `ACCOUNT_STORE` | Tests only | `memory` keeps credit counts in the process. |
| `AI_FREE_CREDITS` / `AI_PRO_CREDITS` | No | Monthly hosted AI credits per account. Default 20 and 500. |
| `STRIPE_SECRET_KEY` | Yes for Glint Pro billing | Stripe secret key (a sandbox key while testing). Sensitive. Used for checkout, the billing portal and to re-read events and subscriptions. |
| `STRIPE_PRICE_ID` | Yes for Glint Pro billing | The `price_...` id of the monthly Glint Pro price. With the key, this turns billing on. |
| `PRO_PRICE_LABEL` | No | Price text shown in the account panel, for example `$8 a month`. |
| `STRIPE_MANAGED_PAYMENTS` | No | `0` sells directly instead of through Managed Payments. Default on. |
| `STRIPE_API_VERSION` | No | Overrides the pinned Stripe API version. |

## Accounts and hosted AI credits

Clerk handles sign-in. Plans and credit counts live in Neon Postgres. Add both from
the Vercel Marketplace and redeploy. From then on the six hosted AI routes
(`ai-text`, `ai-vision`, `ai-enhance`, `ai-agent`, `image-generate`,
`image-edit`) verify the caller's Clerk session token and spend credits through
the `glint_use_credits` Postgres function: 1 per text, vision, enhance or agent
call, 5 per image. A call that fails gets its credits back. Without a token the
route answers `401 { code: 'sign_in' }`, over the limit `402 { code:
'no_credits' }`, and the editor falls back to the visitor's own API key. The
schema (`api/_account-schema.js`) installs itself the first time the database
is used. To give an account Pro by hand, insert a row into `subscriptions` with
its Clerk user id (`user_...`). Remove the Clerk or database variables to turn
metering off again.

## Share links

Shared files are stored in Vercel Blob under `shares/<id>/`: the rendered
images, a `poster.webp` for link previews, and a `manifest.json` that names its
images by file name only. Shared files are cached for an hour, so a deleted
link can take up to an hour to disappear from the CDN.
