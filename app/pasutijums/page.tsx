import { SiteHeader } from "@/components/navigation/site-header";
import { createClient } from "@/lib/supabase/server";
import { deliveryOptions } from "@/lib/delivery-options";
import { CheckoutForm } from "./checkout-form";

export const metadata = { title: "Noformēt pasūtījumu | LaLu" };

export default async function CheckoutPage() {
  const supabase = await createClient();
  const { data, error } = await supabase.from("delivery_rates").select("code, price_cents");
  const rates = new Map(data?.map((rate) => [rate.code, Number(rate.price_cents)]));
  const options = deliveryOptions.flatMap((option) => {
    const price = rates.get(option.code);
    return price === undefined ? [] : [{ ...option, price }];
  });

  return (
    <main>
      <SiteHeader />
      <section className="mx-auto grid w-[calc(100%-2rem)] max-w-[640px] gap-6 py-24">
        <h1 className="text-3xl font-semibold">Noformēt pasūtījumu</h1>
        {error || !options.length
          ? <p role="status">Piegādes cenas pašlaik nav pieejamas. Mēģini vēlreiz pēc brīža.</p>
          : <CheckoutForm options={options} />}
      </section>
    </main>
  );
}
