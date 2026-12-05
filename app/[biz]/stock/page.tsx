import Link from "next/link";
import { Download, History } from "lucide-react";
import { getBusiness, listMovements } from "@/lib/data";
import { count, parsePeriod, dateTime, MOVE_LABEL } from "@/lib/format";
import { PeriodTabs } from "@/components/period-tabs";
import { Thumb, Empty } from "@/components/ui";

const TYPES = [
  { key: "", label: "All changes" },
  { key: "restock", label: "Stock added" },
  { key: "sale", label: "Sold" },
  { key: "adjust", label: "Corrections" },
  { key: "sale_void", label: "Cancelled sales" },
  { key: "initial", label: "Opening stock" },
];

export default async function StockPage({
  params,
  searchParams,
}: {
  params: Promise<{ biz: string }>;
  searchParams: Promise<{ period?: string; type?: string }>;
}) {
  const { biz } = await params;
  const sp = await searchParams;
  const period = parsePeriod(sp.period);
  const type = TYPES.some((t) => t.key === sp.type) ? sp.type ?? "" : "";
  const business = await getBusiness(biz);
  const moves = await listMovements(business.id, period, type || undefined);
  const added = moves.filter((m) => m.qty > 0).reduce((a, m) => a + m.qty, 0);
  const removed = moves.filter((m) => m.qty < 0).reduce((a, m) => a - m.qty, 0);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight">Stock history</h1>
          <p className="text-sm text-muted mt-1">
            Every piece in and out: <span className="text-ok font-medium">+{count(added)}</span> in,{" "}
            <span className="text-out font-medium">−{count(removed)}</span> out
          </p>
        </div>
        <a href={`/api/export/${biz}/stock?period=${period}`} className="btn-ghost px-3">
          <Download className="size-4" /> CSV
        </a>
      </div>

      <PeriodTabs base={`/${biz}/stock`} current={period} extra={type ? `&type=${type}` : ""} />
      <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0">
        {TYPES.map((t) => (
          <Link
            key={t.key}
            href={`/${biz}/stock?period=${period}${t.key ? `&type=${t.key}` : ""}`}
            scroll={false}
            className="chip !h-7 !text-[12.5px]"
            data-active={type === t.key}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {moves.length === 0 ? (
        <div className="card">
          <Empty icon={<History className="size-6" />} title="No stock changes here">
            Adding stock, recording sales and correcting counts all show up in this list.
          </Empty>
        </div>
      ) : (
        <div className="card overflow-hidden">
          <ul className="divide-y divide-line">
            {moves.map((m) => (
              <li key={m.id} className="flex items-center gap-3 px-4 sm:px-5 py-3">
                <Thumb imageId={m.image_id} name={m.name} />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px]">
                    <span className="font-medium">{m.name}</span>
                  </p>
                  <p className="text-[13px] text-muted truncate">
                    {MOVE_LABEL[m.type]} · {dateTime(m.created_at)}
                    {m.note && ` · ${m.note}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className={`font-semibold ${m.qty < 0 ? "text-out" : "text-ok"}`}>{m.qty > 0 ? `+${m.qty}` : `−${-m.qty}`}</p>
                  <p className="text-[12.5px] text-muted">{count(m.balance)} left</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
