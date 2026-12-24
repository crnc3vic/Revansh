import "./pad.css";
import type { PadLayout } from "@gamerr/kit";
import { h } from "./dom.ts";

/** The pad as it will be in the players' hands, for the screens that explain a game. Sizes follow the font size. */
export function padPicture({ stick, a, b }: PadLayout, names: { x: string; xy: string }): HTMLElement {
  return h(
    "div",
    { class: "phone" },
    stick !== "none" && h("div", { class: `side ${stick}` }, h("i"), names[stick]),
    h(
      "div",
      { class: `side keys${stick === "none" ? " feet" : ""}` },
      a && h("div", { class: "key a" }, h("b"), a),
      b && h("div", { class: "key b" }, h("b"), b),
    ),
  );
}
