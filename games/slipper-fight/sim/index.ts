import {
  createRng,
  type Emit,
  giveAwards,
  type Input,
  type MatchSetup,
  mix,
  NO_INPUT,
  type Result,
  randInt,
  rank,
  STEP,
  shuffle,
} from "@gamerr/kit";
import { act, age, fly, land, separate, touch } from "./fight.ts";
import { ISLANDS, type Spot } from "./islands.ts";
import { JARS, type JarKind, MODES, type Mode, type Power, RULES, TEAM_IDS, target } from "./rules.ts";
import {
  find,
  type Hit,
  holds,
  inTeams,
  isFloor,
  islandOf,
  leader,
  lineShare,
  lineSize,
  nearestFloor,
  type Out,
  type Player,
  pushOut,
  type State,
  type Stats,
} from "./state.ts";

export * from "./state.ts";

const NO_STATS: Stats = {
  wins: 0,
  hits: 0,
  slaps: 0,
  back: 0,
  pushes: 0,
  blasts: 0,
  throws: 0,
  dashes: 0,
  jars: 0,
  swims: 0,
  own: 0,
  first: 0,
  walked: 0,
  hid: 0,
};

export function create(setup: MatchSetup): State {
  const rng = createRng(setup.seed);
  const people = setup.seats.some((s) => !s.bot);
  const quick = setup.length === "quick";
  const sides = shuffle(
    rng,
    setup.seats.map((_, i) => i % 2),
  );
  return {
    rng,
    salt: randInt(rng, 2 ** 30),
    quick,
    phase: "vote",
    clock: RULES.voteTime,
    time: 0,
    total: 0,
    round: -1,
    order: shuffle(
      rng,
      ISLANDS.map((_, i) => i),
    ),
    mode: "last",
    help: false,
    votes: setup.seats.filter((s) => !s.bot || !people).map(({ id, bot }) => ({ seat: id, bot, value: -1 })),
    modes: MODES.filter((m) => m !== "teams" || setup.seats.length >= 4),
    players: setup.seats.map(({ id }, i) => ({
      seat: id,
      team: sides[i] as number,
      status: "up",
      timer: 0,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      dir: 0,
      tap: 0,
      dashTap: 0,
      dash: 0,
      dashRest: 0,
      slap: 0,
      slapRest: 0,
      over: 0,
      outFor: 0,
      safe: 0,
      pushed: 0,
      pushBy: -1,
      pushFor: 0,
      dizzy: 0,
      still: 0,
      twinRest: 0,
      powers: [],
      tray: false,
      hidden: false,
      guise: 0,
      score: 0,
      gold: 0,
      stats: { ...NO_STATS },
    })),
    teams: [0, 0],
    slippers: [],
    patches: [],
    twins: [],
    jars: [],
    props: [],
    gold: null,
    hunters: [],
    nextJar: 0,
    bag: [],
    line: 1,
    squeeze: 0,
    finalists: null,
    last: -1,
    champion: -1,
    anyOut: false,
    freeze: 0,
    held: Array.from({ length: 8 }, () => false),
    nextId: 1,
  };
}

/** Skips the vote. Tests use it to look at one mode. */
export function begin(state: State, mode: Mode, help: boolean): void {
  state.mode = mode;
  state.help = help;
  state.votes = [];
  nextRound(state);
}

export const goal = (state: Readonly<State>): number => target(state.mode, state.players.length, state.quick);

/** Rounds of hide and seek, so that everyone hunts equally often. */
export function hideRounds(players: number, quick: boolean): number {
  const hunters = players < 5 ? 1 : 2;
  const turn = players % hunters === 0 ? players / hunters : players;
  let rounds = turn;
  while (!quick && rounds < 5) rounds += turn;
  return rounds;
}

/** Modes in which a player who is out comes back in the same round. */
const comesBack = (state: Readonly<State>, p: Readonly<Player>): boolean =>
  !state.finalists && (state.mode === "gold" || (state.mode === "hide" && state.hunters.includes(p.seat)));

const plays = (state: Readonly<State>, seat: number): boolean => !state.finalists || state.finalists.includes(seat);

const hides = (state: Readonly<State>): boolean => state.mode === "hide" && !state.finalists;
const isGold = (state: Readonly<State>): boolean => state.mode === "gold" && !state.finalists;

/** Start places that are far from each other. */
function startSpots(state: State, count: number): Spot[] {
  const size = lineSize(state, 1);
  const free = shuffle(
    state.rng,
    islandOf(state).floor.filter((s) => lineShare(size, s.x, s.y) < 0.86),
  );
  const chosen: Spot[] = [free[0] as Spot];
  while (chosen.length < count) {
    let best = free[0] as Spot;
    let most = -1;
    for (const s of free) {
      const near = Math.min(...chosen.map((c) => Math.hypot(c.x - s.x, c.y - s.y)));
      if (near <= most) continue;
      most = near;
      best = s;
    }
    chosen.push(best);
  }
  return shuffle(state.rng, chosen);
}

function nextRound(state: State): void {
  state.round++;
  state.phase = "ready";
  state.clock = RULES.readyTime;
  state.time = 0;
  state.last = -1;
  state.line = 1;
  state.squeeze = 0;
  state.anyOut = false;
  state.slippers = [];
  state.patches = [];
  state.twins = [];
  state.jars = [];
  state.props = [];
  state.gold = isGold(state) ? { ...nearestFloor(state, 0, 0), seat: -1 } : null;
  state.nextJar = RULES.firstJar;
  state.hunters = [];
  if (hides(state)) {
    const n = state.players.length;
    const count = n < 5 ? 1 : 2;
    // Dealt out by lot once, and then in turn.
    const row = [...state.players].sort((a, b) => mix(state.salt, a.seat) - mix(state.salt, b.seat));
    for (let i = 0; i < count; i++) state.hunters.push((row[(state.round * count + i) % n] as Player).seat);
  }
  const spots = startSpots(state, state.players.length + (hides(state) ? RULES.plainProps : 0));
  const most = Math.max(...state.players.map((p) => p.score));
  const sizes = [0, 1].map((t) => state.players.filter((p) => p.team === t).length);
  const small = sizes[0] === sizes[1] ? -1 : (sizes[0] as number) < (sizes[1] as number) ? 0 : 1;
  state.players.forEach((p, i) => {
    place(p, spots[i] as Spot);
    p.status = plays(state, p.seat) ? "up" : "out";
    if (inTeams(state)) {
      if (p.team === small && p === firstOf(state, small)) p.tray = true;
      else if (
        state.help &&
        (state.teams[p.team === 0 ? 1 : 0] as number) - (state.teams[p.team] as number) >= RULES.behind
      )
        p.tray = true;
    } else if (state.help && !state.finalists && !hides(state) && most - p.score >= behind(state)) p.tray = true;
    if (!hides(state)) return;
    p.hidden = !state.hunters.includes(p.seat);
    p.guise = randInt(state.rng, 3);
    if (!p.hidden) place(p, nearestFloor(state, state.hunters[0] === p.seat ? -1 : 1, 0));
  });
  if (!hides(state)) return;
  for (const s of spots.slice(state.players.length))
    state.props.push({ id: state.nextId++, x: s.x, y: s.y, vx: 0, vy: 0, guise: randInt(state.rng, 3) });
}

/** The smaller team has one tray in each round. It goes from hand to hand. */
function firstOf(state: Readonly<State>, team: number): Player {
  const all = state.players.filter((p) => p.team === team);
  return all[state.round % all.length] as Player;
}

/** A second with the golden slipper is a small thing, so it takes more of them to be behind. */
const behind = (state: Readonly<State>): number =>
  state.mode === "gold" ? 10 : state.mode === "hits" ? RULES.behind + 1 : RULES.behind;

function place(p: Player, at: Spot): void {
  p.x = at.x;
  p.y = at.y;
  p.vx = p.vy = p.tap = p.dashTap = p.dash = p.dashRest = p.slap = p.slapRest = 0;
  p.over = p.outFor = p.safe = p.pushed = p.pushFor = p.dizzy = p.still = p.twinRest = p.timer = 0;
  p.pushBy = -1;
  p.hidden = false;
  p.dir = Math.atan2(-at.y, -at.x);
}

export function step(state: State, inputs: readonly Input[], emit: Emit): void {
  for (const p of state.players) {
    const { pressedA, pressedB } = inputs[p.seat] ?? NO_INPUT;
    // A press during the short stop at the end of a round is worth nothing, but must not confuse the next one.
    p.tap = pressedA ? RULES.buffer : Math.max(0, p.tap - STEP);
    p.dashTap = pressedB ? RULES.buffer : Math.max(0, p.dashTap - STEP);
  }
  if (state.phase === "end") return;
  if (state.phase === "vote" || state.phase === "help") {
    vote(state, inputs, emit);
    return;
  }
  state.total += STEP;
  if (state.freeze > 0) {
    state.freeze = Math.max(0, state.freeze - STEP);
    return;
  }
  state.clock = Math.max(0, state.clock - STEP);
  const out: Out = { emit, hits: [] };
  for (const p of state.players) act(state, p, inputs[p.seat] ?? NO_INPUT, out);
  separate(state, out);
  if (state.phase === "ready") {
    if (state.clock > 0) return;
    state.phase = hides(state) ? "shuffle" : "fight";
    state.clock = hides(state) ? RULES.shuffleTime : isGold(state) ? RULES.goldRound : 0;
    emit({ type: hides(state) ? "shuffle" : "go" });
    return;
  }
  if (hides(state)) wander(state);
  if (state.phase === "shuffle") {
    keepDry(state);
    if (state.clock > 0) return;
    state.phase = "fight";
    state.clock = RULES.huntTime;
    emit({ type: "go" });
    return;
  }
  fly(state, out);
  age(state);
  if (state.phase === "won") {
    keepDry(state);
    if (state.clock === 0) afterRound(state, emit);
    return;
  }

  state.time += STEP;
  touch(state, out);
  ground(state, out);
  moveLine(state, emit);
  resolve(state, out);
  if (hides(state)) keepDry(state);
  else {
    jars(state, emit);
    golden(state, emit);
  }
  comeBack(state, emit);
  finish(state, emit);
}

function vote(state: State, inputs: readonly Input[], emit: Emit): void {
  state.clock = Math.max(0, state.clock - STEP);
  const count = state.phase === "vote" ? state.modes.length : 2;
  for (const v of state.votes)
    for (const a of inputs[v.seat]?.actions ?? []) {
      if (a.type !== "choice" || a.id !== state.phase || v.value >= 0 || a.value >= count) continue;
      v.value = a.value;
      emit({ type: "vote", seat: v.seat });
    }
  // A phone that went away is played by a bot, which votes too. So nobody holds up the others.
  if (state.clock > 0 && state.votes.some((v) => v.value < 0)) return;
  let best = 0;
  let most = 0;
  for (let i = 0; i < count; i++) {
    const n = state.votes.filter((v) => v.value === i).length;
    if (n <= most) continue;
    most = n;
    best = i;
  }
  if (state.phase === "vote") {
    state.mode = state.modes[best] as Mode;
    emit({ type: "mode", text: state.mode });
    if (!state.quick && state.mode !== "hide") {
      state.phase = "help";
      state.clock = RULES.helpTime;
      for (const v of state.votes) v.value = -1;
      return;
    }
  } else state.help = best === 1;
  nextRound(state);
  emit({ type: "round" });
}

/** Plain things in hide and seek move much like the ones with a player inside. */
function wander(state: State): void {
  const island = islandOf(state);
  const busy = state.phase === "shuffle";
  const now = state.phase === "shuffle" ? RULES.shuffleTime - state.clock : 100 + state.time;
  for (const o of state.props) {
    const beat = Math.floor(now / 0.8 + mix(o.id, 1));
    const goes = mix(state.salt, o.id, beat) < (busy ? 0.75 : 0.07);
    const a = mix(state.salt, o.id, beat, 2) * Math.PI * 2;
    const grip = 0.35;
    o.vx += ((goes ? Math.cos(a) * RULES.propWalk : 0) - o.vx) * grip;
    o.vy += ((goes ? Math.sin(a) * RULES.propWalk : 0) - o.vy) * grip;
    const at = { x: o.x + o.vx * STEP, y: o.y + o.vy * STEP };
    pushOut(island, at, RULES.body);
    if (!isFloor(island, at.x, at.y)) o.vx = o.vy = 0;
    else Object.assign(o, { x: at.x, y: at.y });
  }
}

/** Pots do not walk into the sea, and nobody drowns while the others cheer. */
function keepDry(state: State): void {
  const free = state.phase !== "fight";
  for (const p of state.players) {
    if (p.status !== "up" || (!free && !p.hidden) || p.dash > 0 || holds(state, p.x, p.y)) continue;
    p.x -= p.vx * STEP;
    p.y -= p.vy * STEP;
    p.vx = p.vy = 0;
    if (holds(state, p.x, p.y)) continue;
    const back = nearestFloor(state, p.x, p.y);
    const d = Math.hypot(back.x - p.x, back.y - p.y) || 1;
    const go = Math.min(d, 0.3);
    p.x += ((back.x - p.x) / d) * go;
    p.y += ((back.y - p.y) / d) * go;
  }
}

function ground(state: State, out: Out): void {
  const island = islandOf(state);
  const size = lineSize(state);
  for (const p of state.players) {
    if (p.status !== "up" || p.hidden) continue;
    if (p.dash > 0 || holds(state, p.x, p.y)) p.over = 0;
    else p.over += STEP;
    if (p.over >= RULES.grace) {
      const how = island.theme === "cliff" ? "edge" : "water";
      out.hits.push({ victim: p, by: p.pushBy, how, dx: 0, dy: 0, distance: 0 });
      continue;
    }
    if (hides(state)) continue;
    const share = lineShare(size, p.x, p.y);
    p.outFor = share > 1 ? p.outFor + STEP : Math.max(0, p.outFor - STEP * 2);
    if (p.outFor < RULES.outsideTime) continue;
    out.hits.push({ victim: p, by: -1, how: "line", dx: 0, dy: 0, distance: 10 });
  }
  // When the line would take everyone who is left, whoever is nearest to the middle stays.
  const up = state.players.filter((p) => p.status === "up");
  const lined = out.hits.filter((h) => h.how === "line");
  if (lined.length < up.length || lined.length === 0) return;
  const middle = (h: Hit) =>
    Math.hypot(h.victim.x, h.victim.y) + h.victim.outFor + mix(state.salt, h.victim.seat, state.round) * 0.01;
  const last = lined.reduce((a, b) => (middle(b) < middle(a) ? b : a));
  if (!isGold(state)) out.hits = out.hits.filter((h) => h !== last);
}

function moveLine(state: State, emit: Emit): void {
  if (hides(state) || isGold(state)) {
    state.line = Math.max(state.line - RULES.lineSpeed * STEP, Math.min(state.line, 1 - state.squeeze));
    return;
  }
  const t = state.time;
  const due =
    t < RULES.lineStart
      ? 1
      : t < RULES.lineSmall
        ? 1 - (t - RULES.lineStart) / (RULES.lineSmall - RULES.lineStart)
        : -Math.min(1, (t - RULES.lineSmall) / (RULES.lineGone - RULES.lineSmall));
  if (t >= RULES.lineStart && t - STEP < RULES.lineStart) emit({ type: "line" });
  const want = Math.min(due, 1 - state.squeeze);
  if (want < state.line) state.line = Math.max(want, state.line - Math.max(RULES.lineSpeed, 0.4) * STEP);
}

/** Works out all blows of a step together. The nearest one to a player gets the credit. */
function resolve(state: State, out: Out): void {
  const { emit } = out;
  const lit = new Map<Player, Hit>();
  // A blast may add hits while others are worked out, so this goes on until none is left.
  while (out.hits.length > 0) {
    const hits = out.hits;
    out.hits = [];
    for (const h of hits) {
      const before = lit.get(h.victim);
      if (!before || h.distance < before.distance) lit.set(h.victim, h);
      if (!h.slipper?.boom) continue;
      const s = h.slipper;
      if (land(state, s, out)) state.slippers = state.slippers.filter((o) => o !== s);
      else s.fuse = STEP;
    }
  }
  for (const h of lit.values()) {
    const p = h.victim;
    const wet = h.how === "water" || h.how === "edge" || h.how === "line";
    if (p.tray && !wet) {
      p.tray = false;
      p.safe = RULES.traySafe;
      p.vx = h.dx * 14;
      p.vy = h.dy * 14;
      p.pushed = 0.18;
      p.pushBy = h.by;
      p.pushFor = RULES.pushCredit;
      if (h.slipper && h.slipper.state !== "floor" && land(state, h.slipper, out))
        state.slippers = state.slippers.filter((s) => s !== h.slipper);
      emit({ type: "tray", seat: p.seat, x: p.x, y: p.y, buzz: [p.seat] });
      continue;
    }
    knock(state, p, h, emit);
  }
}

function knock(state: State, p: Player, h: Hit, emit: Emit): void {
  const found = p.hidden;
  p.status = "out";
  p.hidden = false;
  p.timer = comesBack(state, p) ? RULES.goldBack : 0;
  p.dash = p.slap = p.dizzy = 0;
  if (h.how === "water" || h.how === "edge") p.stats.swims++;
  if (!state.anyOut) p.stats.first++;
  state.anyOut = true;
  state.slippers = state.slippers.filter((s) => s.seat !== p.seat || s.state !== "floor" || s.fuse > 0);
  if (state.gold?.seat === p.seat) {
    const at = nearestFloor(state, p.x, p.y);
    state.gold = { ...at, seat: -1 };
    emit({ type: "goldDrop", seat: p.seat, x: at.x, y: at.y });
  }
  const by = h.by >= 0 ? find(state, h.by) : null;
  let points = 0;
  if (by) {
    by.stats.hits++;
    if (h.how === "back") by.stats.back++;
    if (h.how === "blast") by.stats.blasts++;
    if (state.mode === "hits" && !state.finalists) points = 1;
    if (hides(state) && state.hunters.includes(by.seat)) points = RULES.foundPoints;
    by.score += points;
  } else {
    p.stats.own++;
    if (state.mode === "hits" && !state.finalists && p.score > 0) {
      p.score--;
      emit({ type: "points", seat: p.seat, x: p.x, y: p.y, text: "−1" });
    }
  }
  emit({
    type: "out",
    seat: p.seat,
    x: p.x,
    y: p.y,
    z: Math.atan2(h.dy, h.dx),
    text: h.how,
    power: found ? 0.5 : 1,
    buzz: by ? [p.seat, by.seat] : [p.seat],
  });
  if (by) emit({ type: "points", seat: by.seat, x: p.x, y: p.y, ...(points > 0 ? { text: `+${points}` } : {}) });
}

/** Jars land where nobody is close, and go to whoever is nearest. */
function jars(state: State, emit: Emit): void {
  state.nextJar -= STEP;
  const most = state.players.length >= 6 ? 3 : 2;
  if (state.nextJar <= 0 && !state.finalists) {
    state.nextJar = RULES.nextJar;
    if (state.jars.length < most) {
      const size = lineSize(state, Math.max(0, state.line - 0.3));
      const spots = islandOf(state).floor.filter((s) => lineShare(size, s.x, s.y) < 0.95);
      const up = state.players.filter((p) => p.status === "up");
      let best: Spot | null = null;
      let far = 0;
      for (let i = 0; i < 6 && spots.length > 0; i++) {
        const s = spots[randInt(state.rng, spots.length)] as Spot;
        const near = Math.min(
          ...up.map((p) => Math.hypot(p.x - s.x, p.y - s.y)),
          ...state.jars.map((j) => Math.hypot(j.x - s.x, j.y - s.y)),
        );
        if (near <= far) continue;
        far = near;
        best = s;
      }
      if (best) {
        if (state.bag.length === 0) state.bag = shuffle(state.rng, JARS);
        const kind = state.bag.pop() as JarKind;
        state.jars.push({ id: state.nextId++, x: best.x, y: best.y, kind });
        emit({ type: "jar", x: best.x, y: best.y });
      }
    }
  }
  for (const j of state.jars) {
    let taker: Player | null = null;
    let near: number = RULES.jarReach;
    for (const p of state.players) {
      const d = Math.hypot(p.x - j.x, p.y - j.y) + mix(state.salt, p.seat, j.id) * 0.001;
      if (p.status !== "up" || d >= near) continue;
      near = d;
      taker = p;
    }
    if (!taker) continue;
    state.jars = state.jars.filter((o) => o !== j);
    open(state, taker, j.kind);
    emit({ type: "open", seat: taker.seat, x: j.x, y: j.y, text: j.kind, buzz: [taker.seat] });
  }
}

export function open(state: State, p: Player, kind: JarKind): void {
  p.stats.jars++;
  switch (kind) {
    case "tray":
      p.tray = true;
      return;
    case "line":
      state.squeeze = Math.min(1, state.squeeze + RULES.lineSqueeze);
      return;
    case "glasses":
      for (const o of state.players) if (o !== p && (!inTeams(state) || o.team !== p.team)) o.dizzy = RULES.glassesTime;
      return;
    default:
      p.powers = [...p.powers.filter((k) => k !== kind), kind as Power].slice(-RULES.powers);
  }
}

function golden(state: State, emit: Emit): void {
  const { gold } = state;
  if (!gold) return;
  if (gold.seat >= 0) {
    const p = find(state, gold.seat);
    gold.x = p.x;
    gold.y = p.y;
    const before = Math.floor(p.gold);
    p.gold += STEP;
    // The sum of many steps must not fall short of a whole second.
    p.score = Math.floor(p.gold + 1e-6);
    if (p.score > before) emit({ type: "second", seat: p.seat, x: p.x, y: p.y });
    return;
  }
  let near: number = RULES.jarReach;
  for (const p of state.players) {
    const d = Math.hypot(p.x - gold.x, p.y - gold.y) + mix(state.salt, p.seat, state.nextId) * 0.001;
    if (p.status !== "up" || d >= near) continue;
    near = d;
    gold.seat = p.seat;
  }
  if (gold.seat >= 0) emit({ type: "gold", seat: gold.seat, x: gold.x, y: gold.y, buzz: [gold.seat] });
}

function comeBack(state: State, emit: Emit): void {
  for (const p of state.players) {
    if (p.status !== "out" || p.timer === 0) continue;
    p.timer = Math.max(0, p.timer - STEP);
    if (p.timer > 0) continue;
    const size = lineSize(state);
    const others = state.players.filter((o) => o.status === "up");
    let best = nearestFloor(state, 0, 0);
    let most = -1;
    const { floor } = islandOf(state);
    for (let i = 0; i < 12; i++) {
      const s = floor[randInt(state.rng, floor.length)] as Spot;
      if (lineShare(size, s.x, s.y) > 0.9) continue;
      const near = Math.min(20, ...others.map((o) => Math.hypot(o.x - s.x, o.y - s.y)));
      if (near <= most) continue;
      most = near;
      best = s;
    }
    place(p, best);
    p.status = "up";
    p.safe = RULES.backSafe;
    emit({ type: "back", seat: p.seat, x: p.x, y: p.y });
  }
}

/** Ends the round when it is decided. */
function finish(state: State, emit: Emit): void {
  const up = state.players.filter((p) => p.status === "up");
  if (hides(state)) {
    const left = up.filter((p) => !state.hunters.includes(p.seat));
    if (left.length > 0 && state.clock > 0) return;
    for (const p of left) {
      p.score += RULES.hiddenPoints;
      p.stats.hid++;
      emit({ type: "points", seat: p.seat, x: p.x, y: p.y, text: `+${RULES.hiddenPoints}` });
      p.hidden = false;
    }
    won(state, -1, emit, left.length > 0 ? "hidden" : "found");
    return;
  }
  if (isGold(state)) {
    const best = leader(state);
    const reached = best >= 0 && find(state, best).score >= goal(state);
    if (!reached && state.clock > 0) return;
    won(state, reached ? best : -1, emit, reached ? "won" : "moves");
    return;
  }
  const sides = new Set(up.map((p) => (inTeams(state) ? p.team : p.seat)));
  if (sides.size > 1) return;
  const last = [...sides][0] ?? -1;
  for (const p of up) p.stats.wins++;
  if (last >= 0 && !state.finalists) {
    if (inTeams(state)) state.teams[last as 0 | 1]++;
    else if (state.mode === "last") {
      const p = find(state, last);
      p.score++;
      emit({ type: "points", seat: last, x: p.x, y: p.y, text: "+1" });
    }
  }
  state.freeze = RULES.freeze;
  won(state, last, emit, last < 0 ? "nobody" : "last");
}

function won(state: State, last: number, emit: Emit, text: string): void {
  state.last = last;
  state.phase = "won";
  state.clock = RULES.wonTime;
  state.patches = state.patches.filter((f) => f.kind === "ice");
  for (const s of state.slippers) s.fuse = 0;
  for (const p of state.players) p.dizzy = p.dash = 0;
  if (inTeams(state)) for (const p of state.players) p.score = state.teams[p.team] as number;
  emit({ type: "won", text, ...(inTeams(state) ? { power: last } : { seat: last }), ...middleOf(state, last) });
}

const middleOf = (state: Readonly<State>, seat: number): Spot => {
  const p = inTeams(state) ? state.players.find((o) => o.team === seat && o.status === "up") : find(state, seat);
  return p ? { x: p.x, y: p.y } : { x: 0, y: 0 };
};

function afterRound(state: State, emit: Emit): void {
  const best = leader(state);
  if (state.finalists) {
    if (state.last >= 0) {
      state.champion = state.last;
      state.phase = "end";
      return;
    }
  } else {
    const limit = state.quick ? RULES.matchSecondsQuick : RULES.matchSeconds;
    const most = inTeams(state) ? Math.max(...state.teams) : Math.max(...state.players.map((p) => p.score));
    const over = hides(state)
      ? state.round + 1 >= hideRounds(state.players.length, state.quick)
      : state.total >= limit || most >= goal(state);
    if (over && best >= 0) {
      state.champion = best;
      state.phase = "end";
      return;
    }
    // Level at the end of the time. Level at the target needs another round, but not for ever.
    if (over && (hides(state) || state.total >= limit)) {
      state.finalists = state.players.filter((p) => inTeams(state) || p.score === most).map((p) => p.seat);
    }
  }
  nextRound(state);
  emit({ type: "round" });
}

export function result(state: Readonly<State>): Result | null {
  if (state.phase !== "end") return null;
  const teams = inTeams(state);
  const by = (key: keyof Stats) => (seat: number) => find(state, seat).stats[key];
  const seats = state.players.map((p) => p.seat);
  const awards = giveAwards(
    seats,
    [
      { id: "wayHome", value: by("back") },
      { id: "cooker", value: by("blasts") },
      { id: "swimmer", value: by("swims") },
      { id: "ownWorst", value: by("own") },
      { id: "rude", value: by("pushes") },
      { id: "bestPot", value: by("hid") },
      { id: "earlyNight", value: by("first") },
      { id: "heavyHand", value: by("slaps") },
      { id: "pantry", value: by("jars") },
      { id: "sharpEye", value: by("hits") },
      { id: "hips", value: by("dashes") },
      { id: "airMail", value: by("throws") },
      { id: "steps", value: by("walked") },
      { id: "lastLight", value: by("wins") },
    ],
    "coffee",
  );
  return rank(
    state.players.map((p) => {
      const won = (teams ? p.team : p.seat) === state.champion;
      return {
        seat: p.seat,
        score: teams ? (state.teams[p.team] as number) : p.score,
        tiebreak: (won ? 1e6 : 0) + p.stats.wins * 100 + p.stats.hits * 10 - p.stats.own + rankLot(state, p),
        award: awards.get(p.seat) as string,
        ...(teams ? { team: { id: TEAM_IDS[p.team] as string, won } } : {}),
      };
    }),
  );
}

/** Places below the first may be level in everything. Then the lot decides, not the seat. */
const rankLot = (state: Readonly<State>, p: Player): number => mix(state.salt, p.seat, 77) * 0.5;
