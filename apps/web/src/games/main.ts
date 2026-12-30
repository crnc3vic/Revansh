import "../shared/base.css";
import "../app/app.css";
import "./games.css";
import games from "virtual:catalogue";
import { GAME_KINDS } from "@gamerr/kit";
import { phoneLang, text } from "../phone/language.ts";
import { h } from "../shared/dom.ts";
import { gameIcon } from "../shared/icons.ts";
import { photoOf } from "../shared/photos.ts";
import wordmark from "../shared/wordmark.svg";
import type { ListedGame } from "./catalogue.d.ts";

/** What Revansh is, for somebody who is not in a room yet. The TV page and the phone page lead here. */
const lang = phoneLang();
const words = text().games;
const onPhone = matchMedia("(pointer: coarse)").matches && Math.min(screen.width, screen.height) < 600;
const wordsOf = (game: ListedGame) => game.words[lang] ?? game.words.en ?? { title: game.id, tagline: "" };

function card(game: ListedGame): HTMLElement {
  const { title, tagline } = wordsOf(game);
  const { min, max } = game.players;
  const photo = photoOf(game.id);
  return h(
    "li",
    { "--g": game.color },
    photo && h("img", { class: "photo", src: photo, alt: "", loading: "lazy", width: 800, height: 450 }),
    h(
      "div",
      { class: "about" },
      gameIcon(game.id, game.color),
      h(
        "div",
        {},
        h("h3", {}, title),
        h("p", {}, tagline),
        h("small", {}, text().gameFacts(`${min}–${max}`, game.minutes)),
      ),
    ),
  );
}

document.title = words.title;
document.body.append(
  h(
    "main",
    { class: "games" },
    h("img", { class: "logo", src: wordmark, alt: "Revansh" }),
    h("p", { class: "lead" }, words.about(games.length)),
    h(
      "div",
      { class: "start" },
      h("ol", {}, ...words.steps(location.host).map((step) => h("li", {}, step))),
      h("a", { class: "get first", href: onPhone ? "/play" : "/" }, onPhone ? words.join : words.bigScreen),
    ),
    h("h2", {}, words.film),
    h("video", {
      src: "/games.mp4",
      poster: "/games.jpg",
      controls: true,
      playsinline: true,
      preload: "none",
      width: 1280,
      height: 720,
    }),
    ...GAME_KINDS.flatMap((kind) => {
      const own = games
        .filter((game) => game.kind === kind)
        .sort((a, b) => wordsOf(a).title.localeCompare(wordsOf(b).title, lang));
      return [h("h2", {}, text().kinds[kind]), h("ul", { class: "cards" }, ...own.map(card))];
    }),
  ),
);
