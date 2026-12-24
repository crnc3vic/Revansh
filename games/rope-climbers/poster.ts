import type { Poster } from "@gamerr/kit/stage";
import { Group, Mesh, MeshBasicMaterial } from "three";
import { goatDrawings } from "./view/drawings.ts";
import { Sheet } from "./view/sheet.ts";

/** Three paper goats in a line. */
export const poster: Poster = () =>
  [2, 0, 1].map((seat, i) => {
    const sheet = new Sheet(goatDrawings(seat), 1024, 256, 124);
    const paper = new MeshBasicMaterial({ map: sheet.texture, transparent: true, depthWrite: false });
    const goat = new Group();
    const piece = (name: "body" | "head" | "leg", x: number, y: number, turn: number, layer: number) => {
      const mesh = new Mesh(sheet.piece(name), paper);
      mesh.position.set(x, y, layer * 0.01);
      mesh.rotation.z = turn;
      mesh.renderOrder = 6 + i + layer * 0.01;
      goat.add(mesh);
    };
    piece("leg", -0.4, 0.46, 0.3, 0);
    piece("leg", 0.36, 0.46, -0.3, 1);
    piece("body", 0, 0.66, 0, 2);
    piece("leg", -0.3, 0.46, -0.2, 3);
    piece("leg", 0.44, 0.46, 0.2, 4);
    piece("head", 0.56, 0.86, 0, 5);
    goat.position.set((i - 1) * 1.05, [0.95, 0, 0.35][i] as number, i * 0.5);
    return goat;
  });
