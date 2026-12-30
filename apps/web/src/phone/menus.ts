import {
  colorName,
  GAME_KINDS,
  type GameCard,
  type GameKind,
  LANGS,
  LANGUAGES,
  type Lang,
  MAX_SEATS,
  type MenuCommand,
  type OptionRow,
  type PhoneScreen,
  type TeamList,
} from "@gamerr/kit";
import { badge, h } from "../shared/dom.ts";
import { howPictures, howTo } from "../shared/how.ts";
import { gameIcon } from "../shared/icons.ts";
import { padPicture } from "../shared/pad.ts";
import { phoneLang, text } from "./language.ts";
import { fillScreen } from "./screen.ts";

/** The host has the settings open instead of the list of games. */
let settingsOpen = false;
/** The host has unfolded the ratings in the settings. */
let ratingsOpen = false;
/** The page before a match explains the game in words instead of pictures. */
let inWords = false;
/** Only games of this kind are listed. */
let kind: GameKind | "all" = "all";
/** The game on top of the list: the one that was picked when the list opened. */
let first = "";
/** The games that the list offers first. They stay when a vote changes a score, so that no card jumps away. */
let tips: string[] = [];
/** The kind and the number of blocked games that `tips` were chosen for. */
let tipsFor = "";
const TIPS = 5;
/** Of one kind, so that the tips are not five quizzes. */
const TIPS_OF_A_KIND = 2;
/** When the present kind of screen appeared. */
let since = 0;
const SETTLE_MS = 700;

type Screen = Exclude<PhoneScreen, { on: "game" }>;
type Lobby = Extract<Screen, { on: "lobby" }>;

type Send = (m: MenuCommand) => void;

let covered = "";

/** What lies over the controls during a match: a menu for the host, and a note for the others while it is open. */
export function matchMenu(
  cover: HTMLElement,
  screen: PhoneScreen | null,
  send: Send = () => {},
  leave = () => {},
): void {
  const game = screen?.on === "game" ? screen : null;
  const now = game ? `${phoneLang()} ${game.host} ${game.paused}` : "";
  // Rebuilding under a finger would lose the tap.
  if (now === covered) return;
  covered = now;
  document.body.classList.toggle("hosting", game?.host === true);
  cover.classList.toggle("open", game?.paused !== undefined);
  if (game?.paused === undefined) {
    cover.replaceChildren(
      ...(game?.host
        ? [h("button", { class: "open-menu", click: () => send({ do: "pause", on: true }) }, text().menu)]
        : []),
    );
    return;
  }
  cover.replaceChildren(
    h("h1", {}, text().paused),
    game.host
      ? h(
          "div",
          { class: "stack" },
          h("button", { class: "big", click: () => send({ do: "pause", on: false }) }, text().keepPlaying),
          h("button", { class: "big", click: () => send({ do: "lobby" }) }, text().otherGame),
          h("button", { class: "small", click: leave }, text().leave),
        )
      : h("p", {}, text().hasMenuOpen(game.paused)),
  );
}

/** Every phone screen outside a match. */
export function menu(
  app: HTMLElement,
  screen: Screen,
  seat: number,
  send: Send,
  leave: () => void,
  setLang: (lang: Lang) => void,
): void {
  if (!app.classList.contains(`on-${screen.on}`)) {
    since = performance.now();
    tipsFor = "";
    inWords = false;
    if (screen.on === "lobby") first = screen.picked;
  }
  // The settings start at their top, wherever the list of games stood.
  const scroll = [".games:not(.settings)", ".settings", ".kinds"].map((list) => {
    const { scrollTop = 0, scrollLeft = 0 } = app.querySelector(list) ?? {};
    return { list, scrollTop, scrollLeft };
  });
  app.className = `app menu on-${screen.on}`;
  switch (screen.on) {
    case "lobby":
      app.replaceChildren(
        lobby(screen, seat, send, leave, setLang, () => menu(app, screen, seat, send, leave, setLang)),
      );
      for (const { list, scrollLeft, scrollTop } of scroll) app.querySelector(list)?.scrollTo(scrollLeft, scrollTop);
      return;
    case "how":
      settingsOpen = false;
      app.replaceChildren(
        h(
          "div",
          { class: "wait" },
          h("h1", {}, screen.title),
          inWords ? howTo(screen.how, text().howTo) : howPictures(screen.game, screen.how, text().howTo),
          !inWords &&
            screen.layout.kind === "pad" &&
            h("div", { class: "picture" }, padPicture(screen.layout, text().stick)),
        ),
        ...(screen.teams ? [teams(screen.teams, screen.host, send)] : []),
        h(
          "div",
          { class: "stack" },
          h(
            "button",
            {
              class: "big",
              disabled: screen.ready || screen.teams?.uneven,
              click: () => {
                fillScreen();
                send({ do: "ready" });
              },
            },
            screen.teams?.uneven ? text().twoEach : screen.ready ? text().waitingForOthers : text().ready,
          ),
          h(
            "button",
            {
              class: "small",
              click: () => {
                inWords = !inWords;
                menu(app, screen, seat, send, leave, setLang);
              },
            },
            inWords ? text().seePictures : text().readRules,
          ),
          (screen.host || screen.picks) &&
            h("button", { class: "small", click: () => send({ do: "lobby" }) }, text().otherGame),
        ),
      );
      return;
    case "results": {
      // Thumbs still hammer on the buttons of the match when it ends.
      const calm = (act: () => void) => () => performance.now() - since > SETTLE_MS && act();
      const next = screen.picks ? text().yourPick : text().nextPick(screen.picker);
      app.replaceChildren(
        h(
          "div",
          { class: "wait" },
          screen.place > 0 && h("p", { class: "place" }, text().place(screen.place)),
          h("h1", {}, screen.headline),
          screen.award && h("p", {}, screen.award),
        ),
        rateRow(screen.game, screen.title, send, calm),
        screen.host || screen.picks
          ? h(
              "div",
              { class: "stack" },
              screen.again.length > 0 && h("p", { class: "again" }, text().wantAgain, ...badges(screen.again)),
              h("button", { class: "big", click: calm(() => send({ do: "start" })) }, text().rematch),
              h("button", { class: "small", click: calm(() => send({ do: "lobby" })) }, next),
              h("button", { class: "small", click: calm(leave) }, text().leave),
            )
          : h(
              "div",
              { class: "stack" },
              h(
                "button",
                {
                  class: `big${screen.again.includes(seat) ? " on" : ""}`,
                  "aria-pressed": String(screen.again.includes(seat)),
                  click: calm(() => send({ do: "wish", game: screen.game })),
                },
                `${screen.again.includes(seat) ? "✓ " : ""}${text().rematch}`,
              ),
              h("p", { class: "foot" }, next),
            ),
      );
      return;
    }
  }
}

/** Both teams. The host moves a player with a tap on the name. */
function teams({ teams, players, mine }: TeamList, host: boolean, send: Send): HTMLElement {
  return h(
    "div",
    { class: "sides" },
    mine !== undefined && h("p", {}, `${text().yourTeam} `, h("strong", {}, teams[mine]?.name)),
    ...teams.map(({ name, color }, side) =>
      h(
        "div",
        { class: "team-side", "--t": color },
        h("h2", {}, name),
        ...players
          .filter((p) => p.team === side)
          .map((p) =>
            h(
              "button",
              { class: "member", disabled: !host, click: () => send({ do: "team", seat: p.seat }) },
              badge(p.seat) as unknown as Node,
              h("span", {}, p.name),
            ),
          ),
      ),
    ),
    host && h("p", {}, text().moveByTap),
  );
}

const badges = (seats: number[]) => seats.map((seat) => badge(seat) as unknown as Node);

function pick<T extends string>(
  label: string,
  now: T,
  options: [T, string][],
  choose: (value: T) => void,
): HTMLElement {
  return h(
    "div",
    { class: "pick", role: "group", "aria-label": label || text().language },
    label && h("span", {}, label),
    ...options.map(([value, text]) =>
      h(
        "button",
        {
          type: "button",
          class: value === now ? "on" : "",
          "aria-pressed": String(value === now),
          click: () => choose(value),
        },
        text,
      ),
    ),
  );
}

/** A choice of language. Every language is written in itself. */
export const languages = (label: string, now: Lang, choose: (lang: Lang) => void) =>
  pick(
    label,
    now,
    LANGS.map((lang) => [lang, LANGUAGES[lang]]),
    choose,
  );

/** One player picks a game here, and everybody else says what they would like to play. */
function lobby(
  s: Lobby,
  seat: number,
  send: Send,
  leave: () => void,
  setLang: (lang: Lang) => void,
  redraw: () => void,
): HTMLElement {
  const picked = s.games.find((g) => g.id === s.picked)?.title ?? "";
  const settings = () => {
    settingsOpen = !settingsOpen;
    redraw();
  };
  const own = seat < MAX_SEATS ? text().youAre(colorName(seat, phoneLang())) : text().youAreAudience;
  return h(
    "div",
    { class: "lobby" },
    h(
      "header",
      { class: "me" },
      seat < MAX_SEATS && !settingsOpen
        ? h(
            "button",
            // At the first touch, or the jump would miss the beat.
            { class: "hop", pointerdown: () => send({ do: "hop" }) },
            badge(seat) as unknown as Node,
            text().jump,
          )
        : (badge(seat) as unknown as Node),
      h("span", {}, settingsOpen ? text().settings : s.picks ? text().pickGame : own),
      h("button", { class: "small", click: settings }, settingsOpen ? text().done : text().settings),
    ),
    ...(settingsOpen
      ? [
          h(
            "div",
            { class: "games settings" },
            ...(s.host || s.picks ? matchSettings(s, send) : []),
            ...(s.host ? roomSettings(s, send) : []),
            languages(text().phoneLanguage, phoneLang(), setLang),
            ...(s.host ? hostOnly(s, send) : []),
            h("button", { class: "small", click: leave }, text().leave),
          ),
        ]
      : gameList(s, seat, send, settings, redraw)),
    s.picks
      ? h(
          "button",
          { class: "big", disabled: s.blocked !== undefined, click: () => send({ do: "start" }) },
          s.blocked ?? text().start,
          !s.blocked && h("small", {}, picked),
        )
      : h(
          "div",
          { class: "foot" },
          h("p", {}, seat < MAX_SEATS ? text().next(picked, s.picker) : text().whenSeatOpens),
          // Somebody may have the turn and no wish to pick.
          s.host && h("button", { class: "small", click: () => send({ do: "pass" }) }, text().skipTurn),
        ),
  );
}

/** How the next match is played. */
function matchSettings(s: Lobby, send: Send): HTMLElement[] {
  return [
    ...((s.options ?? []).length > 0 ? [rules(s, s.options ?? [], send)] : []),
    pick(
      text().match,
      s.length,
      [
        ["quick", text().oneRound],
        ["full", text().full],
      ],
      (length) => send({ do: "length", length }),
    ),
    pick(
      text().bots,
      s.bots ? s.skill : "off",
      [
        ["off", text().botSkill.off],
        ["easy", text().botSkill.easy],
        ["normal", text().botSkill.normal],
        ["hard", text().botSkill.hard],
      ],
      (value) => {
        send({ do: "bots", on: value !== "off" });
        if (value !== "off") send({ do: "skill", skill: value });
      },
    ),
  ];
}

function roomSettings(s: Lobby, send: Send): HTMLElement[] {
  return [
    pick(
      text().whoPicks,
      s.turns ? "turns" : "host",
      [
        ["turns", text().takeTurns],
        ["host", text().onlyHost],
      ],
      (value) => send({ do: "turns", on: value === "turns" }),
    ),
    pick(
      text().sound,
      s.muted ? "off" : "on",
      [
        ["on", text().on],
        ["off", text().off],
      ],
      (value) => send({ do: "mute", on: value === "off" }),
    ),
    pick(
      text().rudeWords,
      s.filter ? "no" : "yes",
      [
        ["no", text().block],
        ["yes", text().allow],
      ],
      (value) => send({ do: "filter", on: value === "no" }),
    ),
  ];
}

function hostOnly(s: Lobby, send: Send): HTMLElement[] {
  const people = h(
    "details",
    { class: "people" },
    h("summary", {}, text().removePlayer),
    ...s.others.map((o) =>
      h(
        "button",
        { class: "person", click: () => send({ do: "kick", seat: o.seat }) },
        badge(o.seat) as unknown as Node,
        o.name,
        h("em", {}, text().remove),
      ),
    ),
  );
  return [
    languages(text().tvLanguage, s.tvLang, (lang) => send({ do: "tv-lang", lang })),
    ...(s.others.length > 0 ? [people] : []),
    ratings(s.games),
  ];
}

/** The weakest first, for a host who wonders which game to drop. Players find no scores in the list of games. */
function ratings(games: GameCard[]): HTMLElement {
  const rated = games.flatMap(({ title, rating }) => (rating ? [{ title, ...rating }] : []));
  return h(
    "details",
    {
      class: "ratings",
      open: ratingsOpen,
      toggle: (event: Event) => {
        ratingsOpen = (event.target as HTMLDetailsElement).open;
      },
    },
    h("summary", {}, text().ratings),
    h("p", {}, text().aboutRatings),
    ...rated
      .sort((a, b) => a.score - b.score)
      .map((g) =>
        h("p", {}, h("b", {}, String(g.score)), h("span", {}, g.title), h("small", {}, text().votes(g.votes))),
      ),
  );
}

/** Finding one game among many: what the others want, a few good ones, one kind of game, or a surprise. */
function gameList(s: Lobby, seat: number, send: Send, settings: () => void, redraw: () => void): HTMLElement[] {
  const choose = (game: string) => send({ do: s.picks ? "pick" : "wish", game });
  const seatsFor = (game: string) => s.wishes.filter((w) => w.game === game).map((w) => w.seat);
  const wanted = [...new Set(s.wishes.map((w) => w.game))].sort((a, b) => seatsFor(b).length - seatsFor(a).length);
  const { picked, top, rest } = inOrder(s);
  const card = (g: GameCard) => {
    const on = s.picks ? g.id === s.picked : s.wishes.some((w) => w.seat === seat && w.game === g.id);
    return gameCard(g, on, seatsFor(g.id), () => choose(g.id), send, s.picks ? s.options : undefined, settings);
  };
  const surprise = () => {
    const open = [...top, ...rest].filter((g) => !g.blocked && g.id !== s.picked);
    const fresh = open.filter((g) => !g.played);
    const from = fresh.length > 0 ? fresh : open;
    const game = from[Math.floor(Math.random() * from.length)];
    if (!game) return;
    first = game.id;
    choose(game.id);
    redraw();
    document.querySelector(".games")?.scrollTo(0, 0);
  };
  return [
    ...(s.picks ? [] : [h("p", { class: "hint" }, text().tapWish(s.picker))]),
    ...(wanted.length > 0
      ? [
          h(
            "div",
            { class: "wanted" },
            h("span", {}, text().wanted),
            ...wanted.map((id) =>
              h(
                "button",
                { "aria-pressed": String(s.picks && id === s.picked), click: () => choose(id) },
                ...badges(seatsFor(id)),
                icon(s.games.find((g) => g.id === id)),
                s.games.find((g) => g.id === id)?.title,
              ),
            ),
          ),
        ]
      : []),
    h(
      "div",
      { class: "kinds", role: "group", "aria-label": text().pickGame },
      ...(["all", ...GAME_KINDS] as const).map((k) =>
        h(
          "button",
          {
            class: k === kind ? "on" : "",
            "aria-pressed": String(k === kind),
            click: () => {
              kind = k;
              redraw();
              document.querySelector(".games")?.scrollTo(0, 0);
            },
          },
          text().kinds[k],
        ),
      ),
    ),
    h(
      "div",
      { class: "games" },
      picked && card(picked),
      h(
        "div",
        { class: "finder" },
        h("h2", {}, top.length > 0 ? text().tips : text().allGames),
        s.picks && h("button", { class: "surprise", click: surprise }, text().surprise),
      ),
      ...top.map(card),
      top.length > 0 && rest.length > 0 && h("h2", {}, text().allGames),
      ...rest.map(card),
    ),
  ];
}

/** What the picked game lets the host change. */
const rules = (s: Lobby, options: OptionRow[], send: Send) =>
  h(
    "div",
    { class: "rules" },
    h("strong", {}, s.games.find((g) => g.id === s.picked)?.title ?? ""),
    ...options.map((o) => pick(o.name, o.value, o.values, (value) => send({ do: "option", id: o.id, value }))),
  );

/** The picked game unless it was just played, the tips, and then everything else by name, with what cannot start at the end. */
function inOrder({ games }: Lobby): { picked: GameCard | undefined; top: GameCard[]; rest: GameCard[] } {
  const shown = games.filter((g) => kind === "all" || g.kind === kind);
  const now = `${kind} ${shown.filter((g) => g.blocked).length}`;
  if (tipsFor !== now) {
    tipsFor = now;
    tips = bestOf(shown);
  }
  const picked = tips.includes(first) ? undefined : shown.find((g) => g.id === first && !g.played);
  const top = tips.flatMap((id) => shown.find((g) => g.id === id) ?? []);
  const rest = shown
    .filter((g) => g !== picked && !top.includes(g))
    .sort(
      (a, b) =>
        Number(a.blocked !== undefined) - Number(b.blocked !== undefined) ||
        a.title.localeCompare(b.title, phoneLang()),
    );
  return { picked, top, rest };
}

/** The best games that can start now and that nobody has played on this evening. */
function bestOf(games: GameCard[]): string[] {
  const score = (g: GameCard) => g.rating?.score ?? 0;
  const found: GameCard[] = [];
  for (const g of games.filter((g) => !g.blocked && !g.played).sort((a, b) => score(b) - score(a))) {
    if (found.length === TIPS) break;
    if (kind === "all" && found.filter((f) => f.kind === g.kind).length === TIPS_OF_A_KIND) continue;
    found.push(g);
  }
  return found.map((g) => g.id);
}

const icon = (g: GameCard | undefined) => g && gameIcon(g.id, g.color);

/** A game with its icon. The chosen one opens and shows more. */
function gameCard(
  g: GameCard,
  on: boolean,
  wishes: number[],
  choose: () => void,
  send: Send,
  options: OptionRow[] | undefined,
  changeRules: () => void,
): HTMLElement {
  const facts = [
    g.blocked ?? text().gameFacts(g.players, g.minutes),
    g.lang && text().onlyIn(LANGUAGES[g.lang]),
    g.played && `✓ ${text().played}`,
  ];
  return h(
    "div",
    { class: `game${on ? " on" : ""}${g.blocked ? " blocked" : ""}`, "--g": g.color },
    h(
      "button",
      { class: "game-pick", "aria-pressed": String(on), click: choose },
      icon(g),
      h("strong", {}, g.title, ...badges(wishes)),
      h("span", {}, g.tagline),
      h("small", {}, facts.filter(Boolean).join(", ")),
    ),
    on &&
      options &&
      options.length > 0 &&
      h(
        "button",
        { class: "small", click: changeRules },
        text().changeRules,
        h("small", {}, options.map((o) => `${o.name}: ${o.values.find(([v]) => v === o.value)?.[1]}`).join(" · ")),
      ),
    on && g.played && rateRow(g.id, g.title, send),
  );
}

/** One tap says how much fun a game is. The phone remembers it, and another tap changes it. */
function rateRow(game: string, title: string, send: Send, calm = (act: () => void): (() => void) => act): HTMLElement {
  const key = `gamerr:vote:${game}`;
  const buttons = [1, 2, 3, 4, 5].map((value) =>
    h(
      "button",
      {
        type: "button",
        click: calm(() => {
          send({ do: "rate", game, value, phone: phoneId() });
          localStorage.setItem(key, String(value));
          show();
        }),
      },
      String(value),
    ),
  );
  const show = () => {
    const now = Number(localStorage.getItem(key));
    buttons.forEach((button, i) => {
      button.classList.toggle("on", i + 1 === now);
      button.setAttribute("aria-pressed", String(i + 1 === now));
    });
  };
  show();
  return h(
    "div",
    { class: "rate", role: "group", "aria-label": text().howFun(title) },
    h("p", {}, text().howFun(title)),
    ...buttons,
    h("small", {}, text().boring),
    h("small", {}, text().great),
  );
}

/** Tells phones apart when they vote. It says nothing about the person. */
function phoneId(): string {
  const id = localStorage.getItem("gamerr:phone") ?? `p${Math.random().toString(36).slice(2, 12).padEnd(10, "0")}`;
  localStorage.setItem("gamerr:phone", id);
  return id;
}
