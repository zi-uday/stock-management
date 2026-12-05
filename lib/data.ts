import "server-only";
import { notFound } from "next/navigation";
import { db } from "./db";
import { periodStart, type Period } from "./format";

export type Business = { id: number; slug: string; name: string; short_name: string; accent: string };

export type Product = {
  id: number;
  name: string;
  category: string;
  buy_price: number;
  sell_price: number;
  stock: number;
  sold: number;
  low_stock_at: number;
  image_id: number | null;
  created_at: string;
};

export async function listBusinesses(): Promise<Business[]> {
  const sql = await db();
  return sql<Business[]>`SELECT id, slug, name, short_name, accent FROM businesses ORDER BY id`;
}

export async function getBusiness(slug: string): Promise<Business> {
  const sql = await db();
  const [b] = await sql<Business[]>`
    SELECT id, slug, name, short_name, accent FROM businesses WHERE slug = ${slug}`;
  if (!b) notFound();
  return b;
}

export async function listProducts(businessId: number): Promise<Product[]> {
  const sql = await db();
  return sql<Product[]>`
    SELECT id, name, category, buy_price, sell_price, stock, sold, low_stock_at, image_id, created_at
    FROM products
    WHERE business_id = ${businessId} AND NOT archived
    ORDER BY lower(name)`;
}

export async function getOverview(businessId: number, period: Period) {
  const sql = await db();
  const start = periodStart(period);
  const chartStart = periodStart("30d");

  const [inv, sales, allTime, daily, lowList, top, recent] = await Promise.all([
    sql`
      SELECT count(*)::int AS products,
             coalesce(sum(stock),0)::int AS units,
             coalesce(sum(stock * buy_price),0)::float8 AS cost_value,
             coalesce(sum(stock * sell_price),0)::float8 AS retail_value,
             count(*) FILTER (WHERE stock = 0)::int AS out_count,
             count(*) FILTER (WHERE stock > 0 AND stock <= low_stock_at)::int AS low_count
      FROM products WHERE business_id = ${businessId} AND NOT archived`,
    sql`
      SELECT coalesce(sum(total),0)::float8 AS revenue,
             coalesce(sum(profit),0)::float8 AS profit,
             coalesce(sum(qty),0)::int AS units,
             count(*)::int AS orders
      FROM sales WHERE business_id = ${businessId} AND NOT voided AND created_at >= ${start}`,
    sql`
      SELECT coalesce(sum(qty),0)::int AS units
      FROM sales WHERE business_id = ${businessId} AND NOT voided`,
    sql`
      SELECT to_char(created_at AT TIME ZONE 'Asia/Dhaka', 'YYYY-MM-DD') AS day,
             sum(total)::float8 AS revenue, sum(profit)::float8 AS profit, sum(qty)::int AS units
      FROM sales WHERE business_id = ${businessId} AND NOT voided AND created_at >= ${chartStart}
      GROUP BY 1 ORDER BY 1`,
    sql<Product[]>`
      SELECT id, name, category, buy_price, sell_price, stock, sold, low_stock_at, image_id, created_at
      FROM products
      WHERE business_id = ${businessId} AND NOT archived AND stock <= low_stock_at
      ORDER BY stock, lower(name) LIMIT 8`,
    sql`
      SELECT p.id, p.name, p.image_id, sum(s.qty)::int AS units,
             sum(s.total)::float8 AS revenue, sum(s.profit)::float8 AS profit
      FROM sales s JOIN products p ON p.id = s.product_id
      WHERE s.business_id = ${businessId} AND NOT s.voided AND s.created_at >= ${start}
      GROUP BY p.id ORDER BY units DESC, revenue DESC LIMIT 5`,
    sql`
      SELECT m.id, m.type, m.qty, m.balance, m.note, m.created_at, p.name, p.image_id
      FROM stock_movements m JOIN products p ON p.id = m.product_id
      WHERE m.business_id = ${businessId}
      ORDER BY m.created_at DESC, m.id DESC LIMIT 8`,
  ]);

  // Fill every day of the last 30 so the chart has no gaps.
  const byDay = new Map(daily.map((d) => [d.day as string, d]));
  const series: { day: string; revenue: number; profit: number; units: number }[] = [];
  for (let i = 0; i < 30; i++) {
    const d = new Date(chartStart.getTime() + i * 86400000 + 6 * 3600000);
    const key = d.toISOString().slice(0, 10);
    const row = byDay.get(key);
    series.push({
      day: key,
      revenue: row ? Number(row.revenue) : 0,
      profit: row ? Number(row.profit) : 0,
      units: row ? Number(row.units) : 0,
    });
  }

  return {
    inv: inv[0] as {
      products: number;
      units: number;
      cost_value: number;
      retail_value: number;
      out_count: number;
      low_count: number;
    },
    sales: sales[0] as { revenue: number; profit: number; units: number; orders: number },
    soldAllTime: (allTime[0] as { units: number }).units,
    series,
    lowList,
    top: top as unknown as {
      id: number;
      name: string;
      image_id: number | null;
      units: number;
      revenue: number;
      profit: number;
    }[],
    recent: recent as unknown as Movement[],
  };
}

export type Movement = {
  id: number;
  type: "initial" | "restock" | "sale" | "adjust" | "sale_void";
  qty: number;
  balance: number;
  note: string;
  created_at: string;
  name: string;
  image_id: number | null;
  product_id?: number;
};

export type Sale = {
  id: number;
  product_id: number;
  name: string;
  image_id: number | null;
  qty: number;
  unit_price: number;
  unit_cost: number;
  total: number;
  profit: number;
  note: string;
  voided: boolean;
  created_at: string;
};

export async function listSales(businessId: number, period: Period) {
  const sql = await db();
  const start = periodStart(period);
  const rows = await sql<Sale[]>`
    SELECT s.id, s.product_id, p.name, p.image_id, s.qty, s.unit_price, s.unit_cost, s.total,
           s.profit, s.note, s.voided, s.created_at
    FROM sales s JOIN products p ON p.id = s.product_id
    WHERE s.business_id = ${businessId} AND s.created_at >= ${start}
    ORDER BY s.created_at DESC, s.id DESC LIMIT 500`;
  return rows;
}

export async function listMovements(businessId: number, period: Period, type?: string) {
  const sql = await db();
  const start = periodStart(period);
  return sql<Movement[]>`
    SELECT m.id, m.type, m.qty, m.balance, m.note, m.created_at, m.product_id, p.name, p.image_id
    FROM stock_movements m JOIN products p ON p.id = m.product_id
    WHERE m.business_id = ${businessId} AND m.created_at >= ${start}
      ${type ? sql`AND m.type = ${type}` : sql``}
    ORDER BY m.created_at DESC, m.id DESC LIMIT 500`;
}
