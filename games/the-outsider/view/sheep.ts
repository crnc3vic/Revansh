import { seatLook, shapePath } from "@gamerr/kit";
import { picture } from "@gamerr/kit/dom";

/** Round tufts along the outline of the wool. */
const TUFTS = [
  [46, 96, 30],
  [62, 62, 32],
  [98, 44, 34],
  [138, 46, 32],
  [168, 72, 30],
  [176, 108, 30],
  [154, 138, 30],
  [112, 148, 32],
  [70, 136, 32],
] as const;

const EDGE = 'stroke="#10181a" stroke-opacity=".38" stroke-width="7"';

/** A sheep with dyed wool, or a wolf with the same wool. Only the class `wolf` on a parent tells them apart. */
export function sheep(seat: number): SVGSVGElement {
  const { color, ink, shape } = seatLook(seat);
  const tufts = (attributes: string) =>
    TUFTS.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${attributes}/>`).join("");
  return picture(
    "to-sheep",
    "0 0 260 220",
    `<ellipse cx="124" cy="208" rx="100" ry="10" fill="#04130f" opacity=".5"/>
    <g class="to-body">
      <g fill="#2c2a30"><rect x="66" y="150" width="18" height="56" rx="7"/><rect x="96" y="156" width="18" height="52" rx="7"/><rect x="134" y="156" width="18" height="52" rx="7"/><rect x="160" y="150" width="18" height="56" rx="7"/></g>
      <g class="to-tail"><path d="M40 112C14 96 2 118 6 142C16 152 34 146 50 130Z" fill="#7d858f"/><path d="M6 142C2 128 6 114 14 108C16 122 18 136 24 146C16 150 10 148 6 142Z" fill="#e8ecef"/></g>
      ${tufts(`fill="${color}" ${EDGE}`)}
      ${tufts(`fill="${color}"`)}
      <ellipse cx="112" cy="96" rx="66" ry="54" fill="${color}"/>
      <path d="M42 120C60 168 130 186 180 128C188 150 160 172 140 170C110 186 60 172 42 120Z" fill="#000" opacity=".15"/>
      <path d="M66 58Q84 38 104 40M124 40Q142 38 152 52" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="8" stroke-linecap="round"/>
      <circle cx="96" cy="100" r="36" fill="${ink}"/>
      <path d="${shapePath(shape)}" fill="${color}" transform="translate(68 72) scale(2.34)"/>
      <g class="to-head">
        <g class="to-honest">
          <path d="M172 62C152 54 140 62 138 74C150 82 164 80 174 74Z" fill="#3a373f"/><path d="M222 62C242 54 254 62 256 74C244 82 230 80 220 74Z" fill="#3a373f"/>
          <path d="M168 66C168 46 226 46 226 66C228 100 220 134 197 134C174 134 166 100 168 66Z" fill="#46424c"/>
          <path d="M184 116Q197 126 210 116" fill="none" stroke="#1c1a20" stroke-width="5" stroke-linecap="round"/>
          <path d="M189 104Q197 110 205 104" fill="none" stroke="#1c1a20" stroke-width="5" stroke-linecap="round"/>
        </g>
        <g class="to-false">
          <path d="M166 66L160 18L190 48Z" fill="#6c747f"/><path d="M228 66L234 18L204 48Z" fill="#6c747f"/><path d="M170 54L167 34L182 48Z" fill="#e7a3a3"/><path d="M224 54L227 34L212 48Z" fill="#e7a3a3"/>
          <path d="M160 66C164 42 230 42 234 66C240 92 224 106 216 122C210 142 184 142 178 122C170 106 154 92 160 66Z" fill="#8a929d"/>
          <path d="M180 96C186 88 208 88 214 96C216 118 212 138 197 140C182 138 178 118 180 96Z" fill="#e8ecef"/>
          <ellipse cx="197" cy="98" rx="11" ry="8" fill="#16181c"/>
          <path d="M180 116Q197 130 214 116L210 126L204 121L200 130L194 130L190 121L184 126Z" fill="#fff" stroke="#16181c" stroke-width="4" stroke-linejoin="round"/>
        </g>
        <g class="to-eyes"><circle cx="183" cy="80" r="11.500" fill="#fff8e6"/><circle cx="211" cy="80" r="11.500" fill="#fff8e6"/>
          <g class="to-pupils"><circle cx="184" cy="82" r="5.500" fill="#131417"/><circle cx="212" cy="82" r="5.500" fill="#131417"/></g></g>
        <g class="to-cap"><circle cx="180" cy="52" r="15" fill="${color}"/><circle cx="198" cy="45" r="17" fill="${color}"/><circle cx="215" cy="53" r="14" fill="${color}"/></g>
      </g>
    </g>`,
  );
}
