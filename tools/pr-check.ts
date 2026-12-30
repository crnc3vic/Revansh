// Says what a change still lacks before it can become a pull request. `pnpm pr-check` looks at the commits of this
// branch. On GitHub it also reads the description. It imports nothing but Node, because it runs there without an install.
import { spawnSync } from "node:child_process";
import { parseArgs } from "node:util";

export interface Change {
  file: string;
  deleted: boolean;
  /** The lines that the change adds. */
  added: string[];
}

const TEST = /\.test\.ts$|^tests\//;
/** What no unit test can judge: drawings, styles, texts and content, which has its own checks. */
const SEEN_ONLY = /\/(view|text|content|words)\/|\/(view|poster|picture)\.ts$|^apps\/tv-android\//;
const CODE = /^(apps|games|packages|tools)\/.*\.(ts|mjs)$/;
const SHOWN = /^(games|apps\/web|packages\/kit)\/.*\.(ts|css|html|svg)$/;
const SWITCHED_OFF = /\b(it|test|describe)\.(skip|only|todo|fails|skipIf|runIf)\b|\bx(it|describe)\(/;
const PICTURE = /!\[[^\]]*\]\(\s*https?:|<(img|video)\s|https:\/\/github\.com\/user-attachments\//;

/** The part that needs its own test: `games/bowling`, `packages/kit`, `tools`. */
const areaOf = (file: string) =>
  file
    .split("/")
    .slice(0, file.startsWith("tools/") ? 1 : 2)
    .join("/");

export function missingTests(changes: Change[]): string[] {
  const areas = new Set(
    changes
      .map((c) => c.file)
      .filter(needsTest)
      .map(areaOf),
  );
  const tests = changes.filter(
    (c) => TEST.test(c.file) && !c.deleted && c.added.some((line) => line.includes("expect(")),
  );
  return [...areas]
    .filter(
      (area) =>
        !tests.some(
          ({ file }) => file.startsWith(`${area}/`) || (!area.startsWith("games/") && file.startsWith("tests/")),
        ),
    )
    .map((area) => `${area}: the code changed, but no test there got a new \`expect\`.`);
}

const needsTest = (file: string) => CODE.test(file) && !TEST.test(file) && !SEEN_ONLY.test(file);

export function weakenedTests(changes: Change[]): string[] {
  return changes
    .filter(({ file }) => TEST.test(file))
    .flatMap(({ file, deleted, added }) => {
      if (deleted) return [`${file}: a test file was deleted.`];
      return added.some((line) => SWITCHED_OFF.test(line)) ? [`${file}: a test is skipped, or runs alone.`] : [];
    });
}

export function missingInDescription(body: string, changes: Change[]): string[] {
  const text = body.replace(/<!--[\s\S]*?-->/g, "");
  const missing: string[] = [];
  for (const title of ["What changed", "How it was tested"])
    if (!section(text, title)) missing.push(`The description says nothing under "${title}".`);
  const boxes = text.match(/^\s*[-*] \[[ x]\] .*$/gim) ?? [];
  if (boxes.length === 0) missing.push("The checklist of the template is gone from the description.");
  for (const box of boxes) if (/\[ \]/.test(box)) missing.push(`Not ticked: ${box.replace(/^\s*[-*] \[ \] /, "")}`);
  if (changes.some(({ file }) => SHOWN.test(file) && !TEST.test(file)) && !PICTURE.test(text))
    missing.push("The change can be seen on a screen, but the description has no screenshot.");
  return missing;
}

/** The own words under a heading, without checkboxes. */
function section(text: string, title: string): string {
  const part = text.split(/^## +/m).find((p) => p.toLowerCase().startsWith(title.toLowerCase())) ?? "";
  return part
    .split("\n")
    .slice(1)
    .filter((line) => !/^\s*[-*] \[[ x]\]/i.test(line))
    .join("\n")
    .trim();
}

/** The matches to play in a browser for a change. */
export function matchesToPlay(changes: Change[]): string[] {
  const shown = changes
    .filter(({ file, deleted }) => !deleted && SHOWN.test(file) && !TEST.test(file))
    .map((c) => c.file);
  const games = new Set(shown.filter((f) => /^games\/[^_]/.test(f)).map((f) => f.split("/")[1]));
  const everything = changes.some(
    ({ file }) => /^(packages\/kit|apps\/(web|server))\/src\//.test(file) && !TEST.test(file),
  );
  if (everything)
    return ["pnpm playtest:all --players 4", "pnpm playtest --game micro-racers --players 4 --network bad"];
  return [...games].map((game) => `pnpm playtest --game ${game} --players 4`);
}

function changesBetween(base: string, head: string): Change[] {
  const range = `${base}...${head}`;
  const parts = git("diff", "--no-renames", "--name-status", "-z", range).split("\0");
  const changes: Change[] = [];
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const file = parts[i + 1] as string;
    const added = TEST.test(file)
      ? git("diff", "--no-renames", "-U0", range, "--", file)
          .split("\n")
          .filter((line) => line.startsWith("+") && !line.startsWith("+++"))
          .map((line) => line.slice(1))
      : [];
    changes.push({ file, deleted: parts[i] === "D", added });
  }
  return changes;
}

function git(...args: string[]): string {
  const { status, stdout, stderr } = spawnSync("git", args, { encoding: "utf8", maxBuffer: 2 ** 28 });
  if (status !== 0) stop(`git ${args[0]} failed: ${stderr}`);
  return stdout;
}

function stop(why: string): never {
  console.error(why);
  process.exit(1);
}

function main(): void {
  const { values } = parseArgs({ options: { base: { type: "string" }, head: { type: "string", default: "HEAD" } } });
  const known = (ref: string) => spawnSync("git", ["rev-parse", "-q", "--verify", ref]).status === 0;
  const base = values.base ?? ["upstream/main", "origin/main"].find(known);
  if (!base) stop("Found no main branch to compare with. Name it: pnpm pr-check --base <branch>");
  // Set on GitHub only.
  const body = process.env.PR_BODY;
  const labels = (process.env.PR_LABELS ?? "").split(",");

  if (body === undefined && git("status", "--porcelain")) stop("Commit first. Only commits are looked at.");
  const changes = changesBetween(base, values.head);
  if (changes.length === 0) stop(`Nothing differs from ${base}.`);
  const problems = [
    ...(labels.includes("no-test-needed") ? [] : [...missingTests(changes), ...weakenedTests(changes)]),
    ...(body === undefined ? [] : missingInDescription(body, changes)),
  ];
  if (problems.length > 0)
    stop(`Not ready:\n  ${problems.join("\n  ")}\n\nCONTRIBUTING.md says what a pull request needs.`);
  if (body !== undefined) {
    console.log("The change has its tests and a full description.");
    return;
  }
  console.log(`The change to ${changes.length} files has its tests. Still to do, if not done since the last commit:`);
  for (const step of ["pnpm check", ...matchesToPlay(changes)]) console.log(`  ${step}`);
}

if (import.meta.main) main();
