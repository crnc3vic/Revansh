/** Made by `vite.config.ts` from every folder in `games/`. */
declare module "virtual:catalogue" {
  const games: import("./catalogue.d.ts").ListedGame[];
  export default games;
}
