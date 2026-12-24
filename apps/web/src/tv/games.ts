import type { AnyGame } from "@gamerr/kit";

/**
 * Every folder in `games/` with an `index.ts` is a game. Folders that start with an underscore
 * are left out.
 */
const found = import.meta.glob<{ default: AnyGame }>("../../../../games/[!_]*/index.ts", { eager: true });

export const GAMES: AnyGame[] = Object.values(found)
  .map((m) => m.default)
  .sort((a, b) => a.texts.in("en").title.localeCompare(b.texts.in("en").title));
