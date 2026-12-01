import type Stripe from "stripe";

/** Transfers only the lookup key: existing subscription items keep their original price. */
export async function replaceLinkedPrice(stripe: Stripe, input: {
  lookupKey: string; priceCents: number; currency: string; interval: "day" | "week" | "month" | "year"; intervalCount: number;
}) {
  const prices = await stripe.prices.list({ lookup_keys: [input.lookupKey], limit: 1 });
  const oldPrice = prices.data[0];
  if (!oldPrice) throw new Error("The existing payment price was not found.");
  const productId = typeof oldPrice.product === "string" ? oldPrice.product : oldPrice.product.id;
  const product = await stripe.products.retrieve(productId);
  return stripe.prices.create({
    product: productId, unit_amount: input.priceCents, currency: input.currency,
    recurring: { interval: input.interval, interval_count: input.intervalCount },
    lookup_key: input.lookupKey, transfer_lookup_key: true,
    nickname: product.name, metadata: { ...oldPrice.metadata, lovable_external_id: input.lookupKey },
    ...(oldPrice.tax_behavior === "exclusive" || oldPrice.tax_behavior === "inclusive" ? { tax_behavior: oldPrice.tax_behavior } : {}),
  });
}