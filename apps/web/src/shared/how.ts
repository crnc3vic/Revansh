import "./how.css";
import type { How } from "@gamerr/kit";
import type { Picture } from "@gamerr/kit/picture";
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

const files = import.meta.glob<{ picture: Picture }>("../../../../games/[!_]*/picture.ts");
/** The pages are drawn anew with every change. Keeping the pictures saves loading them again, and a flicker. */
const drawn = new Map<string, HTMLElement>();

/** The same without words: what a player does, and what wins. If the pictures cannot be loaded, the lines appear. */
export function howPictures(id: string, how: How, labels: How): HTMLElement {
  let box = drawn.get(id);
  if (!box) {
    box = h("div", { class: "how-pictures" }, h("img"), h("img"));
    drawn.set(id, box);
    void fill(box, id, how, labels);
  }
  // For screen readers, in the language of this moment.
  box.querySelectorAll("img").forEach((img, i) => {
    img.alt = i === 0 ? how.play : how.goal;
  });
  return box;
}

async function fill(box: HTMLElement, id: string, how: How, labels: How): Promise<void> {
  try {
    const { picture } = (await files[`../../../../games/${id}/picture.ts`]?.()) ?? {};
    if (!picture) throw new Error(`games/${id} has no picture.ts`);
    box.querySelectorAll("img").forEach((img, i) => {
      img.src = `data:image/svg+xml,${encodeURIComponent(picture[i] as string)}`;
    });
  } catch {
    drawn.delete(id);
    box.replaceWith(howTo(how, labels));
  }
}
