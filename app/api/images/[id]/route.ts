import { db } from "@/lib/db";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return new Response("Not found", { status: 404 });
  const sql = await db();
  const [img] = await sql`SELECT mime, data FROM images WHERE id = ${id}`;
  if (!img) return new Response("Not found", { status: 404 });
  return new Response(new Uint8Array(img.data as Buffer), {
    headers: {
      "Content-Type": img.mime,
      // Image ids are never reused, so the bytes behind an id never change.
      "Cache-Control": "private, max-age=31536000, immutable",
    },
  });
}
