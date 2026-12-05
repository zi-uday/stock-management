"use client";

import { useState } from "react";
import { taka, count, shortDate } from "@/lib/format";

type Point = { day: string; revenue: number; profit: number; units: number };

/** Daily revenue, last 30 days. One series, one axis, hover for detail. */
export function SalesChart({ data }: { data: Point[] }) {
  const [hover, setHover] = useState<number | null>(null);
  const W = 720, H = 200, padL = 0, padB = 22, padT = 8;
  const max = Math.max(...data.map((d) => d.revenue), 0);
  const nice = niceMax(max);
  const step = (W - padL) / data.length;
  const barW = Math.max(4, step - 4);
  const y = (v: number) => padT + (H - padT - padB) * (1 - v / (nice || 1));
  const grid = [0, 0.5, 1].map((f) => nice * f);
  const total = data.reduce((s, d) => s + d.revenue, 0);

  if (total === 0) {
    return (
      <div className="h-[200px] grid place-items-center text-sm text-muted rounded-xl bg-canvas">
        Sales from the last 30 days will appear here.
      </div>
    );
  }

  const h = hover !== null ? data[hover] : null;

  return (
    <div className="relative">
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-[200px]" preserveAspectRatio="none" role="img" aria-label="Daily revenue for the last 30 days">
        {grid.map((g) => (
          <line key={g} x1={0} x2={W} y1={y(g)} y2={y(g)} stroke="#e2e4df" strokeWidth={1} vectorEffect="non-scaling-stroke" />
        ))}
        {data.map((d, i) => {
          const x = padL + i * step + (step - barW) / 2;
          const top = y(d.revenue);
          const hgt = Math.max(0, H - padB - top);
          return (
            <g key={d.day}>
              {hgt > 0 && (
                <path
                  d={roundedTop(x, top, barW, hgt, Math.min(4, barW / 2, hgt))}
                  fill="var(--accent)"
                  opacity={hover === null || hover === i ? 1 : 0.35}
                />
              )}
              <rect
                x={padL + i * step}
                y={0}
                width={step}
                height={H}
                fill="transparent"
                onMouseEnter={() => setHover(i)}
                onMouseLeave={() => setHover(null)}
                onTouchStart={() => setHover(i)}
              />
            </g>
          );
        })}
      </svg>
      <div className="flex justify-between text-[11.5px] text-faint -mt-4 pointer-events-none">
        <span>{shortDate(data[0].day + "T06:00:00Z")}</span>
        <span>{shortDate(data[data.length - 1].day + "T06:00:00Z")}</span>
      </div>
      <div className="absolute right-0 top-0 text-[11.5px] text-faint pointer-events-none">{taka(nice)}</div>
      {h && hover !== null && (
        <div
          className="absolute top-2 z-10 pointer-events-none rounded-xl bg-ink text-white text-[12.5px] px-3 py-2 shadow-lg whitespace-nowrap"
          style={{
            left: `${((hover + 0.5) / data.length) * 100}%`,
            transform: `translateX(${hover > data.length * 0.6 ? "-105%" : "8%"})`,
          }}
        >
          <p className="font-semibold mb-0.5">{shortDate(h.day + "T06:00:00Z")}</p>
          <p>Revenue {taka(h.revenue)}</p>
          <p>Profit {taka(h.profit)}</p>
          <p className="text-white/70">{count(h.units)} pieces</p>
        </div>
      )}
    </div>
  );
}

function niceMax(v: number) {
  if (v <= 0) return 0;
  const p = Math.pow(10, Math.floor(Math.log10(v)));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v) return m * p;
  return 10 * p;
}

function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  return `M${x},${y + h}V${y + r}Q${x},${y} ${x + r},${y}H${x + w - r}Q${x + w},${y} ${x + w},${y + r}V${y + h}Z`;
}
