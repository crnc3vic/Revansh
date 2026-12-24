import { type BoardCell, type ChoicesLayout, colorName, type Lang, type Layout } from "@gamerr/kit";
import { ICONS } from "./icons.ts";
import { canReach, gnomeAt } from "./sim/fight.ts";
import { distance, grid, place } from "./sim/grid.ts";
import { askId, type Gnome, gnomesOf, goalOf, type Player, playerOf, rivalsOf, type State } from "./sim/index.ts";
import { KINDS, type Kind, RULES } from "./sim/rules.ts";
import { type Text, texts } from "./text/index.ts";

const COLORS = { lawn: "#5d8a3c", hedge: "#24502d", pond: "#4aa3c7", stone: "#8d8a80", bed: "#8a4f2f" };
/** The phone shows the hexes this close to the chosen gnome, so that they stay big. */
const AROUND = 3;

export function controls(state: Readonly<State>, me: Player, lang: Lang): Layout {
  const text = texts.in(lang);
  const id = askId(state);
  const names = (seat: number) => nameOf(state, seat, lang);
  const secret = secretLine(me, names, text);
  switch (state.phase) {
    case "intro":
      return { kind: "wait", title: text.starting, text: text.startingText };
    case "vote":
      return choice(text.voteTitle, text.voteOptions);
    case "bench":
      return choice(
        text.benchTitle,
        KINDS.map((k) => ({ text: text.kinds[k], detail: text.does[k] })),
      );
    case "guess":
      return choice(
        text.guessTitle,
        rivalsOf(state, me.seat).map((s) => ({ text: names(s), seat: s })),
      );
    case "plan":
      return board(state, me, secret, text);
    default:
      return { kind: "wait", title: text.look, text: [text.score(me.score), secret].filter(Boolean).join(". ") };
  }

  function choice(title: string, options: ChoicesLayout["options"]): Layout {
    return { kind: "choices", id, title, options, ...(me.answer >= 0 ? { picked: me.answer } : {}) };
  }
}

/** Two players can have the same name. */
export function nameOf(state: Readonly<State>, seat: number, lang: Lang): string {
  const name = playerOf(state, seat)?.name ?? "";
  return state.players.filter((p) => p.name === name).length > 1 ? `${name} (${colorName(seat, lang)})` : name;
}

function secretLine(me: Player, names: (seat: number) => string, text: Text): string {
  if (!me.secret) return "";
  const name = names(me.secret.mark);
  return me.secret.kind === "grudge"
    ? text.grudge(name, Math.min(me.secret.count, RULES.grudge), RULES.grudge)
    : text.admirer(name);
}

function board(state: Readonly<State>, me: Player, secret: string, text: Text): Layout {
  const own = gnomesOf(state, me.seat);
  const gnome = own[me.slot] as Gnome;
  const open = own.some((g) => me.orders[g.slot] === -1);
  const kindOf = (g: Gnome): Kind =>
    g.at < 0 && (me.orders[g.slot] as number) >= 0 ? (KINDS[me.orders[g.slot] as number] as Kind) : g.kind;
  const title = me.ready
    ? text.waiting
    : !open
      ? text.allSet
      : gnome.at < 0
        ? text.comeBackAs
        : gnome.kind === "frog"
          ? text.leapTo(text.kinds.frog)
          : text.walkTo(text.kinds[gnome.kind]);
  return {
    kind: "board",
    id: askId(state),
    title,
    ...(secret ? { note: secret } : {}),
    tabs: own.map((g) => ({
      key: `g${g.slot}`,
      icon: ICONS[kindOf(g)],
      text: text.kinds[kindOf(g)],
      ...(g.slot === me.slot
        ? { mark: "on" as const }
        : (me.orders[g.slot] as number) >= 0
          ? { mark: "goal" as const }
          : {}),
    })),
    cells: gnome.at < 0 ? kinds(me, gnome, text) : around(state, me, own, gnome),
    button: me.ready ? text.change : text.ready,
  };
}

/** A gnome that comes back may be another one. */
function kinds(me: Player, gnome: Gnome, text: Text): BoardCell[] {
  return KINDS.map((kind, i) => ({
    key: `${gnome.slot}:${i}`,
    x: (i % 2) + (i > 1 ? 0.5 : 0),
    y: i > 1 ? 0.866 : 0,
    icon: ICONS[kind],
    text: text.kinds[kind],
    seat: me.seat,
    mark: me.orders[gnome.slot] === i ? "goal" : "can",
  }));
}

function around(state: Readonly<State>, me: Player, own: readonly Gnome[], gnome: Gnome): BoardCell[] {
  const { radius, ground, beds } = state.garden;
  const g = grid(radius);
  const cells: BoardCell[] = [];
  for (let c = 0; c < g.cells.length; c++) {
    if (distance(g, c, gnome.at) > AROUND) continue;
    const mine = own.find((o) => o.at >= 0 && goalOf(me, o) === c);
    const there = mine ?? gnomeAt(state, c);
    const bed = beds.find((b) => b.cell === c);
    // My gnomes are shown where they will be, rivals where they are.
    const shown = there && (there.seat !== me.seat || there === mine) ? there : undefined;
    cells.push({
      key: `${gnome.slot}:${c}`,
      ...place(g, c),
      color: bed ? COLORS.bed : COLORS[ground[c] as keyof typeof COLORS],
      ...(shown ? { seat: shown.seat, icon: ICONS[shown.kind] } : bed ? { icon: ICONS.flower } : {}),
      ...(mine === gnome
        ? { mark: (me.orders[gnome.slot] as number) >= 0 ? ("goal" as const) : ("on" as const) }
        : !mine && canReach(state, gnome, c)
          ? { mark: "can" as const }
          : {}),
    });
  }
  return cells;
}
