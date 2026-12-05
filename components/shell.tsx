"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { LayoutGrid, Package, Images, Receipt, History, Plus, LogOut, ShoppingBag } from "lucide-react";
import type { Business } from "@/lib/data";
import { logout } from "@/lib/actions";
import { useHub } from "./hub";

const NAV = [
  { href: "", label: "Overview", icon: LayoutGrid },
  { href: "/products", label: "Products", icon: Package },
  { href: "/gallery", label: "Gallery", icon: Images },
  { href: "/sales", label: "Sales", icon: Receipt },
  { href: "/stock", label: "Stock history", short: "Stock", icon: History },
];

function Mark({ b, active }: { b: Business; active: boolean }) {
  return (
    <span
      className="size-8 rounded-lg grid place-items-center text-white text-[13px] font-semibold shrink-0 transition-opacity"
      style={{ backgroundColor: b.accent, opacity: active ? 1 : 0.55 }}
      aria-hidden
    >
      {b.short_name[0]}
    </span>
  );
}

export function Shell({
  business,
  businesses,
  alerts,
  children,
}: {
  business: Business;
  businesses: Business[];
  alerts: number;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const hub = useHub();
  const base = `/${business.slug}`;
  const sub = path.slice(base.length);
  const isActive = (href: string) => (href === "" ? sub === "" || sub === "/" : sub.startsWith(href));

  useEffect(() => {
    document.cookie = `last_business=${business.slug}; path=/; max-age=31536000; samesite=lax`;
  }, [business.slug]);

  return (
    <div className="lg:pl-64">
      {/* Desktop sidebar */}
      <aside className="hidden lg:flex fixed inset-y-0 left-0 w-64 flex-col border-r border-line bg-surface px-4 py-5">
        <div className="flex items-center gap-2.5 px-2 mb-6">
          <div className="grid grid-cols-2 gap-[3px] size-8 p-[5px] rounded-lg bg-ink">
            <span className="rounded-[2px] bg-[#5b7bd0]" />
            <span className="rounded-[2px] bg-white" />
            <span className="rounded-[2px] bg-white" />
            <span className="rounded-[2px] bg-[#d0577f]" />
          </div>
          <span className="font-semibold">Stockroom</span>
        </div>

        <p className="px-2 text-[12px] font-medium text-faint mb-2">Business</p>
        <div className="space-y-1 mb-6">
          {businesses.map((b) => {
            const active = b.slug === business.slug;
            return (
              <Link
                key={b.slug}
                href={`/${b.slug}${sub}`}
                className={`flex items-center gap-3 rounded-xl px-2 py-2 text-sm transition-colors ${
                  active ? "bg-canvas font-semibold" : "text-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                <Mark b={b} active={active} />
                {b.name}
              </Link>
            );
          })}
        </div>

        <nav className="space-y-0.5">
          {NAV.map((n) => {
            const active = isActive(n.href);
            return (
              <Link
                key={n.href}
                href={base + n.href}
                className={`flex items-center gap-3 rounded-xl px-3 h-10 text-sm transition-colors ${
                  active ? "accent-soft accent-text font-semibold" : "text-muted hover:bg-canvas hover:text-ink"
                }`}
              >
                <n.icon className="size-[18px]" />
                {n.label}
                {n.href === "/products" && alerts > 0 && (
                  <span className="ml-auto text-[11.5px] font-semibold text-low bg-low-bg rounded-full px-2 h-5 grid place-items-center">
                    {alerts}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto space-y-2">
          <button onClick={() => hub.sell()} className="btn-primary w-full h-11">
            <ShoppingBag className="size-4" /> Record sale
          </button>
          <button onClick={hub.create} className="btn-ghost w-full h-11">
            <Plus className="size-4" /> Add product
          </button>
          <form action={logout}>
            <button className="flex items-center gap-2 text-[13px] text-muted hover:text-ink px-2 pt-2">
              <LogOut className="size-4" /> Sign out
            </button>
          </form>
        </div>
      </aside>

      {/* Mobile header */}
      <header className="lg:hidden sticky top-0 z-30 bg-canvas/90 backdrop-blur border-b border-line">
        <div className="flex items-center gap-2 px-4 h-14">
          <div className="flex rounded-xl bg-surface border border-line p-1 gap-1">
            {businesses.map((b) => {
              const active = b.slug === business.slug;
              return (
                <Link
                  key={b.slug}
                  href={`/${b.slug}${sub}`}
                  className={`h-8 px-3 rounded-lg text-[13px] font-semibold grid place-items-center transition-colors ${
                    active ? "text-white" : "text-muted"
                  }`}
                  style={active ? { backgroundColor: b.accent } : undefined}
                >
                  {b.short_name}
                </Link>
              );
            })}
          </div>
          <button onClick={hub.create} className="btn-icon ml-auto" aria-label="Add product">
            <Plus className="size-5" />
          </button>
          <button onClick={() => hub.sell()} className="btn-primary h-9 px-3.5">
            <ShoppingBag className="size-4" /> Sell
          </button>
        </div>
      </header>

      <main className="px-4 sm:px-6 lg:px-10 py-5 lg:py-8 pb-28 lg:pb-12 max-w-[1280px]">{children}</main>

      {/* Mobile bottom nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-surface border-t border-line pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-5">
          {NAV.map((n) => {
            const active = isActive(n.href);
            return (
              <Link
                key={n.href}
                href={base + n.href}
                className={`relative flex flex-col items-center gap-1 pt-2.5 pb-2 text-[11px] font-medium ${
                  active ? "accent-text" : "text-muted"
                }`}
              >
                <n.icon className="size-5" />
                {n.short ?? n.label}
                {n.href === "/products" && alerts > 0 && (
                  <span className="absolute top-1.5 left-1/2 ml-2 size-2 rounded-full bg-low" aria-label={`${alerts} stock alerts`} />
                )}
              </Link>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
