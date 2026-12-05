import Link from "next/link";
import { PackagePlus, ArrowUpRight, Plus } from "lucide-react";
import { getBusiness, getOverview } from "@/lib/data";
import { taka, count, parsePeriod, PERIODS, dateTime, MOVE_LABEL } from "@/lib/format";
import { PeriodTabs } from "@/components/period-tabs";
import { SalesChart } from "@/components/sales-chart";
import { HubButton } from "@/components/hub-button";
import { Thumb, StatusBadge, Empty } from "@/components/ui";

export default async function Overview({
  params,
  searchParams,
}: {
  params: Promise<{ biz: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { biz } = await params;
  const period = parsePeriod((await searchParams).period);
  const business = await getBusiness(biz);
  const o = await getOverview(business.id, period);
  const periodLabel = PERIODS.find((p) => p.key === period)!.label;
  const margin = o.sales.revenue > 0 ? Math.round((o.sales.profit / o.sales.revenue) * 100) : null;

  if (o.inv.products === 0 && o.soldAllTime === 0) {
    return (
      <>
        <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight mb-6">{business.name}</h1>
        <div className="card">
          <Empty icon={<PackagePlus className="size-6" />} title="Add your first product">
            Add a product with its photo, prices and how many pieces you have. Totals, alerts and reports fill in by themselves.
            <div className="mt-5">
              <HubButton kind="create" className="btn-primary">
                <Plus className="size-4" /> Add product
              </HubButton>
            </div>
          </Empty>
        </div>
      </>
    );
  }

  const stockTiles = [
    { label: "Products", value: count(o.inv.products), href: "/products" },
    { label: "Pieces available", value: count(o.inv.units), href: "/products" },
    { label: "Pieces sold", value: count(o.soldAllTime), hint: "all time", href: "/sales?period=all" },
    { label: "Out of stock", value: count(o.inv.out_count), tone: o.inv.out_count ? "out" : "", href: "/products?status=out" },
    { label: "Low stock", value: count(o.inv.low_count), tone: o.inv.low_count ? "low" : "", href: "/products?status=low" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight">{business.name}</h1>
          <p className="text-sm text-muted mt-1">
            Stock value {taka(o.inv.cost_value)} at cost · {taka(o.inv.retail_value)} at selling price
          </p>
        </div>
      </div>

      {/* Stock tiles */}
      <section aria-label="Stock" className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {stockTiles.map((t, i) => (
          <Link
            key={t.label}
            href={`/${biz}${t.href}`}
            className={`card p-4 hover:border-[#cfd2cc] transition-colors ${i === 0 ? "col-span-2 sm:col-span-1" : ""}`}
          >
            <p className="text-[13px] text-muted flex items-center gap-1.5">
              {t.tone && <span className={`size-2 rounded-full ${t.tone === "out" ? "bg-out" : "bg-low"}`} />}
              {t.label}
            </p>
            <p className={`text-[28px] leading-tight font-semibold mt-1 ${t.tone === "out" ? "text-out" : t.tone === "low" ? "text-low" : ""}`}>
              {t.value}
            </p>
            {t.hint && <p className="text-[12px] text-faint">{t.hint}</p>}
          </Link>
        ))}
      </section>

      {/* Sales */}
      <section className="card p-5 lg:p-6" aria-label="Sales">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 mb-5">
          <h2 className="font-semibold">Sales and profit</h2>
          <PeriodTabs base={`/${biz}`} current={period} />
        </div>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-4 mb-6">
          <Figure label={`Revenue · ${periodLabel.toLowerCase()}`} value={taka(o.sales.revenue)} big />
          <Figure
            label="Profit"
            value={taka(o.sales.profit)}
            big
            tone={o.sales.profit < 0 ? "text-out" : "text-ok"}
            hint={margin !== null ? `${margin}% of revenue` : undefined}
          />
          <Figure label="Pieces sold" value={count(o.sales.units)} />
          <Figure label="Sales recorded" value={count(o.sales.orders)} />
        </div>
        <p className="text-[13px] text-muted mb-2">Daily revenue, last 30 days</p>
        <SalesChart data={o.series} />
      </section>

      <div className="grid lg:grid-cols-5 gap-6">
        {/* Needs attention */}
        <section className="card lg:col-span-3" aria-label="Needs restocking">
          <div className="flex items-center justify-between px-5 pt-5 pb-3">
            <h2 className="font-semibold">Needs restocking</h2>
            <Link href={`/${biz}/products?status=alert`} className="text-sm text-muted hover:text-ink flex items-center gap-1">
              See all <ArrowUpRight className="size-4" />
            </Link>
          </div>
          {o.lowList.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-muted">Every product is above its alert level.</p>
          ) : (
            <ul className="divide-y divide-line">
              {o.lowList.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                  <Thumb imageId={p.image_id} name={p.name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate text-[15px]">{p.name}</p>
                    <p className="text-[13px] text-muted">
                      {count(p.stock)} left · alert at {p.low_stock_at}
                    </p>
                  </div>
                  <span className="hidden sm:inline-flex">
                    <StatusBadge stock={p.stock} lowAt={p.low_stock_at} compact />
                  </span>
                  <HubButton kind="restock" id={p.id} className="btn-ghost h-9 px-3">
                    <Plus className="size-4" /> Stock
                  </HubButton>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Top sellers */}
        <section className="card lg:col-span-2" aria-label="Best sellers">
          <h2 className="font-semibold px-5 pt-5 pb-3">Best sellers · {periodLabel.toLowerCase()}</h2>
          {o.top.length === 0 ? (
            <p className="px-5 pb-6 text-sm text-muted">No sales in this period yet.</p>
          ) : (
            <ol className="divide-y divide-line">
              {o.top.map((t) => (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3">
                  <Thumb imageId={t.image_id} name={t.name} />
                  <div className="min-w-0 flex-1">
                    <p className="font-medium truncate text-[15px]">{t.name}</p>
                    <p className="text-[13px] text-muted">
                      {count(t.units)} sold · {taka(t.profit)} profit
                    </p>
                  </div>
                  <span className="text-sm font-semibold">{taka(t.revenue)}</span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* Recent activity */}
      <section className="card" aria-label="Recent stock activity">
        <div className="flex items-center justify-between px-5 pt-5 pb-3">
          <h2 className="font-semibold">Recent stock activity</h2>
          <Link href={`/${biz}/stock`} className="text-sm text-muted hover:text-ink flex items-center gap-1">
            Full history <ArrowUpRight className="size-4" />
          </Link>
        </div>
        <ul className="divide-y divide-line">
          {o.recent.map((m) => (
            <li key={m.id} className="flex items-center gap-3 px-5 py-3 text-sm">
              <Thumb imageId={m.image_id} name={m.name} className="size-9 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate">
                  <span className="font-medium">{m.name}</span>
                  <span className="text-muted"> · {MOVE_LABEL[m.type]}</span>
                </p>
                <p className="text-[12.5px] text-faint">{dateTime(m.created_at)}</p>
              </div>
              <span className={`font-semibold ${m.qty < 0 ? "text-out" : "text-ok"}`}>
                {m.qty > 0 ? `+${m.qty}` : m.qty}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

function Figure({
  label,
  value,
  big,
  tone,
  hint,
}: {
  label: string;
  value: string;
  big?: boolean;
  tone?: string;
  hint?: string;
}) {
  return (
    <div>
      <p className="text-[13px] text-muted">{label}</p>
      <p className={`${big ? "text-[30px]" : "text-[22px] mt-1.5"} leading-tight font-semibold ${tone ?? ""}`}>{value}</p>
      {hint && <p className="text-[12px] text-faint">{hint}</p>}
    </div>
  );
}
