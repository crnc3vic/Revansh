import { clamp, type Input, input, mix, type Skill } from "@gamerr/kit";
import { COLUMN, type Player, pieceOf, type State } from "./sim/index.ts";
import type { Piece } from "./sim/pieces.ts";

export const SKILL = {
  /** `miss`: error of the aim in units. `think`: seconds before the hook moves. `care`: weight of a safe place. `watch`: patience. */
  easy: { miss: 1.5, think: 1.1, care: 0.7, watch: 0.4, pace: 0.55 },
  normal: { miss: 1.2, think: 0.9, care: 0.7, watch: 0.4, pace: 0.62 },
  hard: { miss: 0.7, think: 0.57, care: 0.7, watch: 0.4, pace: 0.77 },
};

/** Plays one hook. It sees the outline of the tower, as everybody does on the TV. */
export function bot(state: Readonly<State>, me: Readonly<Player>, skill: Skill): Input {
  if (me.wait > 0 || state.phase === "payout" || state.phase === "settle") return input({});
  const s = SKILL[skill];
  // One mood for each piece in hand: the bot keeps its plan and its mistake.
  const mood = (salt: number) => mix(state.rng.s, me.seat, me.taken, salt);
  if (me.held < s.think * (0.6 + mood(1) * 0.8)) return input({});
  const spot = choose(state, me, s.care, mood);
  const error = (mood(2) + mood(3) + mood(4) - 1.5) * 1.6 * s.miss;
  const turned = me.turn % 4;
  const x = spot.x + error;
  const away = x - me.x - me.vx * 0.07;
  const near = Math.abs(away) < 0.12 && Math.abs(me.vx) < 1.5;
  // Something falls right here, or the tower still swings: wait and see where it ends, but not for ever.
  const busy = state.blocks.some(
    (b) =>
      Math.abs(b.x - me.x) < 2.6 &&
      (b.where === "air" || (b.where === "tower" && Math.abs(b.vx) > 0.5 + (1 - s.watch))),
  );
  const patient = busy && me.held < 5 * s.watch;
  // Two taps are never closer together than a thumb can manage.
  const tap = state.steps % 10 === (me.seat * 3) % 10;
  if (turned !== spot.turn) return input({ x: clamp(away * 1.5, -1, 1) * s.pace, pressedA: tap });
  return input({ x: clamp(away * 1.5, -1, 1) * s.pace, pressedB: near && !patient && tap && state.phase === "play" });
}

function choose(state: Readonly<State>, me: Readonly<Player>, care: number, mood: (salt: number) => number) {
  const piece = pieceOf(state, me);
  const { skyline, edge } = state;
  let best = { x: 0, turn: 0 };
  let most = Number.NEGATIVE_INFINITY;
  for (let turn = 0; turn < piece.turns; turn++) {
    const { left, right, low } = extent(piece, turn);
    const from = Math.ceil((left + 0.5) / COLUMN);
    const slim = Math.max(0, low * 2 - left - right);
    for (let c = from; c < skyline.length - from; c++) {
      const x = (c + 0.5) * COLUMN - edge;
      const first = Math.max(0, Math.round((x - left + edge) / COLUMN));
      const end = Math.min(skyline.length - 1, Math.round((x + right + edge) / COLUMN) - 1);
      let top = -5;
      for (let i = first; i <= end; i++) top = Math.max(top, skyline[i] as number);
      if (top < -1) continue;
      let a = -1;
      let b = -1;
      for (let i = first; i <= end; i++) {
        if ((skyline[i] as number) < top - 0.2) continue;
        if (a < 0) a = i;
        b = i;
      }
      // How far the middle is inside the part that carries it.
      const safe = Math.min(x - (a * COLUMN - edge), (b + 1) * COLUMN - edge - x);
      // A thin tower does not survive the next train, so a careful player fills up its sides first.
      let around = 0;
      for (let i = first - 4; i <= end + 4; i++) around += Math.max(0, skyline[i] ?? 0);
      const lonely = top - around / (end - first + 9);
      const value =
        top +
        low -
        (lonely * 0.9 + slim * 0.6) * care -
        (safe < 0.15 ? 9 : 0) +
        Math.min(safe, 1.2) * 2.2 * care -
        Math.abs(x) * 0.12 * care +
        mood(20 + turn * 97 + c) * 1.6;
      if (value > most) {
        most = value;
        best = { x, turn };
      }
    }
  }
  return best;
}

/** Room that a turned piece takes to the left, to the right and below its middle. */
function extent(piece: Piece, turn: number) {
  let left = 0;
  let right = 0;
  let low = 0;
  for (const [x, y] of piece.corners) {
    const [tx, ty] = turn === 0 ? [x, y] : turn === 1 ? [-y, x] : turn === 2 ? [-x, -y] : [y, -x];
    left = Math.max(left, -tx);
    right = Math.max(right, tx);
    low = Math.max(low, -ty);
  }
  return { left, right, low };
}
