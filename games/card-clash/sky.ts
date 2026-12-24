/** Each hour has its own sky, from midnight at 12 over sunrise at 3 and midday at 6 to sunset at 9. */
export const SKY = [
  { top: "#3a2f6e", low: "#7d5aa6" },
  { top: "#5a3f86", low: "#d97b9a" },
  { top: "#8a5a9a", low: "#ffb07c" },
  { top: "#6f9fd0", low: "#ffd9a0" },
  { top: "#3f9fdc", low: "#bfe9f2" },
  { top: "#1f8fe0", low: "#8fdcf5" },
  { top: "#2f9fc8", low: "#d3efc9" },
  { top: "#e0a040", low: "#ffe08a" },
  { top: "#e0603a", low: "#ffbe5c" },
  { top: "#a83a55", low: "#f08a4f" },
  { top: "#56306a", low: "#b8527a" },
  { top: "#141c48", low: "#3a4a92" },
] as const;

export const skyOf = (hour: number) => SKY[(hour + 11) % 12] as (typeof SKY)[number];
