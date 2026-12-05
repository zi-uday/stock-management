"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db } from "./db";
import {
  SESSION_COOKIE,
  SESSION_DAYS,
  checkPassword,
  createSessionToken,
  passwordConfigured,
  verifySessionToken,
} from "./auth";

export type ActionResult = { ok: boolean; message?: string; error?: string };

const fail = (error: string): ActionResult => ({ ok: false, error });

function str(fd: FormData, key: string, max = 200) {
  return String(fd.get(key) ?? "").trim().slice(0, max);
}

function money(fd: FormData, key: string, { required = false } = {}) {
  const raw = str(fd, key).replace(/,/g, "");
  if (raw === "") return required ? NaN : null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : NaN;
}

function int(fd: FormData, key: string, fallback?: number) {
  const raw = str(fd, key);
  if (raw === "" && fallback !== undefined) return fallback;
  const n = Number(raw);
  return Number.isInteger(n) ? n : NaN;
}

async function slugFor(businessId: number) {
  const sql = await db();
  const [b] = await sql`SELECT slug FROM businesses WHERE id = ${businessId}`;
  return b?.slug as string;
}

async function requireAuth() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!(await verifySessionToken(token))) throw new Error("Not signed in");
}

function refresh(slug: string) {
  revalidatePath(`/${slug}`, "layout");
}

async function saveImage(file: FormDataEntryValue | null): Promise<number | null | "invalid"> {
  if (!file || typeof file === "string" || file.size === 0) return null;
  if (!file.type.startsWith("image/") || file.size > 3.5 * 1024 * 1024) return "invalid";
  const sql = await db();
  const data = Buffer.from(await file.arrayBuffer());
  const [row] = await sql`INSERT INTO images (mime, data) VALUES (${file.type}, ${data}) RETURNING id`;
  return row.id as number;
}

/* ---------------- Auth ---------------- */

export async function login(_: ActionResult | null, fd: FormData): Promise<ActionResult> {
  if (!passwordConfigured()) {
    return fail("No password is set yet. Add ADMIN_PASSWORD in the hosting settings, then redeploy.");
  }
  if (!checkPassword(String(fd.get("password") ?? ""))) return fail("That password is not correct.");
  const jar = await cookies();
  jar.set(SESSION_COOKIE, await createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  });
  const next = String(fd.get("next") ?? "");
  redirect(next.startsWith("/") && !next.startsWith("//") ? next : "/");
}

export async function logout() {
  (await cookies()).delete(SESSION_COOKIE);
  redirect("/login");
}

/* ---------------- Products ---------------- */

export async function saveProduct(fd: FormData): Promise<ActionResult> {
  await requireAuth();
  const sql = await db();
  const id = int(fd, "id", 0);
  const businessId = int(fd, "businessId");
  const name = str(fd, "name", 120);
  const category = str(fd, "category", 60);
  const buy = money(fd, "buy_price", { required: true });
  const sell = money(fd, "sell_price", { required: true });
  const lowAt = int(fd, "low_stock_at", 5);
  const qty = int(fd, "stock", 0);

  if (!name) return fail("Give the product a name.");
  if (Number.isNaN(buy) || Number.isNaN(sell)) return fail("Enter buying and selling prices as numbers.");
  if (Number.isNaN(lowAt) || lowAt < 0) return fail("Low-stock alert must be 0 or more.");
  if (!id && (Number.isNaN(qty) || qty < 0)) return fail("Starting quantity must be 0 or more.");

  const image = await saveImage(fd.get("image"));
  if (image === "invalid") return fail("That image could not be used. Try a JPG or PNG under 3 MB.");
  const removeImage = fd.get("remove_image") === "1";

  if (id) {
    const [p] = await sql`
      UPDATE products SET
        name = ${name}, category = ${category}, buy_price = ${buy}, sell_price = ${sell},
        low_stock_at = ${lowAt},
        image_id = CASE WHEN ${image}::int IS NOT NULL THEN ${image}::int
                        WHEN ${removeImage} THEN NULL ELSE image_id END,
        updated_at = now()
      WHERE id = ${id} AND NOT archived
      RETURNING business_id`;
    if (!p) return fail("This product no longer exists.");
    refresh(await slugFor(p.business_id));
    return { ok: true, message: `Saved ${name}` };
  }

  if (Number.isNaN(businessId)) return fail("Choose a business first.");
  await sql.begin(async (tx) => {
    const [p] = await tx`
      INSERT INTO products (business_id, name, category, buy_price, sell_price, stock, low_stock_at, image_id)
      VALUES (${businessId}, ${name}, ${category}, ${buy}, ${sell}, ${qty}, ${lowAt}, ${image})
      RETURNING id`;
    if (qty > 0) {
      await tx`
        INSERT INTO stock_movements (business_id, product_id, type, qty, balance, note)
        VALUES (${businessId}, ${p.id}, 'initial', ${qty}, ${qty}, 'Opening stock')`;
    }
  });
  refresh(await slugFor(businessId));
  return { ok: true, message: `Added ${name}` };
}

export async function archiveProduct(id: number): Promise<ActionResult> {
  await requireAuth();
  const sql = await db();
  const [p] = await sql`
    UPDATE products SET archived = true, updated_at = now() WHERE id = ${id} RETURNING business_id, name`;
  if (!p) return fail("Product not found.");
  refresh(await slugFor(p.business_id));
  return { ok: true, message: `Removed ${p.name}` };
}

/* ---------------- Stock ---------------- */

export async function addStock(fd: FormData): Promise<ActionResult> {
  await requireAuth();
  const sql = await db();
  const id = int(fd, "productId");
  const qty = int(fd, "qty");
  const cost = money(fd, "unit_cost");
  const note = str(fd, "note", 200);
  if (Number.isNaN(qty) || qty <= 0) return fail("Enter how many pieces arrived (1 or more).");
  if (Number.isNaN(cost)) return fail("Buying price must be a number.");

  const res = await sql.begin(async (tx) => {
    const [p] = await tx`
      SELECT business_id, name, stock, buy_price FROM products
      WHERE id = ${id} AND NOT archived FOR UPDATE`;
    if (!p) return null;
    const newStock = p.stock + qty;
    // Weighted average cost when a new buying price is given.
    const newCost =
      cost === null ? p.buy_price : Math.round(((p.stock * p.buy_price + qty * cost) / newStock) * 100) / 100;
    await tx`UPDATE products SET stock = ${newStock}, buy_price = ${newCost}, updated_at = now() WHERE id = ${id}`;
    await tx`
      INSERT INTO stock_movements (business_id, product_id, type, qty, balance, note)
      VALUES (${p.business_id}, ${id}, 'restock', ${qty}, ${newStock},
              ${note || (cost !== null ? `Bought at ৳${cost} each` : "")})`;
    return p;
  });
  if (!res) return fail("Product not found.");
  refresh(await slugFor(res.business_id));
  return { ok: true, message: `Added ${qty} to ${res.name}` };
}

export async function adjustStock(fd: FormData): Promise<ActionResult> {
  await requireAuth();
  const sql = await db();
  const id = int(fd, "productId");
  const counted = int(fd, "counted");
  const reason = str(fd, "reason", 200);
  if (Number.isNaN(counted) || counted < 0) return fail("Enter the actual count (0 or more).");
  if (!reason) return fail("Add a short reason, e.g. damaged or recount.");

  const res = await sql.begin(async (tx) => {
    const [p] = await tx`
      SELECT business_id, name, stock FROM products WHERE id = ${id} AND NOT archived FOR UPDATE`;
    if (!p) return null;
    const diff = counted - p.stock;
    if (diff === 0) return { business_id: p.business_id as number, name: p.name as string, diff };
    await tx`UPDATE products SET stock = ${counted}, updated_at = now() WHERE id = ${id}`;
    await tx`
      INSERT INTO stock_movements (business_id, product_id, type, qty, balance, note)
      VALUES (${p.business_id}, ${id}, 'adjust', ${diff}, ${counted}, ${reason})`;
    return { business_id: p.business_id as number, name: p.name as string, diff };
  });
  if (!res) return fail("Product not found.");
  if (res.diff === 0) return { ok: true, message: "Count matches. Nothing changed." };
  refresh(await slugFor(res.business_id));
  return { ok: true, message: `${res.name} corrected to ${counted}` };
}

/* ---------------- Sales ---------------- */

export async function recordSale(fd: FormData): Promise<ActionResult> {
  await requireAuth();
  const sql = await db();
  const id = int(fd, "productId");
  const qty = int(fd, "qty");
  const price = money(fd, "unit_price", { required: true });
  const note = str(fd, "note", 200);
  if (Number.isNaN(id)) return fail("Choose a product.");
  if (Number.isNaN(qty) || qty <= 0) return fail("Quantity must be 1 or more.");
  if (price === null || Number.isNaN(price)) return fail("Enter the selling price.");

  type R = { error: string } | { business_id: number; name: string };
  const res: R = await sql.begin(async (tx) => {
    const [p] = await tx`
      SELECT business_id, name, stock, buy_price FROM products
      WHERE id = ${id} AND NOT archived FOR UPDATE`;
    if (!p) return { error: "Product not found." };
    if (p.stock < qty) {
      return { error: p.stock === 0 ? `${p.name} is out of stock.` : `Only ${p.stock} left of ${p.name}.` };
    }
    const total = Math.round(price * qty * 100) / 100;
    const profit = Math.round((price - p.buy_price) * qty * 100) / 100;
    const balance = p.stock - qty;
    const [s] = await tx`
      INSERT INTO sales (business_id, product_id, qty, unit_price, unit_cost, total, profit, note)
      VALUES (${p.business_id}, ${id}, ${qty}, ${price}, ${p.buy_price}, ${total}, ${profit}, ${note})
      RETURNING id`;
    await tx`UPDATE products SET stock = ${balance}, sold = sold + ${qty}, updated_at = now() WHERE id = ${id}`;
    await tx`
      INSERT INTO stock_movements (business_id, product_id, type, qty, balance, note, sale_id)
      VALUES (${p.business_id}, ${id}, 'sale', ${-qty}, ${balance}, ${note}, ${s.id})`;
    return { business_id: p.business_id, name: p.name };
  });
  if ("error" in res) return fail(res.error);
  refresh(await slugFor(res.business_id));
  return { ok: true, message: `Sold ${qty} × ${res.name}` };
}

export async function voidSale(saleId: number): Promise<ActionResult> {
  await requireAuth();
  const sql = await db();
  type R = { error: string } | { business_id: number; name: string };
  const res: R = await sql.begin(async (tx) => {
    const [s] = await tx`SELECT * FROM sales WHERE id = ${saleId} FOR UPDATE`;
    if (!s) return { error: "Sale not found." };
    if (s.voided) return { error: "This sale was already cancelled." };
    const [p] = await tx`
      UPDATE products SET stock = stock + ${s.qty}, sold = greatest(sold - ${s.qty}, 0), updated_at = now()
      WHERE id = ${s.product_id} RETURNING stock, name`;
    await tx`UPDATE sales SET voided = true WHERE id = ${saleId}`;
    await tx`
      INSERT INTO stock_movements (business_id, product_id, type, qty, balance, note, sale_id)
      VALUES (${s.business_id}, ${s.product_id}, 'sale_void', ${s.qty}, ${p.stock}, 'Sale cancelled', ${saleId})`;
    return { business_id: s.business_id, name: p.name };
  });
  if ("error" in res) return fail(res.error);
  refresh(await slugFor(res.business_id));
  return { ok: true, message: `Sale cancelled. Stock returned to ${res.name}.` };
}
