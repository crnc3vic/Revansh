/** Everything that people read in this game. The other languages have the same shape. */
export const en = {
  title: "Coin Grab",
  tagline: "Grab more coins than anyone else.",
  how: {
    goal: "Collect more coins than the others.",
    play: "Move with your left thumb. Tap Dash for a quick burst.",
    tip: "Everybody runs for the same coin, so a well timed Dash wins it.",
  },
  awards: { quickestFeet: "Quickest feet", coinMagnet: "Coin magnet", goodSport: "Good sport" },

  dash: "Dash",
  coins: (n: number) => (n === 1 ? "1 coin" : `${n} coins`),
};

export type Text = typeof en;
