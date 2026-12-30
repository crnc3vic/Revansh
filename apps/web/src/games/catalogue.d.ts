import type { AnyGame, Lang } from "@gamerr/kit";

/** What the page with all games says about one of them. */
export interface ListedGame extends Pick<AnyGame, "id" | "players" | "minutes" | "kind" | "color"> {
  words: Partial<Record<Lang, { title: string; tagline: string }>>;
}
