/** Every `games/<id>/photo.jpg`: a real moment of a match, 800 × 450. `pnpm photos` takes them. */
const found = import.meta.glob<string>("../../../../games/[!_]*/photo.jpg", {
  eager: true,
  query: "?url",
  import: "default",
});

/** Undefined for a game that has none yet. */
export const photoOf = (id: string): string | undefined => found[`../../../../games/${id}/photo.jpg`];
