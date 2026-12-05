# Stockroom — DRIP Clothing & Manyana Ornaments

Inventory, stock and sales manager for two businesses, each with its own products, stock, sales and reports.

- **Overview** — products, pieces available, pieces sold, out-of-stock and low-stock counts, revenue, profit, stock value, 30-day revenue chart, restock list, best sellers, recent activity
- **Products / Gallery** — photo, name, category, buying and selling price, available and sold quantity, stock status; search, filter, sort, CSV export
- **Stock** — add stock (a new buying price is averaged into cost automatically), correct counts with a reason, full movement history
- **Sales** — record a sale in a few taps; stock, sold quantity, revenue and profit update automatically; cancel a sale to return its stock

Built with Next.js 16 and Postgres. Product photos are resized in the browser and stored in the database, so a single Postgres database is the only service needed. Tables are created automatically on first run.

## Environment variables

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Postgres connection string (Neon works; `POSTGRES_URL` is also accepted) |
| `ADMIN_PASSWORD` | Password for signing in |
| `AUTH_SECRET` | Optional. Random string used to sign sessions (defaults to the password) |

## Deploy on Vercel

1. Import this repository in Vercel.
2. In the project, open **Storage → Create Database → Neon (Postgres)** and connect it. This adds `DATABASE_URL`.
3. Add `ADMIN_PASSWORD` under **Settings → Environment Variables**.
4. Redeploy.

## Run locally

```bash
npm install
echo "DATABASE_URL=postgres://user:pass@localhost:5432/inventory" > .env.local
echo "ADMIN_PASSWORD=choose-one" >> .env.local
npm run dev
```
