/**
 * The same tests for every game. A new folder in `games/` is covered without any extra work.
 * `GAME=<id> pnpm test every-game` runs one game. `THOROUGH=1` plays more matches.
 */
import {
  type AnyGame,
  createRng,
  fingerprint,
  type Input,
  InputReader,
  InputWriter,
  type Layout,
  Match,
  NO_INPUT,
} from "@gamerr/kit";
import { DOODLES, wordIn } from "@gamerr/kit/doodles";
import type { Picture } from "@gamerr/kit/picture";
import { findBadNumber, measureFairness, monkeyInput, playMatch, setup } from "@gamerr/kit/testing";
import { describe, expect, it } from "vitest";

const only = process.env.GAME;
const thorough = process.env.THOROUGH === "1";
const folders = import.meta.glob<{ default: AnyGame }>("../games/*/index.ts", { eager: true });
const icons = import.meta.glob<string>("../games/*/icon.svg", { eager: true, query: "?raw", import: "default" });
const posters = import.meta.glob("../games/*/poster.ts");
const pictures = import.meta.glob<{ picture: Picture }>("../games/*/picture.ts");
const games = Object.entries(folders)
  .map(([path, module]) => ({ folder: path.split("/").at(-2) as string, game: module.default }))
  .filter(({ folder }) => !only || folder === only);

const words = (text: string) => text.trim().split(/\s+/).length;

/** The games are split over a few files, because Vitest runs files side by side. */
export function testShare(share: number, of: number): void {
  it("finds at least one game", () => expect(games.length).toBeGreaterThan(0));

  const mine = games.filter((_, i) => i % of === share);
  describe.each(mine)("$folder", ({ folder, game }) => {
    const { min, max } = game.players;

    it("describes itself so that a TV can show it", () => {
      expect(`_${game.id}`.endsWith(folder.replace(/^_/, "")), "id must be the folder name").toBe(true);
      expect(game.texts.languages).toEqual(expect.arrayContaining(["en", "hr"]));
      for (const lang of game.texts.languages) {
        const { title, tagline, how } = game.texts.in(lang);
        expect(title.length, lang).toBeLessThanOrEqual(24);
        expect(tagline.length, lang).toBeLessThanOrEqual(70);
        for (const line of [how.goal, how.play, how.tip]) {
          expect(words(line), `${lang}: at most 16 words: ${line}`).toBeLessThanOrEqual(16);
          expect(line.length, `${lang}: at most 85 characters: ${line}`).toBeLessThanOrEqual(85);
        }
      }
      expect(posters, "the lobby shows its figures").toHaveProperty([`../games/${folder}/poster.ts`]);
      const icon = icons[`../games/${folder}/icon.svg`] ?? "";
      expect(icon, "a picture for a tile in the colour of the game").toContain('viewBox="0 0 48 48"');
      expect(icon, "shapes only").not.toMatch(/<(text|image|script|style)|href|\son\w+=/);
      expect(icon.length, "small enough to be part of the page").toBeLessThan(2000);
      expect(min).toBeGreaterThanOrEqual(1);
      expect(max).toBeLessThanOrEqual(8);
      expect(game.fillTo).toBeGreaterThanOrEqual(min);
      expect(game.fillTo).toBeLessThanOrEqual(max);
      expect(game.color).toMatch(/^#[0-9a-f]{6}$/i);
    });

    it("explains itself in two pictures", async () => {
      const file = pictures[`../games/${folder}/picture.ts`];
      expect(file, "picture.ts is missing").toBeDefined();
      const { picture } = (await file?.()) ?? { picture: [] };
      expect(picture).toHaveLength(2);
      for (const drawing of picture) {
        expect(drawing).toMatch(/^<svg [^>]*viewBox="0 0 600 400"/);
        expect(drawing).not.toMatch(/NaN|undefined|null/);
      }
    });

    it.each([...new Set([min, Math.max(2, min), game.fillTo, max])])(
      "finishes a match with %i bots and one winner",
      (count) => {
        for (const length of ["quick", "full"] as const) {
          const { result, outcome, seconds } = playMatch(game, { setup: setup(count, 5, length) });
          expect(result, `no result after ${Math.round(seconds)} s`).not.toBeNull();
          expect(result?.map((r) => r.seat).sort()).toEqual(setup(count).seats.map((s) => s.id));
          expect(result?.map((r) => r.place)).toEqual(result?.map((_, i) => i + 1));
          const teams = result?.filter((r) => r.team) ?? [];
          if (teams.length > 0) {
            expect(teams.length, "every player needs a team").toBe(result?.length);
            expect(teams[0]?.team?.won, "place 1 must be in the winning team").toBe(true);
            expect(new Set(teams.filter((r) => r.team?.won).map((r) => r.team?.id)).size).toBe(1);
          }
          for (const lang of game.texts.languages) {
            const { awards, teams } = game.texts.in(lang);
            for (const { award, team } of result ?? []) {
              if (award !== undefined) expect(awards, lang).toHaveProperty(award);
              if (team) expect(teams, lang).toHaveProperty(team.id);
            }
          }
          expect(outcome !== null, "a co-operative match ends with an outcome").toBe(game.outcome !== undefined);
          if (outcome) {
            for (const lang of game.texts.languages)
              expect(game.texts.in(lang).outcomes, lang).toHaveProperty(outcome.id);
            expect([0, 1, 2, 3]).toContain(outcome.stars);
          }
          const scores = result?.map((r) => r.score) ?? [];
          expect(scores).toEqual([...scores].sort((a, b) => b - a));
          if (length === "quick") expect(seconds, "a quick match stays under 4 minutes").toBeLessThan(240);
          else expect(seconds, "a full match stays under 10 minutes").toBeLessThan(600);
        }
      },
    );

    if (game.options) {
      it("has short words for every option, and a usual value that exists", () => {
        expect(game.options?.length).toBeLessThanOrEqual(4);
        for (const { id, values, usual } of game.options ?? []) {
          expect(values).toContain(usual);
          expect(values.length).toBeGreaterThanOrEqual(2);
          expect(values.length).toBeLessThanOrEqual(12);
          for (const lang of game.texts.languages) {
            const words = game.texts.in(lang).options?.[id];
            expect(words?.name.length, `${lang} ${id}`).toBeLessThanOrEqual(10);
            for (const v of values) {
              expect(words?.values[v], `${lang} ${id} ${v}`).toBeTruthy();
              expect(words?.values[v]?.length, `${lang} ${id} ${v}`).toBeLessThanOrEqual(12);
            }
          }
        }
      });

      it.each(game.options.flatMap((o) => o.values.filter((v) => v !== o.usual).map((v) => [o.id, v] as const)))(
        "finishes a match with %s set to %s",
        (id, value) => {
          const set = { ...setup(game.fillTo, 5, "full"), options: { [id]: value } };
          expect(playMatch(game, { setup: set }).result).not.toBeNull();
          expect(playMatch(game, { setup: { ...set, length: "quick" } }).result).not.toBeNull();
        },
      );
    }

    it("gives the same match for the same seed, and another one for another seed", () => {
      const play = (seed: number) => playMatch(game, { setup: setup(game.fillTo, seed) }).hash;
      expect(play(7)).toBe(play(7));
      expect(play(7)).not.toBe(play(8));
    });

    it("goes on in the same way on a second TV that joins in the middle", () => {
      const wire = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;
      const rng = createRng(21);
      const last: Input[] = [];
      const writer = new InputWriter();
      // Every few seconds one more TV joins, and all of them follow until the end.
      const others: { match: Match<unknown>; reader: InputReader }[] = [];
      // One nervous person among bots.
      const { seats, ...rest } = setup(game.fillTo, 21, "full");
      const { result } = playMatch(game, {
        setup: { ...rest, seats: seats.map((s) => ({ ...s, bot: s.id !== 0 })) },
        ...(game.audience ? { audience: [9] } : {}),
        human: (match, seat) =>
          (last[seat] = monkeyInput(match.game.controls(match.state, seat, "en"), rng, last[seat] ?? NO_INPUT)),
        eachStep: (match) => {
          const changes = wire(writer.write(match.inputs));
          for (const { match, reader } of others) match.play(reader.read(changes), () => {});
          if (match.steps % 600 === 0) {
            const hash = fingerprint(match.state);
            for (const other of others) expect(fingerprint(other.match.state), `step ${match.steps}`).toBe(hash);
          }
          if (match.steps % 1500 === 50 && others.length < 6 && !match.result) {
            const copy = new Match<unknown>(game, match.setup, "normal", wire(match.state));
            others.push({ match: copy, reader: new InputReader(wire(writer.held())) });
          }
        },
      });
      expect(result).not.toBeNull();
      expect(others.length).toBeGreaterThan(0);
      for (const { match } of others) expect(match.result).toEqual(result);
    });

    it("works when seats have gaps", () => {
      const seats = [1, 4, 6, 7, 2, 0, 3, 5].slice(0, Math.max(min, Math.min(3, max))).sort();
      const { result } = playMatch(game, {
        setup: { seed: 3, length: "quick", seats: seats.map((id) => ({ id, name: `P${id}`, bot: true })) },
      });
      expect(result?.map((r) => r.seat).sort()).toEqual(seats);
    });

    it("survives nonsense from every phone", () => {
      for (let seed = 1; seed <= (thorough ? 20 : 3); seed++) {
        const rng = createRng(seed);
        const last: Input[] = Array.from({ length: 8 }, () => NO_INPUT);
        const { result } = playMatch(game, {
          setup: people(max, seed),
          human: (match, seat) =>
            (last[seat] = monkeyInput(match.game.controls(match.state, seat, "en"), rng, last[seat] as Input)),
          eachStep: (match) => {
            if (match.steps % 30 === 0) expect(findBadNumber(match.state)).toBeNull();
          },
        });
        expect(result, `seed ${seed} never ended`).not.toBeNull();
      }
    });

    it("ends when nobody touches a phone", () => {
      expect(playMatch(game, { setup: people(Math.max(min, 2), 1) }).result).not.toBeNull();
    });

    it("lets a bot take over from a player and hand back again", () => {
      const flip = (match: Match<unknown>) => {
        if (match.steps % 400 === 200) match.botSeats.add(0);
        if (match.steps % 400 === 0) match.botSeats.delete(0);
      };
      expect(playMatch(game, { setup: people(Math.max(min, 2), 2), eachStep: flip }).result).not.toBeNull();
    });

    it("shows usable controls to every seat at every moment, in every language", () => {
      const seen = new Set<string>();
      const missed = new Set<string>();
      const others = game.texts.languages.filter((lang) => lang !== "en");
      const same = new Set(others.flatMap((lang) => sameTexts(game.texts.in("en"), game.texts.in(lang))));
      // Such as pizza. A game may join two of these words.
      for (const doodle of DOODLES)
        if (others.some((lang) => wordIn(doodle, lang) === doodle.word)) same.add(doodle.word);
      const repeated = (words: string) => same.has(words) || words.split(" + ").every((word) => same.has(word));
      playMatch(game, {
        setup: setup(max, 9),
        eachStep: (match) => {
          if (match.steps % 15 !== 0) return;
          for (const { id } of match.setup.seats) {
            const layout = game.controls(match.state, id, "en");
            const text = JSON.stringify(layout);
            if (seen.has(text)) continue;
            seen.add(text);
            checkLayout(layout);
            for (const lang of others) {
              const translated = game.controls(match.state, id, lang);
              checkLayout(translated);
              expect(translated, "a language changes words only").toMatchObject({
                kind: layout.kind,
                ...("id" in layout ? { id: layout.id } : {}),
              });
              // Players' own words are the same in every language. So is a word that a translation repeats on purpose.
              const known = JSON.stringify(match.state);
              const own = (words: string) => known.includes(JSON.stringify(words).slice(1, -1));
              for (const words of sameTexts(layout, translated))
                if (/\p{L}{3}/u.test(words) && !repeated(words) && !own(words)) missed.add(words);
            }
          }
        },
      });
      expect(seen.size).toBeGreaterThan(0);
      expect([...missed], "texts outside the text folder").toEqual([]);
    });

    it.runIf(game.audience)("lets an audience take part that comes and goes", () => {
      const rng = createRng(11);
      const last: Input[] = [];
      const { result } = playMatch(game, {
        setup: setup(game.fillTo, 12, "full"),
        audience: [game.fillTo, 8, 31],
        human: (match, seat) =>
          (last[seat] = monkeyInput(match.game.controls(match.state, seat, "en"), rng, last[seat] ?? NO_INPUT)),
        eachStep: (match) => {
          if (match.steps % 700 === 350) match.audience.delete(8);
          if (match.steps % 700 === 0) match.audience.add(8);
          if (match.steps % 15 !== 0) return;
          expect(findBadNumber(match.state)).toBeNull();
          for (const lang of game.texts.languages) checkLayout(game.controls(match.state, 8, lang));
        },
      });
      expect(result?.map((r) => r.seat).sort()).toEqual(setup(game.fillTo).seats.map((s) => s.id));
    });

    it("does not change the match while bots think or phones are drawn", () => {
      playMatch(game, {
        setup: setup(game.fillTo, 4),
        eachStep: (match) => {
          if (match.steps % 200 !== 0) return;
          const before = JSON.stringify(match.state);
          const rng = createRng(1);
          for (const { id } of match.setup.seats) {
            game.controls(match.state, id, "en");
            game.bot(match.state, id, "hard", rng);
          }
          game.result(match.state);
          expect(JSON.stringify(match.state)).toBe(before);
        },
      });
    });

    it("is fast enough for a TV", () => {
      const start = performance.now();
      const { seconds } = playMatch(game, { setup: setup(max, 6) });
      const perStep = (performance.now() - start) / (seconds * 60);
      // A TV is perhaps ten times slower than this computer, and a frame has 16 ms for everything.
      expect(perStep, "milliseconds per simulation step").toBeLessThan(0.4);
    });

    it.runIf(game.outcome)("is neither hopeless nor automatic for a team of bots", () => {
      const matches = thorough ? 500 : 100;
      let won = 0;
      for (let seed = 1; seed <= matches; seed++)
        if (playMatch(game, { setup: setup(game.fillTo, seed) }).outcome?.won) won++;
      expect(won / matches, "share of matches won").toBeGreaterThanOrEqual(0.2);
      expect(won / matches, "share of matches won").toBeLessThanOrEqual(0.95);
    });

    it.skipIf(game.outcome)("gives every seat the same chance", () => {
      const seats = game.fillTo;
      if (seats < 2) return;
      const { wins, allowed } = measureFairness(game, seats, thorough ? 2000 : 300);
      for (const [seat, share] of wins.entries()) {
        expect(share, `seat ${seat} wins ${Math.round(share * 100)}% of matches`).toBeGreaterThanOrEqual(allowed[0]);
        expect(share, `seat ${seat} wins ${Math.round(share * 100)}% of matches`).toBeLessThanOrEqual(allowed[1]);
      }
    });
  });
}

/** Every text that is equal in both, wherever it is. */
function sameTexts(a: unknown, b: unknown, key = ""): string[] {
  if (["kind", "id", "key", "stick", "look", "color", "colors", "paper", "ink", "under", "icon", "mark"].includes(key))
    return [];
  if (typeof a === "string") return a === b ? [a] : [];
  if (typeof a !== "object" || a === null || typeof b !== "object" || b === null) return [];
  return Object.entries(a).flatMap(([k, v]) => sameTexts(v, (b as Record<string, unknown>)[k], k));
}

function people(count: number, seed: number) {
  const all = setup(count, seed);
  return { ...all, seats: all.seats.map((s) => ({ ...s, bot: false })) };
}

function checkLayout(layout: Layout): void {
  switch (layout.kind) {
    case "wait":
      expect(layout.title).not.toBe("");
      return;
    case "pad":
      expect(layout.stick !== "none" || layout.a !== undefined || layout.b !== undefined).toBe(true);
      for (const label of [layout.a, layout.b]) if (label !== undefined) expect(label.length).toBeLessThanOrEqual(10);
      return;
    case "choices":
      expect(layout.options.length).toBeGreaterThan(0);
      expect(layout.id).not.toBe("");
      for (const option of layout.options)
        expect((typeof option === "string" ? option : option.text).trim()).not.toBe("");
      return;
    case "slider":
      expect(layout.id).not.toBe("");
      expect(layout.title).not.toBe("");
      expect(layout.value).toBeGreaterThanOrEqual(0);
      expect(layout.value).toBeLessThanOrEqual(100);
      return;
    case "hand":
      expect(layout.id).not.toBe("");
      expect(layout.cards.length > 0 || layout.button !== undefined, "an empty hand needs a button").toBe(true);
      expect(new Set(layout.cards.map((c) => c.key)).size, "every card needs its own key").toBe(layout.cards.length);
      return;
    case "board": {
      expect(layout.id).not.toBe("");
      expect(layout.cells.length).toBeGreaterThan(0);
      const keys = [...layout.cells, ...(layout.tabs ?? [])].map((c) => c.key);
      expect(new Set(keys).size, "every cell and tab needs its own key").toBe(keys.length);
      const columns = Math.max(...layout.cells.map((c) => c.x)) - Math.min(...layout.cells.map((c) => c.x)) + 1;
      expect(columns, "hexagons get too small to tap").toBeLessThanOrEqual(7);
      return;
    }
    default:
      expect(layout.id).not.toBe("");
      expect(layout.title).not.toBe("");
  }
}
