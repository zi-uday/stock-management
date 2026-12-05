import { Download, Receipt, ShoppingBag } from "lucide-react";
import { getBusiness, listSales } from "@/lib/data";
import { taka, count, parsePeriod, dateTime, PERIODS } from "@/lib/format";
import { PeriodTabs } from "@/components/period-tabs";
import { Thumb, Empty } from "@/components/ui";
import { HubButton } from "@/components/hub-button";
import { CancelSaleButton } from "@/components/cancel-sale";

export default async function SalesPage({
  params,
  searchParams,
}: {
  params: Promise<{ biz: string }>;
  searchParams: Promise<{ period?: string }>;
}) {
  const { biz } = await params;
  const period = parsePeriod((await searchParams).period);
  const business = await getBusiness(biz);
  const sales = await listSales(business.id, period);
  const live = sales.filter((s) => !s.voided);
  const revenue = live.reduce((a, s) => a + s.total, 0);
  const profit = live.reduce((a, s) => a + s.profit, 0);
  const units = live.reduce((a, s) => a + s.qty, 0);
  const label = PERIODS.find((p) => p.key === period)!.label.toLowerCase();

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight">Sales</h1>
          <p className="text-sm text-muted mt-1">Stock and profit update the moment a sale is recorded.</p>
        </div>
        <div className="flex gap-2">
          <a href={`/api/export/${biz}/sales?period=${period}`} className="btn-ghost px-3" aria-label="Download CSV">
            <Download className="size-4" /> <span className="hidden sm:inline">CSV</span>
          </a>
          <HubButton kind="sell" className="btn-primary">
            <ShoppingBag className="size-4" /> Record sale
          </HubButton>
        </div>
      </div>

      <PeriodTabs base={`/${biz}/sales`} current={period} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {[
          ["Revenue", taka(revenue), ""],
          ["Profit", taka(profit), profit < 0 ? "text-out" : "text-ok"],
          ["Pieces sold", count(units), ""],
          ["Sales recorded", count(live.length), ""],
        ].map(([k, v, tone]) => (
          <div key={k} className="card p-4">
            <p className="text-[13px] text-muted">{k} · {label}</p>
            <p className={`text-2xl font-semibold mt-1 ${tone}`}>{v}</p>
          </div>
        ))}
      </div>

      {sales.length === 0 ? (
        <div className="card">
          <Empty icon={<Receipt className="size-6" />} title="No sales in this period">
            Record a sale and it will show up here with its revenue and profit.
          </Empty>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {sales.map((s) => (
              <li key={s.id} className={`flex items-center gap-3 px-4 sm:px-5 py-3 ${s.voided ? "opacity-55" : ""}`}>
                <Thumb imageId={s.image_id} name={s.name} />
                <div className="min-w-0 flex-1">
                  <p className={`font-medium truncate text-[15px] ${s.voided ? "line-through" : ""}`}>{s.name}</p>
                  <p className="text-[13px] text-muted truncate">
                    {count(s.qty)} × {taka(s.unit_price)} · {dateTime(s.created_at)}
                    {s.note && ` · ${s.note}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="font-semibold">{taka(s.total)}</p>
                  <p className={`text-[12.5px] ${s.voided ? "text-muted" : s.profit < 0 ? "text-out" : "text-ok"}`}>
                    {s.voided ? "Cancelled" : `${taka(s.profit)} profit`}
                  </p>
                </div>
                <div className="w-9">
                  {!s.voided && <CancelSaleButton id={s.id} label={`${s.qty} × ${s.name} for ${taka(s.total)}`} />}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
