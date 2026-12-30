# Tin Medal

![The Chase](../../docs/images/tin-medal.jpg)

**Pitch:** Wind-up tin toys hold their own games day on a workbench. Four short disciplines, each with different controls, and then one chase that decides everything.

**Core verb and twist:** time it. Every discipline is about the right moment, but each asks for it with another movement of the hand. The twist is what you win: not points, but seconds. They are your head start in the last race, so the best athlete runs in front, everyone sees by how much, and the first toy over the line takes the medal.

**Closest existing games, and what we do differently:** athletics games reward hammering a button and make people take turns. Here everyone competes in every event at the same moment, hammering is the slowest way to run, and no table of points decides the end. A head start for the final comes from real sports such as modern pentathlon.

**Players and modes:** 2 to 8, everyone for themselves. Bots fill the field to six.

**Match:** four disciplines in random order, then the Chase. About four minutes. The quick match draws two of the four and runs a shorter Chase.

| Event     | You do                                                                         | It counts                                   | Phone         |
| --------- | ------------------------------------------------------------------------------ | ------------------------------------------- | ------------- |
| Tin Dash  | Step left, right, left. Tap when the badge over your head is full.             | The better of two runs                      | Two buttons   |
| Hammer    | Hold to spin faster, let go when the hammer will fly up the field.             | The longest of as many throws as you manage | One button    |
| Stones    | Flick a stone at the rings. Stones knock each other away.                      | All your stones, where they lie at the end  | Flick         |
| Tin Tower | Keep the tower upright with the stick. Add a tin whenever you dare.            | The tallest tower that stood for a second   | Stick, button |
| The Chase | Jump the hurdles, duck the bars. A clean one gives a push, a miss costs a lot. | First over the line wins the match          | Two buttons   |

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

- First in an event earns 1 second. With four or more players the last earns nothing and the others lie evenly between. With two or three players each place is worth a third of a second less than the one before. Equal marks share. No mark, no seconds.
- Nobody starts the Chase more than 4 seconds behind the first toy.
- Steps in the Dash count fully within 45 ms of the beat, and lose most of their push 165 ms away from it. The beat quickens as the toy speeds up. Both buttons at once count as one step.
- A faster spin throws further but leaves less time to aim. Holding for more than 5.5 seconds makes the toy dizzy. Every spin starts at another angle, so counting does not help.
- In Stones everyone has 6 seconds for each flick. Waiting to see where the others go is allowed, and so is running out of time.
- A taller tower falls faster. The next tin can follow after a second, when the last one counts. The draught that pushes it is the same for everyone.
- Every lane of the Chase has the same obstacles, drawn anew for each match.
- When the winner is home, the others have 8 seconds.

With six equal bots, stronger bots than today's normal ones, the toy that starts the Chase first wins about 54% of 120 full matches, and one hard bot among three normal ones wins 89% of 150. A match takes about 3:10.

**Tie-break:** within an event, whoever reached the mark first is ahead, and in Stones the closest stone. In the Chase the crossing is measured between two steps of the simulation. If even that is equal, a lot drawn at the start decides.

**Phone:** one layout from the kit per event. The line of text shows only your own mark, and in the Dash whether you step too early or too late. Between events it shows your head start. A press before an event starts makes your toy hop, so you find yourself.

**TV:** one fixed camera for each event, and one that follows the field in the Chase. Every toy carries its colour and its shape. The marks stand along the top and never change order.

**Weaker, eliminated and late players:** nobody is ever out. Throws and towers can be repeated until time is up. A weak player still starts the final at most 4 seconds behind and can profit from every stumble in front. Someone who joins late plays from the next match, and a bot takes over a dropped phone.

**Bots:** they use the same inputs. The three levels differ in how exactly they time, how fast they correct the tower, and how greedy they are. See `bots.ts`.

**Look and sound:** printed tin, workbench, evening. Glossy enamelled toys with a turning key stand under one warm lamp, on a lithographed metal sheet with rivets and folded edges. The crowd is only printed. The world is dark teal, cream and brass, so the player colours are the brightest things in the picture. Music is a small clockwork march.

**Most expensive moment:** Stones with eight players, with 32 stones and eight toys on the sheet.

**Out of scope for the first version:** choosing the events, teams, swinging the phone.

**Riskiest assumption, and how we test it:** that people learn four controls from one short card each. The test is one evening with four people who have never seen it: does anyone ask what to do after the first five seconds of an event? Second: whether the flick strength for Stones fits real thumbs.
