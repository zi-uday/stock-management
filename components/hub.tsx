"use client";

import { createContext, useCallback, useContext, useMemo, useRef, useState, useTransition } from "react";
import { Camera, Search, ImagePlus, Trash2, CircleCheck, CircleAlert } from "lucide-react";
import type { Business, Product } from "@/lib/data";
import { taka, count } from "@/lib/format";
import {
  addStock,
  adjustStock,
  archiveProduct,
  recordSale,
  saveProduct,
  voidSale,
  type ActionResult,
} from "@/lib/actions";
import { Modal, Stepper, Thumb, StatusBadge } from "./ui";
import { compressImage } from "./compress";

type Dialog =
  | { kind: "sale"; productId?: number }
  | { kind: "restock"; productId: number }
  | { kind: "adjust"; productId: number }
  | { kind: "product"; productId?: number }
  | { kind: "confirm"; title: string; body: string; cta: string; run: () => Promise<ActionResult> }
  | null;

type HubApi = {
  sell: (productId?: number) => void;
  restock: (productId: number) => void;
  adjust: (productId: number) => void;
  edit: (productId: number) => void;
  create: () => void;
  remove: (productId: number) => void;
  cancelSale: (saleId: number, label: string) => void;
  products: Product[];
  business: Business;
};

const HubContext = createContext<HubApi | null>(null);
export function useHub() {
  const ctx = useContext(HubContext);
  if (!ctx) throw new Error("useHub outside provider");
  return ctx;
}

const SUGGESTED: Record<string, string[]> = {
  drip: ["T-Shirts", "Shirts", "Polo", "Pants", "Hoodies", "Jackets"],
  manyana: ["Earrings", "Necklaces", "Bracelets", "Rings", "Hair accessories", "Sets"],
};

export function HubProvider({
  business,
  products,
  children,
}: {
  business: Business;
  products: Product[];
  children: React.ReactNode;
}) {
  const [dialog, setDialog] = useState<Dialog>(null);
  const [toast, setToast] = useState<{ text: string; ok: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const notify = useCallback((text: string, ok = true) => {
    setToast({ text, ok });
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3200);
  }, []);

  const close = useCallback(() => setDialog(null), []);
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const categories = useMemo(() => {
    const set = new Set<string>(products.map((p) => p.category).filter(Boolean));
    for (const c of SUGGESTED[business.slug] ?? []) set.add(c);
    return [...set].sort();
  }, [products, business.slug]);

  const api: HubApi = useMemo(
    () => ({
      sell: (productId) => setDialog({ kind: "sale", productId }),
      restock: (productId) => setDialog({ kind: "restock", productId }),
      adjust: (productId) => setDialog({ kind: "adjust", productId }),
      edit: (productId) => setDialog({ kind: "product", productId }),
      create: () => setDialog({ kind: "product" }),
      remove: (productId) => {
        const p = byId.get(productId);
        setDialog({
          kind: "confirm",
          title: `Remove ${p?.name ?? "product"}?`,
          body: "It disappears from your product list and gallery. Past sales and stock history are kept in your reports.",
          cta: "Remove product",
          run: () => archiveProduct(productId),
        });
      },
      cancelSale: (saleId, label) =>
        setDialog({
          kind: "confirm",
          title: "Cancel this sale?",
          body: `${label}. The pieces go back into stock and the sale is left out of revenue and profit.`,
          cta: "Cancel sale",
          run: () => voidSale(saleId),
        }),
      products,
      business,
    }),
    [byId, products, business]
  );

  const done = (r: ActionResult) => {
    if (r.ok) {
      close();
      notify(r.message ?? "Saved");
    }
    return r;
  };

  const d = dialog;
  const product = d && "productId" in d && d.productId ? byId.get(d.productId) : undefined;

  return (
    <HubContext.Provider value={api}>
      {children}

      <Modal open={d?.kind === "sale"} onClose={close} title="Record a sale" subtitle={business.name}>
        {d?.kind === "sale" && (
          <SaleForm key={d.productId ?? "pick"} products={products} initial={product} onDone={done} />
        )}
      </Modal>

      <Modal open={d?.kind === "restock" && !!product} onClose={close} title="Add stock" subtitle={product?.name}>
        {d?.kind === "restock" && product && <RestockForm product={product} onDone={done} />}
      </Modal>

      <Modal open={d?.kind === "adjust" && !!product} onClose={close} title="Correct stock count" subtitle={product?.name}>
        {d?.kind === "adjust" && product && <AdjustForm product={product} onDone={done} />}
      </Modal>

      <Modal
        open={d?.kind === "product"}
        onClose={close}
        title={product ? "Edit product" : "Add a product"}
        subtitle={business.name}
        wide
      >
        {d?.kind === "product" && (
          <ProductForm key={product?.id ?? "new"} business={business} product={product} categories={categories} onDone={done} />
        )}
      </Modal>

      <Modal open={d?.kind === "confirm"} onClose={close} title={d?.kind === "confirm" ? d.title : ""}>
        {d?.kind === "confirm" && <Confirm body={d.body} cta={d.cta} run={d.run} onCancel={close} onDone={done} />}
      </Modal>

      <div
        aria-live="polite"
        className="fixed z-50 left-1/2 -translate-x-1/2 bottom-24 lg:bottom-8 pointer-events-none"
      >
        {toast && (
          <div className="flex items-center gap-2 rounded-full bg-ink text-white pl-3 pr-4 h-11 text-sm font-medium shadow-lg">
            {toast.ok ? <CircleCheck className="size-4 text-[#6fd69c]" /> : <CircleAlert className="size-4 text-[#ff8a80]" />}
            {toast.text}
          </div>
        )}
      </div>
    </HubContext.Provider>
  );
}

/* ---------------------------------------------------------------- */

function useSubmit(action: (fd: FormData) => Promise<ActionResult>, onDone: (r: ActionResult) => ActionResult) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const submit = (fd: FormData) =>
    start(async () => {
      setError(null);
      try {
        const r = onDone(await action(fd));
        if (!r.ok) setError(r.error ?? "Something went wrong.");
      } catch {
        setError("Could not reach the server. Check your connection and try again.");
      }
    });
  return { pending, error, setError, submit };
}

function ErrorLine({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="text-sm text-out bg-out-bg rounded-xl px-3.5 py-2.5">
      {error}
    </p>
  );
}

function Summary({ rows }: { rows: [string, React.ReactNode, string?][] }) {
  return (
    <dl className="rounded-xl bg-canvas px-4 py-3 space-y-1.5 text-sm">
      {rows.map(([k, v, cls]) => (
        <div key={k} className="flex justify-between gap-4">
          <dt className="text-muted">{k}</dt>
          <dd className={`font-semibold ${cls ?? ""}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function ProductHeader({ p }: { p: Product }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-line p-2.5">
      <Thumb imageId={p.image_id} name={p.name} className="size-12 rounded-lg" />
      <div className="min-w-0 flex-1">
        <p className="font-medium truncate">{p.name}</p>
        <p className="text-[13px] text-muted">
          {count(p.stock)} available · sells at {taka(p.sell_price)}
        </p>
      </div>
      <StatusBadge stock={p.stock} lowAt={p.low_stock_at} compact />
    </div>
  );
}

/* ---------------- Sale ---------------- */

function SaleForm({
  products,
  initial,
  onDone,
}: {
  products: Product[];
  initial?: Product;
  onDone: (r: ActionResult) => ActionResult;
}) {
  const [picked, setPicked] = useState<Product | undefined>(initial);
  const [q, setQ] = useState("");
  const [qty, setQty] = useState(1);
  const [price, setPrice] = useState(initial ? String(initial.sell_price) : "");
  const [showNote, setShowNote] = useState(false);
  const { pending, error, submit } = useSubmit(recordSale, onDone);

  if (!picked) {
    const list = products.filter((p) => p.name.toLowerCase().includes(q.toLowerCase()) || p.category.toLowerCase().includes(q.toLowerCase()));
    return (
      <div>
        <div className="relative mb-3">
          <Search className="size-4 text-faint absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" className="field pl-10" />
        </div>
        {products.length === 0 && <p className="text-sm text-muted py-6 text-center">Add a product first, then you can record sales.</p>}
        <ul className="divide-y divide-line -mx-1">
          {list.map((p) => (
            <li key={p.id}>
              <button
                type="button"
                disabled={p.stock === 0}
                onClick={() => {
                  setPicked(p);
                  setPrice(String(p.sell_price));
                  setQty(1);
                }}
                className="w-full flex items-center gap-3 px-1 py-2.5 text-left rounded-lg hover:bg-canvas disabled:opacity-45"
              >
                <Thumb imageId={p.image_id} name={p.name} />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium truncate">{p.name}</span>
                  <span className="block text-[13px] text-muted">
                    {p.stock === 0 ? "Out of stock" : `${count(p.stock)} available`}
                  </span>
                </span>
                <span className="font-semibold text-sm">{taka(p.sell_price)}</span>
              </button>
            </li>
          ))}
          {list.length === 0 && products.length > 0 && <li className="text-sm text-muted py-6 text-center">No product matches “{q}”.</li>}
        </ul>
      </div>
    );
  }

  const unit = Number(price);
  const valid = Number.isFinite(unit) && price !== "" && qty > 0;
  const total = valid ? unit * qty : 0;
  const profit = valid ? (unit - picked.buy_price) * qty : 0;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <input type="hidden" name="productId" value={picked.id} />
      <ProductHeader p={picked} />
      {!initial && (
        <button type="button" onClick={() => setPicked(undefined)} className="text-sm accent-text font-medium -mt-1">
          Choose a different product
        </button>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Quantity</label>
          <Stepper name="qty" value={qty} onChange={setQty} min={1} max={picked.stock} />
        </div>
        <div>
          <label className="label" htmlFor="unit_price">Price per piece (৳)</label>
          <input id="unit_price" name="unit_price" inputMode="decimal" className="field" value={price} onChange={(e) => setPrice(e.target.value)} required />
        </div>
      </div>
      {showNote ? (
        <div>
          <label className="label" htmlFor="note">Note</label>
          <input id="note" name="note" className="field" placeholder="Customer name, order no., discount reason…" autoFocus />
        </div>
      ) : (
        <button type="button" onClick={() => setShowNote(true)} className="text-sm text-muted hover:text-ink">
          + Add a note
        </button>
      )}
      <Summary
        rows={[
          ["Total", taka(total)],
          ["Profit", taka(profit), profit < 0 ? "text-out" : "text-ok"],
          ["Left in stock", count(Math.max(picked.stock - (qty || 0), 0))],
        ]}
      />
      <ErrorLine error={error} />
      <button className="btn-primary w-full h-12 text-[15px]" disabled={pending || !valid || qty > picked.stock}>
        {pending ? "Saving…" : `Record sale · ${taka(total)}`}
      </button>
    </form>
  );
}

/* ---------------- Restock ---------------- */

function RestockForm({ product, onDone }: { product: Product; onDone: (r: ActionResult) => ActionResult }) {
  const [qty, setQty] = useState(1);
  const { pending, error, submit } = useSubmit(addStock, onDone);
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <input type="hidden" name="productId" value={product.id} />
      <ProductHeader p={product} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label">Pieces arrived</label>
          <Stepper name="qty" value={qty} onChange={setQty} min={1} />
        </div>
        <div>
          <label className="label" htmlFor="unit_cost">Buying price (৳)</label>
          <input id="unit_cost" name="unit_cost" inputMode="decimal" className="field" placeholder={String(product.buy_price)} />
        </div>
      </div>
      <p className="text-[13px] text-muted -mt-1">
        Leave the buying price empty if it hasn’t changed. A new price is averaged into the product’s cost automatically.
      </p>
      <div>
        <label className="label" htmlFor="note">Note (optional)</label>
        <input id="note" name="note" className="field" placeholder="Supplier, invoice no…" />
      </div>
      <Summary rows={[["Stock after", `${count(product.stock)} → ${count(product.stock + (qty || 0))}`]]} />
      <ErrorLine error={error} />
      <button className="btn-primary w-full h-12 text-[15px]" disabled={pending || !(qty > 0)}>
        {pending ? "Saving…" : `Add ${qty || 0} to stock`}
      </button>
    </form>
  );
}

/* ---------------- Adjust ---------------- */

const REASONS = ["Recount", "Damaged", "Lost", "Customer return", "Gift / sample"];

function AdjustForm({ product, onDone }: { product: Product; onDone: (r: ActionResult) => ActionResult }) {
  const [counted, setCounted] = useState(product.stock);
  const [reason, setReason] = useState("Recount");
  const { pending, error, submit } = useSubmit(adjustStock, onDone);
  const diff = (counted || 0) - product.stock;
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit(new FormData(e.currentTarget));
      }}
    >
      <input type="hidden" name="productId" value={product.id} />
      <ProductHeader p={product} />
      <div>
        <label className="label">Actual pieces on hand</label>
        <Stepper name="counted" value={counted} onChange={setCounted} min={0} />
      </div>
      <div>
        <span className="label">Reason</span>
        <div className="flex flex-wrap gap-2 mb-2">
          {REASONS.map((r) => (
            <button key={r} type="button" className="chip" data-active={reason === r} onClick={() => setReason(r)}>
              {r}
            </button>
          ))}
        </div>
        <input name="reason" className="field" value={reason} onChange={(e) => setReason(e.target.value)} />
      </div>
      <Summary
        rows={[
          ["Change", diff > 0 ? `+${diff}` : String(diff), diff < 0 ? "text-out" : diff > 0 ? "text-ok" : ""],
          ["Stock after", count(counted || 0)],
        ]}
      />
      <ErrorLine error={error} />
      <button className="btn-primary w-full h-12 text-[15px]" disabled={pending || Number.isNaN(counted)}>
        {pending ? "Saving…" : "Save count"}
      </button>
    </form>
  );
}

/* ---------------- Product ---------------- */

function ProductForm({
  business,
  product,
  categories,
  onDone,
}: {
  business: Business;
  product?: Product;
  categories: string[];
  onDone: (r: ActionResult) => ActionResult;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(product?.image_id ? `/api/images/${product.image_id}` : null);
  const [removed, setRemoved] = useState(false);
  const [busyImg, setBusyImg] = useState(false);
  const [buy, setBuy] = useState(product ? String(product.buy_price) : "");
  const [sell, setSell] = useState(product ? String(product.sell_price) : "");
  const fileInput = useRef<HTMLInputElement>(null);
  const { pending, error, setError, submit } = useSubmit(saveProduct, onDone);

  const pick = async (f: File | undefined) => {
    if (!f) return;
    setBusyImg(true);
    setError(null);
    try {
      const small = await compressImage(f);
      setFile(small);
      setPreview(URL.createObjectURL(small));
      setRemoved(false);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not use that image.");
    } finally {
      setBusyImg(false);
    }
  };

  const b = Number(buy), s = Number(sell);
  const margin = buy !== "" && sell !== "" && Number.isFinite(b) && Number.isFinite(s) ? s - b : null;

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.delete("image_picker");
        if (file) fd.set("image", file);
        if (removed) fd.set("remove_image", "1");
        submit(fd);
      }}
    >
      {product && <input type="hidden" name="id" value={product.id} />}
      <input type="hidden" name="businessId" value={business.id} />

      <div className="flex gap-4 items-center">
        <button
          type="button"
          onClick={() => fileInput.current?.click()}
          className="relative size-28 sm:size-32 shrink-0 rounded-2xl border-2 border-dashed border-line hover:border-[var(--accent)] overflow-hidden grid place-items-center text-muted transition-colors"
          aria-label={preview ? "Change photo" : "Add photo"}
        >
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="" className="absolute inset-0 size-full object-cover" />
          ) : (
            <span className="flex flex-col items-center gap-1.5 text-[13px]">
              <ImagePlus className="size-6" />
              {busyImg ? "Processing…" : "Add photo"}
            </span>
          )}
        </button>
        <div className="space-y-2 text-sm">
          <button type="button" onClick={() => fileInput.current?.click()} className="btn-ghost h-9">
            <Camera className="size-4" /> {preview ? "Change photo" : "Choose photo"}
          </button>
          {preview && (
            <button
              type="button"
              onClick={() => {
                setPreview(null);
                setFile(null);
                setRemoved(true);
              }}
              className="flex items-center gap-1.5 text-muted hover:text-out"
            >
              <Trash2 className="size-4" /> Remove photo
            </button>
          )}
          <p className="text-[12.5px] text-faint">Photos are resized automatically.</p>
        </div>
        <input
          ref={fileInput}
          name="image_picker"
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => pick(e.target.files?.[0])}
        />
      </div>

      <div>
        <label className="label" htmlFor="name">Product name</label>
        <input id="name" name="name" className="field" required defaultValue={product?.name} placeholder={business.slug === "drip" ? "Oversized black tee" : "Pearl drop earrings"} />
      </div>
      <div>
        <label className="label" htmlFor="category">Category</label>
        <input id="category" name="category" className="field" list="cat-list" defaultValue={product?.category} placeholder="Pick or type a category" />
        <datalist id="cat-list">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="label" htmlFor="buy_price">Buying price (৳)</label>
          <input id="buy_price" name="buy_price" inputMode="decimal" required className="field" value={buy} onChange={(e) => setBuy(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="sell_price">Selling price (৳)</label>
          <input id="sell_price" name="sell_price" inputMode="decimal" required className="field" value={sell} onChange={(e) => setSell(e.target.value)} />
        </div>
      </div>
      {margin !== null && (
        <p className={`text-[13px] -mt-1 ${margin < 0 ? "text-out" : "text-muted"}`}>
          Profit per piece: <span className="font-semibold">{taka(margin)}</span>
          {b > 0 && ` (${Math.round((margin / b) * 100)}% markup)`}
        </p>
      )}
      <div className="grid grid-cols-2 gap-3">
        {!product ? (
          <div>
            <label className="label" htmlFor="stock">Pieces in stock now</label>
            <input id="stock" name="stock" type="number" min={0} inputMode="numeric" defaultValue={0} className="field" />
          </div>
        ) : (
          <div>
            <span className="label">Pieces in stock</span>
            <p className="h-11 flex items-center text-[13px] text-muted">{count(product.stock)} · change with Add stock</p>
          </div>
        )}
        <div>
          <label className="label" htmlFor="low_stock_at">Warn me at</label>
          <input id="low_stock_at" name="low_stock_at" type="number" min={0} inputMode="numeric" defaultValue={product?.low_stock_at ?? 5} className="field" />
        </div>
      </div>
      <ErrorLine error={error} />
      <button className="btn-primary w-full h-12 text-[15px]" disabled={pending || busyImg}>
        {pending ? "Saving…" : product ? "Save changes" : "Add product"}
      </button>
    </form>
  );
}

/* ---------------- Confirm ---------------- */

function Confirm({
  body,
  cta,
  run,
  onCancel,
  onDone,
}: {
  body: string;
  cta: string;
  run: () => Promise<ActionResult>;
  onCancel: () => void;
  onDone: (r: ActionResult) => ActionResult;
}) {
  const { pending, error, submit } = useSubmit(() => run(), onDone);
  return (
    <div className="space-y-5">
      <p className="text-sm text-muted">{body}</p>
      <ErrorLine error={error} />
      <div className="flex gap-3 justify-end">
        <button type="button" className="btn-ghost" onClick={onCancel}>
          Keep it
        </button>
        <button type="button" className="btn text-white bg-out hover:bg-[#a52a21]" disabled={pending} onClick={() => submit(new FormData())}>
          {pending ? "Working…" : cta}
        </button>
      </div>
    </div>
  );
}
