import { getBusiness, listBusinesses, listProducts } from "@/lib/data";
import { HubProvider } from "@/components/hub";
import { Shell } from "@/components/shell";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ biz: string }> }) {
  const { biz } = await params;
  const b = await getBusiness(biz);
  return { title: `${b.name} · Stockroom` };
}

export default async function BusinessLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ biz: string }>;
}) {
  const { biz } = await params;
  const business = await getBusiness(biz);
  const [businesses, products] = await Promise.all([listBusinesses(), listProducts(business.id)]);
  const alerts = products.filter((p) => p.stock <= p.low_stock_at).length;

  return (
    <div style={{ ["--accent" as string]: business.accent }} className="min-h-dvh">
      <HubProvider business={business} products={products}>
        <Shell business={business} businesses={businesses} alerts={alerts}>
          {children}
        </Shell>
      </HubProvider>
    </div>
  );
}
