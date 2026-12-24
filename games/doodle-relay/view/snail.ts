import { seatLook, shapePath } from "@gamerr/kit";
import { picture } from "@gamerr/kit/dom";

/** A postal clerk with its house on its back. The house carries the player's colour and shape. */
export function snail(seat: number): SVGSVGElement {
  const { color, ink, shape } = seatLook(seat);
  // Everybody holds the head a little differently.
  const lean = [-4, 3, -1, 5, 0, -6, 2, 4][seat % 8];
  return picture(
    "dr-snail",
    "0 0 240 210",
    `<ellipse cx="118" cy="200" rx="104" ry="9" fill="#1c0d05" opacity=".45"/>
    <g class="dr-body">
      <path d="M8 199C30 176 70 172 120 172C150 172 158 150 160 118C162 92 212 90 214 120C216 150 208 199 172 199Z" fill="#f0cfa0"/>
      <path d="M8 199C40 190 90 190 172 199Z" fill="#c9945c"/>
      <path d="M196 199C212 176 216 150 214 120C213 106 204 98 194 97C206 120 204 170 172 199Z" fill="#dcae78"/>
      <g class="dr-head" style="--lean:${lean}deg">
        <path d="M174 104C172 84 168 74 164 62M200 104C204 84 208 74 214 64" stroke="#f0cfa0" stroke-width="9" stroke-linecap="round" fill="none"/>
        <g class="dr-eyes">
          <circle cx="164" cy="56" r="14" fill="#fffaf0"/><circle cx="215" cy="58" r="14" fill="#fffaf0"/>
          <g class="dr-pupils"><circle cx="167" cy="58" r="6.5" fill="#1b1a17"/><circle cx="218" cy="60" r="6.5" fill="#1b1a17"/></g>
        </g>
        <path class="dr-smile" d="M178 134Q190 144 203 133" stroke="#8a4f2a" stroke-width="5" stroke-linecap="round" fill="none"/>
        <path d="M160 100Q188 76 218 100L216 110Q188 98 162 110Z" fill="#1d2b4f"/>
        <path d="M158 108Q188 94 222 108L232 116Q190 104 158 114Z" fill="#101a33"/>
        <circle cx="190" cy="95" r="6" fill="#e6b23c"/>
      </g>
      <circle cx="92" cy="112" r="76" fill="${color}"/>
      <path d="M92 36A76 76 0 0 1 168 112A76 76 0 0 1 92 188A76 76 0 0 1 30 156A84 84 0 0 0 150 112A70 70 0 0 0 92 36Z" fill="#000" opacity=".16"/>
      <path d="M92 188A76 76 0 1 1 168 112A62 62 0 1 1 92 50" fill="none" stroke="#1b1a17" stroke-opacity=".4" stroke-width="7" stroke-linecap="round"/>
      <path d="M44 74A62 62 0 0 1 84 46" fill="none" stroke="#fff" stroke-opacity=".6" stroke-width="9" stroke-linecap="round"/>
      <circle cx="92" cy="114" r="38" fill="${ink}"/>
      <path d="${shapePath(shape)}" fill="${color}" transform="translate(63 85) scale(2.42)"/>
    </g>`,
  );
}

/** What every clerk works on: an open letter with a pencil, then a sealed one. */
export const envelope = (seat: number): SVGSVGElement =>
  picture(
    "dr-envelope",
    "0 0 120 84",
    `<g class="dr-open"><rect x="10" y="4" width="100" height="74" fill="#fffaf0"/><path d="M24 24h60M24 40h72M24 56h44" stroke="#b9c4d6" stroke-width="6"/>
      <g class="dr-pencil"><path d="M62 52L98-6L112 2L76 60L60 66Z" fill="#f5a81c"/><path d="M62 52L76 60L60 66Z" fill="#1b1a17"/></g></g>
    <g class="dr-sealed"><rect x="2" y="6" width="116" height="76" fill="#f6ecd6"/><path d="M2 6L60 52L118 6" fill="#e6d3ac" stroke="#c5a873" stroke-width="3"/>
      <circle cx="60" cy="48" r="15" fill="${seatLook(seat).color}" stroke="#1b1a17" stroke-opacity=".35" stroke-width="3"/></g>`,
  );
