import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { defineConfig, type Plugin } from "vite";

const here = import.meta.dirname;

/** Players never see where a question was checked, and with 10,000 questions the TV would load a megabyte of it. */
const leanQuestions: Plugin = {
  name: "lean-questions",
  enforce: "pre",
  transform(code, id) {
    if (!/content\/questions\/\w+\.json$/.test(id)) return;
    const items = JSON.parse(code) as Record<string, unknown>[];
    return JSON.stringify(items.map(({ source: _, checked: __, ...item }) => item));
  },
};

/** Whoever hands out the pages, in the container or in the TV app, must hand out these notices too. */
const notices: Plugin = {
  name: "notices",
  apply: "build",
  generateBundle() {
    const root = resolve(here, "../..");
    const files = [
      "LICENSE",
      "docs/licenses.md",
      "games/word-traps/words/COPYRIGHT-en.txt",
      "games/word-traps/words/COPYRIGHT-hr.txt",
      "node_modules/three/LICENSE",
      "node_modules/ws/LICENSE",
      "node_modules/@fontsource-variable/archivo/LICENSE",
    ];
    const texts = files.map((file) => `==== ${file}\n\n${readFileSync(resolve(root, file), "utf8")}`);
    // This package has no licence file. The notice stands in its source, and the MIT text is the one in LICENSE.
    texts.push("==== qrcode-generator\n\nCopyright (c) 2009 Kazuhiko Arase. Licensed under the MIT license.\n");
    this.emitFile({ type: "asset", fileName: "licenses.txt", source: texts.join("\n\n") });
  },
};

export default defineConfig({
  root: here,
  plugins: [leanQuestions, notices],
  build: {
    // The oldest TVs we support run Chromium 94.
    target: ["chrome94", "safari16"],
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: {
        tv: resolve(here, "index.html"),
        play: resolve(here, "play.html"),
        app: resolve(here, "app.html"),
        host: resolve(here, "host.html"),
      },
    },
  },
  server: { fs: { allow: [resolve(here, "../..")] } },
});
