import Link from "next/link";
import { PERIODS, type Period } from "@/lib/format";

export function PeriodTabs({ base, current, extra = "" }: { base: string; current: Period; extra?: string }) {
  return (
    <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0" role="tablist">
      {PERIODS.map((p) => (
        <Link
          key={p.key}
          href={`${base}?period=${p.key}${extra}`}
          scroll={false}
          role="tab"
          aria-selected={p.key === current}
          data-active={p.key === current}
          className="chip"
        >
          {p.label}
        </Link>
      ))}
    </div>
  );
}
