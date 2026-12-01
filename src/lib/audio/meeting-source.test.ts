import { describe, expect, it, vi } from "vitest";
import { captureBrowserMeetingAudio, captureScreenVideo, meetingSource, supportsMeetCompanion } from "./meeting-source";

describe("meeting capture isolation", () => {
  it("Google Meet never opens browser audio capture", async () => {
    const getDisplayMedia = vi.fn();
    await expect(captureBrowserMeetingAudio("google_meet", { getDisplayMedia })).rejects.toThrow("Desktop Companion");
    expect(getDisplayMedia).not.toHaveBeenCalled();
  });
  it("Google Meet always selects the companion target", () => {
    expect(meetingSource("google_meet")).toMatchObject({ companionOnly: true, target: "google_meet" });
  });
  it("Google Meet refuses an old or non-macOS companion", () => {
    expect(supportsMeetCompanion({ os: "macos" })).toBe(false);
    expect(supportsMeetCompanion({ os: "windows", supportedTargets: ["google_meet"] })).toBe(false);
    expect(supportsMeetCompanion({ os: "macos", supportedTargets: ["google_meet"] })).toBe(true);
  });
  it("screen capture requests video only", async () => {
    const getDisplayMedia = vi.fn().mockResolvedValue({});
    await captureScreenVideo({ getDisplayMedia });
    expect(getDisplayMedia).toHaveBeenCalledExactlyOnceWith({ video: true, audio: false });
  });
  it.each(["zoom_web", "teams_web", "zoom_desktop", "teams_desktop"])("preserves browser audio for %s", async platform => {
    const getDisplayMedia = vi.fn().mockResolvedValue({});
    await captureBrowserMeetingAudio(platform, { getDisplayMedia });
    expect(getDisplayMedia).toHaveBeenCalledWith({ video: true, audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  });
  it("fails closed before the platform is loaded", async () => {
    const getDisplayMedia = vi.fn();
    await expect(captureBrowserMeetingAudio(undefined, { getDisplayMedia })).rejects.toThrow();
    expect(getDisplayMedia).not.toHaveBeenCalled();
  });
});
