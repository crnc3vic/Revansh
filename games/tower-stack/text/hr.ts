import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

export const hr: Text = {
  title: "Kula od kufera",
  tagline: "Jedna kula, prtljaga svih putnika. Slaži uvis dok se ne sruši.",
  how: {
    goal: "Slaži prtljagu visoko na kulu. Što je više, to više vrijedi.",
    play: "Pomiči kuku palicom. Okreni zakreće komad, a Pusti ga ispušta.",
    tip: "Vlakovi tresu kulu. Što na kraju još stoji, plaća se opet.",
  },

  watching: "Gledaš",
  turn: "Okreni",
  drop: "Pusti",
  next: (piece) => `Zatim: ${piece}`,
  pieces: {
    suitcase: "kufer",
    trunk: "škrinja",
    skis: "torba za skije",
    hats: "kutija za šešir",
    briefcase: "aktovka",
    doctor: "liječnička torba",
    cello: "kovčeg za čelo",
  },

  sites: {
    trolley: { name: "Kolica", hint: "Dosegni crtu zvona" },
    carts: { name: "Dvoja kolica", hint: "Premosti rupu" },
    shunter: { name: "Lokomotiva", hint: "Nikad ne miruje" },
    scales: { name: "Vaga", hint: "Drži je ravno" },
  },
  round: (round, of) => (of > 1 ? `${round}. runda od ${of}` : "Jedna runda"),
  closedClock: "Kraj",
  topple: "Ruši se!",
  train: { big: "Stiže vlak!", small: "Bit će drmanja" },
  touch: "Ni makac!",
  bell: {
    big: (name) => `${name} zvoni!`,
    small: (bonus) => `+${bonus} ${plural("hr", bonus, { one: "bod", few: "boda", other: "bodova" })} za zvono`,
  },
  closed: { big: "Nema više kufera", small: "Hoće li izdržati?" },
  stands: "Stoji!",
  gone: "Sve je palo!",

  awards: {
    bells: "Zvonar kule",
    highest: "Kufer u oblacima",
    wrecked: "Kugla za rušenje",
    steady: "Mirna ruka",
    busy: "Najmarljivije ruke perona",
    lost: "Ured za izgubljeno",
    solid: "Čvrst temelj",
    other: "Putuje bez prtljage",
  },
};
