import { getBusiness, listMovements, listProducts, listSales } from "@/lib/data";
import { parsePeriod, stockStatus, STATUS_LABEL, TZ } from "@/lib/format";

function csv(rows: (string | number)[][]) {
  return rows
    .map((r) =>
      r
        .map((v) => {
          const s = String(v ?? "");
          return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
        })
        .join(",")
    )
    .join("\n");
}

const when = (d: string) =>
  new Intl.DateTimeFormat("sv-SE", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(new Date(d));

export async function GET(req: Request, ctx: { params: Promise<{ biz: string; kind: string }> }) {
  const { biz, kind } = await ctx.params;
  const business = await getBusiness(biz);
  const period = parsePeriod(new URL(req.url).searchParams.get("period") ?? undefined, "all");
  let rows: (string | number)[][];

  if (kind === "products") {
    const list = await listProducts(business.id);
    rows = [
      ["Product", "Category", "Buying price", "Selling price", "Available", "Sold", "Status", "Stock value (cost)"],
      ...list.map((p) => [
        p.name,
        p.category,
        p.buy_price,
        p.sell_price,
        p.stock,
        p.sold,
        STATUS_LABEL[stockStatus(p.stock, p.low_stock_at)],
        Math.round(p.stock * p.buy_price * 100) / 100,
      ]),
    ];
  } else if (kind === "sales") {
    const list = await listSales(business.id, period);
    rows = [
      ["Date", "Product", "Qty", "Unit price", "Unit cost", "Total", "Profit", "Note", "Status"],
      ...list.map((s) => [
        when(s.created_at),
        s.name,
        s.qty,
        s.unit_price,
        s.unit_cost,
        s.total,
        s.profit,
        s.note,
        s.voided ? "Cancelled" : "Completed",
      ]),
    ];
  } else if (kind === "stock") {
    const list = await listMovements(business.id, period);
    rows = [
      ["Date", "Product", "Type", "Change", "Balance after", "Note"],
      ...list.map((m) => [when(m.created_at), m.name, m.type, m.qty, m.balance, m.note]),
    ];
  } else {
    return new Response("Not found", { status: 404 });
  }

  const date = new Date().toISOString().slice(0, 10);
  return new Response("﻿" + csv(rows), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${business.slug}-${kind}-${date}.csv"`,
    },
  });
}
