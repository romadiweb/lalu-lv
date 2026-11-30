import { SiteHeader } from "@/components/navigation/site-header";
import { getShopData } from "@/lib/shop";
import { CartEditor } from "./cart-editor";

export const metadata = { title: "Grozs | LaLu" };

export default async function CartPage() {
  const { products } = await getShopData();
  const choices = products.flatMap((product) => {
    const options = product.options ?? [];
    const variants = options.length ? options : [product];
    return variants.map((variant) => ({
      id: variant.id,
      slug: variant.slug,
      name: variant.name,
      price_cents: variant.price_cents,
      currency: product.currency,
      image: variant.images[0] ?? product.image,
      colors: options.length ? [] : product.colors,
      group: product.id,
      available: variant.stock_status !== "sold_out" && variant.price_cents !== null,
    }));
  });

  return (
    <main>
      <SiteHeader />
      <section className="mx-auto grid w-[calc(100%-2rem)] max-w-[760px] gap-6 py-24">
        <h1 className="text-3xl font-semibold">Tavs grozs</h1>
        <CartEditor choices={choices} />
      </section>
    </main>
  );
}
