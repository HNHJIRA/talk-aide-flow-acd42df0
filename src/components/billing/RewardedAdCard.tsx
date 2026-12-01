import { useState } from "react";
import { Megaphone, ShieldCheck } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getRewardedAdAvailability } from "@/lib/billing.functions";
import { getRewardedAdProvider } from "@/lib/rewarded-ads";

export function RewardedAdCard({ userId, sessionId = null }: { userId: string; sessionId?: string | null }) {
  const [busy, setBusy] = useState(false);
  const { data: availability, isLoading } = useQuery({
    queryKey: ["rewarded-ad-availability"],
    queryFn: () => getRewardedAdAvailability(),
  });

  const watch = async () => {
    setBusy(true);
    try {
      const provider = getRewardedAdProvider();
      if (!availability?.enabled || !provider.isAvailable()) {
        throw new Error("Rewarded ads are not connected yet. No time has been added.");
      }
      await provider.presentRewardedAd({ userId, sessionId });
      toast.message("Ad completed. Waiting for the provider to verify your reward.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "The ad could not be started. No time was added.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel p-6">
      <div className="flex items-start gap-3">
        <Megaphone className="mt-0.5 size-5 text-primary" />
        <div className="min-w-0 flex-1">
          <h2 className="font-semibold">Need more time?</h2>
          <p className="mt-1 text-sm text-muted-foreground">Watch a short ad to continue.</p>
          <p className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="size-3.5" /> Time is added only after verified completion.
          </p>
          <Button className="mt-4" variant="outline" disabled={isLoading || busy || !availability?.enabled} onClick={() => void watch()}>
            {busy ? "Opening…" : availability?.enabled ? `Watch ad for ${Math.round(availability.extensionSeconds / 60)} minutes` : "Rewarded ads not configured"}
          </Button>
          {!availability?.enabled ? (
            <p className="mt-2 text-xs text-muted-foreground">No advertisement will be simulated and no reward is granted.</p>
          ) : null}
        </div>
      </div>
    </section>
  );
}
