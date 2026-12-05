import { ProductsView } from "@/components/products-view";

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <ProductsView key={status ?? "all"} mode="table" initialStatus={status} />;
}
