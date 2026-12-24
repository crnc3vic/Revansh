import { LANGS, type Lang, type Rng, shuffle } from "@gamerr/kit";
import one from "../content/one.json" with { type: "json" };
import three from "../content/three.json" with { type: "json" };

export interface Prompt {
  id: string;
  /** May hold `{name}`, which becomes a player who does not answer this one. */
  text: string;
  /** Ready-made answers, one for each writer. Bots use them, and players who press the button. */
  ready: string[];
}

export interface SetPrompt {
  id: string;
  text: string;
  /** Ready-made sets of three, one for each writer. */
  ready: string[][];
}

export interface Pack {
  prompts: Prompt[];
  sets: SetPrompt[];
}

/** Each language has its own prompts, because a joke does not survive a translation. */
export const PACKS = Object.fromEntries(
  LANGS.map((lang) => [
    lang,
    { prompts: one.filter((p) => p.lang === lang), sets: three.filter((p) => p.lang === lang) } satisfies Pack,
  ]),
) as unknown as Record<Lang, Pack>;

/** The language of a match: the wanted one, or English when there is nothing in it. */
export const packLang = (wanted: Lang | undefined): Lang =>
  wanted && PACKS[wanted].prompts.length > 0 ? wanted : "en";

export const packOf = (lang: Lang): Pack => PACKS[lang];

/** All of them in a random order: new ones first, then the ones that were shown longest ago. */
export function deck<T extends { id: string }>(rng: Rng, pack: readonly T[], seen: readonly string[]): string[] {
  const ids = new Set(pack.map((p) => p.id));
  const old = new Set(seen);
  return [
    ...shuffle(
      rng,
      [...ids].filter((id) => !old.has(id)),
    ),
    ...[...old].filter((id) => ids.has(id)),
  ];
}
