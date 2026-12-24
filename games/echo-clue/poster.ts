import { seatLook } from "@gamerr/kit";
import { clay, tint } from "@gamerr/kit/clay";
import type { Poster } from "@gamerr/kit/stage";
import { ConeGeometry, CylinderGeometry, ExtrudeGeometry, OctahedronGeometry, Shape, SphereGeometry } from "three";

function wing(side: number): ExtrudeGeometry {
  const s = new Shape();
  s.moveTo(0, 0.35).quadraticCurveTo(0.7, 0.95, 1.5, 0.75).quadraticCurveTo(1.25, 0.35, 1.3, -0.1);
  s.quadraticCurveTo(1, 0.08, 0.88, -0.28).quadraticCurveTo(0.6, -0.02, 0.42, -0.35).lineTo(0, -0.2).closePath();
  const g = new ExtrudeGeometry(s, { depth: 0.05, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 1 });
  return side > 0 ? g : (g.rotateY(Math.PI) as ExtrudeGeometry);
}

/** Bats around the crystal that swallows every echo. */
export const poster: Poster = () => {
  const crystal = clay(
    ...[
      [0, 1.1, 0.34, 0],
      [-0.4, 0.68, 0.24, 0.4],
      [0.42, 0.78, 0.25, -0.36],
      [0.12, 0.5, 0.2, -0.1],
    ].map(([x = 0, high = 1, r = 0.3, turn = 0], i) =>
      tint(
        new OctahedronGeometry(1).scale(r, high, r).rotateZ(turn),
        i % 2 ? "#2fb8a4" : "#56e0c8",
        x,
        high * 0.8,
        i === 3 ? 0.4 : 0,
      ),
    ),
    tint(new CylinderGeometry(0.95, 1.1, 0.16, 9), "#3b2b52", 0, 0.08, 0),
  );
  crystal.userData.still = true;
  const bats = [0, 2].map((seat, i) => {
    const { color } = seatLook(seat);
    const bat = clay(
      tint(new SphereGeometry(0.46, 22, 16).scale(1, 1.05, 0.9), color),
      ...[-1, 1].flatMap((side) => [
        tint(wing(side), color, side * 0.3, 0, -0.05),
        tint(new ConeGeometry(0.17, 0.42, 12).rotateZ(side * -0.3), color, side * 0.26, 0.55, 0),
        tint(new SphereGeometry(0.13, 14, 10), "#fffaf0", side * 0.17, 0.12, 0.34),
        tint(new SphereGeometry(0.065, 10, 8), "#1d0a29", side * 0.15, 0.12, 0.45),
        tint(new ConeGeometry(0.04, 0.12, 8).rotateX(Math.PI), "#fffaf0", side * 0.08, -0.16, 0.4),
      ]),
    );
    bat.position.set(i === 0 ? -1.35 : 1.35, i === 0 ? 1.7 : 2.3, 0.2);
    bat.rotation.y = i === 0 ? 0.3 : -0.3;
    return bat;
  });
  return [crystal, ...bats];
};
