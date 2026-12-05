import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Public liveness check: reports whether the database is reachable. Reveals no data. */
export async function GET() {
  try {
    const sql = await db();
    const [row] = await sql`SELECT count(*)::int AS n FROM businesses`;
    return Response.json({ ok: true, database: "connected", businesses: row.n, password: Boolean(process.env.ADMIN_PASSWORD) });
  } catch {
    return Response.json({ ok: false, database: "unreachable" }, { status: 503 });
  }
}
