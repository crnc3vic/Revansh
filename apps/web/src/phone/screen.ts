import type { Layout } from "@gamerr/kit";

/** The page itself leaves full screen when the player leaves the room. Any other exit is the player's wish. */
let refused = false;
let leaving = false;

document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && !leaving && !document.hidden) refused = true;
  leaving = false;
});

/**
 * An iPhone shows the bars of the browser on every page (WebKit bug 206854). Only a page that was opened from the
 * home screen has none.
 */
export const barsStay = () =>
  /iPhone|iPod/.test(navigator.userAgent) && (navigator as Navigator & { standalone?: boolean }).standalone !== true;

/**
 * Hides the bars of the browser, so that a thumb cannot hit them. Call it inside a tap. iPhones cannot do this,
 * so every screen also has to work with the bars.
 */
export function fillScreen(): void {
  if (refused || document.fullscreenElement || !matchMedia("(pointer: coarse)").matches) return;
  document.documentElement.requestFullscreen?.({ navigationUI: "hide" }).catch(() => {});
}

export function leaveFullScreen(): void {
  if (!document.fullscreenElement) return;
  leaving = true;
  void document.exitFullscreen().catch(() => {});
}

type Turning = ScreenOrientation & { lock?: (to: "landscape") => Promise<void> };

/**
 * Turns the picture sideways when a match has a pad for two thumbs, and leaves it so until the match ends.
 * Only works in full screen on Android. Null gives the choice back to the player.
 */
export function turnFor(layout: Layout | null): void {
  const orientation = screen.orientation as Turning | undefined;
  if (!layout) orientation?.unlock?.();
  else if (layout.kind === "pad" && (layout.stick !== "none" || layout.b !== undefined) && document.fullscreenElement)
    orientation?.lock?.("landscape").catch(() => {});
}

/** Keeps the page in the part of the screen that the keyboard leaves free. */
export function followKeyboard(): void {
  const view = window.visualViewport;
  if (!view) return;
  const fit = () => {
    // The player has zoomed in, which is not a keyboard.
    if (view.scale > 1.01) return;
    const { style } = document.documentElement;
    style.setProperty("--view-top", `${view.offsetTop}px`);
    style.setProperty("--view-height", `${view.height}px`);
  };
  view.addEventListener("resize", fit);
  view.addEventListener("scroll", fit);
  fit();
}
