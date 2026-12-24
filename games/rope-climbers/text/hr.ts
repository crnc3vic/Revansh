import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Za sve je kriva koza",
  tagline: "Jedno uže, jedno stado, zadnja žičara. I jedna koza koja je kriva.",
  how: {
    goal: "Zajedno: dovedite sve koze do žičare prije isteka vremena.",
    play: "Svi ste na istom užetu. Hodaj palicom i skačite zajedno.",
    tip: "Netko pada? Pritisni i ne puštaj gumb Drži. Tako se ukopaš i povučeš ga gore.",
  },
  awards: {
    scapegoat: "Kriva koza",
    anchor: "Stijena stada",
    bellRinger: "Magnet za zvona",
    alarmClock: "Budilica",
    yoyo: "Živi jo-jo",
    seesStars: "Vidi zvjezdice",
    springLegs: "Noge na opruge",
    herdAnimal: "Duša stada",
  },
  outcomes: {
    missed: "Žičara je otišla",
    caught: "Cijelo stado hvata zadnju žičaru",
    perfect: "Stado stiže na vrijeme, sa zvonima",
  },

  jump: "Skoči",
  hold: "Drži",
  tied: "Na užetu",
  dangling: "Visiš! Dodiruj Skoči i penji se",
  dizzy: "Vrti ti se. Dodir te budi",
  blamed: "Sve je zbog tebe",
  won: "Uspjeh!",
  lost: "Prekasno",
  fallen: "Padamo",

  start: "Uhvatite zadnju žičaru!",
  startSmall: "Svi zajedno do vrha",
  fault: (name) => `Kriva koza: ${name}!`,
  eagle: "Orao pomaže",
  eagleSmall: "Ravno do sljedeće zastave",
  again: ["Opet od zastave", "Ovaj put zajedno", "Na tri. Jedan, dva…"],
  wind: "Vjetar! Drži se!",
  hurry: "Požurite!",
  bells: "Zvona",
  summit: "Žičara",
};
