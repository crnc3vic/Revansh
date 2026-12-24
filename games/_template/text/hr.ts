import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Lov na novčiće",
  tagline: "Skupi više novčića od svih ostalih.",
  how: {
    goal: "Skupi više novčića od ostalih.",
    play: "Kreći se lijevim palcem. Dodirni Sprint za kratko ubrzanje.",
    tip: "Svi trče na isti novčić, pa Sprint u pravom trenutku odlučuje.",
  },
  awards: { quickestFeet: "Najbrže noge", coinMagnet: "Magnet za novčiće", goodSport: "Fair play" },

  dash: "Sprint",
  coins: (n) => `${n} ${plural("hr", n, { one: "novčić", few: "novčića", other: "novčića" })}`,
};
