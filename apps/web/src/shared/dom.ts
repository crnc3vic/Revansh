import { seatIcon } from "@gamerr/kit";

type Child = Node | string | null | undefined | false;
type Props = Record<string, string | number | boolean | EventListener | undefined>;

/** Makes an element. Text children are inserted as text, never as HTML. */
export function h(tag: string, props: Props = {}, ...children: Child[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false) continue;
    if (typeof value === "function") el.addEventListener(key, value);
    else if (key.startsWith("--")) el.style.setProperty(key, String(value));
    else el.setAttribute(key, value === true ? "" : String(value));
  }
  el.append(...children.filter((c): c is Node | string => c !== null && c !== undefined && c !== false));
  return el;
}

/** A seat's badge: its shape in its colour. */
export function badge(seat: number, className = "badge"): Element {
  const svg = seatIcon(seat);
  svg.setAttribute("class", className);
  return svg;
}
