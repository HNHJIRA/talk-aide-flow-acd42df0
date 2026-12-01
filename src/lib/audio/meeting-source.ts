export type CompanionTarget = "google_meet" | "zoom" | "teams" | "system";

export function meetingSource(platform: string | undefined) {
  if (platform === "google_meet") return { companionOnly: true, target: "google_meet" as const, label: "Google Meet (Chrome)" };
  if (platform === "zoom_desktop") return { companionOnly: false, target: "zoom" as const, label: "Zoom Desktop" };
  if (platform === "teams_desktop") return { companionOnly: false, target: "teams" as const, label: "Microsoft Teams Desktop" };
  return { companionOnly: false, target: null, label: "Meeting audio" };
}

export async function captureBrowserMeetingAudio(platform: string | undefined, media: Pick<MediaDevices, "getDisplayMedia">): Promise<MediaStream> {
  // Fail closed while the session is loading and for every non-browser source.
  if (!platform || !["zoom_web", "teams_web", "zoom_desktop", "teams_desktop"].includes(platform)) {
    throw new Error(platform === "google_meet"
      ? "Google Meet audio requires the macOS Desktop Companion. Pair it and select Google Meet (Chrome); browser tab audio is disabled."
      : "This meeting source does not support browser audio capture.");
  }
  return media.getDisplayMedia({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
}

export function captureScreenVideo(media: Pick<MediaDevices, "getDisplayMedia">): Promise<MediaStream> {
  return media.getDisplayMedia({ video: true, audio: false });
}

export function supportsMeetCompanion(health: { os: string; supportedTargets?: string[] }): boolean {
  return health.os.toLowerCase() === "macos" && Boolean(health.supportedTargets?.includes("google_meet"));
}