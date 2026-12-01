const clientToken = import.meta.env["VITE_PAYMENTS_CLIENT_TOKEN"] as string | undefined;

export function PaymentTestModeBanner() {
  if (!clientToken) {
    return (
      <div className="border-b border-destructive/40 bg-destructive/10 px-4 py-2 text-center text-sm text-destructive">
        Checkout is not configured for this build. Complete go-live in the Payments tab to accept real payments.
      </div>
    );
  }
  if (clientToken.startsWith("pk_test_")) {
    return (
      <div className="border-b border-warning/40 bg-warning/10 px-4 py-2 text-center text-sm text-warning">
        Preview payments are in test mode. Use test card 4242 4242 4242 4242; no real money is charged.
      </div>
    );
  }
  return null;
}
