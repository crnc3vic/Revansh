import { isLang, type Lang } from "@gamerr/kit";
import type { Text } from "../shared/text/en.ts";
import { pages } from "../shared/text/index.ts";

const STORE = "gamerr:lang";

/** The QR code on the TV carries the language of the room. */
const asked = new URLSearchParams(location.search).get("lang");
const saved = localStorage.getItem(STORE);

let picked: Lang | null = isLang(saved) ? saved : null;
let lang: Lang = picked ?? (isLang(asked) ? asked : "en");
document.documentElement.lang = lang;

/** The language of this phone: picked by its player, or that of the room, or at first English. */
export const phoneLang = (): Lang => lang;

export const text = (): Text => pages.in(lang);

/** The language that the player picked, now or on an earlier evening. */
export const pickedLang = (): Lang | null => picked;

function show(next: Lang): void {
  lang = next;
  document.documentElement.lang = next;
}

export function setPhoneLang(next: Lang): void {
  picked = next;
  localStorage.setItem(STORE, next);
  show(next);
}

/** Takes the language of the room, unless the player has picked one. */
export function followRoom(next: Lang): void {
  if (!picked) show(next);
}
