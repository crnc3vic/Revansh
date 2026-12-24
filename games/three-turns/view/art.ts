import { picture } from "@gamerr/kit/dom";

const folds = (x: number, width: number, count: number, height: number) =>
  Array.from(
    { length: count },
    (_, i) =>
      `<path d="M${x + (i * width) / count} 0h${width / count}V${height - (i % 2) * 14}q${-width / count / 2} 22 ${-width / count} 0Z" fill="${i % 2 ? "#a81d2c" : "#c8283a"}"/><path d="M${x + ((i + 0.5) * width) / count} 60V${height - 40}" stroke="#7d1020" stroke-opacity=".45" stroke-width="7"/>`,
  ).join("");

/** The stage of a village hall. It never moves, so the TV draws it once. */
export const stage = (): SVGSVGElement => {
  const boards = Array.from(
    { length: 15 },
    (_, i) => `<path d="M${960 + (i - 7) * 104} 742L${960 + (i - 7) * 164} 930"/>`,
  ).join("");
  const scallops = Array.from(
    { length: 12 },
    (_, i) =>
      `<path d="M${i * 160} 0h160v84q-80 84-160 0Z" fill="${i % 2 ? "#b52233" : "#d13144"}"/><path d="M${i * 160} 84q80 84 160 0" fill="none" stroke="#ffc247" stroke-width="9"/>`,
  ).join("");
  const lights = Array.from(
    { length: 15 },
    (_, i) =>
      `<path d="M${130 + i * 118} 962a26 26 0 0 1 52 0Z" fill="#ffe9a6"/><rect x="${126 + i * 118}" y="960" width="60" height="12" rx="6" fill="#6b3a1c"/>`,
  ).join("");
  return picture(
    "tt-stage",
    "0 0 1920 1080",
    `<defs>
      <radialGradient id="tt-back" cx=".5" cy=".6" r=".7"><stop offset="0" stop-color="#5b3f8f"/><stop offset="1" stop-color="#23163f"/></radialGradient>
      <linearGradient id="tt-beam" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3c4" stop-opacity=".42"/><stop offset="1" stop-color="#fff3c4" stop-opacity=".08"/></linearGradient>
      <linearGradient id="tt-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a5226"/><stop offset="1" stop-color="#c9853f"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#tt-back)"/>
    <g fill="#3a2766"><path d="M300 742V520l90-80 90 80v222ZM520 742V570h120v172ZM1290 742V560h110v182ZM1430 742V500l100-90 100 90v242Z"/><path d="M700 742q60-150 120 0ZM1120 742q70-190 140 0Z"/></g>
    <g fill="#ffd982"><path d="M344 660h36v44h-36ZM574 662h30v36h-30ZM1500 540h40v50h-40ZM1330 600h28v34h-28Z"/><circle cx="1330" cy="450" r="46"/></g>
    <path class="beam" d="M900 90 620 800h680L1020 90Z" fill="url(#tt-beam)"/>
    <path d="M0 742H1920V930H0Z" fill="url(#tt-floor)"/><g stroke="#6b3a1c" stroke-opacity=".5" stroke-width="5">${boards}</g>
    <ellipse cx="960" cy="812" rx="350" ry="54" fill="#fff3c4" fill-opacity=".34"/>
    ${folds(0, 330, 6, 900)}${folds(1590, 330, 6, 900)}
    ${scallops}
    <rect y="926" width="1920" height="154" fill="#3a1c10"/><rect y="926" width="1920" height="14" fill="#ffc247"/>
    ${lights}`,
  );
};

/** The masks of the two teams: one laughs, one weeps. */
export const mask = (side: number): SVGSVGElement =>
  picture(
    "tt-mask",
    "0 0 60 64",
    `<path d="M4 6q26 12 52 0v26q0 24-26 30Q4 56 4 32Z" fill="currentColor"/>
    ${side === 0 ? '<path d="M14 26q6-8 12 0M34 26q6-8 12 0" fill="none" stroke="#241506" stroke-width="4" stroke-linecap="round"/><path d="M14 38q16 6 32 0-3 16-16 16T14 38Z" fill="#241506"/>' : '<path d="M14 24q6 8 12 2M34 26q6 6 12-2" fill="none" stroke="#241506" stroke-width="4" stroke-linecap="round"/><path d="M16 52q14-20 28 0-14-7-28 0Z" fill="#241506"/>'}`,
  );

/** The hat with all cards. */
export const hat = (): SVGSVGElement =>
  picture(
    "tt-hat",
    "0 0 300 230",
    `<g class="papers"><path d="M78 70 60 14l58-14 18 58ZM128 56l8-52 60 8-6 56ZM190 66l22-54 54 22-24 50Z" fill="#fff6df" stroke="#cdb68a" stroke-width="4"/></g>
    <path d="M62 62h176l-20 138q-68 22-136 0Z" fill="#1d1430"/><path d="M68 100h164l-6 34H74Z" fill="#d13144"/>
    <ellipse cx="150" cy="62" rx="88" ry="17" fill="#3b2a5c"/><path d="M8 190q142 44 284 0-10 34-142 36T8 190Z" fill="#2b1f47"/>`,
  );
