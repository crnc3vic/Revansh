import { plural } from "@gamerr/kit";
import type { Text } from "./en.ts";

const cards = (n: number) => plural("hr", n, { one: `${n} karta`, few: `${n} karte`, other: `${n} karata` });

export const hr: Text = {
  title: "Tri čina",
  tagline: "Iste karte tri puta: puno riječi, jedna riječ, bez riječi.",
  how: {
    goal: "Tvoja ekipa mora pogoditi više karata od druge.",
    play: "Na pozornici si? Opiši kartu s mobitela. Ekipa viče, a ti dodirneš „Pogodak!“",
    tip: "Prvo smiješ sve riječi, zatim samo jednu, a na kraju samo glumiš.",
  },
  awards: {
    star: "Zvijezda večeri",
    lightning: "Brzina munje",
    whistle: "Najstroža kritika",
    foul: "Ima svoja pravila",
    picky: "Probirljivost u ulogama",
    poet: "Kućni dramski pisac",
    extra: "Najbolja sporedna uloga",
  },
  options: {
    time: { name: "Vrijeme", values: { usual: "Obično", double: "Dvostruko" } },
    cards: { name: "Karte", values: { own: "Mi pišemo", ready: "Gotove" } },
  },
  teams: { comics: "Komičari", tragics: "Tragičari" },

  youAre: (team) => `Tvoja ekipa: ${team}`,
  writeCard: (n, of) => `${n}. karta od ${of}: osoba, životinja ili stvar`,
  another: "Tu ne, molim. Neka druga karta:",
  examples: "Susjedova papiga",
  noIdea: "Nemam više ideja",
  thanks: "Hvala! Nikome ni riječi.",
  act: (n) => `${n}. čin`,
  rules: [
    "Sve riječi su dopuštene, osim onih s karte.",
    "Za svaku kartu reci samo jednu riječ.",
    "Ni riječi! Samo gluma.",
  ],
  yourTurn: "Ti si na redu!",
  start: "Pokreni sat",
  next: (name) => `Na pozornicu ide ${name}`,
  youShout: "Ti pogađaš. Viči naglas!",
  youWatch: "Dobro gledaj. Možeš prijaviti prekršaj.",
  shout: "Viči što je to!",
  watchThem: "Igraju li pošteno?",
  got: "Pogodak!",
  skip: "Preskoči",
  lastCard: "Zadnja karta:",
  foul: "Prekršaj!",
  whistled: "Prijavljeno",
  inTurn: (n) => `Za vas: ${cards(n)}`,
  lookAtTv: "Pogled na TV",
  weWin: "Pljesak za vas!",
  theyWin: "Drugi su dobili veći pljesak",

  writing: "Napišite svoje karte",
  written: (n) => `U šeširu: ${cards(n)}`,
  onStage: (name) => `Na pozornici: ${name}`,
  getReady: (name) => `${name}, na pozornicu!`,
  left: (n) => plural("hr", n, { one: "karta u šeširu", few: "karte u šeširu", other: "karata u šeširu" }),
  turnOver: (name, n) => `${name}: ${cards(n)}`,
  allGuessed: "Sve su karte pogođene!",
  taken: (card) => `Prekršaj! Vraća se: ${card}`,
  wins: (team) => `${team} pobjeđuju!`,
  hardest: "Ove su trajale najdulje",
  seconds: (n) => `${n} s`,
};
