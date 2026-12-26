// Explains, adds and checks questions, facts, prompts and words. See docs/content.md.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { pathToFileURL } from "node:url";
import { isRude, LANGS, plainText } from "@gamerr/kit";
import { type Content, slug } from "@gamerr/kit/content";

const ROOT = join(import.meta.dirname, "..");
/** The most mistakes that one answer lists. */
const MOST = 30;
const TODAY = new Date().toISOString().slice(0, 10);

const LANGUAGE = new Intl.DisplayNames("en", { type: "language" });

type Value = string | number | boolean | null | Value[] | { [key: string]: Value };
type Entry = { [key: string]: Value };

export interface Pack {
  /** What people type: `trivia-show`. */
  name: string;
  folder: string;
  content: Content<Entry>;
}

export interface Placed {
  entry: Entry;
  /** The name of the file, without `.json`. New entries have none yet. */
  file?: string;
}

export interface Problem {
  /** Place in the list that was checked. -1 for a problem of the whole list. */
  at: number;
  text: string;
}

const folders = (path: string) =>
  readdirSync(join(ROOT, path), { withFileTypes: true })
    .filter((f) => f.isDirectory())
    .map((f) => f.name);

/** Every folder with entries, by the name of its game or list. */
const FOLDERS = new Map(
  [
    ...folders("games").map((id) => [id, `games/${id}/content`] as const),
    ...folders("packages/kit/content").map((id) => [id, `packages/kit/content/${id}`] as const),
  ].filter(([, path]) => existsSync(join(ROOT, path))),
);

export const NAMES = [...FOLDERS.keys()];

export async function load(name: string): Promise<Pack> {
  const folder = FOLDERS.get(name) as string;
  const file = join(ROOT, folder, "index.ts");
  if (!existsSync(file))
    throw new Error(`${folder} needs an index.ts that describes its entries. See @gamerr/kit/content.`);
  return { name, folder, content: (await import(pathToFileURL(file).href)).default };
}

/** Reads a list of entries. Throws with the line of the mistake when it is not JSON. */
export function readEntries(path: string, text = readFileSync(path, "utf8")): Entry[] {
  let data: Value;
  try {
    data = JSON.parse(text);
  } catch (error) {
    throw new Error(
      `${path} is not valid JSON: ${(error as Error).message}\nLook for a missing comma between two entries, a comma after the last one, or a " inside a text. Write \\" there.`,
    );
  }
  return (Array.isArray(data) ? data : [data]) as Entry[];
}

/** All entries that a list has now. */
export const listOf = ({ folder }: Pack): Placed[] =>
  readdirSync(join(ROOT, folder))
    .filter((f) => f.endsWith(".json"))
    .flatMap((f) =>
      readEntries(join(folder, f), readFileSync(join(ROOT, folder, f), "utf8")).map((entry) => ({
        entry,
        file: f.slice(0, -5),
      })),
    );

const kindOf = (value: unknown) => (Array.isArray(value) ? "a list" : value === null ? "null" : `a ${typeof value}`);
const isObject = (value: unknown): value is Entry =>
  typeof value === "object" && value !== null && !Array.isArray(value);

/** Fields that no player reads. "Fućkanje" is whistling, and looks rude only to a computer. */
const UNSEEN = ["source", "doodle", "also"];

/** Compares a value with the example. `name` is the nearest field, `path` is the whole way to it. */
function shape(
  content: Content<Entry>,
  example: Value,
  value: Value,
  path: string,
  name: string,
  nested = false,
): string[] {
  if (kindOf(example) !== kindOf(value))
    return [
      `"${path}" must be ${kindOf(example)}, such as ${JSON.stringify(example)}, and not ${JSON.stringify(value)}`,
    ];
  if (isObject(example) && isObject(value)) return fields(content, example, value, path);
  if (Array.isArray(example) && Array.isArray(value)) {
    const problems = value.flatMap((v) => shape(content, example[0] as Value, v, path, name, true));
    if (value.length !== example.length && !content.anyLength?.includes(name))
      problems.push(`"${path}" needs exactly ${example.length} items and has ${value.length}`);
    // A set of three may repeat itself on purpose, and other words for an answer do no harm when they do.
    if (!nested && !content.anyLength?.includes(name)) {
      const items = value.map((v) => plainText(JSON.stringify(v)).replace(/^(a|an|the) /, ""));
      const twice = value.find((_, i) => items.indexOf(items[i] as string) < i);
      if (twice !== undefined) problems.push(`"${path}" has the same item twice: ${JSON.stringify(twice)}`);
    }
    return problems;
  }
  const allowed = content.oneOf?.[name];
  if (allowed && !allowed.includes(value as string | number))
    return [`"${path}" is ${JSON.stringify(value)}, but must be one of: ${allowed.join(", ")}`];
  if (typeof value !== "string") return [];
  const problems: string[] = [];
  const longest = content.longest?.[name];
  const length = [...value].length;
  if (value.trim() === "") problems.push(`"${path}" is empty`);
  else if (value !== value.trim().replace(/\s+/g, " "))
    problems.push(`"${path}" has a space too many or a line break: "${value}"`);
  if (longest && length > longest)
    problems.push(`"${path}" is too long: ${length} characters, at most ${longest}: "${value}"`);
  if (name === "source" && !/^https:\/\/[^\s/]+\.[^\s/]+\/\S+$/.test(value))
    problems.push(`"source" must be the full address of the page that proves the answer, such as ${example}`);
  if (!UNSEEN.includes(name) && isRude(value)) problems.push(`"${path}" holds a rude word: "${value}"`);
  return problems;
}

function fields(content: Content<Entry>, example: Entry, value: Entry, path = ""): string[] {
  const inside = (key: string) => (path ? `${path}.${key}` : key);
  const known = Object.keys(example);
  return [
    ...Object.keys(value)
      .filter((key) => !known.includes(key))
      .map((key) => `"${inside(key)}" is not a known field. The fields are: ${known.join(", ")}`),
    ...known.flatMap((key) => {
      const [wanted, given] = [example[key], value[key]];
      if (given !== undefined) return shape(content, wanted as Value, given, inside(key), key);
      if (content.optional?.includes(key)) return [];
      const lang = LANGS.find((l) => l === key);
      return [lang ? `"${key}" is missing: write the ${LANGUAGE.of(lang)} text too` : `"${inside(key)}" is missing`];
    }),
  ];
}

/** The text by which people know an entry, in each language that it has. */
const texts = (entry: Entry): [lang: string, text: string][] => {
  const own = (v: Value | undefined) =>
    isObject(v) ? (v.text ?? v.word ?? (Array.isArray(v.ends) ? v.ends.join(" / ") : undefined)) : v;
  const all =
    typeof entry.lang === "string" ? [[entry.lang, own(entry)]] : LANGS.map((lang) => [lang, own(entry[lang])]);
  return all.filter((pair): pair is [string, string] => typeof pair[1] === "string");
};

const called = (entry: Entry): string => (isObject(entry) ? (texts(entry)[0]?.[1] ?? "") : "");

const SMALL = new Set(
  "the and for are was were its his her has have does did which what who where when how from with that this into about many much old".split(
    " ",
  ),
);

/** The English answer and the beginnings of the words that carry the meaning of the question. Only for facts. */
function gist(entry: Entry): { answer: string; words: Set<string>; series: Value | undefined } | null {
  const answer = isObject(entry.en) ? entry.en.right : (entry.answer ?? entry.percent);
  if (answer === undefined) return null;
  const words = plainText(called(entry))
    .split(" ")
    .filter((w) => w.length > 2 && !SMALL.has(w));
  return { answer: plainText(String(answer)), words: new Set(words.map((w) => w.slice(0, 4))), series: entry.series };
}

/** Whether two facts have one answer and ask for it in nearly the same words. In a series all questions are alike. */
function sameFact(a: ReturnType<typeof gist>, b: ReturnType<typeof gist>): boolean {
  if (
    !a ||
    !b ||
    (a.series !== undefined && a.series === b.series) ||
    (a.answer !== b.answer && !` ${a.answer} `.includes(` ${b.answer} `) && !` ${b.answer} `.includes(` ${a.answer} `))
  )
    return false;
  const shared = [...a.words].filter((w) => b.words.has(w)).length;
  return shared >= 2 && shared / Math.min(a.words.size, b.words.size) >= 0.4;
}

/** Everything that is wrong with these entries. New ones have no id, date or file yet. */
export function check({ content }: Pick<Pack, "content">, list: readonly Placed[]): Problem[] {
  const problems: Problem[] = [];
  const good: number[] = [];
  for (const [at, { entry, file }] of list.entries()) {
    const found: string[] = [];
    if (!isObject(entry)) {
      problems.push({ at, text: "an entry must be an object in { }" });
      continue;
    }
    const { id, checked, ...rest } = entry;
    const examples = content.examples as readonly Entry[];
    const same = examples.filter((e) => e.kind === entry.kind);
    const example: Entry = Object.assign({}, ...(same.length > 0 ? same : examples.slice(0, 1)));
    if (file === undefined) {
      if (id !== undefined) found.push('leave "id" out: it is made for you');
      if (checked !== undefined) found.push('leave "checked" out: it becomes the date of today');
    } else {
      if (typeof id !== "string" || !/^[a-z0-9]+([ -][a-z0-9]+)*$/.test(id))
        found.push('"id" is missing, or has something else than small letters, digits and dashes');
      if (example.source ? !/^20\d\d-\d\d-\d\d$/.test(String(checked)) : checked !== undefined)
        found.push(
          example.source ? '"checked" must be a date such as 2026-12-31' : '"checked" is only for facts with a source',
        );
    }
    found.push(...fields(content, example, rest));
    if (found.length === 0) good.push(at);
    problems.push(...found.map((text) => ({ at, text })));
  }

  const entries = good.map((at) => list[at]?.entry as Entry);
  const seen = new Map<string, Entry>();
  for (const [i, entry] of entries.entries()) {
    const at = good[i] as number;
    const file = list[at]?.file;
    const once = (key: string, text: (other: string) => string) => {
      const other = seen.get(key);
      if (other) problems.push({ at, text: text(other.id ? `${other.id}, "${called(other)}"` : `"${called(other)}"`) });
      else seen.set(key, entry);
    };
    if (entry.id) once(`id ${entry.id}`, (other) => `its id is already used by ${other}`);
    for (const [lang, text] of texts(entry))
      once(
        `${lang} ${content.group?.(entry) ?? ""} ${plainText(text)}`,
        (other) => `the same text is already there: ${other}`,
      );
    const [first, second] = texts(entry);
    if (first && second && first[1] === second[1] && first[1].split(" ").length > 3)
      problems.push({ at, text: `"${second[0]}" is not translated: "${second[1]}"` });
    if (file !== undefined && content.file(entry) !== file)
      problems.push({ at, text: `it belongs into ${content.file(entry)}.json` });
    for (const text of content.problems?.(entry, entries) ?? []) problems.push({ at, text });
  }

  const gists = entries.map(gist);
  // Two answers can only be alike when they share a word, so nothing else has to be compared.
  const byWord = new Map<string, number[]>();
  for (const [i, g] of gists.entries())
    for (const word of new Set(g?.answer.split(" "))) {
      const places = byWord.get(word);
      if (places) places.push(i);
      else byWord.set(word, [i]);
    }
  for (const [i, entry] of entries.entries()) {
    // A chance likeness would be a nuisance in the old ones. A new one can easily be about something else.
    if (list[good[i] as number]?.file !== undefined) continue;
    const mine = gists[i] ?? null;
    const near = mine?.answer.split(" ").flatMap((word) => byWord.get(word) ?? []) ?? [];
    const twin = near.find((n) => n < i && sameFact(gists[n] ?? null, mine));
    const other = twin === undefined ? undefined : entries[twin];
    if (other && plainText(called(other)) !== plainText(called(entry)))
      problems.push({
        at: good[i] as number,
        text: `it asks the same as ${other.id ?? "another new entry"}, "${called(other)}": write about something else`,
      });
  }

  if (content.levels && problems.length === 0) {
    for (const file of new Set(entries.map(content.file))) {
      const inFile = entries.filter((e) => content.file(e) === file);
      for (const [i, [least, most]] of content.levels.entries()) {
        const share = inFile.filter((e) => e.level === i + 1).length / inFile.length;
        if (share < least || share > most)
          problems.push({
            at: -1,
            text: `${Math.round(share * 100)}% of all entries in ${file}.json would be level ${i + 1}, and it must be ${least * 100}% to ${most * 100}%: ${share < least ? "add some of this level" : "add other levels too"}`,
          });
      }
    }
  }
  return problems;
}

/** Gives new entries their id and date. */
export function finish({ content }: Pick<Pack, "content">, old: readonly Placed[], fresh: readonly Entry[]): Placed[] {
  const used = new Set(old.map(({ entry }) => entry.id as string));
  return fresh.map((entry) => {
    const [before, numbered] = content.id(entry).split("#") as [string, string?];
    let id = slug(before);
    if (numbered === undefined) {
      for (let n = 2; used.has(id); n++) id = `${slug(before)}-${n}`;
    } else {
      // "geo-#" follows "geo-099", and "en-p#" follows "en-p104".
      const tail = before.endsWith("-") ? `${id}-` : id;
      const numbers = [...used].filter((u) => u.startsWith(tail) && /^\d+$/.test(u.slice(tail.length)));
      const digits = Math.max(2, ...numbers.map((u) => u.length - tail.length));
      const last = Math.max(0, ...numbers.map((u) => Number(u.slice(tail.length))));
      id = tail + String(last + 1).padStart(digits, "0");
    }
    used.add(id);
    const { topic, level, series, source, ...words } = entry;
    const facts = {
      ...(topic && { topic }),
      ...(level && { level }),
      ...(series && { series }),
      ...(source && { source, checked: TODAY }),
    };
    return { entry: { id, ...facts, ...words }, file: content.file(entry) };
  });
}

function counts({ content }: Pack, list: readonly Placed[]): string {
  const lines: string[] = [];
  for (const field of ["lang", ...Object.keys(content.oneOf ?? {})].filter((f, i, all) => all.indexOf(f) === i)) {
    const values = list.map(({ entry }) => entry[field]).filter((v) => v !== undefined);
    if (values.length === 0) continue;
    const by = [...new Set(values)].sort().map((v) => `${v} ${values.filter((o) => o === v).length}`);
    lines.push(`  by ${field}: ${by.join(", ")}`);
  }
  return lines.join("\n");
}

function guide(pack: Pack): string {
  const { name, folder, content } = pack;
  const list = listOf(pack);
  const limits = Object.entries(content.longest ?? {}).map(([field, most]) => `${field} ${most}`);
  const lengths = new Map<string, number>();
  const measure = (value: Value, name = "") => {
    if (Array.isArray(value) && !content.anyLength?.includes(name)) lengths.set(name, value.length);
    else if (isObject(value)) for (const [key, inner] of Object.entries(value)) measure(inner, key);
  };
  measure(content.examples[0] as Entry);
  // With several kinds of entries the rules say how many each needs.
  const items = content.oneOf?.kind
    ? []
    : [...lengths].map(([field, count]) => `- "${field}" has exactly ${count} items.`);
  const choices = Object.entries(content.oneOf ?? {}).map(
    ([field, values]) => `- "${field}" is one of: ${values.join(", ")}.`,
  );
  const sourced = "source" in (content.examples[0] as object);
  return `${content.title} (${name})
${content.about}
There are ${list.length} entries in ${folder}:
${counts(pack, list)}

Write a new file outside of the project, such as /tmp/new.json, with a list like this:

${JSON.stringify(content.examples, null, 2)}

Rules:
${[
  ...choices,
  ...items,
  ...(limits.length ? [`- No text may have more characters than this: ${limits.join(", ")}.`] : []),
  ...(sourced
    ? [
        '- Open the "source" page and read the sentence that proves the answer. When you cannot open it, do not add the entry.',
      ]
    : []),
  ...content.rules.map((rule) => `- ${rule}`),
].join("\n")}

Then run:  pnpm content add ${name} /tmp/new.json
It adds all entries or none, and says what to correct. More: docs/content.md`;
}

const label = (entry: Entry) => (called(entry) ? ` "${called(entry)}"` : "");

function add(pack: Pack, path: string): string {
  const old = listOf(pack);
  const fresh = readEntries(path);
  if (fresh.length === 0) throw new Error(`${path} has no entries.`);
  const problems = check(pack, [...old, ...fresh.map((entry) => ({ entry }))]);
  if (problems.length > 0)
    throw new Error(
      `Nothing was added. Correct this in ${path} and run the same command again:\n\n${problems
        .map(({ at, text }) => {
          const place =
            at < 0
              ? ""
              : at < old.length
                ? `${old[at]?.entry.id}: `
                : `Entry ${at - old.length + 1}${label(fresh[at - old.length] as Entry)}: `;
          return `- ${place}${text}`;
        })
        .join("\n")}`,
    );
  const placed = finish(pack, old, fresh);
  const before = new Map<string, string>();
  for (const file of new Set(placed.map((p) => p.file))) {
    const target = join(ROOT, pack.folder, `${file}.json`);
    const text = existsSync(target) ? readFileSync(target, "utf8") : "[]";
    before.set(target, text);
    const lines = placed.filter((p) => p.file === file).map((p) => JSON.stringify(p.entry));
    // Only adds lines, so that the entries that were there stay as they are.
    const start = text.trimEnd().slice(0, -1).trimEnd();
    writeFileSync(target, `${start}${start === "[" ? "" : ","}\n${lines.join(",\n")}\n]\n`);
  }
  // In a new process, because the lists that share words have read the old files.
  const after = spawnSync(process.execPath, [import.meta.filename, "check"], { encoding: "utf8" });
  if (after.status !== 0) {
    for (const [target, text] of before) writeFileSync(target, text);
    throw new Error(`Nothing was added, because it would break another list:\n\n${after.stderr}`);
  }
  spawnSync(join(ROOT, "node_modules/.bin/biome"), ["format", "--write", ...before.keys()], { cwd: ROOT });

  return `Added ${placed.length} to ${pack.content.title}: ${placed.map((p) => p.entry.id).join(", ")}
Changed: ${[...before.keys()].map((f) => relative(ROOT, f)).join(", ")}`;
}

async function checkAll(names: readonly string[]): Promise<string> {
  const lines: string[] = [];
  let count = 0;
  for (const name of names) {
    const pack = await load(name);
    const list = listOf(pack);
    count += list.length;
    for (const { at, text } of check(pack, list)) {
      const { entry, file } = list[at] ?? {};
      lines.push(
        `- ${pack.folder}${entry ? `/${file}.json ${entry.id ?? `entry ${at + 1}`}${label(entry)}` : ""}: ${text}`,
      );
    }
  }
  if (lines.length > 0) {
    const more = lines.length > MOST ? `\n… and ${lines.length - MOST} more` : "";
    throw new Error(`${lines.length} to correct:\n\n${lines.slice(0, MOST).join("\n")}${more}`);
  }
  return `All ${count} entries are good.`;
}

async function find(wanted = ""): Promise<string> {
  if (FOLDERS.has(wanted)) return wanted;
  // A game's name works too, and leads to the shared list that the game uses.
  for (const name of NAMES) {
    const { title, about } = (await load(name)).content;
    if (wanted.length > 2 && `${title} ${about}`.toLowerCase().includes(wanted.toLowerCase())) return name;
  }
  throw new Error(`There is no list "${wanted}". Run "pnpm content" to see them all.`);
}

async function main([command, wanted, path]: string[]): Promise<string> {
  if (command === "guide" && wanted) return guide(await load(await find(wanted)));
  if (command === "add" && wanted && path) return add(await load(await find(wanted)), path);
  if (command === "check") return checkAll(wanted ? [await find(wanted)] : NAMES);
  if (command) throw new Error('Use "guide <list>", "add <list> <file.json>" or "check". See docs/content.md.');
  const packs = await Promise.all(NAMES.map(load));
  return `Lists of questions and words:

${packs.map((p) => `  ${p.name.padEnd(14)} ${String(listOf(p).length).padStart(5)}  ${p.content.title}. ${p.content.about}`).join("\n")}

pnpm content guide <list>            what to write, with an example
pnpm content add <list> <file.json>  adds new entries, or says what is wrong
pnpm content check                   checks everything`;
}

if (process.argv[1] === import.meta.filename) {
  try {
    console.log(await main(process.argv.slice(2)));
  } catch (error) {
    console.error((error as Error).message);
    process.exitCode = 1;
  }
}
