/** What the server says about itself. */
export type Server =
  | { public: true; homes: { at: string; proof: string }[] }
  /** `other` is the public server that this one at home knows. */
  | { public: false; other: string | null };

/** In the address of the public page: do not go back to the server at home. */
export const STAY = "stay";
const PATIENCE = 3000;

export async function askServer(): Promise<Server | null> {
  try {
    return (await (await fetch("/home")).json()) as Server;
  } catch {
    return null;
  }
}

/** Only a fresh visit goes home. Whoever came back, or loads the page again, wants to be here. */
export function maySwitch(search: string): boolean {
  const [visit] = performance.getEntriesByType("navigation") as PerformanceNavigationTiming[];
  return visit?.type === "navigate" && !new URLSearchParams(search).has(STAY);
}

/**
 * The first of these servers that answers this device with its proof. Strangers can share an internet address with
 * the visitor, and theirs do not answer. `answerChecks` on the server has the other side.
 */
export function homeInReach(homes: { at: string; proof: string }[]): Promise<string | null> {
  if (homes.length === 0 || !("RTCPeerConnection" in globalThis)) return Promise.resolve(null);
  return new Promise((resolve) => {
    const pc = new RTCPeerConnection({ iceServers: homes.map(({ at }) => ({ urls: `stun:${at}` })) });
    const end = (home: string | null) => {
      clearTimeout(timer);
      pc.close();
      resolve(home);
    };
    const timer = setTimeout(end, PATIENCE, null);
    pc.onicecandidate = ({ candidate }) => {
      const home =
        candidate && homes.find(({ proof }) => candidate.candidate.includes(` ${proof.replace(":", " ")} typ srflx`));
      if (home) end(home.at);
    };
    pc.createDataChannel("");
    pc.createOffer()
      .then((offer) => pc.setLocalDescription(offer))
      .catch(() => end(null));
  });
}
