import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { CylinderGeometry, IcosahedronGeometry, Scene, SphereGeometry, Vector3 } from "three";
import { Figure } from "./view/figure.ts";
import { Parts } from "./view/parts.ts";

/** Two keepers with big gloves, and the ball. */
export const poster: Poster = () => {
  const keepers = [0, 1].map((seat, i) => {
    const scene = new Scene();
    const parts = new Parts(scene);
    const figure = new Figure(seat);
    const { pose } = figure;
    pose.hip.set(0, 0.85, 0);
    pose.neck.set(0, 1.4, 0.06);
    pose.head.set(0, 1.7, 0.1);
    pose.handL.set(-0.62, i === 0 ? 2 : 1.25, 0.3);
    pose.handR.set(0.62, i === 0 ? 1.25 : 2, 0.3);
    pose.footL.set(-0.3, 0.08, 0);
    pose.footR.set(0.3, 0.08, 0);
    figure.draw(parts, true);
    parts.finish();
    scene.position.set(i === 0 ? -0.78 : 0.78, 0, -0.2);
    return scene;
  });
  const spots = new IcosahedronGeometry(0.245).getAttribute("position");
  const seen = new Map<string, Vector3>();
  for (let i = 0; i < spots.count; i++) {
    const p = new Vector3().fromBufferAttribute(spots, i);
    seen.set(
      p
        .toArray()
        .map((v) => v.toFixed(2))
        .join(),
      p,
    );
  }
  const ball = clay(
    tint(new SphereGeometry(0.27, 24, 16), "#fffaf0"),
    ...[...seen.values()].map((p) => {
      const patch = new CylinderGeometry(0.075, 0.09, 0.06, 5).rotateX(Math.PI / 2);
      patch.lookAt(p);
      return tint(patch, "#17302f", p.x, p.y, p.z);
    }),
  );
  ball.position.set(0, 0.27, 0.75);
  return [ball, ...keepers];
};
