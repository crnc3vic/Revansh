import { picture } from "@gamerr/kit/dom";

/** The glass of the scale, in pixels of the stage. */
export const GLASS = { left: 330, width: 1260 };
export const placeOf = (value: number) => GLASS.left + (value / 100) * GLASS.width;

/** A kitchen shelf with an old radio on it. It never moves, so the TV draws it once. */
export const radio = (): SVGSVGElement => {
  const ticks = Array.from({ length: 101 }, (_, i) => {
    const tall = i % 10 === 0 ? 46 : i % 5 === 0 ? 32 : 18;
    return `<path d="M${placeOf(i)} 330v${tall}M${placeOf(i)} 610v${-tall}" stroke-width="${i % 10 === 0 ? 5 : 3}"/>`;
  }).join("");
  const tiles = Array.from(
    { length: 13 },
    (_, x) => `<path d="M${x * 160} 0V900"/>${x < 6 ? `<path d="M0 ${x * 160 + 20}H1920"/>` : ""}`,
  ).join("");
  const cloth = Array.from({ length: 13 }, (_, i) => `<path d="M0 ${i * 15}H490"/>`).join("");
  return picture(
    "md-radio",
    "0 0 1920 1080",
    `<defs>
      <linearGradient id="md-wall" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#cfeadb"/><stop offset="1" stop-color="#8fc7b4"/></linearGradient>
      <linearGradient id="md-wood" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a4f2d"/><stop offset=".5" stop-color="#6d3a20"/><stop offset="1" stop-color="#4e2716"/></linearGradient>
      <linearGradient id="md-glass" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset="1" stop-color="#f7cf83"/></linearGradient>
      <radialGradient id="md-knob" cx=".35" cy=".3" r=".9"><stop offset="0" stop-color="#fff5dd"/><stop offset="1" stop-color="#cfa66b"/></radialGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#md-wall)"/>
    <g stroke="#fff" stroke-opacity=".35" stroke-width="5">${tiles}</g>
    <rect y="982" width="1920" height="98" fill="#e9c088"/><rect y="982" width="1920" height="12" fill="#fff" fill-opacity=".45"/>
    <ellipse cx="960" cy="996" rx="800" ry="22" fill="#5b3a20" fill-opacity=".45"/>
    <path d="M300 972h120v24H300ZM1500 972h120v24h-120Z" fill="#3a1c10"/>
    <rect x="150" y="66" width="1620" height="912" rx="86" fill="url(#md-wood)"/>
    <path d="M190 160C500 128 900 188 1300 150 1500 132 1640 148 1730 162M186 760C520 730 860 796 1220 758 1480 730 1640 752 1734 764" fill="none" stroke="#3a1c10" stroke-opacity=".28" stroke-width="7"/>
    <rect x="206" y="116" width="1508" height="812" rx="52" fill="#fff3d8"/>
    <rect x="246" y="146" width="1428" height="152" rx="24" fill="#2b1a14"/>
    <rect x="246" y="318" width="1428" height="304" rx="24" fill="#2b1a14"/>
    <rect x="258" y="330" width="1404" height="280" rx="14" fill="url(#md-glass)"/>
    <g stroke="#6d3a20">${ticks}</g>
    ${[246, 1184].map((x) => `<g transform="translate(${x} 682)"><rect width="490" height="206" rx="24" fill="#d9a566"/><g transform="translate(0 13)" stroke="#a8713a" stroke-opacity=".5" stroke-width="4">${cloth}</g></g>`).join("")}`,
  );
};

export const knob = (): SVGSVGElement =>
  picture(
    "md-knob",
    "-100 -100 200 200",
    `<circle r="96" fill="#4e2716"/><circle r="84" fill="url(#md-knob)"/>
    <g class="turn"><path d="M0 -76V-34" stroke="#4e2716" stroke-width="14" stroke-linecap="round"/></g>`,
  );

export const arrow = (right: boolean): SVGSVGElement =>
  picture(
    "",
    "0 0 60 60",
    `<path d="${right ? "M8 12h20V0l30 30-30 30V48H8Z" : "M52 12H32V0L2 30l30 30V48h20Z"}" fill="currentColor"/>`,
  );

/** The signs of the teams: a wave with short bows, and one with a long bow. */
export const wave = (side: number): SVGSVGElement =>
  picture(
    "md-wave",
    "0 0 80 40",
    `<path d="${side === 0 ? "M4 20q6-26 12 0t12 0 12 0 12 0 12 0 12 0" : "M4 20q18-40 36 0t36 0"}" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`,
  );
