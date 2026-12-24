import { type GameEvent, seatLook, shapePoints, type View, type ViewContext } from "@gamerr/kit";
import { Stage } from "@gamerr/kit/stage";
import {
  CircleGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  OrthographicCamera,
  PlaneGeometry,
  Scene,
  Shape,
  ShapeGeometry,
} from "three";
import { RULES, type State } from "./sim.ts";

/** A plain grey-box picture. Good enough to find out whether a game is fun. */
export function createView(ctx: ViewContext): View<State> {
  const stage = new Stage(ctx.root, ctx.quality);
  const scene = new Scene();
  scene.background = new Color("#22343c");
  const camera = new OrthographicCamera(-19.5, 19.5, 11, -11, 0, 10);
  camera.position.z = 5;

  const floor = new Mesh(
    new PlaneGeometry(RULES.width + 2, RULES.height + 2),
    new MeshBasicMaterial({ color: "#36535c" }),
  );
  floor.position.z = -1;
  scene.add(floor);

  const players = new Map(
    ctx.seats.map(({ id }) => {
      const { color, shape } = seatLook(id);
      const outline = new Shape();
      shapePoints(shape).forEach(([x, y], i) => {
        if (i === 0) outline.moveTo(x, y);
        else outline.lineTo(x, y);
      });
      const mesh = new Mesh(new ShapeGeometry(outline), new MeshBasicMaterial({ color }));
      scene.add(mesh);
      return [id, mesh];
    }),
  );
  const coinShape = new CircleGeometry(0.45, 24);
  const coinPaint = new MeshBasicMaterial({ color: "#ffdf7a" });
  const coins = Array.from({ length: RULES.coins }, () => {
    const mesh = new Mesh(coinShape, coinPaint);
    scene.add(mesh);
    return mesh;
  });

  const hear = (event: GameEvent) => {
    if (event.type === "coin") ctx.audio.tone({ freq: 880 + Math.random() * 120, to: 1300, time: 0.12, gain: 0.2 });
    if (event.type === "dash") ctx.audio.noise({ time: 0.14, from: 700, to: 1800, gain: 0.15 });
  };

  return {
    render(state, dt, ahead, events) {
      events.forEach(hear);
      for (const p of state.players) players.get(p.seat)?.position.set(p.x + p.vx * ahead, p.y + p.vy * ahead, 0);
      state.coins.forEach((c, i) => {
        coins[i]?.position.set(c.x, c.y, 0);
      });
      stage.draw(scene, camera, dt);
    },
    dispose() {
      scene.traverse((o) => {
        if (!(o instanceof Mesh)) return;
        o.geometry.dispose();
        o.material.dispose();
      });
      stage.dispose();
    },
  };
}
