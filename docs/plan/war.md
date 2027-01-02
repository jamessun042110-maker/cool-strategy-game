# War: companion specification

> **Since 2 January 2027** everybody rides, and bands are made of counted things. Of this page:
>
> | Holds | Holds, with new content | Gone |
> |---|---|---|
> | what a war is for (2), the call and the muster (3), how a battle comes about or is refused (5), nerve and weight (7), the captain becomes himself (9), if your part breaks (11), prisoners and ransom (in 12 and 13), cases (15), the proof (16) | the eve (6) and the battle (8): five tasks (hold, shoot, draw, wait, strike), arrows and spare horses. What the player sees (10): the field, one sentence and at most one question for each step. The hour after (12): the rule for the spoils, and the decision about the beaten ([conquest.md](conquest.md), section 5) | foot against riders, on the first map. Food by the sack (4): a band lives from its animals and from grass. Sieges (13) wait for the walled countries |
>
> A step is called **an hour** in every text, and a battle is a long day. *Breath* is a word of the code. What a band is made of and how its numbers work in a battle of 400 against 600 is worked out by War and goes into this page when it is built.

*For War and Screens, and for whoever answers `fill` in Mind. Where this file differs from [PLAN.md](../../PLAN.md) on what the player experiences, PLAN.md wins.*

Every number is a first guess and belongs in `tuning/war.json`. A **part** is the left, middle, right or reserve of a field (`PartId`). A **place** is always a town, fort, shrine, harbour or camp. Sacks, hands, silver and months are those of [land-and-rivals.md](land-and-rivals.md), weapons and tools those of [things.md](../taste/things.md).

## 1. What War owns

| Thing | Carried by |
|---|---|
| A war | The fact `war.called`, named in the `cause` of all that follows |
| Its aim, muster and term | `Sentence`: `aim`, `about`, then `at` and `by` for the muster. `Act.until` is the term, `Act.give` the share promised |
| Who said what | `war.calls[].answers`, the truth. What you were told is a `Heard` |
| Men under arms | `Band`. With `from` null it is the paid guard, or hired men if `homeBy` is set |
| A host | The bands with the same road and `due`, and no object of its own |
| A battle | `Field`: breath 0 is the eve, 1 to 10 the day, 11 to 13 the hour after. In a field of one front `fronts` has one entry, the middle |
| A siege | `war.sieges`: the place, who lies before it, since when, half rations, the standing offer |
| People held | `war.taken` for those with a name, `war.captives` for the others |

War answers `call`, `yield`, the six verbs of the field, and sentences with the aim `take`, `raid`, `burn`, `chase`, `escort` or `cross`. On `set-out` it puts the bands in `act.say.means` on the road and makes `band.left`, on `came` it makes `band.arrived`. A `yield` makes `yielded`, also by letter, and a place it names answers to the other side from then on. War never writes a stock or a place: it makes `stock.drawn` or `place.burned`, and Land subtracts. Land listens for `war.called`, `band.arrived`, `band.left`, `stock.drawn`, `field.won`, `field.lost`, `raid.done`, `siege.set`, `gate.opened`, `place.burned`, `yielded`, `person.taken` and `person.died`, so those names are fixed. What people read in `enemy-in-sight`, `field.won`, `field.lost`, `raid.done`, `place.burned` and a garrison put in are their `charges`, and [people.md](people.md), section 4, gives them. Only Tempo stops the clock. War knows no letters or types. It asks `MindApi` and carries out the act that comes back. Customs with the hook `call` are functions in `packages/war/usages/`.

A part's `memo` holds what only the battle needs, such as its moves so far, whether it has gone forward, and until when help or your return is promised. A rider, a standard or a reserve on its way is a `Due` with the act in it.

## 2. Saying what a war is for

| You name | Example | Who takes it as pressed on them (F) | You can stop when |
|---|---|---|---|
| one place | the toll house at Sarnwall | its holder and their ruler, size 1 | it is yours |
| one place of yours, to keep it (`hold`) | Larkacre stays with us | whoever comes for it, size 1 | the host that came has gone home or yielded, and the ten days below count from then |
| one ruler | Ormec gives back the valley | that ruler and all who have a Word with them, size 2 | they yield, swear or are gone |
| no end | no more kings on this river | every ruler within 10 days, size 3 | nobody can say |

The call makes a `promise` vow: this aim, this term. Going on for ten days after the aim is met, or taking a place you did not name, breaks it for everyone who came. You may lie about it. A new aim needs a new call.

## 3. The call and the muster

Your riders carry the call, and each holder they reach sends it on by their own rider. Each person decides in the minute it reaches them (`news`). War puts the act to `mind.decide`.

| `does` | `answers` | What comes |
|---|---|---|
| `as-you-would` | full | the holder in person, with a third of the hands at home, or half if the first reason is `want` or `fear` |
| `own-way` | full | as many, with the day, the captain or the road changed by `fill` |
| `usual` | full | a third, within 3 days' march and 40 days' service. Beyond that as `short`. Whoever is firmly yours answers so without any other reason ([people.md](people.md), section 6) |
| `asks-for` | none yet | a rider with the request. Granted before the day: full. Otherwise: excuse |
| `says-yes-does-little` | short | a letter that says yes, and a sixth of the hands |
| `refuses` | excuse | a letter with the strongest reason they can say aloud |
| `stalls`, `leaves` | silent | nothing |

The margins of holder and voice (Land, section 6) set the best answer possible: *full* if both are at least 1, *short* if the lower is 0, *excuse* below that. Take the poorer of this and the holder's own answer.

**Telling the enemy** is a second act on top of any answer, full included. If the enemy is a `door` for them, or had an envoy there within 60 days, War asks `mind.decide` as though that ruler had asked to be told. If they would, a rider leaves, whom people along that road may have seen.

**The muster** (`mustered`) shows the standards in order of arrival. `men` is `guessed` by eye and rounded to 50, or `counted` if somebody spends a watch on it. `missing` lists everybody called whose standard is not there. All who came see the same field and count each other. Those who came last time and were not called hear of it (`call.not-asked`).

`wouldCome` returns what that ruler *believes*, from last year's answers as they heard them. `strength` is the truth and serves only the thirty years after.

**Your own town** answers through its voice, because you are its holder. It sends a third of the hands at home, half if the voice answers `as-you-would`, a sixth if the voice's margin is 0 or less. A town of 420 households sends 140, 210 or 70, besides the guard.

**When you are called,** by the power over you, an ally or a league, the call is a demand that closes on the last morning from which your men can be there in time. You answer with `promise` (full: what your own town would send you), `offer` (short: fewer men, or 3 silver for each), `refuse` (excuse) or not at all (silent), and it is read like any answer. Your men go under you or a captain you name. The others count them at the muster, and the council gives you a part and a sentence.

## 4. Marching, food, going home

- **Pace.** One marching day a day, half with carts (a quarter on tracks, none over a pass). Boats as Land says. A march goes one link at a time, so a host is seen at every place it passes and can be turned back on the road.
- **Food.** `Band.food` counts man-days, 30 to a sack. A man carries 10 days. A cart holds 20 sacks and takes 2 hands, a boat holds 200. Nine hundred men eat 30 sacks a day, so ten days more need about 17 carts, emptied first because carts lose a tenth every five days.
- **Eating where you stand.** A host may take one sack a household from a place every five days, but not from a place it lies before. That is a burden there, whoever rules it. Buying is not.
- **Hungry** means less than three days of food. At nothing, each captain decides every third day whether to go home.
- **Home.** `homeBy` is the first day of month 7, the cut, less the days home, or the end of the term if that is earlier. That morning the band leaves. You may ask its captain to stay, as an ordinary `ask`, at the price Land sets: 40 sacks for each hand that misses the whole of month 7, fewer days in proportion, and a burden. The guard, hired men and herders have no harvest.
- **Hands sent with a sentence.** Without a call you can send up to 40 hands of your own town at a time, as the `means` of one order. At `set-out` War makes them a `Band` under whoever carries the sentence, and once they are home it ends. More than 40 need a call.
- **Sent with a band.** `escort` goes with people or goods to `at`, and whoever attacks them meets the band. `cross` ends on the far bank, after a field if somebody holds the crossing. `chase` follows a band or a person while the food lasts, catches whoever is slower, and fights as in a raid. For `burn` see section 12, for `raid` and `take` section 13.

## 5. How a battle comes about, and how it is refused

When a host at war comes within a marching day of a host, a leader or a place of the other side, War makes `enemy-in-sight` there, once for each host and place on one march, and Tempo stops the clock. If the leader is elsewhere, a rider leaves within 240 minutes. Ten unknown armed men within half a day of a leader make it too, with `of` null. Each may wait, go, attack or send word. If both stand at the same place at nightfall, there is a field next morning. A garrison is no host: a place that has only a garrison is stormed or besieged (section 13). A host may go in behind a bank or a wall that answers to its side. Then it counts as garrison and closed roads do not catch it, until the morning on which it comes out, and that is the field. An open place shelters no host. **Refusing** costs a marching day backwards and makes `field.refused`, which both hosts and the two nearest places see.

A host is **caught** and cannot refuse in three cases:

1. Part of it is over a river. Those across stand in front, the rest are the reserve, which joins in breath 4 at the earliest, once it is loosed.
2. It is hungry, and no place within reach of its food would feed it.
3. The enemy holds every road out.

It then has no eve, only the council. If more than half the captains find going back shameful (`mind.decide`), the leader may still go, but each captain decides whether to come.

## 6. The eve and the plan

The eve is what is left of the day before, at most four watches. Each of these takes one:

| Watch | What it gives |
|---|---|
| Walk the ground | the truth about the fronts, and your choice of which part gets the best of it |
| Sit with a captain | how they are at close quarters, and a full sentence for them |
| Question a prisoner | one claim about who stands where, or about one of their captains |
| Be seen among the fires, and sleep | the part with the lowest nerve gets 1 more |
| Send to one of theirs | an `offer`. It works only on somebody who already had a reason, and may be shown to their leader |
| Meet their leader between the lines | an ordinary meeting |
| Name an omen | only if somebody is muttering. Otherwise bands of that people start 1 lower |
| Dig | one part stands as on a bank (section 7). Needs 100 hands |
| Light more fires than you need | across the water they count half as many again. Needs 20 hands |

Work through the night, and in breaths 1 and 2 you can only `stand` or `shout`.

**Their fires.** On the eve you see the fires on the other side and can count them, one for about ten people. The page shows the fires and no number of men, and somebody at the council says once what a fire usually stands for. Both sides can light more than they need, and a leader who has been told that fewer stand there than there are fires plans by the fires (`Claim`, `seen`). Whoever had somebody near the water that day, or questioned a prisoner, may hear the truth from that person: "That's two fires for every pot they've got." It is built after everything else in this section (Taste's idea).

**The council at nightfall is free.** You give bands and a captain to each part, say where your standard will stand, and give each captain one sentence: an aim and **one** clause, a *do not* or an *if*. Both clauses, or a reason, need a watch with that captain.

The council opens with last year's plan filled in, or else with that of your oldest captain: the strongest band in the middle, the smallest in reserve, the others left and right, each under its own captain, all told to hold, or to take if that is what you came for. You may change or leave every part of it. A band of 80 or more can be split into companies of at least 40, each a `Band` of its own with a named captain.

**A small field.** If either side has fewer than 300 men or fewer than three captains, there is one front and a reserve.

An *if* comes true when the thing has happened in the captain's own part, beside it, or to a standard. From then on the captain follows its `then`. "If my standard moves left, stay where you are" is `{ sign: { that: 'moves', who: you, what: 'x:left' }, then: 'hold' }`. "I am coming back" adds a vow with a time (section 8). With an *if*, the reserve can go in without you.

## 7. Nerve and weight at the start

Each part starts at nerve 3. If its bands differ, use the worst.

| +1 | −1 |
|---|---|
| fed today with three days in hand, and paid if paid men | one of these is missing |
| the captain is from their place, or stood with them on an earlier field | set over their own man within 30 days, or ran before their eyes |
| you kept a promise to their holder or captain within two years and broke none | one is broken and unmended |
| your standard begins the day there | `homeBy` has passed |

Add what the eve gave or took (section 6), then keep the result between 2 and 5. **Weight** is men times ground, in hundredths:

| | Foot | Mounted |
|---|---|---|
| Standing | 125 | 100 |
| Standing on a bank or slope, until they first go forward | 150 | 100 |
| Going forward | 100 | 150 |
| Going forward through water or mud | 75 | 50 |

A narrow front (gate 200 men, ford 300, pass 400) counts no more than its *width*, and mounted men going forward there count 50. Ground is dealt with the region, keyed by place and front, and is the same on every visit.

## 8. The battle

Each leader has one act a breath, one reserve, and the riders who are with them, four at most, each for one ride.

| Act | Effect |
|---|---|
| `stand` | This breath the part you stand in loses nothing because a neighbour went |
| `ride` | You are nowhere this breath and in the new part in the next |
| `send-rider` | Arrives next breath with a new sentence, or with the promise that the reserve is coming |
| `loose` | Once, to one part. With one front also round a side, to the empty left or right, unless the front has a width. It goes in now if you stand with it, otherwise next breath. Your standard stays where it is |
| `shout` | The captain beside you gets a new sentence now, or is told that you are going, with or without a promise to return |
| `break-off` | Parts that still keep their sentence step back for two breaths and are off, whole, and an unspent reserve leaves with them. The others run |

A captain has been **told** if the *if* names your standard or you shouted it in an earlier breath.

```
FRONTS  my left faces their right, middle faces middle, my right faces their left
BESIDE  left and right: the middle.  middle: both.  reserve: all three
state   line | broken | off | away | spent. With one front, left and right begin as spent
open(p) the part facing p is not in line, or it turned or gave last breath
quiet   breaths in a row without contact, from breath 2 on

breath(t):     // what steps 1 to 5 give and take is added up and lands in step 6
1 ARRIVE
  a reserve loosed last breath joins; a rider's sentence replaces the old one;
  "help is coming" sets helpBy = t + 2; a part away since breath t - 3 is in line, gone = true
  join(p): p in line:  p.men += reserve.men; +1 "fresh men" if p has lost nerve today; if helpBy: +1, clear it
           otherwise:  p gets the reserve's bands, captain and nerve, gone = true,
                       aim hold, or take if it went round a side
           reserve = spent
  a standard that rode now stands in p: if backBy: +1, clear it. else if it has not stood here today: +1
2 CHOOSE  both leaders choose, each from their own View; then both acts apply
  stand: firm = the part where the standard is
  ride:  p = the front left, if any. promised a return: backBy = t + 3. else not told: -1 "standard went"
3 MOVE    each of left, middle, right that is in line picks one move
  n = a front beside p where the enemy is in line and neither turned nor gave last breath
      (lowest enemy nerve, then fewest men, then left before right)
  keeps = nerve >= 3, or nerve == 2 and (the standard is here, or helpBy, or backBy)
  breaking off:      keeps ? give : run
  keeps and open(p): the facing part broke, p had fought, not yet tempted: fill() decides on chase
                     otherwise: told take and n exists ? turn(n) : hold
  keeps:             take is press, hold is hold, come-back is give
  otherwise:         fill() with every gap open: section 9
4 MEET    never in breath 1. for each front f:
  here[s] = the part that belongs there if it holds, presses or charges, and parts turning onto f
  skip f unless both sides are here and somebody presses, charges or turns
  met[f] += 1;  every part here that did so: gone = true
  W[s] = sum(men * ground) / 100;  if men > width: W = W * width / men
  4 * W[heavy] <= 5 * W[light]:  if met[f] is even, every part here -1 "even fight"
  otherwise: every light part here -1, or -2 if W[heavy] > 2 * W[light] "outweighed"
  a part charges: every enemy here -1 "charged"
  a part turns, first time today: every enemy here "struck from the side":
      -2, or -1 if those who turn are fewer than one man to four of that enemy,
      or 0 while that enemy's reserve is unspent
5 FEAR    each part in line, also one that has just arrived, and the reserve:
  each part beside it that went last breath: -1, unless this part is firm
  helpBy < t, or backBy < t: -2 "nobody came", clear it
  it charged last breath, does not charge again now, and the part facing it is in line, the same men or not: -1 "charge failed"
6 LAND    all at once
  nerve = clamp(nerve + clamp(sum, -3, +2), 0, 5);  run sets 0
  nerve 0: it held, not yet asked, and fill() answers `stand`: nerve = 1
           otherwise broken, and it "went" this breath
  gave two breaths running: off, and it "went" this breath, whole
  chase: away
7 END
  standing = parts in line or away, and an unspent reserve counts as one
      (none of them with fewer than 15 of every 100 men its side has)
  least = 0 in a field of one front, otherwise 1
  standing <= least and no reserve on its way: beaten.  both sides: nobody holds the field
  after breath 10: the side with more standing holds the field, equal: nobody
  quiet = 3: both go back to camp
  one front that has met, instead of the last two: the side whose front has the higher
      nerve holds the field (gone: 0), equal: nobody
```

**A part needs men.** With fewer than 15 of every 100 men its side has, a part does not count as standing, gives nobody heart by joining, and frightens nobody from the side or by charging. Otherwise one man kept back, or one man sent round the side, would win the day.

Divisions round down, and there are no dice. Every loss of nerve is a fact with its cause, and when you ask why a part went, somebody tells you one of them.

**Under somebody else's standard** you are the captain of one part, with one act a breath. Your part keeps its sentence at every nerve. You may `stand`, `shout` another aim to it, `send-rider`, `break-off` with it alone, and in the reserve `loose` yourself unasked. You cannot `ride`. Going against your sentence is `order.bent`, before everybody. Your standard counts in your own part.

## 9. The captain becomes himself

At nerve 2 the **first letter** acts, before everybody's eyes. At nerve 1 the letters have gone and the **type** acts, by its group. A captain with load 7 or more goes straight to the type. Mind implements this table inside `fill`. War passes the captain's sentence with every part in `left`, venue `hall`, and a `State` whose `war.field` is the field in question.

| Nerve 2 | Nerve 1 | Act returned | Move |
|---|---|---|---|
| D | ESE EIE LIE LSE | `order`, take, the part opposite | **charge** with everything at what stands opposite |
| C | ILE SLE SEE IEE | `order`, take, another part | **turn**: leave the front and strike the next enemy part from the side |
| N | LII LSI ESI EII | `order`, hold | **hold**, whatever the sentence said |
| H | SEI IEI ILI SLI | `order`, come-back | **give**: a step back, and after two breaths off with everybody alive |

- A charge at an open front becomes a turn, a turn with no `n` a charge. If neither is possible, hold.
- When a holding part would go, War asks once more. LSI and ESI answer `stand`, once a day, because force wakes their own ground. LII and EII return no act, because force is their brake.
- Chasing is Mind's *temptation* (people.md, section 7), which a *do not* makes less likely.

**Their captains and leader follow the same rules,** with one act a breath and a `View` no better than yours. War chooses for every leader but you: the reserve goes to a part that went, then to the lowest part at nerve 2 or less that has met the enemy (both times middle, left, right on a tie), then, in a field of one front, round a side once the enemy's reserve is spent. Otherwise they stand. A battle you do not attend runs through the same code in the minute it would end. A leader goes forward only if he believes that he has five men to four, or three to two against a bank. A leader whose first letter is D goes forward at even numbers. Otherwise he waits, sends word or refuses.

## 10. What the player sees

| Nerve | `stance` | Drawn |
|---|---|---|
| 5, 4 | `straight` | level stitches, even gaps, standard upright |
| 3 | `leaning` | the line slants away from the enemy |
| 2 | `bunching` | gaps close round the standard, the ends thin out |
| 1 | `leaking` | single figures behind the line, facing home |
| 0 | `running` | thread pulled out along the way home |

- In a front part you see it and the part facing it, tightly sewn. In the reserve you see your three parts from behind, and only whether each stands or runs. While you ride you see nothing.
- One rider reaches you each breath, from the unseen part that has changed most since its last word (middle, left, right on a tie). He says how it stood a breath ago, one step too well if his captain is on silence rung 3 or 4.
- A breath is shown one change after another, left to right. No number, bar or arrow appears.

## 11. If your part breaks

You get one breath. **Ride,** and you are with the reserve or behind the field. **Stay,** and once a day the part holds at nerve 1 for another breath, if two of these are true: you kept a promise to these men and broke none, you sat or slept among them on the eve, you have stood in a line with them before. Otherwise you are in the hands of the captain opposite, and `mind.decide` puts your `yield` to him.

- Any answer except `refuses` takes you alive.
- `refuses` kills you only if somebody on your side already knew why he would, and then one of them says so before you choose: "Those are Haddo's. His brother is in your ditch." If nobody knew, you are taken. Your death ends the reign, in whatever year it comes.
- You are **wounded** if you stayed in a part that lost 2 or more in that breath. You cannot ride, and you go home at a cart's pace.

Named captains go through the same steps, with `fill` choosing.

**The guarded tent.** The game goes on, with you in `war.taken` and `View.captive` set. You may ask, tell, offer, promise, swear, threaten, refuse, yield and wait, and you know what visitors tell you. At home your last sentences are filled by whoever holds them, and Force and Name ties are weighed again as the news arrives. The captor has a card like anybody, and once a month says what he wants. Terms, an exchange, a rescue, a guard with a reason or his own fall can end it. After 360 days he must let you go.

## 12. The hour after

Three breaths, six places. Each is an open fact (`after.*`), and you `go` to it: `came` says you are there. Where you do not go, whoever is nearest, whose name is shown, acts by `fill` on the last thing you said about it. "No plunder" holds where somebody stands who would enforce it.

| Where | What can be done | Facts it leaves |
|---|---|---|
| The pursuit | call them back, let them run on, offer quarter | how far, how many were run down, who gave or refused quarter |
| The baggage | stop it, share it by a rule | what was taken, by whom, before whom |
| Their leader | take the `yield`, set terms, let him ride | yielded, to whom, or got away. He waits one breath |
| Your wounded | walk among them, give them the carts | who was fetched, and who lay there till night, by name |
| The open gate behind | go in first, stand in it, leave a captain, or order the town burned | who went in first, what they took, or `place.burned` |
| The captain claiming the credit | `name` whose deed it was, or say nothing | what was said, before whom |

If you lost, the six are the road (keep them together), the crossing (hold it until they are over), the captain who still stands, those who cannot walk, the baggage, and their messenger.

**Burning a place** is the aim `burn`, for a captain whose band is inside the gate. `mind.decide` settles whether the captain does it. It takes a watch and makes `place.burned`. One household in ten is lost, the others go to the nearest place that takes them in and does not answer to whoever burned it, larder, store and works are gone, and nobody gains anything. Everybody with kin there has an injury, and every holder who hears reads it as `warning` or `insult`.

**The count** is made when the day is over, and no weight changes by it before. Each breath of contact costs a part 1 man in 100, or 2 if outweighed. A broken part loses 5 more, then 10 if chased on foot or 20 on horseback, half that if somebody stopped the chase. Where quarter is offered, the men the chase would have cost are taken instead, and stand in `war.captives`. Of its other men a third go home, and the rest find their standard within three days. The baggage is the food that is left and one silver for every ten men the host began with, out of the chest of whoever led them, as far as it reaches. For each place that lost ten or more, somebody is named and missed.

## 13. Raids, sieges, prisoners, the guard, the end

**Raids** are fought by whoever you sent: one front, no reserve, no leaders. At a place the garrison stands against them, and where there is none there is no field. After four breaths the side with the higher nerve holds the field. A raid brings home a sack for each man and two for each rider, or a silver for every four sacks if there is a chest, out of the store first and then out of the larders. You get **two accounts**: the captain's rider, and somebody with nothing to gain, perhaps from the raided place. The raid leaves five to seven facts. Each teller gives the three that weigh most in their own `Reading`, except any they are silent about. The two share at least one fact and differ in at least one. They arrive on different days, and no screen compares them.

**Sieges** run on the map, in the gear that [time-and-trouble.md](time-and-trouble.md), section 4, gives, and stand in `war.sieges`. A siege needs as many men outside as the garrison and half the hands at home together. On the morning on which fewer than that are outside it ends, and the place eats, reaps and sends riders as if nobody were there. Every five days Land takes what they have eaten out of the larder inside, and each time a sixth off step 3 of its month. A household eats four sacks a month and each man of the garrison one, or half of that if the holder orders it: 420 households with 4,200 sacks, an empty store and a garrison of 60 last about 72 days, or 145 at half. With larder and store empty, Land runs its rule for hunger (section 4 there) inside every five days: one household in fifty is lost, and `starved` names two adults of them. Outside, section 4 of this file applies, and after 30 days sickness is a roll of the body, with signs a week before. War makes a `sign` when a larder has a quarter or ten days left, when relief is five days off, and when somebody inside sends word.

Every five days your standing offer goes through `mind.decide` to the holder, the voice and whoever keeps the gate. The first who accepts and can reach a gate opens it (`gate.opened`). The reasons are on their cards, and somebody outside knows some of them. A margin of at least 1 toward their own ruler speaks against it (`tie`, [people.md](people.md), section 6).

**To `take` a place** within five days (`by`) is an assault, with a later day a siege (`siege.set`). If the day was left open, the captain fills it in. **An assault,** with ladders and a ram, begins at 06:00 on the morning after the host has come, and is one front. Its width is 200 at a bank or a wall and 400 at an open place. On the wall stand the garrison and half the hands at home. Standing men count 125 in an open place, 150 behind a bank and 200 behind stone, attackers 75, riders too. Two hundred men usually carry a place with fewer than 96 defenders and no wall, 80 behind a bank, 60 behind stone.

**A place is taken** when your band is inside and `gate.opened` is made. From then on only Force holds it, until its people get another reason (land-and-rivals.md, section 5). The warden of one town can storm a camp, a fort or a small town. A larger one with a wall falls to whoever wins the field before it, to hunger, or to somebody who opens.

**Prisoners** are ransomed, released or, if they agree, settled. Nobody is sold or made to work, and no `Form` offers to kill them. Named ones stay under a roof and can be spoken to. The others are counted by home place, eat a sack a month and need one guard for ten. Ransom goes through their holder, 3 silver a man, or by exchange. Release may ask for an oath not to fight for a year. Settling needs empty land and the consent of whoever speaks for them. Holding them beyond 180 days injures each home place.

**The paid guard.** Yours starts at 60, those of the others by [land-and-rivals.md](land-and-rivals.md), section 2. It costs a silver and a sack a man each month. You set its size by an `order` to its captain with the aim `spend`, `about` the band and *n* men in `want`: down at once, with that month's pay, and up by at most 30 a month, to 1,500. Hired men cost 2 silver a month and have a `homeBy`. `Band.unpaid` counts the months in which more than a tenth of the pay is missing. After one the captain says so, after two the men count as unpaid in section 7, and after three `mind.decide` settles whether the captain stays, asks or takes them elsewhere.

**A war ends** when the aim is met and the host turns home, by a treaty vow, when the men have gone home, or when a head is dead or taken and nobody takes up the aim. `war.over` says which. Ninety days without a host in the field also end it.

## 14. A battle followed through

You called for the toll house at Sarnwall, and Ormec has come to keep it. You have 1,040 men, and he has been told of 800. He has 1,200, who have not eaten since yesterday.

**The eve.** You walk the ground: a bank before your middle, a soft meadow before your right. You question a prisoner, who tells you that Merrun has Ormec's middle. You sit with Daro on the left, who was set over his men a week ago, and sleep among his fires.

| Yours | Men | Nerve, and why | Weight | Facing | Men | Nerve | Weight |
|---|---|---|---|---|---|---|---|
| Left, Daro, SEE-CD | 280 | 3: fed, new captain, a broken promise, you slept there | 350 | Tovik, LIE-NH | 280 | 3 | 280 |
| Middle, Kolmet, LSE-NH, your standard | 340 | 4: fed, `homeBy` passed, standard | 510, on the bank | Merrun, LSE-DN, his standard | 420 | 3 | 420 |
| Right, Sunnet, SLI-NH | 220 | 4: fed | 275 | Haddo, LIE-CD | 300 | 4 | 225, through the meadow |
| Reserve, Yessa, SLE-DN | 200 | 3: fed, `homeBy` passed | | Bress, SEE-DC | 200 | 3 | |

You tell all four to hold, Ormec sends his three forward. Kolmet's one clause is *do not chase*. The columns give nerve after the breath, by first letter of the captain.

| Breath | Your act, his act | What happens | D K S Y | T M H B |
|---|---|---|---|---|
| 1 | stand, stand | They come on. Nobody touches | 3 4 4 3 | 3 3 4 3 |
| 2 | stand, stand | All fronts meet, all even (350 to 280, 510 to 420, 275 to 225), first contact, no loss | 3 4 4 3 | 3 3 4 3 |
| 3 | stand, stand | Second contact, even: all six parts lose 1 | 2 3 3 3 | 2 2 3 3 |
| 4 | **ride left**, loose to the middle | Daro at 2 becomes himself (C) and strikes Merrun from the side: 790 to 420, Merrun −1. Tovik (N) holds and lets him. **Kolmet sees your standard go: −1** | 2 **2** 3 3 | 2 1 3 in |
| 5 | stand, stand | You reach Daro: +1. Bress joins Merrun: +1, now 620 men. Merrun (at 1, by type) charges Kolmet: 510 to 620, fourth contact, even, both −1, and Kolmet −1 for the charge. **The middle goes.** Right: even, both −1 | 3 **gone** 2 3 | 2 1 2 |
| 6 | loose to the right, stand | Everyone saw the middle go: −1 each. Haddo charges and Merrun turns on Sunnet: 275 to 690, −2, and −1 for the charge. She goes | 2 gone gone 2 | 2 1 2 |
| 7 | stand, stand | Yessa stands where Sunnet stood and charges at once (D): 150 to 690. She goes, and takes Merrun's last nerve | 2 gone gone gone | 2 gone 1 |

One of your parts stands, and you are beaten. Ask why, and Kolmet's man says: "The middle saw your standard go left."

**The same day, one clause different:** *if my standard moves left, stay where you are*. All is equal up to breath 4, where Kolmet stays at 3.

| Breath | What happens | D K S Y | T M H |
|---|---|---|---|
| 5 | The same charge. Kolmet −2, and still there | 3 1 2 3 | 2 1 2 |
| 6 | You loose to the right. Kolmet at 1 becomes himself (by type) and charges. Haddo has turned on him: 340 to 920. Kolmet goes, and Merrun goes with him | 3 gone 2 3 | 2 gone 1 |
| 7 | You stand, so Daro does not mind. Yessa reaches Sunnet: 525 to 225. Haddo charges and goes. Tovik is alone | 3 gone 1 in | 1 gone gone |

You hold the ford. Staying in the middle all day, with the same loose at breath 6, loses at breath 7.

**The hour after, when you lost.** *Breath 11:* you go to the crossing and hold it with Daro. The road falls to Sunnet, who leads whoever follows her home. *Breath 12:* you go to the baggage, where Kolmet is, and `name` his deed before his men, which he reads as E+1 gave. *Breath 13:* Ormec's messenger, who wants only the toll house. Nobody went to those who could not walk. Some lay in the meadow until dark, four of them with names.

**A first battle, one front.** You hold one town. Its 140 hands stand on the bank before it, told to hold, with you among them. Hannet (LSE-NC) leads them, set over the town's own man last week: nerve 4, weight 210. The guard is your reserve, 60 men under Varroc (SEE-CD), nerve 4. A neighbour, who has been told that you have 150 men in all, sends 160 men forward under Orrel (SLE-DN), with food for two days, a captain from their own place and his standard: nerve 4, weight 160. Senke (SEI-DC) waits with 80 at nerve 3. The neighbour follows section 9, and you `stand` in every other breath.

| You loose the guard | What follows |
|---|---|
| into the front at breath 2 | their reserve comes round your side at breath 4, and they hold the field at 6 |
| round a side at breath 2 | their reserve is unspent, so nobody is frightened, and then comes round yours. They hold the field at 6. With N as Varroc's first letter both are beaten at 7 |
| into the front at breath 5 | both are beaten at 7 |
| round a side at breath 5, having seen their reserve go in | their front goes at 6, and you hold the field |
| never | both fronts go at 7, the guard still stands, and you hold the field |

Nerve of the fronts in the fourth row, after breaths 1 to 6: yours 4 4 4 4 2 2, theirs 4 3 2 1 1 gone.

## 15. Cases that would be decided twice

| Case | Rule |
|---|---|
| No enemy comes | The host goes home when the food or the term ends, with the fact `field.none` |
| Both sides are beaten in one breath | Nobody holds the field. Both leaders get the loser's six, and either may send word |
| You are not there | The side has no standard, so nobody gains or loses by it. The `side_captain`, or else your oldest captain, has your acts and riders. You hear two accounts |
| You arrive during a battle | You enter at the reserve in the next breath |
| You are taken or killed during the day | The side goes on as if you were not there |
| The captain of a part is dead or gone | The captain of its largest band takes over with the same sentence. The part loses 1, once |
| Too few captains | You may lead a part. It always keeps your sentence while you are there. A part without a captain holds at every nerve |
| A part has no men | It does not exist, and the part facing it is open |
| A captain bought on the eve | Acts when he would become himself: his part holds and meets nobody |
| Allies in the line | Their holder is captain of their part. If their aim is met, they decide again next morning |
| News of a fire or a death during the day | Heard with the next breath, in place of the rider |
| Anybody under age | Never on a field |

## 16. The proof without a screen

War has built sections 7 to 9 and run the proof: `node packages/war/lab/proof.ts`, half a minute. Captains by the ordinary distribution, 2,000 men against 2,100 to 3,200, random plans. The answer is yes, with one number of section 8 changed: a blow from the side by fewer than one man to four frightens by 1 and not by 2.

| Question | War's build | Pass |
|---|---|---|
| Lighter side wins, of decided days, 1.05 to 1.6 men against one | 23 per cent. At 2 to one: 4 | 20 to 33. Under 10 |
| Heavier side's loss has a cause besides weight and even fights | 99 to 100 in 100 | 90 |
| Nobody holds the field | 20, on one front 23 | under 25 |
| Days of 6 breaths or more | 76 per cent, mean 7.0 | 60 |
| Best of 810 standing plans, equal men | 62 to 17 against random plans. Its best answer wins 60 to 19 | another plan beats it |
| A planner who places their own captains by who they are, against the strongest standing plans | 61 to 16, and 98 to 0 if told the enemy's captains and shape (those plans among themselves: 38 to 37) | 60 of 100 decided, clearly more if told |
| Everybody replaced by the mild person; another first letter in one middle captain | 52 and 18 days in 100 end differently | 35 and 15 |
| Riding to the left at breath 4, untold, told, never | the middle goes in 50, 41, 37 days of 100 | told at least 5 lower |
| One front, 200 men against 210 to 320: lighter side wins | 21 per cent, mean 6.6 breaths | 20 to 33 |
| One front, 200 men against 160 to 250: when and where you loose the reserve | changes the end in 72 days of 100 | 60 |
| The same, the mild person; another first letter in the captain of the front | 26 and 21 days in 100 end differently if you stand with the reserve, 18 and 0 if you stand in the front, because a captain beside your standard keeps the sentence | 25 and 15, with the reserve |
| The same, outnumbered, against a leader who comes on: the best standing plan | on flat ground 29 in 100 (four men in five hold, the fifth goes round a side once their reserve is spent), dug in 27. If everybody comes on who has more men: 40 | no plan over 45, over 65 dug in |
| The same, commonest plan when both sides play their best mixture | equal men 49 in 100. Five against four: 69 for the side that waits, and that is still too much | under 60 |

The strongest standing plan has two men in five on the left and one in four in the middle, holding there, left and right going forward, and never looses the reserve. Keep it as a named robot. If H captains prove useless in the field, let `give` need three breaths.

If both sides may hold, both do, and nobody fights. So the mixtures are taken between one who comes and one who keeps. Staying in a broken part, sieges, raids and the count were not modelled. Breaking off was tried once: at breath 3 it halved the parts that ran, at breath 5 it saved nothing.

## 17. Order of building

1. **The battle in plain text**, with a test double for `fill` made of the table in section 9. One front and a reserve first, then three. First tests: the three battles of section 14, number for number, and one front of 140 men and a reserve of 60 against 130 and 70, where a reserve that arrives never ends the battle by arriving. Then section 16. Report yes or no to Direction before going on.
2. The same with the real `fill`, and with `--stub=mind`.
3. The call, the answers, the muster. Then bands that march, eat and go home.
4. Refusing and being caught, the eve, the council, the field with Screens. The canned view `battle-breath-four` comes from section 14.
5. The hour after, burning, prisoners, being taken, the tent.
6. Raids with two accounts, sieges, the guard without pay.
7. Only if section 16 still passes: each people gets a *way of fighting*, dealt per world, made of one ground they like (+1 at the start) and one loss that counts double.

**Do not build** more unit types, formations, a battle map that scrolls, morale bars, odds, experience levels, weapon goods, a scored report, an automatic battle button, duels, rewards for harshness, or dice in a battle.
