import { picture } from "@gamerr/kit/dom";

const RAYS = Array.from({ length: 8 }, (_, i) => `<path d="M12 1.2v4" transform="rotate(${i * 45} 12 12)"/>`).join("");

/** The signs of the two teams, then of a word that is nobody's, and of the boiler. */
export const SIGNS = [
  `<circle cx="12" cy="12" r="5" fill="currentColor"/><g stroke="currentColor" stroke-width="2.6" stroke-linecap="round">${RAYS}</g>`,
  '<path fill="currentColor" d="M15.5 2.4a10 10 0 1 0 6.1 13.1A8.4 8.4 0 0 1 15.5 2.4Z"/>',
  '<path stroke="currentColor" stroke-width="3" stroke-linecap="round" d="M6 12h12"/>',
  '<path fill="currentColor" d="m12 1 2.4 5.3 5-3-1.700 5.500 5.700.7-4.700 3.300 4.200 4-5.800-.3 1.200 5.700-4.600-3.600L12 23l-1.900-4.400-4.600 3.600 1.200-5.700-5.800.3 4.200-4L.4 9.500l5.700-.7L4.400 3.300l5 3Z"/>',
];

export const sign = (mark: number): SVGSVGElement => picture("sw-sign", "0 0 24 24", SIGNS[mark] as string);
