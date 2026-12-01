export function invoiceSubscriptionId(invoice: {
  parent?: { subscription_details?: { subscription?: string | { id: string } | null } | null } | null;
  subscription?: string | { id: string } | null;
}): string | null {
  const subscription = invoice.parent?.subscription_details?.subscription ?? invoice.subscription;
  return typeof subscription === "string" ? subscription : subscription?.id ?? null;
}

export function eventMatchesEnvironment(livemode: boolean, environment: "sandbox" | "live"): boolean {
  return livemode === (environment === "live");
}

export function checkoutCanFulfill(paymentStatus: string | null): boolean {
  return paymentStatus === "paid" || paymentStatus === "no_payment_required";
}