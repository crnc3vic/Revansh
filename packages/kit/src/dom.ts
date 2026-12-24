/** Small helpers for a view that is made of pictures and text instead of a 3D scene. Only for the TV page. */

/** Text always goes in as text, never as HTML. */
export function el(tag: string, className = "", ...children: (Node | string)[]): HTMLElement {
  const made = document.createElement(tag);
  if (className) made.className = className;
  made.append(...children);
  return made;
}

/** Changes a text only when it is another one, because every change costs a layout. */
export function setText(node: Element, text: string): void {
  if (node.textContent !== text) node.textContent = text;
}

/** A picture from our own markup. Never give it text that a person wrote. */
export function picture(className: string, viewBox: string, markup: string): SVGSVGElement {
  const box = document.createElement("div");
  box.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" class="${className}" viewBox="${viewBox}" aria-hidden="true">${markup}</svg>`;
  return box.firstElementChild as SVGSVGElement;
}

/** A still picture behind everything, painted once in stage pixels. A TV then only has to copy it. */
export function backdrop(paint: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = 1920;
  canvas.height = 1080;
  canvas.style.cssText = "position:absolute;inset:0;width:100%;height:100%";
  paint(canvas.getContext("2d") as CanvasRenderingContext2D);
  return canvas;
}
