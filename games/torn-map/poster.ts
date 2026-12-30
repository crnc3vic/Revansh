import type { Poster } from "@gamerr/kit/stage";
import { Gate, keyMesh, Traveller } from "./view/figures.ts";

/** Two who look for the way, a key, and the door that it opens. */
export const poster: Poster = () => {
  const gate = new Gate().group;
  gate.scale.setScalar(1.75);
  gate.position.z = -0.75;
  gate.userData.still = true;
  const crew = [1, 4].map((seat, i) => {
    const one = new Traveller(seat);
    one.feet.forEach((foot, side) => {
      foot.position.x = side === 0 ? -0.1 : 0.1;
    });
    one.group.scale.setScalar(1.7);
    one.group.position.set(i === 0 ? -0.85 : 0.85, 0, 0.35);
    one.group.rotation.y = i === 0 ? 0.35 : -0.35;
    return one.group;
  });
  const key = keyMesh(2);
  key.scale.setScalar(1.5);
  key.position.set(0, 0.52, 0.7);
  return [gate, ...crew, key];
};
