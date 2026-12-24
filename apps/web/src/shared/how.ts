import "./how.css";
import type { How } from "@gamerr/kit";
import { h } from "./dom.ts";

/** How to play, for the screens that explain a game on the phone and on the TV. */
export function howTo(how: How, labels: How): HTMLElement {
  return h(
    "dl",
    { class: "how-to" },
    ...(["goal", "play", "tip"] as const).map((line) =>
      h("div", { class: line }, h("dt", {}, labels[line]), h("dd", {}, how[line])),
    ),
  );
}
