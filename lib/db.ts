import postgres from "postgres";

declare global {
  // eslint-disable-next-line no-var
  var __sql: postgres.Sql | undefined;
  // eslint-disable-next-line no-var
  var __schemaReady: Promise<void> | undefined;
}

function connectionString() {
  const url =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    process.env.DATABASE_URL_UNPOOLED;
  if (!url) {
    throw new Error(
      "No database configured. Add a Postgres database (e.g. Neon) and set DATABASE_URL."
    );
  }
  return url;
}

function createClient() {
  const url = connectionString();
  const local = /@(localhost|127\.0\.0\.1)[:/]/.test(url);
  return postgres(url, {
    ssl: local ? false : "require",
    max: 5,
    idle_timeout: 20,
    connect_timeout: 15,
    prepare: false,
    onnotice: () => {},
    types: {
      // numeric -> JS number
      numeric: {
        to: 1700,
        from: [1700],
        serialize: (x: number) => String(x),
        parse: (x: string) => Number(x),
      },
      // bigint (count/sum) -> JS number
      bigint: {
        to: 20,
        from: [20],
        serialize: (x: number) => String(x),
        parse: (x: string) => Number(x),
      },
    },
  });
}

export function getSql() {
  if (!global.__sql) global.__sql = createClient();
  return global.__sql;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS businesses (
  id SERIAL PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  accent TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS images (
  id SERIAL PRIMARY KEY,
  mime TEXT NOT NULL,
  data BYTEA NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS products (
  id SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES businesses(id),
  name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  buy_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  sell_price NUMERIC(12,2) NOT NULL DEFAULT 0,
  stock INT NOT NULL DEFAULT 0 CHECK (stock >= 0),
  sold INT NOT NULL DEFAULT 0,
  low_stock_at INT NOT NULL DEFAULT 5,
  image_id INT REFERENCES images(id) ON DELETE SET NULL,
  archived BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS products_business_idx ON products(business_id, archived);

CREATE TABLE IF NOT EXISTS sales (
  id SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES businesses(id),
  product_id INT NOT NULL REFERENCES products(id),
  qty INT NOT NULL CHECK (qty > 0),
  unit_price NUMERIC(12,2) NOT NULL,
  unit_cost NUMERIC(12,2) NOT NULL,
  total NUMERIC(14,2) NOT NULL,
  profit NUMERIC(14,2) NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  voided BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sales_business_idx ON sales(business_id, created_at DESC);

CREATE TABLE IF NOT EXISTS stock_movements (
  id SERIAL PRIMARY KEY,
  business_id INT NOT NULL REFERENCES businesses(id),
  product_id INT NOT NULL REFERENCES products(id),
  type TEXT NOT NULL,
  qty INT NOT NULL,
  balance INT NOT NULL,
  note TEXT NOT NULL DEFAULT '',
  sale_id INT REFERENCES sales(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS movements_business_idx ON stock_movements(business_id, created_at DESC);

INSERT INTO businesses (slug, name, short_name, accent) VALUES
  ('drip', 'DRIP Clothing', 'DRIP', '#2b4c9b'),
  ('manyana', 'Manyana Ornaments', 'Manyana', '#9b2c52')
ON CONFLICT (slug) DO NOTHING;
`;

/** Returns a ready-to-use SQL client; creates tables on first use. */
export async function db() {
  const sql = getSql();
  if (!global.__schemaReady) {
    // Advisory lock so parallel cold starts don't race each other creating tables.
    global.__schemaReady = sql
      .begin(async (tx) => {
        await tx`SELECT pg_advisory_xact_lock(726354)`;
        await tx.unsafe(SCHEMA);
      })
      .then(() => undefined);
    global.__schemaReady.catch(() => {
      global.__schemaReady = undefined;
    });
  }
  await global.__schemaReady;
  return sql;
}
