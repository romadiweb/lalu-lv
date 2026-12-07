This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

## CMS authentication setup

The CMS at `/admin/login/` uses the `admin_users` and `admin_sessions` PostgreSQL tables. It does not use the public Supabase key for login.

1. Copy `.env.example` to `.env.local`.
2. In Supabase, open **Connect** and copy the **Transaction pooler** URI (port `6543`) into `SUPABASE_DATABASE_URL`. Replace the password placeholder and percent-encode reserved password characters.
3. Create or verify the CMS tables and an administrator:

```bash
pnpm cms:migrate

# Add ADMIN_EMAIL and ADMIN_PASSWORD to .env.local first.
pnpm cms:seed
pnpm cms:check
```

Do not commit `.env.local`. Remove `ADMIN_EMAIL` and `ADMIN_PASSWORD` after seeding; the application does not need them at runtime.

For Vercel, add `SUPABASE_DATABASE_URL` to the Production, Preview, and Development environments, then redeploy. Use the same transaction-pooler URI. `SUPABASE_DATABASE_URL` must remain server-only and must never be prefixed with `NEXT_PUBLIC_`.

If login shows an authentication-service error, run `pnpm cms:check` locally with the same database URI. A wrong database password, an unescaped reserved character in the URI, a direct IPv6 URI, missing tables, or a missing administrator will then be reported directly.

## Teething-ring and set catalog import

The November teething catalog contains all 54 legacy Graužamriņķi listings and all 46 listings currently present in Komplekti. The supplied document mentions 49 sets; all four pages of the legacy catalog (419 listings) were checked without finding three additional set listings. The source archive and prepared import are in `data/content-updates/2026-11-teething-source.json` and `data/content-updates/2026-11-teething.json`.

All 570 unique gallery images are downloaded into `public/images/teething-products/`. Deploy this directory with the application; product images no longer depend on the old website. The catalog has 523 purchasable choices grouped into 100 storefront listings. Large rings cost €10, or €13 with a gift box. The 11 small-ring groups retain Nr. 1–3 at €8 and their existing €10 gift-box choices. Rings state availability of 10 pieces in their descriptions; the current shop uses availability statuses rather than numeric inventory. Set descriptions and variant prices are preserved, including enquiry pricing for the unpriced “Saulainais lauvēns” set.

Validate the downloaded files and preview the import, or reapply it by source ID:

```bash
node --env-file=.env.local scripts/import-teething-products.mjs
node --env-file=.env.local scripts/import-teething-products.mjs --apply
```

Each application runs in a database transaction, verifies every imported choice and gallery, and saves the previous matching database records under the operating system's temporary `lalu-content-backups` directory. The optional `--upload-images` flag uploads and verifies images in the existing public `cms-images` bucket before switching image URLs; it requires `SUPABASE_SECRET_KEY`. The selected deployment approach uses bundled project images and does not require that key.

## Rabbit, frog, bear and cat corrections

The update from `Apraksti veikalam LaLu 1 d.docx` is recorded in `data/content-updates/2026-11-toys.json`, with the matching old-site galleries archived in `2026-11-toys-source.json`. It covers eight storefront products and 28 choices: both rabbit styles in four colors at €10/€13, the rabbit girl at €15/€18, both frogs at €20/€23, both bears and the corrected cat at €25/€28. Original product URLs and IDs are preserved. Quantities are shown in descriptions, and the rabbit girl remains a top product.

The 74 gallery images are bundled in `public/images/toy-products/` for deployment. The frog-boy reference is taken from the document and rotated upright; the embedded original is retained alongside it. A higher-resolution version of that photo was mentioned as separately sent to Ralfs and is not present in the document.

```bash
node --env-file=.env.local scripts/import-toy-update.mjs
node --env-file=.env.local scripts/import-toy-update.mjs --apply
```

The importer validates image hashes, backs up matching records, updates the catalog in a transaction, and verifies all fields, galleries and category links before committing.

## Rattle descriptions and shared palette

`Grabulīši apraksti LaLu lapai 2.docx` supplies 21 illustrated sections, preserved as 21 listings with 56 packaging, number and size choices in `data/content-updates/2026-11-rattles.json`. All 122 gallery images are bundled in `public/images/rattle-products/`. The matching source listings are archived in `2026-11-rattles-source.json`.

All choices share the same 20 yarn colors and the default “Kā attēlā” choice, defined in `data/rattle-palette.json`. Colors are stored in the existing CMS color tables, validated during checkout and retained alongside numbered/size and packaging selections. The color swatches illustrate the named colors; photos remain the original product reference.

The numbered worms retain Nr. 4–7, Nr. 4–6 and Nr. 9–10. The rainbow rabbit costs €12 large / €11 small; its unspecified gift-box surcharge is taken as €3, matching the explicit surcharge throughout the document. Quantities appear only where specified, and the mouse rattle is marked as a top product. Existing elephant and rabbit URLs and product IDs are preserved.

```bash
node --env-file=.env.local scripts/import-toy-update.mjs --rattles
node --env-file=.env.local scripts/import-toy-update.mjs --rattles --apply
```

This uses the same transactional importer, including backups of existing color assignments and verification of the shared palette on every imported choice.

## Third rattle and toy brief

`Grabulīši rotaļlieas mājas lapai 3.docx` is captured in `data/content-updates/2026-11-rattles-3.json`: all 29 illustrated listings, 73 choices and 189 locally stored gallery images under `public/images/rattle-products-3/`.

Each of the 15 mouse/cat arrangements offers the animal rattle at €10 and numbered rings Nr. 1 / Nr. 2 at €8 each. These sections do not specify gift-box prices or request a priced box option, so no unpriced packaging choices were added. Existing animal URLs and database IDs are preserved. The source calls one beige arrangement Kaķis while the brief calls it Pelīte; the document's label is retained with the visually matching gallery.

Other prices follow the brief: Latvietis €14/€17, elephant and rabbits €15/€18, rainbow set €25/€28, dogs and hippo €20/€23, small elephants €12/€15. Rattles share the existing palette; small elephants have exactly the five requested colors plus “Kā attēlā”. Dogs and hippo remain unique items. Empty size placeholders and the copied word “pelei” in dog dimensions are omitted/corrected.

```bash
node --env-file=.env.local scripts/import-toy-update.mjs --rattles-three
node --env-file=.env.local scripts/import-toy-update.mjs --rattles-three --apply
```

The importer supports mixed categories and per-product palettes, verifies the exact colors on every choice and keeps a backup before changing existing records.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## Paysera Checkout Classic

Project `228494` uses the existing hosted checkout at `/pasutijums/`. Product and delivery prices are checked on the server before an order is saved. The project password belongs only in `.env.local` and Vercel environment variables.

Configure these in Vercel → lalu project → Settings → Environment Variables → Production, then deploy the updated code:

| Variable | Value |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://www.lalu.lv` |
| `PAYSERA_PROJECT_ID` | `228494` |
| `PAYSERA_PROJECT_PASSWORD` | Complete project password from Paysera |
| `PAYSERA_TEST_PAYMENT` | `true` while testing; `false` after activation and a successful test |
| `PAYSERA_SANDBOX` | Remove the old variable, or set `false` |
| `SUPABASE_SECRET_KEY` | Server-only Supabase secret key (legacy `SUPABASE_SERVICE_ROLE_KEY` also supported) |

Keep the existing Supabase URL and publishable key configured. The database URI used by the CMS does not replace `SUPABASE_SECRET_KEY` for checkout. Preview deployments should keep test payments enabled and use their own explicit `SITE_URL` if testing a separate callback deployment.

In Paysera, verify that the project lists `https://www.lalu.lv`, enable **Allow Test Payments**, and check the project activation status. The application supplies these URLs in each signed payment request:

- Callback (GET or form POST): `https://www.lalu.lv/api/paysera/callback`
- Successful return: `https://www.lalu.lv/apmaksa/veiksmiga?order=<order-id>`
- Cancelled return: `https://www.lalu.lv/apmaksa/atcelta?order=<order-id>`

Run `pnpm test:paysera`, `pnpm test:shop`, `pnpm lint`, and `pnpm build` before deployment. After deployment, place a test order using your own contact details and confirm that Paysera opens in test mode, the total includes delivery, and the callback saves status `paid` with `provider_payload.test = "1"`. Verify cancellation and repeated callbacks as well. Test orders are identifiable by that flag and must not be fulfilled. After Paysera activates the project, set `PAYSERA_TEST_PAYMENT=false`, remove/set `PAYSERA_SANDBOX=false`, and redeploy. Verify a real payment separately before fulfilling live orders.

Only signed, project-matching callbacks with the stored amount, EUR currency, and the order's original test/live mode are accepted. Only Paysera status `1` marks an order paid; status `2` and `4` require further confirmation. Repeated or delayed notifications preserve completed/cancelled/refunded orders. A database failure returns `503` so Paysera retries. Returning to the success page alone never marks an order paid.

Paysera reference: [Checkout Classic callback processing](https://developers.paysera.com/guides/checkout-classic/getting-started/making-your-first-payment/processing-callback).

## CMS order management

After signing in, the dashboard shows live-order counts by payment/preparation status, the paid-order total including shipping, and recent orders. **Pasūtījumi** opens `/admin/pasutijumi` with search, payment/fulfilment filters, live/test selection and pagination. Each order has a stable `LALU-` reference, its original product and price snapshot, contact/delivery details, tracking, internal notes, a printable order sheet, and an audit history.

Payment and fulfilment are separate. Paysera alone confirms successful payment. The default fulfilment path is **Jauns → Tiek gatavots → Gatavs → Nosūtīts → Pabeigts**, or **Atcelts**. Pickup skips shipment; parcel shipment requires tracking. Unpaid orders cannot advance into preparation or dispatch. Status changes, notes and tracking changes record the administrator and Riga timestamp; competing updates require a refresh instead of overwriting newer changes. Cancelling an order does not send money back. A completed full refund can be recorded only after the administrator confirms it was performed in Paysera and enters the refund reference.

Test orders are explicitly marked and excluded from live dashboard counts and totals. Customer order data and histories are private: public and ordinary Supabase-authenticated roles have no access; every CMS read and write verifies the existing administrator session. Payment callbacks use an immutable stored test/live flag.

The schema is in `supabase/migrations/20261207063145_cms_order_management.sql`. Run this migration before deploying the order-management code. `pnpm test:orders` checks fulfilment rules; `pnpm test:orders:db` checks real database histories, permissions, service-role inserts, stale edits, full-refund records and filters inside a rolled-back transaction. It requires `SUPABASE_DATABASE_URL` and never commits test orders.
