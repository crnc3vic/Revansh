import { picture } from "@gamerr/kit/dom";

/** The hall behind the board. It never moves, so the TV draws it once. */
export function hall(): SVGSVGElement {
  const arch = (x: number) => `
    <g transform="translate(${x} 0)">
      <path d="M0 830V250A230 230 0 0 1 460 250V830Z" fill="url(#sw-dusk)"/>
      <path d="M0 830V250A230 230 0 0 1 460 250V830M230 20V830M115 52V830M345 52V830M0 250H460M0 440H460M0 640H460" fill="none" stroke="#141b2c" stroke-width="10"/>
      <path d="M0 830V250A230 230 0 0 1 460 250V830" fill="none" stroke="#2a3450" stroke-width="22"/>
    </g>`;
  const lamp = (x: number) => `
    <circle cx="${x}" cy="800" r="190" fill="url(#sw-glow)"/>
    <path d="M${x} 1080V812" stroke="#0d1220" stroke-width="12"/>
    <circle cx="${x}" cy="800" r="20" fill="#ffe2a8"/>`;
  const sleepers = (y: number) =>
    Array.from({ length: 48 }, (_, i) => `<rect x="${i * 41}" y="${y}" width="22" height="9" fill="#3a2c26"/>`).join(
      "",
    );
  return picture(
    "sw-hall",
    "0 0 1920 1080",
    `<defs>
      <linearGradient id="sw-dusk" x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="#26345e"/><stop offset=".55" stop-color="#7a4a6e"/><stop offset="1" stop-color="#e58a5a"/>
      </linearGradient>
      <radialGradient id="sw-glow"><stop offset="0" stop-color="#ffcf80" stop-opacity=".5"/><stop offset="1" stop-color="#ffcf80" stop-opacity="0"/></radialGradient>
      <linearGradient id="sw-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1a2136"/><stop offset="1" stop-color="#0f1422"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="#1a2238"/>
    ${[-30, 490, 1010, 1530].map(arch).join("")}
    <rect width="1920" height="1080" fill="#10162a" opacity=".42"/>
    <rect y="816" width="1920" height="264" fill="url(#sw-floor)"/>
    ${[14, 1906].map(lamp).join("")}
    ${[934, 1052].map((y) => `${sleepers(y)}<rect y="${y - 6}" width="1920" height="7" fill="#7d8798"/>`).join("")}`,
  );
}
