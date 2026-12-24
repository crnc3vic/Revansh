# Fuse

**Pitch:** Matchstick people run around a tabletop maze and drop fireworks on each other. The cord of every charge lies on the floor for all to see, but what is in the next parcel is a secret between you and your phone.

**Core verb and twist:** trap. A charge lays its cord over exactly the squares that it will burn, and sparks run along the cord to the charge. So the TV shows where and when, and nobody dies by surprise. Two things are ours:

- **Parcels are sealed.** A parcel gives you what _your_ phone says is next for you. Rivals see that you carry a trick, not which one.
- **Fire steals.** When your fire lights a rival's charge, that charge turns your colour, and its knockouts are yours.

**What the phone gives that a gamepad could not:** the secret next parcel and the secret trick, for eight people at once.

**Closest existing games, and what we do differently:** maze bombing is an old genre. Ours has no regular lattice of pillars, no round black bombs and no open power-ups. A knockout does not end your round. The world is a firework maker's table with matchboxes and walking matches.

**Match:** three rounds on three tables, in random order. The quick match is one shorter round. A round has two parts:

1. **Open play.** Knocked out players return after a moment.
2. **Lights out.** All boxes burst, and the table falls away ring by ring. A knockout is now final. It takes at most 13 seconds. Even whoever goes out first is back on a table within 20.

Most points win. If the best scores are equal, only those players play a decider: an empty table that starts with lights out. The last one standing wins the match. The others watch it for at most 15 seconds, on top of the round before.

**Points:** a knockout is worth 1, and 2 if the victim is the sole leader, who wears a crown. The last one standing gets a bonus. Your own fire costs you 1, never below 0. Everything in the last of several rounds counts double.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`. The ones that shape the game:

- A charge burns for 2 seconds. A match without upgrades walks nine squares in that time, so only a blocked way out is deadly.
- A charge lit by another goes off after 0.12 seconds. The eye can follow a chain.
- Matches move on rails between square centres. A thumb that is a bit early or late still gets the corner.
- A press of Drop or Trick counts for 0.12 seconds, so slightly early still works.
- A knockout costs your trick and one step of each upgrade. After the return you are safe for 2 seconds.
- Several fires can hit one player at once. Then every rival involved scores. Your own fire only counts against you when no rival's fire was there.
- Boxes with a ribbon hold a parcel. Everyone sees that before they decide.
- Every player's parcels come from the same bag of eight in a different order: two Long cord, two Spare charge, one Quick feet, and one each of the tricks.

| Trick | What it does                                                           |
| ----- | ---------------------------------------------------------------------- |
| Hop   | Jump two squares ahead, over anything. Fire cannot hurt you in the air |
| Snuff | Put out every charge within two and a half squares                     |
| Spark | Set off all your own charges now                                       |

**Phone:** a stick, Drop and Trick. The second button carries the name of the trick you hold, and is dim without one. The line above shows your next parcel.

**TV:** a fixed camera over the whole table. Each match has its player's colour on the head and the shape above it, larger at the start of a round. People on one square are drawn side by side. Scores stay in seat order at the top.

**Weaker, eliminated and late players:** a weak player returns after 2.5 seconds, always, and can win the bonus by simply staying away from trouble in the last 13 seconds. The crown sends hunters to the leader. A dropped phone is played by a bot, and gets its seat and points back.

**Bots:** they walk to parcels, boxes and rivals, and drop a charge only if they see a way out. Levels differ in how late they notice a new charge (500, 300 and 180 ms), how often they dawdle, and whether they read where a rival is going.

**Look and sound:** dark, warm, sparkling. A wooden table at night, muted walls and cardboard, so that only players, charges and fire have strong colour. Fire is a burst of paper stars in its owner's colour. Plucked bass and a tick like a burning cord, with drums added at lights out.

**Performance risks:** a chain of many charges at lights out with eight players: fire, sparks and falling squares together.

**Out of scope for the first version:** teams, kicking or throwing charges, more tables.

**Riskiest assumption, and how we test it:** that people look down at the secret line at good moments and enjoy knowing it. If they never look, the twist is dead weight. Watch four people play two matches, and ask afterwards what their last parcel was.
