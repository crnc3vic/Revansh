import type { AnyGame, Lang } from "@gamerr/kit";
import { h } from "../shared/dom.ts";
import { gameIcon } from "../shared/icons.ts";
import { photoOf } from "../shared/photos.ts";
import { pages } from "../shared/text/index.ts";
import wordmark from "../shared/wordmark.svg";
import { GAMES } from "./games.ts";

/** Seconds that a picture stays. */
const STAY = 5;

/** The lobby before anybody has joined: how to start, and what the games look like. */
export class Tour {
  /** The lobby is built anew with every change. This stays, so that the pictures do not start again. */
  private root: HTMLElement | null = null;
  private lang: Lang | null = null;
  private frame = h("figure");
  private readonly games: AnyGame[];
  private at = 0;
  private left = STAY;
  private loading = false;

  constructor() {
    this.games = GAMES.filter((game) => photoOf(game.id));
    for (let i = this.games.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [this.games[i], this.games[j]] = [this.games[j] as AnyGame, this.games[i] as AnyGame];
    }
  }

  show(lang: Lang): HTMLElement {
    if (this.root && this.lang === lang) return this.root;
    this.lang = lang;
    const { tour } = pages.in(lang);
    this.frame = h("figure");
    this.root = h(
      "section",
      { class: "poster tour" },
      h("img", { class: "brand", src: wordmark, alt: "Revansh" }),
      h("h1", {}, tour.title),
      h("ol", {}, ...tour.steps.map((step) => h("li", {}, h("span", {}, step)))),
      this.frame,
    );
    this.turn();
    return this.root;
  }

  /** Call it only while the tour is on the screen. */
  tick(dt: number): void {
    this.left -= dt;
    if (this.left > 0 || this.loading || this.games.length < 2) return;
    this.at = (this.at + 1) % this.games.length;
    this.turn();
  }

  private turn(): void {
    const game = this.games[this.at];
    const { frame, lang } = this;
    if (!game || !lang) return;
    const { title, tagline } = game.texts.in(lang);
    const photo = h("img", { src: photoOf(game.id) as string, alt: "" }) as HTMLImageElement;
    const next = [
      photo,
      h("figcaption", {}, gameIcon(game.id, game.color), h("strong", {}, title), h("span", {}, tagline)),
    ];
    this.loading = true;
    // A picture that is still loading would leave a hole.
    void photo
      .decode()
      .then(() => frame.replaceChildren(...next))
      .catch(() => {})
      .finally(() => {
        this.loading = false;
        this.left = STAY;
      });
  }
}
