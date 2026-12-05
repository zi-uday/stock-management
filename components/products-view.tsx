"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Search, Plus, MoreHorizontal, Pencil, Scale, Trash2, ShoppingBag, Download, PackagePlus, LayoutList, Images } from "lucide-react";
import Link from "next/link";
import { useHub } from "./hub";
import { Thumb, StatusBadge, Empty } from "./ui";
import { taka, count, stockStatus } from "@/lib/format";
import type { Product } from "@/lib/data";

type StatusFilter = "all" | "in" | "low" | "out" | "alert";
const FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "in", label: "In stock" },
  { key: "low", label: "Low stock" },
  { key: "out", label: "Out of stock" },
];
type Sort = "name" | "stock" | "sold" | "newest";

export function ProductsView({ mode, initialStatus }: { mode: "table" | "gallery"; initialStatus?: string }) {
  const { products, business, create } = useHub();
  const [q, setQ] = useState("");
  const [status, setStatus] = useState<StatusFilter>(
    (["in", "low", "out", "alert"].includes(initialStatus ?? "") ? initialStatus : "all") as StatusFilter
  );
  const [cat, setCat] = useState("");
  const [sort, setSort] = useState<Sort>("name");

  const categories = useMemo(() => [...new Set(products.map((p) => p.category).filter(Boolean))].sort(), [products]);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = products.filter((p) => {
      const s = stockStatus(p.stock, p.low_stock_at);
      if (status === "alert" ? s === "in" : status !== "all" && s !== status) return false;
      if (cat && p.category !== cat) return false;
      if (needle && !`${p.name} ${p.category}`.toLowerCase().includes(needle)) return false;
      return true;
    });
    const cmp: Record<Sort, (a: Product, b: Product) => number> = {
      name: (a, b) => a.name.localeCompare(b.name),
      stock: (a, b) => a.stock - b.stock,
      sold: (a, b) => b.sold - a.sold,
      newest: (a, b) => +new Date(b.created_at) - +new Date(a.created_at),
    };
    return out.sort(cmp[sort]);
  }, [products, q, status, cat, sort]);

  const totals = useMemo(
    () => ({ stock: list.reduce((s, p) => s + p.stock, 0), sold: list.reduce((s, p) => s + p.sold, 0) }),
    [list]
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-3 justify-between">
        <div>
          <h1 className="text-2xl lg:text-3xl font-semibold tracking-tight">{mode === "table" ? "Products" : "Gallery"}</h1>
          <p className="text-sm text-muted mt-1">
            {count(list.length)} products · {count(totals.stock)} pieces available · {count(totals.sold)} sold
          </p>
        </div>
        <div className="flex gap-2">
          <Link
            href={`/${business.slug}/${mode === "table" ? "gallery" : "products"}`}
            className="btn-ghost px-3"
            aria-label={mode === "table" ? "Show as gallery" : "Show as list"}
          >
            {mode === "table" ? <Images className="size-4" /> : <LayoutList className="size-4" />}
            <span className="hidden sm:inline">{mode === "table" ? "Gallery" : "List"}</span>
          </Link>
          {mode === "table" && (
            <a href={`/api/export/${business.slug}/products`} className="btn-ghost px-3" aria-label="Download CSV">
              <Download className="size-4" />
              <span className="hidden sm:inline">CSV</span>
            </a>
          )}
          <button onClick={create} className="btn-primary">
            <Plus className="size-4" /> Add product
          </button>
        </div>
      </div>

      <div className="flex flex-col lg:flex-row gap-3 lg:items-center">
        <div className="relative lg:w-72">
          <Search className="size-4 text-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by name or category" className="field pl-10 h-10" />
        </div>
        <div className="flex gap-1.5 overflow-x-auto scrollbar-none -mx-4 px-4 lg:mx-0 lg:px-0">
          {FILTERS.map((f) => (
            <button key={f.key} className="chip" data-active={status === f.key || (f.key === "low" && status === "alert")} onClick={() => setStatus(f.key)}>
              {f.label}
            </button>
          ))}
        </div>
        <div className="flex gap-2 lg:ml-auto">
          {categories.length > 0 && (
            <select value={cat} onChange={(e) => setCat(e.target.value)} className="field h-10 w-auto pr-8 text-sm">
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          )}
          <select value={sort} onChange={(e) => setSort(e.target.value as Sort)} className="field h-10 w-auto pr-8 text-sm" aria-label="Sort">
            <option value="name">Name A–Z</option>
            <option value="stock">Lowest stock first</option>
            <option value="sold">Best selling</option>
            <option value="newest">Newest</option>
          </select>
        </div>
      </div>

      {products.length === 0 ? (
        <div className="card">
          <Empty icon={<PackagePlus className="size-6" />} title="No products yet">
            Add your first product to start tracking stock and sales.
            <div className="mt-5">
              <button onClick={create} className="btn-primary">
                <Plus className="size-4" /> Add product
              </button>
            </div>
          </Empty>
        </div>
      ) : list.length === 0 ? (
        <div className="card">
          <Empty icon={<Search className="size-6" />} title="Nothing matches these filters">
            Clear the search or pick another status.
          </Empty>
        </div>
      ) : mode === "table" ? (
        <Table list={list} />
      ) : (
        <Gallery list={list} />
      )}
    </div>
  );
}

function Table({ list }: { list: Product[] }) {
  const hub = useHub();
  return (
    <>
      {/* Desktop table */}
      <div className="card hidden md:block overflow-visible">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-[12.5px] text-muted border-b border-line">
              <th className="font-medium pl-5 py-3">Product</th>
              <th className="font-medium py-3 text-right">Buying</th>
              <th className="font-medium py-3 text-right">Selling</th>
              <th className="font-medium py-3 text-right">Available</th>
              <th className="font-medium py-3 text-right">Sold</th>
              <th className="font-medium py-3 pl-6">Status</th>
              <th className="py-3 pr-4"><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-[#fafaf9]">
                <td className="pl-5 py-3">
                  <button onClick={() => hub.edit(p.id)} className="flex items-center gap-3 text-left">
                    <Thumb imageId={p.image_id} name={p.name} className="size-11 rounded-lg" />
                    <span className="min-w-0">
                      <span className="block font-medium text-[15px]">{p.name}</span>
                      <span className="block text-[13px] text-muted">{p.category || "No category"}</span>
                    </span>
                  </button>
                </td>
                <td className="py-3 text-right text-muted">{taka(p.buy_price)}</td>
                <td className="py-3 text-right font-medium">{taka(p.sell_price)}</td>
                <td className="py-3 text-right font-semibold text-[15px]">{count(p.stock)}</td>
                <td className="py-3 text-right text-muted">{count(p.sold)}</td>
                <td className="py-3 pl-6">
                  <StatusBadge stock={p.stock} lowAt={p.low_stock_at} />
                </td>
                <td className="py-3 pr-4">
                  <div className="flex justify-end gap-1.5">
                    <button onClick={() => hub.sell(p.id)} disabled={p.stock === 0} className="btn-ghost h-9 px-3 disabled:opacity-40">
                      <ShoppingBag className="size-4" /> Sell
                    </button>
                    <button onClick={() => hub.restock(p.id)} className="btn-ghost h-9 px-3">
                      <Plus className="size-4" /> Stock
                    </button>
                    <RowMenu p={p} />
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile list */}
      <ul className="md:hidden space-y-2.5">
        {list.map((p) => (
          <li key={p.id} className="card p-3">
            <div className="flex gap-3">
              <button onClick={() => hub.edit(p.id)} aria-label={`Edit ${p.name}`}>
                <Thumb imageId={p.image_id} name={p.name} className="size-16 rounded-xl" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-2">
                  <p className="font-medium leading-snug flex-1 min-w-0 truncate">{p.name}</p>
                  <RowMenu p={p} />
                </div>
                <p className="text-[13px] text-muted -mt-1">
                  {taka(p.sell_price)} · cost {taka(p.buy_price)}
                </p>
                <div className="flex items-center gap-2 mt-1.5">
                  <StatusBadge stock={p.stock} lowAt={p.low_stock_at} compact />
                  <span className="text-[13px]">
                    <b>{count(p.stock)}</b> <span className="text-muted">left · {count(p.sold)} sold</span>
                  </span>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 mt-3">
              <button onClick={() => hub.sell(p.id)} disabled={p.stock === 0} className="btn-ghost h-10 disabled:opacity-40">
                <ShoppingBag className="size-4" /> Sell
              </button>
              <button onClick={() => hub.restock(p.id)} className="btn-ghost h-10">
                <Plus className="size-4" /> Add stock
              </button>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

function Gallery({ list }: { list: Product[] }) {
  const hub = useHub();
  return (
    <ul className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
      {list.map((p) => {
        const s = stockStatus(p.stock, p.low_stock_at);
        return (
          <li key={p.id} className="card overflow-hidden flex flex-col">
            <button onClick={() => hub.edit(p.id)} className="relative block aspect-square bg-canvas" aria-label={`Edit ${p.name}`}>
              <Thumb imageId={p.image_id} name={p.name} className="absolute inset-0 size-full !text-2xl" />
              <span className="absolute left-2 top-2">
                <StatusBadge stock={p.stock} lowAt={p.low_stock_at} compact />
              </span>
            </button>
            <div className="p-3 flex-1 flex flex-col">
              <p className="font-medium leading-snug line-clamp-2 text-[15px]">{p.name}</p>
              <div className="flex items-baseline justify-between mt-1 mb-3">
                <span className="font-semibold">{taka(p.sell_price)}</span>
                <span className={`text-[13px] ${s === "out" ? "text-out" : s === "low" ? "text-low" : "text-muted"}`}>
                  {count(p.stock)} left
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 mt-auto">
                <button onClick={() => hub.sell(p.id)} disabled={p.stock === 0} className="btn-primary h-9 px-2 text-[13px] disabled:opacity-40">
                  Sell
                </button>
                <button onClick={() => hub.restock(p.id)} className="btn-ghost h-9 px-2 text-[13px]">
                  + Stock
                </button>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function RowMenu({ p }: { p: Product }) {
  const hub = useHub();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const off = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const esc = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", off);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("mousedown", off);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  const item = "w-full flex items-center gap-2.5 px-3 h-10 text-sm rounded-lg hover:bg-canvas text-left";
  const go = (fn: () => void) => () => {
    setOpen(false);
    fn();
  };
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="btn-icon" aria-label={`More actions for ${p.name}`} aria-expanded={open}>
        <MoreHorizontal className="size-5" />
      </button>
      {open && (
        <div className="absolute right-0 top-10 z-20 w-52 rounded-xl border border-line bg-surface p-1.5 shadow-xl">
          <button className={item} onClick={go(() => hub.edit(p.id))}>
            <Pencil className="size-4 text-muted" /> Edit details
          </button>
          <button className={item} onClick={go(() => hub.adjust(p.id))}>
            <Scale className="size-4 text-muted" /> Correct stock count
          </button>
          <button className={`${item} text-out`} onClick={go(() => hub.remove(p.id))}>
            <Trash2 className="size-4" /> Remove product
          </button>
        </div>
      )}
    </div>
  );
}
