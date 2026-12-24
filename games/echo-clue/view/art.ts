import { seatLook } from "@gamerr/kit";
import { picture } from "@gamerr/kit/dom";

/** Teeth of rock along a line. The numbers only have to look random. */
const teeth = (y: number, size: number, step: number, seed: number, down: boolean) => {
  let path = `M-20 ${down ? -20 : 1100}V${y}`;
  for (let x = -20, i = seed; x < 1960; x += step, i++) {
    const tall = size * (0.35 + ((i * 37) % 11) / 11);
    path += `L${x + step * 0.36} ${y + (down ? 0.25 : -0.25) * tall}L${x + step * 0.52} ${y + (down ? tall : -tall)}L${x + step * 0.7} ${y + (down ? 0.2 : -0.2) * tall}L${x + step} ${y}`;
  }
  return `${path}V${down ? -20 : 1100}Z`;
};

/** The cave. It never moves, so the TV draws it once. */
export const cave = (): SVGSVGElement =>
  picture(
    "ec-cave",
    "0 0 1920 1080",
    `<defs>
      <radialGradient id="ec-deep" cx=".5" cy=".52" r=".75">
        <stop offset="0" stop-color="#28517a"/><stop offset=".55" stop-color="#1a2f58"/><stop offset="1" stop-color="#10183a"/>
      </radialGradient>
      <linearGradient id="ec-floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1d2450"/><stop offset="1" stop-color="#0b0f2a"/></linearGradient>
    </defs>
    <rect width="1920" height="1080" fill="url(#ec-deep)"/>
    <path d="${teeth(150, 330, 236, 3, true)}" fill="#1c3059"/>
    <path d="${teeth(900, 250, 270, 5, false)}" fill="#1b2d56"/>
    <path d="${teeth(74, 130, 170, 8, true)}" fill="#0c1230"/>
    <path d="${teeth(900, 60, 210, 2, false)}" fill="url(#ec-floor)"/>`,
  );

/** A bat in the colour of its player. It hangs from the ceiling, or flies with its eyes shut or open. */
export const bat = (seat: number): SVGSVGElement => {
  const color = seatLook(seat).color;
  return picture(
    "ec-bat",
    "-110 -80 220 160",
    `<g class="wing left"><path d="M-14 -12C-44 -54 -84 -50 -106 -20C-90 -22 -82 -10 -80 6C-66 -6 -54 0 -50 18C-40 8 -26 10 -14 24Z" fill="${color}"/><path d="M-14 -8 -80 6M-14 0 -50 18" stroke="#0c1230" stroke-opacity=".35" stroke-width="4"/></g>
    <g class="wing right"><path d="M14 -12C44 -54 84 -50 106 -20C90 -22 82 -10 80 6C66 -6 54 0 50 18C40 8 26 10 14 24Z" fill="${color}"/><path d="M14 -8 80 6M14 0 50 18" stroke="#0c1230" stroke-opacity=".35" stroke-width="4"/></g>
    <path d="M-24 -26-30 -66-4 -40ZM24 -26 30 -66 4 -40Z" fill="${color}"/>
    <path d="M-20 -30-25 -54-9 -39ZM20 -30 25 -54 9 -39Z" fill="#ffd9c4"/>
    <ellipse cy="8" rx="28" ry="42" fill="${color}"/><ellipse cy="22" rx="17" ry="24" fill="#fff" fill-opacity=".35"/>
    <g class="open"><circle cx="-10" cy="-12" r="9.500" fill="#fff"/><circle cx="10" cy="-12" r="9.500" fill="#fff"/><circle cx="-9" cy="-10" r="4.500" fill="#141a33"/><circle cx="9" cy="-10" r="4.500" fill="#141a33"/></g>
    <path class="shut" d="M-18 -12q8 8 16 0M2 -12q8 8 16 0" fill="none" stroke="#141a33" stroke-width="4" stroke-linecap="round"/>
    <path d="M-7 3h14l-3 8-4-5-4 5Z" fill="#fff"/>`,
  );
};

/** One crystal for every word. Its class says what became of it. */
export const crystal = (): SVGSVGElement => {
  const node = picture(
    "ec-crystal",
    "0 0 80 120",
    `<path class="body" d="M24 118 6 62 28 20 40 2 56 24 74 66 58 118Z"/>
    <path class="face" d="M40 2 28 20 34 118H24L6 62 28 20ZM56 24 48 118H58L74 66Z"/>
    <path class="crack" d="M46 8 36 40 50 56 32 80 44 96 38 118" fill="none" stroke-width="6"/>`,
  );
  // A tall one stands on the same ground as the others.
  node.setAttribute("preserveAspectRatio", "xMidYMax slice");
  return node;
};
