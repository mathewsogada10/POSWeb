# Mogada POS Web

Responsive React 19 + TypeScript retail workspace backed by `..\POSServices`. No mocked revenue or local-only sales: prices, tax, stock, till cash and profit come from the Java API. The layout supports desktop counters, tablets and narrow mobile browsers; the native Android app is a separate sibling repository.

## Run

**Recommended full system:** follow `..\POSServices\README.md` and run `docker compose up --build -d` from POSServices after setting database/initial-owner passwords. A single `mogada/pos:local` application image hosts this UI and Spring Boot at **http://localhost:8080**; PostgreSQL is a separate persistent Compose service. Do not run Vite in production.

For frontend development, install Node 22.12+ (or a supported newer LTS), start the backend at localhost:8080, then:

```powershell
Set-Location Q:\src\mogada\POS\POSWeb
npm ci
npm run dev
```

Open the Vite localhost URL (normally http://127.0.0.1:5173). `/api` and health requests proxy to localhost:8080. No frontend secret, token, API key or database setting belongs in Vite environment variables. Production uses same-origin relative URLs; no CORS wildcard is needed.

An npm 10 installation encountered an arborist `edgesOut` crash on this machine. If encountered, use `npx --yes --package npm@11.6.4 npm ci` instead; do not delete the lockfile or upgrade dependencies blindly.

## Screens and workflows

| Screen | Features |
| --- | --- |
| Overview | Real sales/profit/valuation/attention metrics, daily sales chart, recent receipts, low-stock queue and quick links |
| Point of sale | Barcode/SKU/internal-ID/name search, exact scanner submission, fractional cart quantity, manager discounts, live server quote, held browser drafts, split tender, cash change and receipt print |
| Inventory | Product create/edit/archive, alias barcodes, prices/tax/reorder, low-stock filter, CSV import, costed receiving, movement history, write-offs, count capture/approval |
| Purchasing | Searchable supplier table (25/page), paged supplier selection (10/page), draft order lines, order/cancel, partial delivery receipt with actual buying cost |
| Sales & returns | Receipt search/history, reprint, partial original-tender refunds, restock/damaged condition, original-cost reversal and return history |
| Cash & tills | Register creation, opening float, paid-in/out/safe-drop, counted closure/variance, manager history/closure, manual external-tender reconciliation |
| Reports | Today/week/month/custom dates, weekly/monthly financial line chart and accessible data table, net sales/tax/COGS/gross profit, product profitability, tender summaries, as-of valuation, CSV and browser print/PDF |
| Team access | Individual accounts and roles; enable/disable access; administrator-issued temporary-password recovery |
| Workspace settings | Effective server configuration, self password change, audit events; configuration itself is environment-managed |

Use the browser print dialog to print receipts/reports or choose **Save as PDF**. Receipt settings offer **58 mm** and **80 mm** rolls, using 48 mm and 72 mm printable content widths. The choice is saved per browser/origin. Install the printer's OS driver, select the matching roll in its print dialog, use 100% scale, and disable headers/footers/margins. Receipts print black on white and exclude the surrounding workspace; long names/references wrap while numeric amounts stay intact. The currency is stated once, item names use the full width, and quantities/unit prices appear below each name; unit prices are before tax and line totals include tax. Browser layout/PDF checks are not physical-printer certification. Direct ESC/POS, Bluetooth/USB connectivity, automatic cutting and cash-drawer pulses require model-specific integration; Android currently shares receipt text and uses the web workflow for printing.

Held carts do not reserve stock, are limited to 10, and are specific to the user/browser. A held/draft cart is not a sale. Prices and stock are rechecked when resumed/checked out.

## Large catalogs, suppliers and financial trends

Checkout requests **12 products per server page**, not the entire catalog. A 1,000-item catalog therefore has 84 pages; debounced search filters the whole catalog on the server. Enter/scanner submission uses a dedicated exact barcode/SKU/internal-ID lookup, independent of fuzzy search paging. Ambiguous codes are rejected rather than silently selecting the wrong product. Touch-friendly tiles remain useful at a counter: [Square describes configurable category grids](https://squareup.com/au/en/point-of-sale/retail/features), while [Shopify documents product search and barcode scanning](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/inventory-management/searching-for-products). Cards do not imply loading every item. Search/scan first, browse pages when needed.

Suppliers are an administrative directory rather than touch checkout targets, so they use a searchable **table with 25 rows/page**. Order and direct-receiving forms share a **10-result paginated supplier picker**, including search by name/contact. [Lightspeed documents a Suppliers directory and a "Search all suppliers" picker](https://x-series-support.lightspeedhq.com/hc/en-us/articles/25534088679835-Managing-suppliers), illustrating the directory/search workflow. Supplier names here are sorted deterministically; typing text is not a valid required selection. Our table layout and page sizes are design choices, not claims about a vendor's internal pagination.

Reports plot net sales, historical COGS, gross profit and **net tax collected** across the selected inclusive dates. Choose Monday-Sunday **weeks** or calendar **months**. Boundary buckets contain only selected dates, empty buckets are zero-filled, and returns subtract original amounts on their occurrence date in the store timezone. Toggle series to compare different scales, hover points for values, or open **View trend data** for keyboard/screen-reader-friendly exact amounts. Reports allow at most 366 inclusive days. Gross profit is before operating expenses, not net earnings.

Electronic payments are **recorded external transactions**, not processed by this UI. Verify provider success, enter its unique reference and explicitly confirm. Card/mobile payments are not allowed to generate change. A one-step exchange is not implemented: perform a documented return, then a separate new sale.

## Maintainable structure

```text
src
  app                  auth gate, workspace shell, role-aware routes/context
  features
    auth               login, forced password gate, shared password-change form
    dashboard          live store overview
    checkout           cart, authoritative quotes, reusable tender form
    inventory          catalog, CSV import, receiving/counting/write-offs
    purchasing         suppliers and purchase orders
    sales              receipt and return screens
    till               till/cash/reconciliation workflows
    reports            date-filtered reports/exports
    team               account management
    settings           configuration, password and audit
  shared
    api                cookie/CSRF client and typed API errors
    components         buttons, fields, modal, cards, pager, product/supplier pickers, financial chart
    hooks              debouncing, validated drafts, durable command recovery
    lib                formatting, permissions and CSV parsing
    types              API DTO mirrors
  styles               responsive/print CSS; no external fonts or images
  test                 test setup
e2e                    real-browser retail workflow
```

Feature routes are lazy-loaded. TanStack Query owns server state and invalidation; shared hooks/forms own repeatable client behaviour. Financial mutations are not automatically retried. API DTO mirrors should be changed alongside the backend/OpenAPI and tests. UI role visibility is convenience only; server method authorization and cost redaction are authoritative.

## Appearance

Choose **Light mode** or **Dark mode** from the **Appearance** selector on sign-in or in **Workspace settings**. Changes apply immediately across all pages and dialogs and are saved per browser/origin, not to the server or an individual account. Light mode remains the default. Signing out does not clear the preference. Storage failures are shown explicitly; a temporary selection still works for the current page session. Printed reports and receipts always use light styling, regardless of the screen theme. Current Chrome/Edge, Firefox and Safari support the CSS `light-dark()` palette.

## Recovery and account security

For a forgotten password, an **ADMIN** opens **Team access -> Reset password**, re-enters their own administrator password, and generates a temporary password for another active user. Share it privately; it is displayed once, expires after **24 hours**, and is stored only as a hash on the server. Resetting revokes every existing session immediately. The user signs in on web or Android and must set a different private password before any business API is allowed, then signs in again. Password-change confirmation is required in both clients. Open tills and pending financial recovery records are not deleted.

If the reset response is lost, generate another temporary password; it invalidates the previous one. Reset requests/results are not persisted in localStorage or server idempotency records, and are not automatically retried. Existing passwords are never revealed. Disabled users must first be enabled. An administrator cannot reset their own account through this action; use Workspace settings with the known current password, or ask another administrator. There is no email/SMS reset or sole-owner break-glass endpoint yet. Keep a second authorized administrator; changing `POS_ADMIN_PASSWORD` only creates the first owner on an empty database and does not reset existing users. Never delete store data to regain access.

The session is an HTTP-only SameSite cookie; the web app never persists a bearer token. CSRF is fetched from the server when absent; every write reads the current CSRF cookie so server-side token rotation cannot leave a stale cached header. An expired session returns to sign-in; cached data from other accounts is removed on authentication changes.

Before a durable mutation, `useCommand` stores its exact body, endpoint and random idempotency key in localStorage. A timeout/network/5xx outcome retains it and locks the form. Retry the **saved unchanged request**, even after reload; the server returns the original result if already committed. Never create another sale or collect the payment again merely because a response was lost. Keep the same origin/browser/user for recovery. Do not clear browser data with an unresolved financial request; reconcile through the server/manager first.

Operational drafts and pending requests contain store data and are accessible to anyone with that browser profile; use individual secured OS/browser accounts on tills. Credentials and password-change bodies are never stored there. Sensitive account creation uses only in-memory retry state; check whether the username was created after an uncertain response. Changing a password revokes sessions and requires sign-in again.

Checkout values displayed by JavaScript are not accounting authority. The backend uses decimal arithmetic and historical cost snapshots; later restocking does not reprice historical profit. Gross profit excludes rent, wages and operating expenses. Dates use the store's configured timezone. Currency/timezone/tax/fiscal rules must be configured for the actual store, not assumed from the KES/Nairobi examples.

## CSV catalog import

Import **new products**, not stock quantities or updates. Up to 500 rows per file, atomically: any invalid/duplicate row rejects the entire upload. Exact header:

```csv
sku,name,category,unit,barcodes,sellingPrice,taxRate,reorderLevel
RICE-1,Rice 1 kg,Pantry,each,0012345678901|0012345678902,150.00,0,5
```

Use `|` between barcode aliases and preserve leading zeros. Quote values containing commas/newlines, escaping `"` as `""`. Receive opening/restocked quantities afterward with actual buying costs. Profit CSV exports neutralize spreadsheet formula prefixes; importing a catalog never executes formulas.

## Validation

```powershell
npm run build
npm run lint
npm run test
npm run format:check
```

Unit tests cover CSV/input/recovery rules, CSRF rotation, form labels, chart returns/zero periods/series selection, paged supplier selection and password confirmation without deleting pending financial recovery. Playwright covers the combined image with an **isolated empty PostgreSQL database and demo seed**, including a 1,000-product catalog, supplier pages/pickers, weekly/monthly chart dates, administrator reset/forced change, 58/80 mm print layouts, the costed retail journey, appearance and mobile overflow. Never run these mutation-heavy tests on production or a store containing other sales.

```powershell
npx playwright install chromium
$env:POS_E2E_URL='http://127.0.0.1:18082'
$env:POS_E2E_PASSWORD='<initial-password-of-isolated-test-store>'
npm run test:e2e
```

The tests assume admin, demo stock, KES/Nairobi defaults and no existing transactions. Use a separate Compose project and `POS_PORT=18082` (the live local store uses 18081); remove **only that disposable test project's** volume afterward. Screenshots/PDFs are written under ignored `test-results`.

`npm audit --omit=dev` reported no production dependency vulnerabilities during validation. Full audit currently reports a Windows `cross-spawn` advisory through ESLint's development-only dependency chain; its reported fixed 7.1 version was not available from the registry (latest 7.0.6). No development dependencies/Node runtime ship in the production image. Track the upstream fix before using tooling on untrusted Windows workspaces; do not use `npm audit fix --force` to silently downgrade the toolchain.

## Current boundaries

No offline selling or background sync; no integrated payment charging; no multi-store, customer credit/loyalty, expiry/serial tracking, full accounting, fiscal certification or direct hardware integration. These remain explicit roadmap work from the requirements document. Read the backend README for settings, role matrix, financial rules, migrations, backup/restore and deployment.
