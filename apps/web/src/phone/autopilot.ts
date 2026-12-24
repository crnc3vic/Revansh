/**
 * Plays by itself through the real controls, with real pointer events. Only for tests.
 * It plays badly on purpose. Bots in the simulation show what good play looks like.
 */
export function autopilot(app: HTMLElement): void {
  let pointer = 1000;
  const pick = <T>(items: ArrayLike<T>): T | undefined => items[Math.floor(Math.random() * items.length)];
  const fire = (el: Element, type: string, id: number, x: number, y: number) =>
    el.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: id,
        pointerType: "touch",
        clientX: x,
        clientY: y,
      }),
    );
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

  async function drag(el: Element, path: [number, number][], stepMs: number): Promise<void> {
    const id = pointer++;
    const box = el.getBoundingClientRect();
    const at = ([x, y]: [number, number]): [number, number] => [box.left + box.width * x, box.top + box.height * y];
    fire(el, "pointerdown", id, ...at(path[0] as [number, number]));
    for (const p of path) {
      await wait(stepMs);
      fire(el, "pointermove", id, ...at(p));
    }
    fire(el, "pointerup", id, ...at(path.at(-1) as [number, number]));
  }

  async function act(): Promise<void> {
    const el = pick(app.querySelectorAll<HTMLElement>("[data-control]:not([disabled])"));
    const r = Math.random;
    switch (el?.dataset.control) {
      case "stick":
        return drag(
          el,
          [
            [0.5, 0.5],
            [0.5 + (r() - 0.5) * 0.5, r()],
            [0.5 + (r() - 0.5) * 0.5, r()],
          ],
          150 + r() * 250,
        );
      case "a":
      case "b":
        return drag(el, [[0.5, 0.5]], 60 + r() * 400);
      case "card":
      case "choice":
        fire(el, "pointerdown", pointer++, 0, 0);
        el.click();
        return;
      case "cell":
        fire(el, "pointerdown", pointer++, 0, 0);
        return;
      case "flick": {
        const x = 0.4 + r() * 0.2;
        const end = 0.6 - r() * 0.4;
        return drag(
          el,
          [
            [0.5, 0.8],
            [0.5, 0.75],
            [(0.5 + x) / 2, (0.75 + end) / 2],
            [x, end],
          ],
          16 + r() * 16,
        );
      }
      case "slider": {
        const to = r();
        return drag(
          el,
          [
            [r(), 0.5],
            [to, 0.5],
          ],
          120,
        );
      }
      case "nudge":
        el.click();
        return;
      case "text":
        (el as HTMLInputElement).value =
          (el as HTMLInputElement).inputMode === "numeric"
            ? String(Math.floor(10 ** (r() * 4)))
            : (pick(["apple", "seven", "a tall ship", "Čačak"]) as string);
        el.closest("form")?.requestSubmit();
        return;
      case "draw":
        return drag(
          el,
          Array.from({ length: 12 }, () => [r(), r()] as [number, number]),
          20,
        );
    }
    const ready = app.querySelector<HTMLButtonElement>(".on-how .big:not([disabled])");
    ready?.click();
  }

  void (async () => {
    for (;;) {
      await wait(120 + Math.random() * 300);
      await act();
    }
  })();
}
