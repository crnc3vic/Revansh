# Second Hand

A working title. It has not been checked for trademarks. The catalogue called this game Last Card Standing, but a [small free game](https://marshburnchase.itch.io/last) already has that name.

**Pitch:** A big clock is the card table. Put your cards on it as its hand goes round, and knock back everyone who plays the same hour as you hold. Your last card only counts if it stands.

**Core verb and twist:** knock. There are no turns. A card that has just been played is not safe until the clock strikes again, and until then anybody with the same number sends it home at once. So the tensest moment is the last card: it lies on the clock for 3.5 seconds, and the whole room looks for a match.

**What the phone gives:** a secret hand, and a tap at any moment by up to eight people.

**Closest existing games, and what we do differently:** getting rid of cards first is an old family of games. Those take turns and match a colour or a number. Ours has no colours to match, no turns, no draw pile to fetch from and no cards that make others skip or draw. The clock decides what fits, and it moves on when nobody plays. The deck, the twelve skies on it, the birds and the rules are our own.

**Players:** 2 to 8, each for themselves. Bots fill up to four.

**Match:** five deals, about 4 minutes. Two players are quicker and play six. The last deal pays double. A quick match is one deal, about 45 seconds. The most points win. Players who tie for first place play one short deal with 3 cards and 9 seconds, and the others watch. If time ends it, fewer cards win, then whoever has been down to that number longer. If even that is equal, a lot drawn at the start decides.

**One deal**

1. Everyone gets their cards. The hand of the clock points at a random hour.
2. A tap on a card makes it ready. A tap on another card changes that, and a second tap takes it back.
3. The clock strikes about every two seconds. The ready card that is nearest ahead of the hand goes on the clock, and the hand moves there. A card may be 0 to 3 hours ahead. Equal cards go together. The others stay ready.
4. Until the next strike, a tap on a card with the same hour knocks it back at once. The knocking card takes its place and can itself be knocked. A card that was knocked back is dizzy: it cannot knock before the next strike. Everyone can see it from now on. Whoever taps two cards that do not match while a rival's card lies there cannot knock that card any more, so tapping every card does not replace looking.
5. If no ready card fits, the hand moves one hour by itself after 1.1 seconds, so every card gets its chance.
6. A last card has to stand for 3.5 seconds, and nothing but a match may be played meanwhile. If it stands, the deal is over. If it is knocked, its owner takes it back with one new card.

**Cuckoo:** a card for every hour. It knocks anything, or plays at the hour where the hand is.

**Rules and numbers:** all in `RULES` in `sim/rules.ts`.

| What                            | 2 to 4 players | 5 to 8 players |
| ------------------------------- | -------------- | -------------- |
| Cards of each hour, and cuckoos | 4 and 3        | 6 and 4        |
| Cards at the start of a deal    | 6              | 5              |

| What                                         | Number       |
| -------------------------------------------- | ------------ |
| Time between strikes, start to end of a deal | 2.2 to 1.6 s |
| Longest deal                                 | 75 s         |
| For each rival who has more cards than you   | 1 point      |
| For a last card that stands                  | 2 points     |

**Details that decide arguments**

- The nearest card goes first, not the fastest finger, so a slow phone costs nothing there. Knocks are the only race, and they have at least 1.6 seconds.
- Two knocks in the same step both count.
- When time runs out, a last card on the clock may finish its count.
- When nobody can draw, the played cards are shuffled into a new deck.

**Phone:** the kit's `hand`. Cards that fit now are bright, and the others say "Later". A chosen card says whether it is next or waits. The title says which hours fit. While a last card stands, only a match is bright. The phone does not point out other knocks: seeing them on the TV is the skill.

**TV:** the clock in the middle, with the hours in reach raised and lit. The card on it carries the shape of its owner. A ring shows the time to the next strike, and is red for a last card. The small pegs beside each hour are the cards of that hour: a dark one has been played. So a good player knows which last card nobody can match. Each player has a cuckoo clock in their colour with their shape, name, points, number of cards, and the backs of their cards. Known cards lie face up. The bird leans out when its player is ready, which says nothing about the card. The backs lie in random order for the same reason.

**Weaker, eliminated and late players:** nobody is out before the deal ends. A player who just taps any card still plays, because a ready card waits until it fits. Late players join the next match, as in every game.

**Bots:** they see what a person in their seat sees. They differ in how soon they react (1.2 to 2.6, 1.1 to 2.3 and 0.8 to 1.8 s), how often they notice a knock (20, 28 and 47%, and 45, 55 and 75% for a last card), and whether they choose the nearest card. Hard bots count pegs, keep the safest card for last, and hold back a card that can stop a rival.

**Look and sound:** carved, painted, wide awake. A workshop wall of painted boards, lacquered birds, brass, and a dial with twelve skies from midnight over sunrise and noon to sunset. Palette: `#27505a`, `#4b2617`, `#c98f35`, `#fff3d8`, `#1b1626`. The ticking of the clock is the drum, a music box plays over it, each hour has its bell and each bird its own two notes. A last card stops the ticking and starts a heartbeat.

**Performance risks:** eight birds and up to 60 cards. Cards are instanced by face.

**Out of scope for the first version:** teams, more special cards, a handicap.

## Balance

Bots only, measured on 2026-12-23. The rows about hard bots against others were measured on 2026-12-27, the rest with stronger bots than today's normal ones. Chance alone moves each share by a few points.

| What                                                                                                | Result                           |
| --------------------------------------------------------------------------------------------------- | -------------------------------- |
| Wins per seat, 2,000 full matches with 4                                                            | 23.1 to 26.9%                    |
| Wins per seat, 2,000 quick matches with 8                                                           | 11.3 to 13.4%                    |
| Length of a full match with 2, 4 and 8                                                              | 3:17, 3:30 and 3:58 on average   |
| Deals that end with a last card standing                                                            | all, in 200 matches of each size |
| Last cards played per deal with 2, 4 and 8                                                          | 1.3, 1.8 and 3.1                 |
| Matches with a play-off for 2, 4 and 8                                                              | 10, 7 and 4%                     |
| One hard bot against 3 normal, against 3 easy (400 matches each)                                    | wins 80%, 97%                    |
| One player who looks for matches, and one who tries cards, against 3 strong bots (800 matches each) | win 26%, 22%                     |
| One hard bot against 1 normal                                                                       | wins 98%                         |

Up to nine extra cards for the leader changed the share of the hard bot by 4 points at most, in 200 matches each. That is within chance, so there is no such handicap.

Before a knocked card became dizzy, two players could hit each other with the same two cards again and again. With eight bots only 37% of the deals then ended with a last card.

**Riskiest assumption, and how we test it:** that people look up from their cards often enough to see a knock. Only a real group can show that. Count the knocks in the first deals: fewer than two per deal with four people means that the phone has to help more.
