import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const cs: Text = {
  title: "Zlatá horečka",
  tagline: "Kdo posbírá nejvíc mincí?",
  how: {
    goal: "Posbírej víc mincí než ostatní.",
    play: "Levým palcem se pohybuj. Tlačítkem Sprint na chvíli zrychlíš.",
    tip: "Po stejné minci jdou všichni. Sprint si dobře načasuj.",
  },
  awards: { quickestFeet: "Rychlé nohy", coinMagnet: "Magnet na mince", goodSport: "Fér hráč" },

  dash: "Sprint",
  coins: (n: number) => `${n} ${plural("cs", n, { one: "mince", few: "mince", other: "mincí" })}`,
};
