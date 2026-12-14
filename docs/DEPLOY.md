# Deploy Glint to Vercel

The [Vite build](../vite.config.js) creates the editor and public pages in `dist/`. Vercel deploys the [API functions](../api/) alongside them. You can try the editor without configuring any external services.

## Test the build

From the repository root with Node.js 22 installed, run the following commands.

```sh
npm ci
npm run build
npm run preview
```

Open the URL printed by Vite and visit `/editor/`. Drop in a screenshot and export it. The preview serves the built frontend only. Use a Vercel preview deployment to test the API.

## Deploy from GitHub

1. Fork Glint and [import the fork into Vercel](https://vercel.com/new).
2. Use the repository root as the project directory. Choose **Vite**, with `npm run build` as the build command and `dist` as the output directory.
3. Select **Deploy**. Check the home page and `/editor/` on the deployment URL.

With Vercel's default Git integration, pushes to the production branch deploy to production. Other branches get preview URLs. To use your own domain, add it under **Settings → Domains** and follow the DNS instructions. Set `OG_BASE_URL` to your public origin (including `https://`) for link previews and redeploy.

## Deploy from the command line

You can also deploy directly from a checkout. Log in, run the CLI from the repository root, and follow the prompts to create or link a project.

```sh
npx vercel login
npx vercel
```

The second command creates a preview. After checking the preview, run `npx vercel --prod` to publish to production.

## Enable optional services

Set variables under **Settings → Environment Variables** for the intended deployment environments, then redeploy. Keep server secrets out of source control and client-side `VITE_*` variables.

| Feature | Setup |
| --- | --- |
| Share links | Connect Vercel Blob and set `SHARE_SIGNING_SECRET`. Set `CRON_SECRET` for scheduled cleanup. |
| Hosted AI | Set `OPENAI_API_KEY`. Without account metering, visitors can use the configured key at your expense. |
| Sign-in and AI credits | Connect Clerk and Neon Postgres. Configure the Clerk publishable key, secret key, and database URL. |

See the [backend reference](BACKEND.md#environment-variables) for exact names, defaults, and optional billing settings. Keep [vercel.json](../vercel.json) at the project root so the share viewer, route rewrites, and daily cleanup job work.

## Troubleshooting

- **Build failed.** Run `npm ci` and `npm run build` locally with Node.js 22. Compare the first error with the Vercel build log.
- **Blank page.** Serve the source with `npm run dev` or the production build with `npm run preview`. Opening the HTML file directly skips Vite's module handling.
- **Share links unavailable.** On the deployment, check `/api/share-status`. If it returns `{"enabled":false}`, check the Blob connection and signing secret in that environment.
