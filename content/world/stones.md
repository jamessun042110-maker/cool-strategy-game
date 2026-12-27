# Fifteen loose stones

For Tempo, who lets them go, and for whoever builds what follows. A stone is a rare event set loose by how things stand and never by a date. At most one goes a month, and each at most once in a reign.

**What a stone may do.** It changes the ground people stand on: where the river runs, who is alive, what a place is good for. It never says what anybody does about it. Nobody is told that it was a stone.

**Three signs each,** seen 10 to 40 days before, in this order: `sign.stone.<id>.1` to `.3`. Every one of them also has an ordinary explanation. `stone.<id>.told` is how somebody tells the leader what has happened. All of it stands in [`content/lines/world/stones.json`](../lines/world/stones.json).

**Every `when` uses goals that `packages/affairs/src/goals.ts` already answers.** The roles are bound anew at each look, the first by id that fits. Those not known from affairs:

| Role | Is |
|---|---|
| `l:$iron`, `l:$horses` | a place with that gift |
| `l:$upper`, `l:$crossing`, `l:$lower` | three river places in this order downstream, the middle one with the gift `crossing` |
| `l:$harbour`, `l:$shrine` | a place of that kind with at least 80 households |
| `l:$camp`, `l:$valley`, `l:$pasture` | on the yearly round of a moving people: the summer camp, the winter place, and the camp the way up leads to |
| `l:$far`, `l:$hungry` | a place of the leader's more than 3 days from the seat, and any place with `store.short` in the last 60 days |
| `n:$moving`, `b:$riders`, `b:$host` | a moving people of this deal, a band with more than 60 horses, a band of a great power with more than 200 men |
| `p:$old`, `p:$head` | whoever held the place before, and the head of the power it answers to |

## What follows

| Stone | Has to hold, and for how long | What is so from now on | Whose work |
|---|---|---|---|
| `mine-out` | an iron place with 150 hands and in peace, 720 days | `gift` is null. A twentieth of its households leaves each month until a third is gone. Whoever counted on its iron has to buy | Land |
| `river-moves` | a bank built at the place above, 360 days | the gift `crossing` and its tolls go to the nearest place that is not on the bank's side. An old bridge stands over a meadow and joins nothing. Ties of Need that rested on the passage end with the news | Land |
| `claimant` | an old lord dead and another in the seat, 540 days | somebody of 20 to 30 comes to the seat's second town and says they are a child of the old lord. `claim.made`, and one honest person has seen proof. It is true in half of all worlds, and no screen ever says so. The nurse knows | Rivals, Court for the person |
| `old-dam` | no bank at the upper place, 80 hands below it, 720 days | after the third sign the next heavy rain takes it. `l:$lower` loses a fifth of its larders, its works and, if nobody was warned, people with names. Mended before (400 hand-months), it holds for good. Whoever has the upper place could also open it | Land |
| `fever-road` | a crowded crossing on a moving people's round without grain in store, 60 days | `body.fever` in one household of ten, and for named people by their own body. It goes along roads at foot pace with whoever travels, 15 days a place, and stops where a gate is kept shut for 20 days or somebody has clean water carried. Guests carry it to the table | Court, Land |
| `horse-sickness` | a large band of riders at the horse place, 60 days | half of all horses within 5 days die within 40. Riders become foot. For two years a horse costs four times as much, and a rival's riders are as rare as yours | War, Land |
| `free-band` | a great power's host unpaid after its war, 60 days | the band answers to nobody (`Band.of` is a new power without a place, headed by its captain). It wants fields, bread or work, in the order of its captain's code, and will be a neighbour, a guard or a plague by how it is met | War, Rivals |
| `far-ship` | a harbour in peace with 120 silver, 360 days | for one summer strangers buy horses and iron there for four times the silver. Everybody within 4 days may sell. In autumn silver is worth half for a year, and whoever sold their horses has none | Land |
| `stays-down` | soldiers of a ruler on the way up to the pasture, 90 days | the moving people does not go up. Its households stay at the valley place, a new half town with its own voice, and the summer camp stands empty for whoever dares | Land |
| `fire-out` | the priest away from the shrine, 30 days | the fire that never goes out is out. For everybody of that people the holder of the place loses one deed for Name, until fire is fetched from another shrine, which stands on somebody else's land | Land, Mind |
| `old-tally` | a granary dug in the leader's own town, 30 days | half a tally, two generations old: another ruling house owes this one 900 sacks. A `vow` of negative date, dealt on that day. The other half exists. Calling it in, forgetting it aloud or burning it are three different things to that house | Court |
| `better-hand` | a holder of the leader's was ill, and the leader has not been there, 90 days | they died in the first ten of those days. Only the household knows. Letters go on, written by the heir **in the heir's own way**: whoever reads closely can tell. It comes out on the first visit, or when somebody there is at rung 1 or 2 | Court, Voice |
| `in-your-name` | a far place of the leader's that they have not seen, 400 days | somebody has been there as the leader, for three days. They took the tenth and made one promise, and the place holds it as the leader's vow. Honour it, or tell them they were fooled | Court |
| `long-walk` | a hungry place, and a shrine under a ruler, 60 days | 300 to 400 people walk there, 8 to 14 days through two powers' land. They eat what they are given and take nothing. Each place on the way feeds them or shuts its gate, and that people keeps count. At the shrine nothing happens | Land, Affairs |
| `well-dry` | a band quartered at a summer camp, 60 days | the camp cannot be used for three years. The people's round goes through the nearest valley place instead, with its herds, in the growing season | Land |

**If the owner has not built what follows yet,** the fact alone is still worth something: people talk about it, and an affair may take it as its `since`.
