import { h } from "./dom.ts";

/** Every `games/<id>/icon.svg`: a flat picture for a tile in the colour of its game. Small ones become part of the page. */
const found = import.meta.glob<string>("../../../../games/[!_]*/icon.svg", {
  eager: true,
  query: "?url",
  import: "default",
});

/** The tile that stands beside the title of a game, or null for a game that this page does not know. */
export function gameIcon(id: string, color: string): HTMLElement | null {
  const src = found[`../../../../games/${id}/icon.svg`];
  return src ? h("img", { class: "game-icon", src, alt: "", "--g": color }) : null;
}
