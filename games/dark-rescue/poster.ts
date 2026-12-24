import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { BoxGeometry, ConeGeometry, Mesh, MeshBasicMaterial, MeshLambertMaterial } from "three";
import { GoatFigure, Rescuer } from "./view/figures.ts";

/** The goat, found, and two of those who went to look for it. */
export const poster: Poster = () => {
  const lamp = { lit: () => new MeshLambertMaterial({ vertexColors: true }) };
  const goat = new GoatFigure(lamp).group;
  goat.scale.setScalar(1.15);
  goat.position.z = 0.35;
  goat.rotation.y = -0.6;
  const crew = [0, 2].map((seat, i) => {
    const one = new Rescuer(seat, lamp);
    for (const leg of one.legs)
      leg.add(
        clay(
          tint(new BoxGeometry(0.13, 0.17, 0.13), "#3a2f3f", 0, 0.02, 0),
          tint(new BoxGeometry(0.23, 0.09, 0.15), "#2a2230", 0.05, -0.06, 0),
        ),
      );
    one.flame.add(new Mesh(new ConeGeometry(0.055, 0.17, 7), new MeshBasicMaterial({ color: "#ffe08a" })));
    one.group.position.set(i === 0 ? -0.75 : 0.75, 0, -0.3);
    one.group.rotation.y = -Math.PI / 2 + (i === 0 ? 0.4 : -0.4);
    return one.group;
  });
  return [goat, ...crew];
};
