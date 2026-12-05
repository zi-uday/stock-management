import { ProductsView } from "@/components/products-view";

export default async function GalleryPage({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const { status } = await searchParams;
  return <ProductsView key={status ?? "all"} mode="gallery" initialStatus={status} />;
}
