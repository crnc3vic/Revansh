/**
 * Describes the entries in one `content/` folder: questions, facts, prompts or words. Export it from `index.ts` in
 * that folder. `pnpm content` makes the guide from it, adds entries and checks them.
 */
export interface Content<E> {
  /** The name that players know, or what the list is. */
  title: string;
  /** One sentence: what an entry is, and what the game does with it. */
  about: string;
  /**
   * A good entry without `id` and `checked`, exactly as somebody would write it. Every entry must have the same
   * fields, the same types and lists of the same length. Together the
   * examples show every optional field. When they differ in `kind`, an entry follows the ones of its own kind.
   */
  examples: readonly object[];
  /** Fields that may be missing. */
  optional?: readonly string[];
  /** Lists that may have any length. */
  anyLength?: readonly string[];
  /** The most characters of each text field, by its name. */
  longest?: Readonly<Record<string, number>>;
  /** The values that a field may have. */
  oneOf?: Readonly<Record<string, readonly (string | number)[]>>;
  /** The smallest and largest share of each level in one file, from level 1 on. */
  levels?: readonly (readonly [number, number])[];
  /** What else a writer must know. The checks below can only find some of it. */
  rules: readonly string[];
  /** The file for an entry, without `.json`. */
  file(entry: E): string;
  /** The id of a new entry. `#` becomes the next free number, such as `geo-#`. */
  id(entry: E): string;
  /** The same text may come back in another group. Without this it may appear once in all files. */
  group?(entry: E): string;
  /** What is wrong with this entry, in words that say how to put it right. Its fields and types are already good. */
  problems?(entry: E, all: readonly E[]): string[];
}

/** Letters and digits of a text, for an id: "hot dog" becomes "hot-dog". */
export const slug = (text: string): string =>
  text
    .toLowerCase()
    .replaceAll("đ", "d")
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
