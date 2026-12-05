"use client";

import { useEffect, useRef } from "react";
import { X, CircleCheck, TriangleAlert, CircleSlash } from "lucide-react";
import { STATUS_LABEL, stockStatus, type StockStatus } from "@/lib/format";

export function Thumb({
  imageId,
  name,
  className = "size-10 rounded-lg",
}: {
  imageId: number | null;
  name: string;
  className?: string;
}) {
  if (imageId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={`/api/images/${imageId}`}
        alt=""
        loading="lazy"
        className={`${className} object-cover bg-canvas shrink-0`}
      />
    );
  }
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");
  return (
    <div
      aria-hidden
      className={`${className} accent-soft accent-text grid place-items-center font-semibold text-sm shrink-0`}
    >
      {initials || "?"}
    </div>
  );
}

const STATUS_STYLE: Record<StockStatus, string> = {
  in: "bg-ok-bg text-ok",
  low: "bg-low-bg text-low",
  out: "bg-out-bg text-out",
};
const STATUS_ICON = { in: CircleCheck, low: TriangleAlert, out: CircleSlash };

export function StatusBadge({ stock, lowAt, compact }: { stock: number; lowAt: number; compact?: boolean }) {
  const s = stockStatus(stock, lowAt);
  const Icon = STATUS_ICON[s];
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap ${STATUS_STYLE[s]} ${
        compact ? "h-6 px-2 text-[12px]" : "h-7 px-2.5 text-[12.5px]"
      }`}
    >
      <Icon className="size-3.5" aria-hidden />
      {STATUS_LABEL[s]}
    </span>
  );
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  wide,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      className={`m-auto mb-0 sm:mb-auto w-full ${wide ? "sm:max-w-xl" : "sm:max-w-md"} max-w-none sm:rounded-2xl rounded-t-2xl
        bg-surface text-ink p-0 shadow-2xl max-h-[92dvh] overflow-hidden`}
    >
      {open && (
        <div className="flex flex-col max-h-[92dvh]">
          <div className="flex items-start justify-between gap-4 px-5 sm:px-6 pt-5 pb-3">
            <div className="min-w-0">
              <h2 className="text-lg font-semibold leading-snug">{title}</h2>
              {subtitle && <div className="text-sm text-muted mt-0.5">{subtitle}</div>}
            </div>
            <button type="button" onClick={onClose} className="btn-icon -mr-2 -mt-1" aria-label="Close">
              <X className="size-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 sm:px-6 pb-5 sm:pb-6">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function Stepper({
  name,
  value,
  onChange,
  min = 0,
  max,
}: {
  name: string;
  value: number;
  onChange: (n: number) => void;
  min?: number;
  max?: number;
}) {
  const clamp = (n: number) => Math.max(min, max !== undefined ? Math.min(max, n) : n);
  return (
    <div className="flex items-stretch h-11 rounded-xl border border-line overflow-hidden bg-surface">
      <button type="button" className="w-11 text-xl text-muted hover:bg-canvas" onClick={() => onChange(clamp(value - 1))} aria-label="Decrease">
        −
      </button>
      <input
        name={name}
        type="number"
        inputMode="numeric"
        value={Number.isNaN(value) ? "" : value}
        onChange={(e) => onChange(e.target.value === "" ? NaN : Math.floor(Number(e.target.value)))}
        onBlur={() => onChange(Number.isNaN(value) ? min : clamp(value))}
        className="w-full min-w-0 text-center text-[15px] font-semibold outline-none bg-transparent"
      />
      <button type="button" className="w-11 text-xl text-muted hover:bg-canvas" onClick={() => onChange(clamp((Number.isNaN(value) ? 0 : value) + 1))} aria-label="Increase">
        +
      </button>
    </div>
  );
}

export function Empty({ icon, title, children }: { icon: React.ReactNode; title: string; children?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center text-center py-14 px-6">
      <div className="size-12 rounded-2xl accent-soft accent-text grid place-items-center mb-4">{icon}</div>
      <p className="font-semibold">{title}</p>
      {children && <div className="text-sm text-muted mt-1 max-w-sm">{children}</div>}
    </div>
  );
}
