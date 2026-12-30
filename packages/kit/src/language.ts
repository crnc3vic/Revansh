/**
 * Every language that Gamerr speaks, by its two-letter code, with the name its speakers use. To add one, add a
 * line here, then the texts of the pages in `apps/web/src/shared/text`. Games follow one by one: a game without
 * a language is shown in English.
 */
export const LANGUAGES = { en: "English", hr: "Hrvatski", cs: "Čeština" } as const;

export type Lang = keyof typeof LANGUAGES;

export const LANGS = Object.keys(LANGUAGES) as Lang[];

export const isLang = (value: unknown): value is Lang => typeof value === "string" && Object.hasOwn(LANGUAGES, value);

/** Something in English, and in the other languages that have it. */
export type ByLang<T> = { en: T } & { [L in Lang]?: T };

/** What this language has, or the English one when it has none. */
export const inLang = <T>(all: ByLang<T>, lang: Lang): T => all[lang] ?? all.en;

/** The same in every language, made anew from what each one has. */
export const eachLang = <T, U>(all: ByLang<T>, make: (one: T) => U): ByLang<U> =>
  Object.fromEntries(
    LANGS.flatMap((lang) => {
      const one = all[lang];
      return one === undefined ? [] : [[lang, make(one)]];
    }),
  ) as ByLang<U>;

/** The texts of one game, or of the pages, in every language it has. */
export interface Texts<T> {
  readonly languages: readonly Lang[];
  /** The texts in this language, or in English when they are missing. */
  in(lang: Lang): T;
}

export function translations<T>(all: ByLang<T>): Texts<T> {
  return {
    languages: LANGS.filter((lang) => all[lang] !== undefined),
    in: (lang) => inLang(all, lang),
  };
}

/**
 * How to play, for somebody who has never seen the game. Each line has at most 16 words and 85 characters.
 * The screens put a label before each one.
 */
export interface How {
  /** What wins. */
  goal: string;
  /** What a player does, with the names of the buttons as the phone shows them. */
  play: string;
  /** What surprises people in their first match. */
  tip: string;
}

/** What the platform reads from a game's texts. A game adds its own beside these. */
export interface GameText {
  title: string;
  /** One line for the game picker. */
  tagline: string;
  how: How;
  /** By the keys that `result` uses. */
  awards: Readonly<Record<string, string>>;
  /** For games with teams, by the keys that `result` uses. Plurals, such as "Owls". */
  teams?: Readonly<Record<string, string>>;
  /** For co-operative games, by the keys that `outcome` uses. Headlines, such as "Everybody got out". */
  outcomes?: Readonly<Record<string, string>>;
  /** For games with options, by their ids and values. Short enough for a row of buttons on a phone. */
  options?: Readonly<Record<string, { name: string; values: Readonly<Record<string, string>> }>>;
}

/** The forms that a language has for counted things. English has `one` and `other`, Croatian has all three. */
export interface Forms {
  one: string;
  few?: string;
  other: string;
}

const rules = new Map<Lang, Intl.PluralRules>();

/** The form that fits the number: 1 bod, 2 boda, 5 bodova, 21 bod. Returns the word without the number. */
export function plural(lang: Lang, n: number, forms: Forms): string {
  let rule = rules.get(lang);
  if (!rule) {
    rule = new Intl.PluralRules(lang);
    rules.set(lang, rule);
  }
  return forms[rule.select(Math.abs(n)) as keyof Forms] ?? forms.other;
}

/** A number with a fixed count of decimals and the language's own decimal mark: 1.5 or 1,5. */
export const decimal = (lang: Lang, n: number, digits = 1): string =>
  lang === "en" ? n.toFixed(digits) : n.toFixed(digits).replace(".", ",");

const thousands = new Map<string, Intl.NumberFormat>();

/** A whole number with the language's own mark between the thousands: 12,500 or 12.500. Not for years. */
export function grouped(lang: Lang, n: number): string {
  let format = thousands.get(lang);
  if (!format) {
    format = new Intl.NumberFormat(lang, { maximumFractionDigits: 0 });
    thousands.set(lang, format);
  }
  return format.format(Math.round(n));
}

const COLORS: Record<Lang, readonly string[]> = {
  en: ["Red", "Blue", "Yellow", "Green", "Pink", "Cyan", "Violet", "White"],
  cs: ["Červená", "Modrá", "Žlutá", "Zelená", "Růžová", "Tyrkysová", "Fialová", "Bílá"],
  hr: ["Crvena", "Plava", "Žuta", "Zelena", "Roza", "Tirkizna", "Ljubičasta", "Bijela"],
};

/** The name of a seat's colour. */
export const colorName = (seat: number, lang: Lang): string => COLORS[lang][seat % COLORS[lang].length] as string;
