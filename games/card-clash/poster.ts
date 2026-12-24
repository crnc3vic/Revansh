import type { Poster } from "@gamerr/kit/stage";
import { Matrix4, Scene } from "three";
import { CardSet } from "./view/cards.ts";
import { House } from "./view/house.ts";

/** A cuckoo clock, and the hours as cards. */
export const poster: Poster = () => {
  const house = new House(0, 0, false);
  house.mood = "out";
  for (let i = 0; i < 40; i++) house.update(0.05, true);
  house.group.scale.setScalar(1.35);
  house.group.position.set(0, 1.35, -0.3);
  const cards = [3, 12, 7].map((face, i) => {
    const scene = new Scene();
    const set = new CardSet(scene, false, "Cuckoo");
    set.begin();
    set.add(face, new Matrix4().makeRotationZ((1 - i) * 0.24));
    set.finish();
    scene.position.set((i - 1) * 1.15, 0.7, 1 + (i === 1 ? 0.15 : 0));
    return scene;
  });
  return [house.group, ...cards];
};
