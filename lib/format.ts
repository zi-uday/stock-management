export const TZ = "Asia/Dhaka";

const money = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });
const num = new Intl.NumberFormat("en-IN");

export function taka(n: number | null | undefined) {
  const v = Number(n || 0);
  return (v < 0 ? "-৳" : "৳") + money.format(Math.abs(v));
}

export function count(n: number | null | undefined) {
  return num.format(Number(n || 0));
}

export function dateTime(d: string | Date) {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(d));
}

export function shortDate(d: string | Date) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: TZ, day: "numeric", month: "short" }).format(
    new Date(d)
  );
}

export type StockStatus = "in" | "low" | "out";

export function stockStatus(stock: number, lowAt: number): StockStatus {
  if (stock <= 0) return "out";
  if (stock <= lowAt) return "low";
  return "in";
}

export const STATUS_LABEL: Record<StockStatus, string> = {
  in: "In stock",
  low: "Low stock",
  out: "Out of stock",
};

export const MOVE_LABEL: Record<string, string> = {
  initial: "Opening stock",
  restock: "Stock added",
  sale: "Sold",
  adjust: "Count corrected",
  sale_void: "Sale cancelled",
};

export const PERIODS = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "month", label: "This month" },
  { key: "all", label: "All time" },
] as const;
export type Period = (typeof PERIODS)[number]["key"];

export function parsePeriod(p: string | string[] | undefined, fallback: Period = "30d"): Period {
  return PERIODS.some((x) => x.key === p) ? (p as Period) : fallback;
}

const OFFSET = 6 * 60 * 60 * 1000; // Asia/Dhaka is UTC+6, no DST

/** Start of the period, in UTC, using Dhaka calendar days. */
export function periodStart(p: Period): Date {
  const local = new Date(Date.now() + OFFSET);
  const dayStart = Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - OFFSET;
  const day = 24 * 60 * 60 * 1000;
  switch (p) {
    case "today":
      return new Date(dayStart);
    case "7d":
      return new Date(dayStart - 6 * day);
    case "30d":
      return new Date(dayStart - 29 * day);
    case "month":
      return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - OFFSET);
    case "all":
      return new Date(0);
  }
}
