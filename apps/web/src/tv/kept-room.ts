/** The room of this page, in `sessionStorage`. The page finds it again when it reloads. */
export const ROOM = "gamerr:room";
export const ROOM_LANG = "gamerr:room-lang";
/** The same for the next page, when this one is closed. The Android TV app forgets `sessionStorage` when it ends. */
const KEPT = "gamerr:kept-room";
/** As long as the server keeps a room that everybody has left. Later the evening is over, and a new one gets a new code. */
const KEPT_FOR = 10 * 60_000;
const SAVE_EVERY = 20_000;
/** An open page answers within a few milliseconds. */
const ANSWER_MS = 250;

interface Kept {
  room: string;
  lang: string | null;
  at: number;
}

/** Call this before the session starts. It takes over the last room of this TV, unless another page still has it open. */
export async function takeKeptRoom(now = Date.now()): Promise<void> {
  if (sessionStorage.getItem(ROOM)) return;
  const saved = localStorage.getItem(KEPT);
  if (!saved) return;
  const { room, lang, at } = JSON.parse(saved) as Kept;
  if (now - at > KEPT_FOR || (await isOpen(room))) return;
  sessionStorage.setItem(ROOM, room);
  if (lang) sessionStorage.setItem(ROOM_LANG, lang);
}

/** Keeps the room of this page for the next one, and tells other pages that it is taken. */
export function keepRoom(): void {
  const save = () => {
    const room = sessionStorage.getItem(ROOM);
    if (!room) return;
    const kept: Kept = { room, lang: sessionStorage.getItem(ROOM_LANG), at: Date.now() };
    localStorage.setItem(KEPT, JSON.stringify(kept));
  };
  setInterval(save, SAVE_EVERY);
  // An app that is stopped does not say goodbye, so this alone is not enough.
  window.addEventListener("pagehide", save);
  const channel = new BroadcastChannel(KEPT);
  channel.onmessage = ({ data }) => {
    if (data.ask && data.ask === sessionStorage.getItem(ROOM)) channel.postMessage({ open: data.ask });
  };
}

function isOpen(room: string): Promise<boolean> {
  return new Promise((done) => {
    const channel = new BroadcastChannel(KEPT);
    const finish = (open: boolean) => {
      clearTimeout(timer);
      channel.close();
      done(open);
    };
    const timer = setTimeout(() => finish(false), ANSWER_MS);
    channel.onmessage = ({ data }) => data.open === room && finish(true);
    channel.postMessage({ ask: room });
  });
}
