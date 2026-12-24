import { seatLook, shapePath } from "@gamerr/kit";
import { picture } from "@gamerr/kit/dom";

const DARK = "#2a1c14";

/** A suitcase that walks. The class `ghost` on a parent takes its legs and gives it a hem and a pale skin. */
export function guest(seat: number): SVGSVGElement {
  const { color, ink, shape } = seatLook(seat);
  return picture(
    "lg-case",
    "0 0 200 220",
    `<ellipse class="lg-shade" cx="100" cy="210" rx="74" ry="9" fill="#120a06" opacity=".5"/>
    <g class="lg-body">
      <g class="lg-legs"><path d="M66 168V202M134 168V202" stroke="${DARK}" stroke-width="13"/><path d="M58 210C58 196 82 196 86 210Z" fill="#7b2f24"/><path d="M126 210C126 196 150 196 154 210Z" fill="#7b2f24"/></g>
      <path d="M74 50V30Q74 20 84 20H116Q126 20 126 30V50" fill="none" stroke="${DARK}" stroke-width="12"/>
      <path class="lg-hem" d="M20 150L20 196Q33 214 47 196Q60 180 74 196Q87 214 100 196Q113 180 127 196Q140 214 153 196Q167 180 180 196V150Z" fill="${color}"/>
      <rect x="18" y="44" width="164" height="134" rx="18" fill="${color}" stroke="${DARK}" stroke-opacity=".55" stroke-width="6"/>
      <path d="M21 150H179V160Q179 175 164 175H36Q21 175 21 160Z" fill="#000" opacity=".16"/>
      <path d="M34 54H120" stroke="#fff" stroke-opacity=".5" stroke-width="7" stroke-linecap="round"/>
      <g class="lg-straps" fill="${DARK}" opacity=".8"><path d="M18 62Q18 44 36 44H48L18 74Z"/><path d="M182 62Q182 44 164 44H152L182 74Z"/><path d="M18 160V148L48 178H36Q18 178 18 160Z"/><path d="M182 160V148L152 178H164Q182 178 182 160Z"/></g>
      <rect class="lg-pale" x="18" y="44" width="164" height="134" rx="18" fill="#dffff2"/>
      <circle cx="100" cy="138" r="31" fill="${ink}"/>
      <path d="${shapePath(shape)}" fill="${color}" transform="translate(76 114) scale(2)"/>
      <circle cx="72" cy="84" r="16" fill="#fffaf0"/><circle cx="128" cy="84" r="16" fill="#fffaf0"/>
      <g class="lg-pupils"><circle cx="75" cy="86" r="7.500" fill="#17120e"/><circle cx="131" cy="86" r="7.500" fill="#17120e"/></g>
      <path class="lg-smile" d="M90 98Q100 106 110 98" fill="none" stroke="#17120e" stroke-width="5" stroke-linecap="round"/>
      <ellipse class="lg-oh" cx="100" cy="100" rx="7" ry="6" fill="#17120e"/>
    </g>`,
  );
}

/** A key with a large tag. The trap bites. */
export const key = (room: string): SVGSVGElement => {
  const made = picture(
    "lg-key",
    "0 0 200 300",
    `<path d="M100 0V30" stroke="#101a18" stroke-width="8"/>
    <g class="lg-swing">
      <g class="lg-good"><path fill-rule="evenodd" d="M100 22A34 34 0 1 0 100 90A34 34 0 1 0 100 22ZM100 40A16 16 0 1 1 100 72A16 16 0 1 1 100 40Z" fill="#e0ad3f"/><path d="M92 86H108V178H92ZM108 142H134V156H108ZM108 164H126V178H108Z" fill="#e0ad3f"/><path d="M92 86H97V178H92Z" fill="#fff" opacity=".4"/></g>
      <g class="lg-bad"><path fill-rule="evenodd" d="M100 22A34 34 0 1 0 100 90A34 34 0 1 0 100 22ZM100 40A16 16 0 1 1 100 72A16 16 0 1 1 100 40Z" fill="#e2412f"/><path d="M92 86H108V178H92Z" fill="#e2412f"/><path d="M108 118L142 110L128 130L146 140L128 148L142 172L108 166Z" fill="#e2412f"/><circle cx="86" cy="46" r="8" fill="#fff"/><circle cx="114" cy="46" r="8" fill="#fff"/><circle cx="88" cy="48" r="4" fill="#111"/><circle cx="112" cy="48" r="4" fill="#111"/></g>
      <path d="M46 196H154L168 220V292H32V220Z" fill="#fbf0d6"/><circle cx="100" cy="210" r="7" fill="#101a18"/>
      <text x="100" y="276" text-anchor="middle" font-size="62" font-weight="900" fill="#2a1c14"></text>
    </g>`,
  );
  (made.querySelector("text") as SVGTextElement).textContent = room;
  return made;
};
