/** The Android TV app that the server hands out. */
export interface AppInfo {
  version: string;
  code: number;
}

/** Null when this server has none. */
export async function findApp(): Promise<AppInfo | null> {
  try {
    const answer = await fetch("/app.json");
    return answer.ok ? ((await answer.json()) as AppInfo) : null;
  } catch {
    return null;
  }
}

/** The app before 0.4.0 did not say its name, but it is a web view, which browsers are not. */
export const isApp = (userAgent: string): boolean => /GamerrTV\/|; wv\)/.test(userAgent);

/** What the TV page offers to the program that shows it, which is known by its name for itself. */
export function appOffer(userAgent: string, app: AppInfo | null): "get" | "update" | null {
  if (!app) return null;
  if (isApp(userAgent)) return Number(/GamerrTV\/(\d+)/.exec(userAgent)?.[1] ?? 0) < app.code ? "update" : null;
  // Samsung and LG. They play in their browser and cannot install the app.
  return /Tizen|Web0S|webOS/i.test(userAgent) ? null : "get";
}
