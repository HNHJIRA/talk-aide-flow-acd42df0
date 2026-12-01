export interface RewardedAdPresentation {
  providerEventId: string;
  userId: string;
  sessionId: string | null;
}

/**
 * Provider-neutral browser boundary. A real network adapter must present a real
 * ad and return its provider receipt; it must never grant usage locally.
 */
export interface RewardedAdProvider {
  readonly name: string;
  isAvailable(): boolean;
  presentRewardedAd(input: { userId: string; sessionId: string | null }): Promise<RewardedAdPresentation>;
}

export class UnconfiguredRewardedAdProvider implements RewardedAdProvider {
  readonly name = "not_configured";

  isAvailable(): boolean {
    return false;
  }

  async presentRewardedAd(): Promise<never> {
    throw new Error("Rewarded ads are not connected yet. No time has been added.");
  }
}

let provider: RewardedAdProvider = new UnconfiguredRewardedAdProvider();

export function getRewardedAdProvider(): RewardedAdProvider {
  return provider;
}

export function registerRewardedAdProvider(next: RewardedAdProvider): void {
  provider = next;
}
