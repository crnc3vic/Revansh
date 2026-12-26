#!/usr/bin/env node
// Copies the template into games/<id>. The new game can be played and is tested at once.
import { cpSync, existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [id, ...rest] = process.argv.slice(2);
if (!id || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)) {
  console.error(
    'Usage: pnpm new-game <id> ["Title"]\nThe id uses small letters, digits and dashes, such as puck-league.',
  );
  process.exit(1);
}
const root = join(import.meta.dirname, "..");
const folder = join(root, "games", id);
if (existsSync(folder)) {
  console.error(`games/${id} already exists.`);
  process.exit(1);
}
const title =
  rest.join(" ") ||
  id
    .split("-")
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");

cpSync(join(root, "games/_template"), folder, { recursive: true });
edit("package.json", (s) => s.replace("@gamerr/template", `@gamerr/${id}`));
edit("index.ts", (s) => s.replace('id: "template"', `id: "${id}"`));
for (const lang of ["en", "hr", "cs"])
  edit(`text/${lang}.ts`, (s) => s.replace(/title: ".*"/, () => `title: ${JSON.stringify(title)}`));
edit("SPEC.md", (s) => s.replace("# Title", `# ${title}`));
console.log(`Made games/${id}.

Play it:   pnpm dev, then pick "${title}"
Test it:   GAME=${id} pnpm test every-game
Next:      write games/${id}/SPEC.md, then change sim.ts and the texts in text/`);

function edit(file, change) {
  const path = join(folder, file);
  writeFileSync(path, change(readFileSync(path, "utf8")));
}
