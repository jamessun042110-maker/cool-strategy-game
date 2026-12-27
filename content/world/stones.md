# Fifteen loose stones

For Tempo, who lets them go, and for whoever builds what follows. A stone is a rare event set loose by how things stand and never by a date. At most one goes a month, and each at most once in a reign.

**What a stone may do.** It changes the ground people stand on: where the river runs, who is alive, what a place is good for. It never says what anybody does about it. Nobody is told that it was a stone.

**Three signs each,** seen 10 to 40 days before, in this order: `sign.stone.<id>.1` to `.3`. Every one of them also has an ordinary explanation. `stone.<id>.told` is how somebody tells the leader what has happened, and `old-tally` has `.owing` beside it. All of it stands in [`content/lines/world/stones.json`](../lines/world/stones.json).

**Every `when` uses goals that `packages/affairs/src/goals.ts` already answers.** The roles are bound at the first look at which everything holds, the first by id that fits, and stay bound as long as it holds. Tempo keeps the stone, its roles and that day in the `data` of its monthly due. Those not known from affairs:

| Role | Is |
|---|---|
| `l:$iron`, `l:$horses` | a place with that gift |
| `l:$upper`, `l:$crossing`, `l:$lower` | three river places in this order downstream, the middle one with the gift `crossing` |
| `l:$harbour`, `l:$shrine` | a place of that kind with at least 80 households |
| `l:$camp`, `l:$valley`, `l:$pasture` | on the yearly round of a moving people: the summer camp, the winter place, and the camp the way up leads to |
| `l:$far` | a place of the leader's more than 3 days from the seat where the leader has not arrived (`came`) for as many days as the stone asks. A visit between two looks counts |
| `l:$hungry` | any place with `store.short` in the last 60 days, for `long-walk` with at least 160 households and a shrine 8 to 14 days away |
| `b:$band` | a band that does not belong to the people whose place it stands in |
| `p:$priest` | whoever has the post `priest` at that shrine, or else its voice |
| `n:$moving`, `b:$riders`, `b:$host` | a moving people of this deal, a band with more than 60 horses, a band of a great power with more than 200 men |
| `p:$old`, `p:$head` | whoever held the place before, and the head of the power it answers to |

## What follows

| Stone | Has to hold, and for how long | What is so from now on | Whose work |
|---|---|---|---|
| `mine-out` | an iron place with 150 hands and in peace, 720 days | `gift` is null. Each month a twentieth of the households it had that day goes to the nearest place that has food (`moved-house`, as in hunger), until a third is gone. Whoever counted on its iron has to buy | Land |
| `river-moves` | a bank built at the place above, 360 days | the gift `crossing` and its tolls go to the nearest river place that has no gift and is not `l:$upper`. The bridge at the old crossing no longer counts: it leaves `works`, the links there are a day longer again, and floods shut them. Ties of Need that rested on the passage end with the news | Land |
| `claimant` | an old lord dead and another in the seat, 540 days | somebody of 20 to 30 comes to the largest place of `w:$ruler` besides the seat and says they are a child of the old lord. `claim.made`, and one honest person has seen proof. It is true in half of all worlds, and no screen ever says so. The nurse knows | Rivals, Court for the person |
| `old-dam` | no bank at the upper place, 80 hands below it, 720 days | on the day of the fact it breaks. `l:$lower` loses a fifth of its larders, its works and, if nobody there had heard a warning, two adults with names. A bank at `l:$upper` that was begun before then holds it for good. Whoever has the upper place could also open it | Land |
| `fever-road` | a crowded crossing on a moving people's round without grain in store, 60 days | in each place it reaches, one household of ten is ill for 15 days: so many hands fewer, and one ill household in ten is lost. People with names have `body.fever` by their own body. It goes along roads at foot pace with whoever travels, 15 days a place, and stops where the gate is shut for 20 days or somebody with `heal` 3 or more has worked for a watch. Guests carry it to the table | Court, Land |
| `horse-sickness` | a large band of riders at the horse place, 60 days | within 40 days every mounted band within 5 days of the place becomes two: half its men ride on, half are a band on foot. For two years no band within 5 days becomes `mounted` again, a rival's as little as yours | War, Land |
| `free-band` | a great power's host unpaid after its war, 90 days | if the captain's answer (war.md, section 13) is to take the men elsewhere, the band answers to nobody: `Band.of` is a new power, headed by its captain, whose seat is where he stands. It wants fields, bread or work, and will be a neighbour, a guard or a plague by how it is met. Otherwise the stone does not go | War, Rivals |
| `far-ship` | a harbour in peace with 120 silver, 360 days | the ship comes in month 4, whenever the stone was let go, and stays until month 6. The holder of every place with the gift `horses` or `iron` within 4 days may sell: 120 silver into its store, and the gift is null for a year. From month 7 on a silver buys half as many sacks in all these places, for a year | Land |
| `stays-down` | a ruler's band standing at the pasture, 90 days | the moving people does not go up. Its households are added to the valley place, whose voice is one of theirs from then on if they are the larger half, and the summer camp stands empty for whoever dares | Land |
| `fire-out` | the priest away from the shrine, 30 days | the fire that never goes out is out. For everybody of that people the ruler to whom the shrine answers has one deed for Name less, until fire is fetched from another shrine, whoever's land it stands on | Land, Mind |
| `old-tally` | a granary dug in the leader's own town, 30 days | half a tally, two generations old, for 900 sacks between this house and another ruling house. **The dice decide which of the two owes,** `.told` if it is the other, `.owing` if it is this one. It becomes a `vow` of the kind `promise` between the two present heads, with a negative date, and no custom of the hook `vow` ends it. The other half exists. Calling it in, forgetting it aloud or burning it are three different things to that house | Court |
| `better-hand` | the holder of a far place of the leader's ill, and the leader has not come there, 60 days | they die that day, and only the household sees it. Letters go on, written by the heir **in the heir's own way**: whoever reads closely can tell. It comes out on the first visit, or when somebody there is at rung 1 or 2 | Court, Voice |
| `in-your-name` | a far place of the leader's, 400 days | somebody has been there as the leader, for three days. They took the tenth and made one promise, and the place holds it as the leader's vow. Honour it, or tell them they were fooled | Court |
| `long-walk` | a hungry place, and a shrine under a ruler, 60 days | 60 to 80 households walk there and, after ten days, home again. They eat 12 sacks a day and take nothing. A place that feeds them gives its ruler a `kindness` with the holder and voice of `l:$hungry`. One that shuts its gate gives them an injury of size 1. At the shrine nothing happens | Land, Affairs |
| `well-dry` | a band that is not theirs, quartered at a summer camp, 60 days | the camp is empty for three years. Its households go to the nearest valley place (`moved-house`), and the people's round goes through that place instead, with its herds, in the growing season | Land |

**If the owner has not built what follows yet,** the fact alone is still worth something: people talk about it, and an affair may take it as its `since`.
