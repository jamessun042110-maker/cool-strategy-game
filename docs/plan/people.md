# People

> **Since 2 January 2027** the people are Mongols of 1190 and their neighbours. Everything in this page about codes, reading, deciding, gaps, load, contact, silence, hiring and holding stands without a change. **New:** real rulers have a fixed name, age, family, quarrels and wishes, and only their code is dealt (section 13). The posts are those of [city.md](city.md), section 7. Everybody else is invented, and no two names in one scene begin alike. The names in the examples are from the old country.

*For Mind, Court and Voice. Where this file and [PLAN.md](../../PLAN.md) differ on what the player experiences, PLAN.md wins. All types are in [the contracts](../../packages/contracts/src/index.ts).*

*On theory and its numbers the SHS study's specification wins, which is kept outside the repository. This file fixes what the game needs from it, checked against version 2.1.0 of the study. Names with brackets, such as `land()`, are the study's rules, and Mind translates them (section 20). All other numbers are first guesses for `tuning/mind.json` and `tuning/court.json`.*

## 1. Who decides what

What somebody cares about comes from the life: `Card`, `Stance`, kin, post. How an act lands and in what manner they answer comes from the code. `skill` decides only how well and how fast a thing is done ([time-and-trouble.md](time-and-trouble.md), section 3).

One procedure serves everybody, rival kings included: an act becomes charges, whoever hears of it reads them, the reading leaves something behind, and reasons are added up when something is asked.

## 2. What a code compiles into

`SEE-CNHD-T` gives eight functions in eight places, four letters and one strained function (PLAN.md calls it the accentuation). The letters are **D** dominant, **C** creative, **N** normalising and **H** harmonising. The functions are **F** force, **S** comfort, **E** open feeling, **R** bonds, **I** openings, **T** timing and foreboding, **P** work and gain, **L** rule and measure. In each, plus enlarges or opens something good, and minus cuts, guards or ends something.

**The landing table** gives step, then load. *Own half* means the sign this type has in that place. *Near* is defined in section 3.

| Place | Gave | Asked | Pressed | Shown |
|---|---|---|---|---|
| 1 lead | 0, 0 | 0, −1 | 0, 0 | +1 own half, −1 other |
| 2 tool | 0, 0 | +1 own half, 0 | 0, +1 | +1 own half |
| 3 mask | 0, 0 | 0, +1 | 0, +2 | 0, 0 |
| 4 starter | +1, 0; near 0, −1 | 0, +2 | +1, +1 once while idle, else −1, +3 | 0, 0 |
| 5 own ground | 0, 0 | 0, +1; near +1, 0 | −1, +1 | near −1, 0 |
| 6 hunger | +1, −1 to −3 by size, own half | 0, +1 | +1, 0 | +1, −1 own half |
| 7 brake | 0, +1 | −1, +2 | −1, +3 | −1, +1 |
| 8 eye | +1, −1; −2 at size 3 | 0, +2, says yes and does it badly | −1, +3 | 0, +1 |

At places 3, 7 and 8, asked and pressed cost one load less at size 1 and one load more at size 3. `Charge.harm` marks what was meant to hurt somebody or took something from them. It has no good step, never relieves, and costs at least 1 load. Whoever only sees it done gets no good step and no relief from it either. `Charge.good` marks what somebody gave up for them. It has no bad step and adds no load. `Charge.flat` marks somebody's will used on them that is neither a present nor an attack. It has no good step and never relieves. Nothing that is only shown lifts load above 3. `land()` knows this and more exceptions. Call it, and do not copy the table into rules. The exceptions, so that nobody takes them for faults:

- Place 4: what is given in the hall lands only in one half. Pressed at size 3, or up close at any size, it is −1, +3 at once, also for somebody idle.
- Place 5 pressed at size 3: −1, +2. Place 6 pressed at size 3: 0, +1.
- Place 7 given at size 3: −1, +2. At size 1 or 2 it weighs nothing if the function is a main one of their first or second letter.
- At load 0, half of all codes take what is asked or pressed at the brake with step 0 and load +1.
- Pressed, L costs one load more for whoever shows C, and F, E and P one more for whoever shows H.

| Letter | Its job |
|---|---|
| First | Ear, bearing and speech in the hall; how they command, give up, and act unasked |
| Second | The same at the table and on the road |
| Third | At most twice a year, with a want in reach, they fill one gap in its manner |
| Fourth | The gap in any post they hold. D: nobody is named to do it. C: no way round is sought. N: nothing is written down. H: nobody hears that people are hurt |

**The strained function** adds 3 to the ear everywhere, goes off when touched, and is `pull` for Voice. **State** (`Inner`) is `load` 0 to 10, `started`, `fuel`, `sore`, `eased`, the weeks until something can relieve them again, and `mood`, a function that is up this week after a death, a victory or the like.

## 3. Distance and ear

**Room and distance are two things.** `Act.venue` is the room. Which layer answers depends on how near two people are, and this distance is the venue Mind gives the engine.

| Distance | Letter in use | Ear for a function |
|---|---|---|
| `hall`: before others, any council of the seven, or not near | first | 1. Add 1 for places 1, 4 and 8, for 7 when asked or pressed, and for 6 when gave; 2 if it is a main function of the letter, 1 if the letter borrows it; 3 if strained; 1 if it is the mood. Never above 8 |
| `table`: near, at supper or one or two together | second | the same, and 1 for place 5, and for 6 in every mode (once only) |
| `road`: near, on the way, in camp, at a sickbed | second | as at table, but mood adds 3 |
| `letter` | none, the type speaks | as in the hall, but letter and mood add nothing |

The study's specification carries the same rule.

| Letter | Main functions | Borrows |
|---|---|---|
| C | open feeling, openings | force |
| H | bonds, timing | comfort |
| N | comfort, rule | bonds |
| D | force, work | open feeling |

**Near** are two people who are kin, have had two evenings together ([time-and-trouble.md](time-and-trouble.md), section 3, at a table or on a road), have shared a hardship (section 10), or have lived 90 days under one roof. Mind works this out from facts and `mind.pairs` and does not store it, and it does not fade. Between others a private talk begins at the distance `hall`. It turns to `table` or `road` at the second breath, or at your first straight answer to what they asked, and in that breath the bearing is `moved-closer`, or `turned-away` if the last reading was worse. Between two characters nobody counts breaths, and the first private act is the first breath.

**Some acts bring the first letter out up close as well,** for that act alone. D: a bare order, a threat, being passed over. C: being inspected, kept waiting, passed over. N: haste, a frank question, an open order. H: a threat, a rebuke alone, harm to a friend.

From load 7 no letter is in use. **Loudness is size times ear.** From 4 a charge counts once, from 8 twice, from 14 three times. Below 4 a bystander does not notice it. Whoever stands in `on` always does, and it counts at least once.

## 4. The charge table

Mind owns this table and offers `charge(act)` to every team. `F+2 gave` means function, half, size and mode for the people in `on`: those it is done to and whoever answers for them by post. Everybody else is *shown* it, and a charge written *shown* has nobody in `on` and the mode `gave`, or `pressed` if it harms. *Harm*, *good* and *flat* set those marks. Harm is what hurts them or takes something from them, never merely what is asked of them. An act has six charges at most, and for one reader one per function: the larger, and on a tie pressed before asked before gave.

**Aims** (first at size 2, second at size 1): hold F+ T+ · take F− P+ · open I+ R+ · bring P− S− · find-out I− T− · win-over E+ R+ · guard F+ T− · feed S− P− · build P+ L+ · count L+ P− · chase F− E− · escort R+ F+ · collect P− F− · settle R− S+ · govern L+ F+ · marry R+ S+ · raid P+ F− · burn S− F− · cross F− I+ · leave I+ R− · spend P+ S+ · promise R+ L+ · come-back S+ T+ · send-word T− L+ · decide-yourself I+ P+ · wake-me T− L+ · keep-from-me L+ S+.

**Things** (`Goal` or `Ref`): grain S− · silver P+ · a place, a band, hands or a post F+ · a person, marriage or return R+ · a rule or term L+ · a forecast T+ · praise E+ · leave to choose I−. Four have no other id (`SelfId`): `t:rest` S− (load 3 or less), `t:health` S− (not ill), `t:freedom` I− (nobody gives them orders) and `t:seat` L+ (a seat at your table).

**Size of a thing in grain or silver** (`Goal.n`): 1 if it is less than the receiver's household or place uses in a month, 2 up to a season's worth, 3 above. Whoever holds a place, leads men or heads a power counts as ten households, so that a gift of size 2 costs about 13 silver or 52 sacks. A household uses 13 silver in ten months, food and the rest, and four sacks count as one silver whatever grain costs that year. An `offer` counts as 1 until it is delivered. Only size 2 or more mends an injury or leaves something owed. Debts from one person do not add up: the largest stands.

| Verb | Charges |
|---|---|
| `order`, `send-rider` | the aim, asked. For an order without a sentence the function of its wish, 1 asked. Without a `why`, also F+2 gave, flat. With three or more parts left open, I+1 gave in its place |
| `ask` | the subject's function, 1 asked. Alone, also R+1 asked |
| `offer` | the thing, 1 gave; what is wanted, 1 asked. An oath that is wanted: R+2 asked |
| `promise`; `swear` | the thing, 1 gave, and R+1 gave, R+2 before others; the same, and E+1 gave |
| `threaten` | F−3 pressed |
| `refuse` | the thing (if `about` is the fact of a request, what was wanted there), 1 pressed, 2 if it is their `want` or what they settle for; harm if no reason came with it |
| `share` | the thing, gave, at its size. P−2 pressed, harm, on whoever gets less than half of what the others in the same `share` get on average |
| `tell` | the function of what is told, 1 gave: good news E+, a wrong E−, a danger T−, a chance I+. A fault of theirs: alone R−2 gave, flat; before others F−2 pressed, harm. Alone, about the very thing they are silent on, it is the opener of section 11 and no rebuke. Every `tell` with `claims` also makes a `Vow` of the kind `forecast`, true or not, due ten days after its date, or after 30 days if it has none. It is `vow.broken` for a hearer who sees or counts that it was false, hears so from a second person, or waits for it in vain |
| `show` | armed men F+2 pressed, finished work P−1 gave, anything else its function, 1 gave |
| `see`; `go` | R+1 gave to the one whose evening it is. A look at stores, books or work: L+1 pressed on whoever answers for them |
| `unattended` (a fact, not an act) | T+2 asked of whoever waited for you, harm if neither anybody nor a word came. A reason that reached them adds its function, 1 gave. `wait` itself is read by nobody |
| `appoint` | L+2 gave. After that the post speaks for itself, through `fit()`. F−1 pressed, harm, on those passed over who wanted the post, and nothing for their friends |
| `dismiss` | L−3 pressed, harm, unless they asked to go |
| `seat` | nearer to the middle stool L+1 gave; further L−1 pressed, harm; as near as before, nothing |
| `judge`, punishing | L+2 pressed (1 for a fine, 3 for death), harm only if that is larger than the largest charge of the deed; what is taken (`want`), pressed, harm: goods P−2, a band or post F−2, F−3 before their own people. To the wronged what is given back (`give`), 2 gave, or else L+2 gave |
| `judge`, sparing (`want` is empty) | R+3 gave; L−2 pressed on the wronged |
| `name` | an omen T 1 gave, a deed E+1 gave |
| `call`; `yield` | F+2 asked, and E+2 gave if the enemy was named before the hall. On those it is aimed at F−1 to F−3 pressed, by [war.md](war.md), section 2; what they had pressed for, 2 gave |
| `stand`; `ride`; `loose` | to the bands who see it: F+1 gave; F−1 gave; F+2 asked |
| `shout`; `break-off` | E+1 gave; T−1 gave |

| Circumstance | Adds |
|---|---|
| three or more others present | E+1 shown, or E−2 if the act harms: harm too, unless it is a judgement no larger than the deed |
| alone | no E charge |
| said before everyone about the whole place, at the first dawn, an accession or a muster | the thing counts at size 3 |
| with a `why` | its function, 1 gave |
| it hurts somebody they `caresFor` | R−2 pressed, harm, or R−1 if the hurt itself is of size 1 |
| at your own visible cost | P−1 shown, by which `read` knows the cost, and what is given is good |
| told late, to one who had a right to know: whoever it names, whose post or place it is, and the kin of somebody who died | R−1 pressed |
| the date brought forward | T−2 pressed |
| a `doNot`; every part filled | L+1 pressed; L+2 pressed |
| your word kept, or kept when it hurt; broken | R+1 gave, or R+3 gave, good, and L+1 shown; R−3 pressed, harm, L−2 shown |
| over food; armed men on that spot, named or not | S−1 gave; F−1 pressed |

A few types take some common acts otherwise than their place says. There are sixteen such acts (`ReadyAct`), among them a bare order, haste, an inspection, a threat, being passed over, and a word broken. `charge()` sets the id in `Charge.act`, and `land()` finds the rest in the study's table.

**Facts of other teams** carry these charges, written by the team that makes them, because `charge()` sees only acts.

- Pressed: an army within a marching day F−3, ten unknown armed men F−1 (`enemy-in-sight`) · hunger S−3 (`store.short`) · starvation S−3 T−2 (`starved`) · a route closed P−2 · defeat E−2 F−2 (`field.lost`) · a death near them R−3 T−2 (`person.died`).
- Pressed, harm: a tax above custom P−2 (`tenth.paid`) · what a raid took P−2 (`raid.done`) · a garrison put in F−2 (men of another place still inside ten days after the last enemy host has left the marching day around it) · a daughter called home R−2 · a place burned S−3 R−3 (`place.burned`).
- Asked: `fire`, a flood or a raid F+3, with the id `crisis` · a demand left alone T+2, with the id `kept_waiting` (`unattended`, as in the table).
- Gave: victory E+2 F+2 (`field.won`) · a good harvest S+2.
- `vow.kept` and `vow.broken` carry the row for your word, with the id `word_broken`, or `word_kept_at_cost` if it hurt. Whoever a post or a call passed over gets F−1 pressed, harm, with the id `passed_over`.

What only follows from an act, such as `set-out`, `answered`, `order.done` or `stock.drawn`, carries none. Otherwise one deed would be read three times.

## 5. Reading an act: `read`

Mind reads in the minute the news reaches somebody (`System.news`). Tempo makes `unattended` three days after a demand has closed, so a late word has already counted.

1. **Code.** Take the charges on the reader and the shown ones they notice. Look up the reader's picture of the actor in that function (`far` or `near`, by distance). If it is 2 or 3 the other way, the charge counts one size larger, 3 at most. If the charge is only *shown* and the picture has the same sign, subtract the picture from the times counted. Of two charges through one function, the one *on* the reader comes before one they only see, whatever the sizes. Drop charges whose step and load are both 0 and keep the two loudest, ties to the lower place. The code part is step times count, added up and held between −3 and 3. Load is the sum of both, held the same way. If the act harms the reader, nothing in it has a good step for them or relieves them. The two are landed one after the other, each on the state the first has left, and `inner` is the whole new state. `Reading.step` is the step of the loudest charge they noticed, taken before any is dropped. So an order that lands on the lead has the step 0, even if the ban beside it lands on the brake.

   **Once is enough.** Within 90 days one person can lighten or please another only once through each function (`Stance.pleased`). After that the act still does its work, but its good step and its relief count 0. What weighs on them always counts, but in one sitting (four hours, one actor) no more than 3, and a second plain question within thirty days weighs nothing. Nothing by letter and no order without a `why` takes load off. What an order asks within their own post moves no load, because the post has already cost it. After any relief nothing else relieves them until `eased` is back at 0, four weeks at most. For the season after somebody broke down an act can take load off them and put none on.
   **Words wear out.** A threat from the same person puts load on somebody once in 30 days, unless something they threatened with has been done since. Its step always counts, so it still angers. If the last threat has run out (its date, or 30 days without one) and nothing came of it, the next lands at size 1, until something they threatened with has been done.
2. **Life.** Take the strongest line on each side. For: +2 if it brings their `want` nearer (+1 for `settlesFor`) or honours what they `protects`. Against: −3 for harm of size 2 or 3 to them or to somebody they `caresFor` (having waited aside), or for a promise to them broken; −2 if it brings their `fear` nearer, or if they heard late; −2 if what they `want` is refused them or goes to somebody else (−1 for `settlesFor`); −2 if they waited and you neither came, nor sent, nor said why within three days (−1 if you sent somebody, or word without a reason; 0 with a reason, twice a year for one person, and after that −1).
3. **Total.** 2 or more is *better* than expected, −2 or less *worse*, the rest *about the same*. Harm of size 2 or 3 is always worse.
4. **Row.** *On them* means in `on`, or done to somebody they `caresFor`. If the total is worse, what was only given to them (`gave`, not *flat*) does not count for this. Collect all rows that fit. If one belongs to their fear, take it (`is-shamed`: insult or debt; `loses`, `dies`: warning or ownership; `learns`: trap or warning; `pays`, `is-asked`: price). If not, take the first.

| | Row | Fits when | What it leaves |
|---|---|---|---|
| no picture of you yet | `trap` | you ask them to reveal something, and the question weighs on them (load, or a bad step). Otherwise `sign-of-you`, good | one rung down |
| | `permission` | you pass over a fault | sentence |
| better, on them | `weakness` | you gave way to their demand or threat, and they have an `elsewhere` | sentence; their next demand is larger |
| | `kindness` | visible cost, nothing wanted in the act or in the 30 days before it | `owes`, as large as the largest charge, if that is 2 or 3 |
| | `price` | you want something, or they expect it | nothing owed; they wait for the request |
| | `debt` | size 3, before others, and they cannot return it (no place, no men, no power, no post with means) | `owes`; they try to be rid of it within two months |
| worse, waited in vain | `sign-of-you` | first time within a year, no harm followed | a bad sentence, in T, that they and others repeat; no injury |
| | `wrong` | second time within a year, or harm followed | `injuries` |
| worse, on them otherwise | `insult` | before others | `injuries`; sentence |
| | `wrong` | alone | `injuries`; they tell one person of `talksTo` |
| | `ownership` | their future is in your hands, and no `elsewhere` | `injuries`; they look for a door |
| worse, shown | `warning` | same post, same standing, or the same thing kept back | `seenDoneToOthers`; one rung down on facts touching the same fear |
| shown | `sign-of-you` | the code part is not 0 | sentence |
| all else | `nothing` | | only the picture moves |

**Asking is no injury.** An `order`, `ask`, `offer`, `call`, `send-rider`, `see`, `show` or `name` without a charge marked *harm* never fits `insult`, `wrong` or `ownership`, however badly it lands. It is `sign-of-you`, and leaves a bad sentence. The player has to be able to ask, and somebody for whom an injury is final would otherwise be lost through one question. What is then done, taken or said to shame them can injure.

**A no with a reason is none either.** It is `sign-of-you`, with a bad sentence. A `refuse` without a `why` is harm. It may name in `about` the thing, or the fact of what was asked, without a `want`.

**Tell them first.** Somebody who sees the post or thing they want go to somebody else is `passed_over`. If you refused it to them alone and with a reason within the 30 days before, that is `sign-of-you` as well. Told by nobody, it is `insult` if it was said before others, and otherwise `wrong` or `ownership`.

**A wish that came true** makes room. Within a season they want something else, and dread to lose what they got. A wish about somebody who has died ends as well.

**The big moments** are where a code has to show. Fresh readers found two people alike just where it hurts: after a death, when somebody else got what they had wanted, when a year's silver was put in their hands. So these moments have rules of their own.

- *What they do.* When somebody they are kin to or `caresFor` has died, when what they `want` is refused or goes to somebody else, when they get it, and after a great gift that nobody had asked for, `own` (section 8) is called for them once, within three days, and may not return null. After a death, F goes after whoever had a part in it, or stands guard over who is left. S cooks for the whole house. E weeps before everybody and wants them there. R sits with those who are left and speaks to nobody else. I wants to be gone, or to begin something else. T had known it, and says who is next. P works until they drop. L orders the things, the burial, what is owed.
- *Come in their worst days.* A `see` within ten days of a death near them, or while they are ill (the last `body` fact about them is not `body.well`) or at load 7, counts +2 once for that time with the nine types on whom a word alone works (`repair()`): `kindness`, and they move closer. The other seven would rather be busy. With them the same +2 goes to whoever brings something in the function of their starter (section 9, the way back) or their hunger. Something on the brake leaves a bad sentence with anybody: well meant. If they live under your roof, and you were at home and did nothing for ten days, that is `sign-of-you`, with a bad sentence.
- *What they ask for instead.* Somebody you told first and alone that they will not get it names on the spot what they would settle for. If the card has nothing, their hunger names it: F men or a post, S rest, E a word before everybody, R your promise, I leave to go, T a day, L a rule that holds for all, P silver. If you give it, the good news and the bad cancel out.
- *A gift is the mirror of harm.* One of size 2 or 3 at your visible cost, with nothing asked, is always *better*, and within three days they do something about it: F stands guard for you, S has you at their meal, E says it before everybody, R comes to you, I finds something out for you, T tells you what is coming, P builds at their house, L counts it through with you. How it is taken is their nature (`repair()`): `kindness` with the six types on whom gifts work, `price` with the nine on whom they do nothing, `debt` with ESI.
- *A true rebuke before others* is an `insult` only where it lands badly. If they know that it is true and the code part is 0 or more, it is `sign-of-you`. About half can take a public word.
- *Asking somebody to war* brings `fear` for those they dread to lose, if you ask for them too. If the march goes against people who would take them in, `door` is one point Against.

*Mark:* of the 384 codes of the Lab, no more than a third may give the same answer in one of these scenes, taking together the row, the act, what they ask for and the family of the first words.

**The sentence** is rebuilt from the loudest noticed function whose shown step is not 0: +1 makes a good sentence, −1 a bad one. If the act is what they hope for in a leader (`Card.goodLeader`), the sentence is good, and if it is what they cannot respect (`cannotRespect`), bad, whatever the step. Such a row fits an act with its verb and with a charge in its function and half, and a row with half 0 fits both. A row of `cannotRespect` with `wait` fits an `unattended` demand for something in its function. A row of `goodLeader` with `wait` is never dealt, because nobody reads a `wait`: take the next one. The verb alone is not enough, or some people would be won by any `tell`. The sentence keeps its last two facts, and so does `seenDoneToOthers`. **The picture** moves by `observe()`: one step for every noticed charge except what was only asked, two for size 3, in `far` for hall, letter and hearsay, otherwise in `near`. At midwinter a function nobody saw all year loses one step.

## 6. When something is asked: `decide`

An act that asks for something is heard, read and then decided on in the same minute: Court makes the fact, Mind reads it, and Court asks `decide` through a due of its own (`arrive.answer`). So it lands once. Where somebody only wonders what the answer would be, as a ruler over a plan, `decide` works out the step and changes nothing.

Section 11 answers an `ask` for a fact they are silent about. The rest goes in this order.

1. It crosses their `line`: they refuse.
2. They cannot do it: at rung 1 or 2 about that, they say so. Otherwise they say yes, and `hides` carries it.
3. Add one point for each reason that applies. Two count double, one for and one against, found by `reasons()` from their code and two rolls (`Card.rolls`). Add the step with which the asking landed (`mind.landed`). If it tips the answer, `because` carries the reason `manner`, with the function of the loudest charge as `fn`. `reasons()` also names a reason this person is deaf to, which the game does not use.

| For | Holds when | Doubled by a strong |
|---|---|---|
| `want` | it brings the want, or what they settle for, nearer | P, I |
| `owed` | a debt at least as large as the request, which is then spent | L, R |
| `kept-word` | what you ask rests on your word (you give, promise or name a date in the same act), and within two years they saw you keep it when it hurt | R, L |
| `trusted-agrees` | somebody they trust has agreed | R, S |
| `others-will` | they believe that two of those they watch will go along | E, S |
| `sentence-good` | their sentence about you is good | E, F, T |

| Against | Holds when | Doubled by a strong |
|---|---|---|
| `fear` | it brings the fear nearer. The sum cannot exceed 1 | T, S |
| `injury` | an injury from you is not repaired | F |
| `broken-word` | you broke your word to them and are not released, or told them something false | L, R |
| `want` | it puts what they want out of their reach, as when they are to hand it to somebody else | nothing |
| `hurts-loved` | it hurts somebody they care for. The sum cannot exceed 1, or 0 with `fear` | R, S |
| `others-punished` | they saw somebody punished for the same | T, S |
| `sentence-bad` | their sentence about you is bad | F, E, L |
| `door` | it goes against people who would take them in | nothing |

**`presence`** is one more point, never doubled, when two sides face each other in a hall, a yard or at a gate: For if yours has half as many more hands in sight, Against if theirs has. Only hands on that very spot are in sight, never a band somewhere in the town, and only from ten on. Within one power nobody counts them. Ten or more whom somebody has brought stay within call, so they count when two people go aside as well, yours like theirs. If somebody this person cares for, trusts or watches stands behind you, that also counts as `trusted-agrees`.

**`tie`** is one point Against, never doubled either. It holds when somebody is asked to open, hand over or leave what answers to a ruler, and their margin toward that ruler ([land-and-rivals.md](land-and-rivals.md), section 6) is at least 1. The ceilings of `fear` and `hurts-loved` hold for the whole sum, so they are applied once more after `presence` and `tie` have been added.

One event counts once. A request is as large as its largest asked or pressed charge.

| Result | `does` |
|---|---|
| 2 or more; 1 | `as-you-would`; `own-way` |
| 0, and it is a plain question (an `ask` without a sentence and without a `want`), or it is part of their post (`PostKind.aims`), or whoever they serve calls them home (`come-back`), or an errand of less than a day that you give to your household or to a holder of one of your posts and that they can do alone, or a call from a ruler toward whom their own margin is at least 1 | `usual` |
| 0, otherwise | `asks-for` what they settle for. If the act gives that already, they ask for their `want`, and if it gives that too, the answer is `own-way`. Given, it adds one point. If you could not give it, `stalls` |
| below 0, with an `elsewhere` or courage 3 and more | `refuses` to your face. ILE, SLE, SEE, IEE and anybody injured name a price in `asksFor` |
| below 0, nowhere to go, courage 2 or less | `says-yes-does-little` |
| below 0, and somebody they watch feels the same | `stalls`, and talks to that person first |
| −3 or less, an open injury and an `elsewhere` | `leaves` |

The lowest row that fits wins. From load 7, whatever is asked of the brake becomes `says-yes-does-little`. The same comes of 0 and 1 when what is asked at size 2 or more lies on their eye, outside their post, and no reason speaks against it. They say yes gladly and mean it, and it is badly done. What you can see is a face with its eyes shut while you ask (section 17). At load 10 nothing is weighed: whatever is asked `stalls`, or becomes `says-yes-does-little` if it needs their eye, and `because` holds the reason `load`.

**What a yes makes.** An `offer` or `ask` answered with `as-you-would`, `own-way` or `usual` makes a vow for each side that still owes something, due at `say.by`. In the vow of whoever says yes the words are turned round: what was wanted of them stands in `give`. You say yes yourself by a `promise` whose `about` is the fact of the offer, and no by a `refuse` whose `about` it is.

**They ask you, and you can answer.** Whatever somebody asks the leader is an `ask` or `offer` of theirs with a `want`, and stands open until it is answered, its date has passed, or three days are over. Then it is `unattended`. Yes gives what they want and is your word. No may carry a reason. Both cost no time and no patience. A wish for silence is a `want` as well: somebody shall *not learn* it. If somebody asks whether what they promised in your name was right, yes makes the promise yours, and no sends them back to take it from the other person themselves. If the doorkeeper asks whether they should have woken you, yes is a standing word for that kind of news, and no is thanks. **No line asks the leader a real question without a yes and a no behind it.** `appoint` is put to `decide` like an offer, and `post.given` is made only on a yes, by letter after 2 T.

**Mending an injury** takes an act at a visible cost, of a kind for which `repair()` gives 1. A meal is an evening at the table, a gift or payment `share` at size 2 or more, a deed the harm undone, an admission `tell`, alone or in the hall. `temper()` says when it is final, and with whom it passes by itself: *fades* after `injuryWeeks` without another from the same person, *fades if the reason was true* after the same time if a reason came with it and has not proved false. When it passes, Mind sets `repairedBy` to the fact of the injury itself. All other injuries stay until somebody mends them. Half of the types let one pass, and they are about three people in ten of a starting town.

## 7. Filling the gaps: `fill`

Each part in `left` is filled from the first source that gives an answer.

| Result | Order of sources |
|---|---|
| `as-you-would` | what you said last about this; what they have seen you do (the strongest function in the picture); their own way |
| `own-way` | their want or fear; their own way; what you said |
| `usual` | how the post did it last time; their own way |
| `says-yes-does-little` | the least that can be shown |

*Their own way* for `about` and `at` comes from the lead: F the strongest band or the gate, S stores and sleepers, E the crowd, R people they know, I the unwatched side, T the way out, P whatever pays, L what the last order named. For the other parts Mind asks the study's everyday questions with `leans()`, −3 to 3, and the first with 2 or more, either way, decides. *Turned round* means with the other sign, because whoever lays things by for next year takes the least now:

| Gap | Questions, in this order | 2 or 3 | −2 or −3 |
|---|---|---|---|
| `by` | `early`, `finish` | at once | when all is ready, a third later |
| `means` | `more`, `open_store`, `prepare` turned round | half as much again | the least, the rest borrowed |
| `doNot` | `cross_limit`, `pursue`, `punish`, `spare` turned round | none | adds one of their own and says so |
| `ifThen`, surprised | `keep_plan`, `ask_first`, `hold_alone` | does as agreed, sends word | does what looks better there |
| `tellMe` | `report`; at night `wake_leader`, for bad news `bad_news` | on the day | when it is done |

If none goes that far, the letter in use where it was said decides (section 3), and the first letter if none is in use. Otherwise the letter would hardly show in what somebody fills in:

| Gap | D | C | N | H |
|---|---|---|---|---|
| `by` | at once, with a date | at once | when all is ready, a third later | when the people there are ready |
| `means` | half as much again | what stands nearest | counted, a tenth kept back | the least, the rest borrowed |
| `doNot` | none | none | adds one of their own and says so | will shame nobody there |
| `tellMe` | when it changes | afterwards | on the day | when it changes, to you alone |
| `ifThen`, surprised | attacks | tries what looks better | holds, sends for word | gives ground, talks |

**What they did with the gaps comes back.** That is the promise of the game's first page, so it has to be seen. `order.done` and `order.bent` carry in `act` the deed as it was done, with the filled sentence in `say` and nothing in `left`, and their `cause` leads back to the `order.given`. Every team that makes these facts does this, and a test over robot campaigns checks it. Voice compares the two sentences and names one part: what was done otherwise. If nothing was, the gap whose filling cost somebody something (a promise in your name, a thing borrowed, somebody left out). If none did, the one they are proud of. *"You said the ford, and I went by the mill road."* *"You didn't say who should get the grain. I gave it to the widows."* 

**A report can come with a part missing.** If a part was filled so that section 11 would start it at rung 2 or worse (it did harm, it went against your ban, it borrowed or promised in your name, it served their own want, it went wrong), the carrier leaves that one part out, the worst if there are several. The report reaches you as `Heard.as` with this part under `untold`, and Mind holds a `Silence` on the same fact with the same `part`. It is asked about, opened and dodged like any other, and once it is out you have heard the whole. The page shows the gap: "What he did then, he has not told you." Between one report in six and one in three comes back like this.

What is borrowed is an `ask` to its owner, never a taking. The carrier asks before they go, and only somebody in the same place. With the yes, and only then, comes a `promise` in your name that it is given back within 30 days. With the report the carrier asks you whether that was right, unless they keep that part back. Yes makes it your word, and no sends them to take it back. A ban of their own is a `tell` before they go, where the order was given, with the ban in `say.doNot`.

When it goes badly the type decides: ESE EIE LIE LSE push again there, ILE SLE SEE IEE strike elsewhere, LII LSI ESI EII stand, SEI IEI ILI SLI slip away whole.

**A temptation** (an open camp, a store, a prisoner who offers) is one sum. Start with `leans()` on the question that fits: `cross_limit` if you forbade it, otherwise `pursue` for a beaten enemy or an open camp, `change_side` for somebody who offers, `open_store` for a store. For the last two hold `leans()` between −1 and 1 and add 2 less their honesty, because the code never decides who is honest. What they take from a store is of size 2 for their own household. Add 1 if it serves their want, and 1 for an open injury from you. Subtract 1 for each of these: you forbade it, you said why, an `ifThen` names the moment, the result was `as-you-would`, they saw somebody punished for it, somebody on the job with them catches mistakes (section 10). At 1 or more they do it. **Who asks:** War, for a beaten enemy and an open camp. Court, for everything else, by `own` with the open thing in `could`: once for a job, when somebody arrives where a store, silver or a prisoner is in their hands, and once a season for whoever has a post with `spend`, `collect` or `guard` among its aims. Nobody else asks, so nobody is asked twice.

`fill` returns three acts at most: the deed, what they take for it, the message. In the field the distance is `hall`. When a captain is near breaking, War sends the sentence with every part in `left`, and only their own way counts. When a holding part would go, War asks once more: LSI and ESI answer `stand`, LII and EII return no act, because force is their brake.

## 8. What they do unasked: `own`

Tempo calls it for the next step of an affair, for whoever is nearest to a demand you leave, monthly for the inner ring and each season for the middle one. `could` lists the possible acts; without it Mind proposes one. On a monthly or seasonal call, return null unless a fact has touched their want, their fear or somebody they protect, `ownDate` is within 30 days, load is 4 or more, a quarrel is open, or their customer has begun something they saw (section 10). Expect an act about every six months. Whoever has `leans()` on `begin` of 2 or more rests half as long between two of them, and at −2 somebody begins only out of fear or for somebody they love. At load 7 they ask once to be released from a post that costs 2 or more. If what they guard has been honoured and they have no place of their own, the row I below is an `offer` that says `open` and gives free passage.

Score each act: its main function is their strained function 3, tool 2, lead 1, brake −3, eye −1; it serves the want 2 or answers the fear 2; it takes the smallest step that serves 1. The highest wins, ties to the first. Style follows the first letter: D takes charge, C starts something, N completes, H works through people.

| Fn | Act | How they keep bad news | What grows in a town they govern |
|---|---|---|---|
| F | `order` guard or take | "My people. I am dealing with it." | walls, watch |
| S | `share` food | a good meal and no mention | food, houses |
| E | `tell` in the hall | tells everybody except you | feasts, zeal |
| R | `see`, or refuse to | spares you, or somebody else | peace between families |
| I | `offer` open | assumed that you knew | new trades |
| T | `tell` a warning, `wait` | "It is not the hour yet." | stores for bad years |
| P | `order` build or collect | mends it first, tells later | works, output |
| L | `ask` count | "It was on the tablet." | tallies, courts |

Their town loses in the function of their brake, and their letters never mention it. The eye gives what they complain of monthly and never mend. Honesty and rung decide whether they lie, and `initiative()` how.

## 9. Load and posts

| Source, per season unless stated | Load |
|---|---|
| each act read | −3 to 3 |
| the post, by `fit()` | −3 to 4 |
| a second post | its whole cost and 1 more |
| companions, as in section 10 | −2 to 2 each |
| trouble at home; an open injury; a knot worked through | 1 each |
| no post; help through the starter, once | −3 |
| load 4 or more; 7 or more: they work less, or keep to their bed for a week | −1; −3 |

All but the first line come from `season()`, once at the end of each season, for everybody who was not away the whole of it. **Rest** comes every week for everybody, by `rest()`, which also lets the rest of the state fade. In peace or on leave it takes off 1 load a week for a static type (`group` in the study's table) and 1 in two weeks for the others, and at work (`atWork`) half as much. It takes off none while the cause is still there: at work, a post that costs 2 or more a season.

| Load | `state` | What shows |
|---|---|---|
| 0 to 3 | `steady` | |
| 4 to 6 | `flaring` | The mask drops and own ground breaks out. For 30 days skill counts one higher, in what work takes (Keel, `prices.ts`). Mind hands out the skill as it counts today. The first letter shows how: D picks a quarrel, C starts something elsewhere, N stops talking, H is not where they should be. Others see it at 4 in D and C, at 5 up close in H, and only at 8 in N |
| 7 to 9 | `bare` | That manner is seen a last time, stronger than ever. Then the letters are gone and the type acts alone |
| 10 | `broken` | The type stops at its brake (`broke-down`): one sharp push at whoever is nearest, then gone from the room, then no answer to anything. What touched the brake last is what others say it was about. The post stands empty and load falls to 7 |

**The way back** follows the starter. F: stand in front of them. S: food and a bed without a word. E: change the mood for them. R: be plain and keep to it. I: lay out two ways and leave. T: say which day it is for. P: a small useful job. L: explain from the beginning.

**Posts bar nobody.** `fit()` also names what somebody leaves undone there (`neglects`), what they fret about (`frets`), and in the manner of which letter the gap shows (`gap`, their fourth, or null if one of their first two functions fills it; then `neglects` shows instead: their report leaves out whatever touched that function, and they hold it as a silence at rung 2). The gap shows every time they do work of that post. D: nobody is named for the rest of it, and `fill` sets `by` a third later. C: at the first thing in the way they turn back, and it is `order.bent`. N: what they counted reaches you as `told`. H: their message leaves out who was hurt by it, and they hold that as a silence at rung 2. In trial 53 in 100 could hold a given post for good, and 19 paid 3 or more a season. A gifted SEE-CDHN quartermaster pays 4: flaring after one season, bare after two, broken after five, sooner if you add to it.

Each post is one `PostKind` in `content/posts/`, and its `id` is `Post.job`. Post ids are `j:<job>@<place>`, seats `j:seat-1` to `j:seat-7`.

| Post | Needs | Skill | Venue | Aims |
|---|---|---|---|---|
| `steward` | L2 S1 P1 | count | table | count feed collect spend |
| `watch_captain` | F3 L1 | command | hall | guard hold open chase escort |
| `works` | P2 S1 L1 | build | road | build |
| `doorkeeper` | R2 L1 T1 | read | hall | bring send-word wake-me keep-from-me |
| `envoy` | E2 R1 I1 | speak | hall | win-over settle send-word marry bring find-out |
| `priest` | T2 E1 R1 | rite | hall | settle |
| `healer` | S3 R1 | heal | road | bring feed |
| `factor` | P3 I1 | trade | table | collect count spend |
| `judge` | L2 R2 | judge | hall | settle find-out |
| `governor` | F1 P1 L1 R1 | judge | hall | govern collect guard build |
| `side_captain` | F3 P1 | command | hall | take hold raid chase |
| `quartermaster` | P2 L1 S1 | count | letter | feed count bring |
| `horse_master` | F2 I1 | ride | road | escort chase bring |
| `engineer` | L2 P2 | build | road | build |
| `listener` | T2 R1 F1 | scout | table | find-out |
| `tollmaster` | L2 F1 P1 | count | hall | collect count spend |
| `guardian` | R2 T1 E1 | speak | table | guard |
| `bodyguard` | F2 R2 | command | road | guard |

*Aims* need no other reason (section 6). *Venue* is where most of the work happens, and so what somebody who served beside them can speak about (section 14). Pay and handing over: [land-and-rivals.md](land-and-rivals.md), sections 4 and 5.

## 10. Two people, seven seats, a room

`contact(from, to)` is how `from` takes to `to`, −8 to 8, and the load it brings falls on `from`. `relate(from, to)` names what `to` is to `from`: my customer, my receiver, my reviser, or revised by me.

**First impressions mislead.** For three months from `pairs.since` `contact` takes the value for the hall: twice that of the two first letters, plus how the kinds seem at first (one's own kind 3; quasi-identity, activation and my customer 2; semi-dual 0; dual and extinguishment −1; the others 1). After that it takes the value for the table, where a dual is worth 6, one's own kind 1 and quasi-identity −1. Load per season is minus a third of it, rounded towards 0. The study's `wear()` rounds to the nearest and is not used here.

**A dual pair takes** only through a hardship they went through together, never through time. Until then the first value stays. The sign that it has taken: one of them reports finished a piece of work that was given to the other. In a third of dual pairs, those with D and D or C and N as first or as second letters, it does not outlive the turn described below.

**A hardship is shared** when one fact put 2 load or more on each of two people in the same place, or when both worked on one knot to its end. Mind writes it into `pairs.hardship`.

| Pair on one job | Effect |
|---|---|
| dual, once it has taken | a fifth faster, and each finishes what the other drops |
| request, from my customer to me | when they start something where I see it, I begin my share the same day, unasked, through `own`. If they order me, `decide` never falls below `own-way` unless it crosses my line, and `fill` always uses that row. A `doNot`, a `tellMe` or a second order on the same matter ends this for 90 days |
| request, from me to my customer | nothing is faster. Once a month I say aloud what is wrong with what they started |
| revision | a fifth slower. The reviser catches one mistake, in the function of the reviser's lead. After three months it is the revised who finds fault with the reviser |
| letters D–H, C–N | a fifth slower; one mistake is caught |
| letters D–C, N–H | a fifth faster, load 1 each in a knot |
| letters D–N, C–H | a fifth slower for one season, then as good as any |

*On one job* are the carrier and whoever `means.people` sends along. `pace()` returns the time: a fifth slower is 120 per cent, a fifth faster 80, and the row for the types and the row for the letters add up. The letters meant are the first ones of both for the first three months, and the second ones after that, as in `contact`. *One mistake is caught* means that a temptation on that job (section 7) counts one less, and whoever caught it says so aloud.

**The seven sit in a row.** Only direct neighbours affect each other, and an empty stool separates. *Nearer* means closer to the middle stool, `j:seat-4`. For the season, somebody's neighbours are those who sat beside them on most of its days. Companions of the seven are these neighbours and a spouse, nobody else. For everybody without a seat they are those they work with every day, three at most, the strongest. Living under your roof brings two people near, and makes no companions. Beside a neighbour whom they take at −5 or lower somebody speaks last and counts one rung lower. At 5 it is the reverse.

**A quarrel needs four things together:** closeness (neighbours at the table, or work side by side every day), one territory (both are in the same place, store or band, so sending one of them away ends it), the same repeated work, and three months of it. The pair must also stand at −5 or lower one way, or both have D first, as one random pair in six does. Load alone brings no quarrel: whoever is `flaring` with D picks one only where the first three hold. Remove one and it ends within a month. Its manner follows the four groups of types in section 7: loud and long; a trick, then terms; silence; one rebuff, then giving way.

**After years.** Between months 30 and 54 (`pairs.flipsAt`, rolled once for the two) a close relation turns into its reverse for a year. A dual pair whose letters clash stays turned. Of pairs in revision nine in ten part at their turn: those whose roll `parts`, 0 to 9, is below 9.

**What years do to a code.** From stage 3 Mind asks `drift()` once a year for everybody in the two inner rings. The type never changes. If a letter has moved, Mind makes the fact `person.changed`, which nobody sees, and Court stores the code.

**A room** is `group()` over first letters: heat is D and C less N and H, closure D and N less C and H, hearing D and H less C and N. With five to seven seats an effect begins at 3 and shows in every second council. At 5 it shows in every council. The first time, somebody present says so ("Nobody has said no yet").

| | High | Low |
|---|---|---|
| heat | every council tests for a quarrel | nobody proposes anything |
| closure | they can no longer change a plan once shown | nothing is finished unless one person is named |
| hearing | they agree, and are wrong together | a warning must come twice |

## 11. Bad news

Each unwelcome fact somebody holds is one `Silence`, and `about` is the person it is kept from. Rung 1 comes unasked, 2 tells if asked alone, 3 dodges, 4 denies. *Alone* means face to face, at the table or on the road. To a letter, rung 2 answers like rung 3, and says when they could come.

**Start** at 2, or at 3 if it touches their fear, their own record or somebody they protect. One better if `leans()` on bad news is 2 or more, one worse if `startsLower` is set. Honesty below 2 never starts better than 3, and honesty above 3 never reaches 4.

**What they did unasked is something to say too.** Work somebody began by themselves, in a place of yours or with your goods or men: by `leans()` on `report` about half come and tell you. The others leave you to find out, at rung 2 with `self`, and at 3 if they took something and their honesty is below 2. In whole campaigns hardly anything bad happened that you had not done or seen yourself, so nobody ever had anything to keep back, and the best thing people do, their own beginning, you never heard of. Now it is two to four such cases a year.

**One step up** when harm comes near somebody they care for, or their name is put to something false. **The opener below** lifts them to 1 at once if somebody they are near to or alone with uses it, and otherwise one step, never above 2. An opener that is done for somebody else (`fear`, `protecting`) works in the same way as soon as they hear of it: one step, never above 2, unless they are near to you. To name only the town they live in is to name nothing. **A bearer treated well** (that day you acted on the news or named their deed) lifts the others one step, once for each bearer, never above 2 and never with the reason `purpose`. So kindness to messengers helps, and opens nothing by itself. **One step down** when a bearer was punished, telling would expose somebody they protect, or they read a `warning` or `trap`. Except by that opener, nobody climbs more than one a week.

**The reason** is the first that holds of: `ordered`, `purpose` (silence serves their want), `protecting`, `self` (their own mistake), `fear`, `kindness`. If life gives none, `silence()` finds one from their code and the third roll. It has to be true: `purpose` needs a want it serves, `protecting` somebody to protect, `self` work of their own. If it is not, the reason is `kindness`.

| Reason | What can be noticed | What opens it |
|---|---|---|
| `fear` | short, tidy reports, on time | something done for the one who was punished, where they see it |
| `kindness` | gentle, changes the subject | `ask` alone, naming what you suspect |
| `protecting` | talks about something else when that person is named | an act that makes that person safe |
| `self` | a long explanation nobody asked for | `tell` them, alone, how it could have been missed without blame |
| `purpose` | helpful, in favour | nothing you say. Somebody else must tell you |
| `ordered` | "I did send word." | `ask`, alone, which part they were asked to keep back |

Every silence leaves two facts to notice. The same signs occur about as often without one.

## 12. What holds somebody: `hold`, `wake`, `when`

[land-and-rivals.md](land-and-rivals.md), sections 5 and 6, finds the ties, burdens and doors, and Mind weighs them for `hold`. A firm tie counts 2 and a thin one 1. Where `tie()` gives 3 for that kind it counts double, and where it gives 0, one less. (The other weights change nothing. The trial of the waves rests on this.) A burden takes 1, an open injury 2. If `movesFirst()` is 2 or 3, a door is open and an end is in sight, take 1 more. `leans` are added as they come, but whoever has no tie left that counts stands at −1 at best, reckoned after `others-gone` and before `presence`. Somebody whose brake is F and who is held mainly by Force stays, and gets nothing done.

`after` is how many minutes the person waits before acting on a margin below 0: C 0, D 1,440, H 5,760, N 8,640, by first letter, and 0 from load 7.

`wake` and held matters follow [time-and-trouble.md](time-and-trouble.md), section 8. `when`, the date a person gives, follows its section 5.

## 13. Dealing the cast

- **Codes** come from `drawCode()`, by where somebody works: town, farm, workshop, market, court, camp, temple, exiles. `camp` is an army or a garrison, and never a place of the kind `camp`, where the moving peoples live. The study also has `herders` and `hills`. Both would tie types to a people, so whoever lives there is dealt as `town`.
- **The first circle** uses `drawCircle()`. Nobody in it shares both the type and the first letter with another, and no type fills more than a third. The first seven include all four first letters. Nearly every second deal lacks one, and then the whole circle is dealt again with the next key. Five of them sit at the table when the game starts, and two stools are empty.
- **Old ties.** The old household have worked together for one to six years when you arrive. Deal `pairs.since` that far back, and where a dealt fact of that time put a load on two of them, it is their `hardship`. So their relations count at your table from the first evening, and about four in ten of these pairs begin their turn (section 10) within your first two years. With you, everybody begins on day 0.
- **Skill, honesty and courage** are dealt 0 to 5 with weights 5, 15, 30, 30, 15, 5, each from its own key, blind to the code. Jobs follow skill and kin.
- **Against the grain.** Of the post holders with skill 4 or 5, at least a third must pay 1 or more a season for the post. If fewer do, raise the next holder's skill, never change a code.
- **The card.** Collect 6 to 10 goals from kin, post, place, debts and neighbours. Each weighs 3 to 6. A goal that also stands in the study's table for their type (`goals[type]`) weighs 1 more, and the dice choose, keyed to the person and the type and never to the whole code. In the same way the card gets its three `rolls`, and the row in `goals[type]` for `goodLeader` and `cannotRespect`. Use only what the deal fixed, and for who holds a place what is so on that day. News from before a card was made says what they think of you, and puts no load on them.

| Ring | Who | What runs |
|---|---|---|
| inner: 10, at most 12 | your seats, household, doorkeeper, heir | everything here |
| middle: about 150 | rulers and councils, holders, voices, captains | `decide`, `fill` and `hold` in full, `read` on the loudest charge only, `own` and load by season, one companion |
| outer: about 140 | everybody else | code, job, kin, age. The holder and voice of their place speak for them |

PLAN.md's 40 are the people the player knows by name, and no ring. When somebody moves inwards, make the card and read in order the last forty facts they have `Heard`. The stance stays when they move out again.

## 14. Hiring: five ways to meet

| Way | Shows | Hides |
|---|---|---|
| Audience, `hall` | first letter, strained function, and what they say they can do, their skill with `fit().says` added | lead and brake understated, starter and eye overstated |
| Letter | the type, slowly | letters, load |
| Supper, `table` | second letter, own ground, hunger, all from the second breath | how they are before others |
| A week on the `road` | state, the bare type if it is hard, true skill | how they fill a gap alone |
| Somebody who served with them | one layer, by where the two met: the first letter in company, the second under one roof or on the road, the type by letter. And skill to within 1 | the witness's own liking for them |

Skill on a screen is always a `Claim` with a name. `says` is `claims()` less the score of the post, halved, and never beyond −2 and 2. The sum stays between 0 and 5. Witnesses from two venues contradict each other and are both right. Each vacancy gets three candidates, one of whom does not want it. For the first vacancy they come together, on a morning between days 3 and 6 that you have been told of: one from each of the two families, and an able stranger who does not ask.

## 15. Private life

- **Marriage** is an `offer` or `swear` with goal `marries`, between adults of 18 or more who can both refuse. A spouse has a card and an `elsewhere`.
- **An evening** is what your spouse, child, foster child and friends want, everybody at your table, and every holder and voice who answers to you ([time-and-trouble.md](time-and-trouble.md), section 3). After 60 days without one they stop at rung 2 with you until they have had one: they no longer come unasked. The realm outgrows your evenings, so from about four places on this is most of them. That is meant: late in a reign the truth is scarce, and you need people whom others tell. One promised and missed is a broken word.
- **A friend** is somebody whose want nothing of yours can serve. A post makes `price` possible.
- **Children** have codes dealt at birth, independent of their parents. Until thirteen only the first letter and the strained function act, at every distance. The ear is 1 plus the parts for letter, strain and mood, without places. A main function of the letter counts +1 when gave and −1 when pressed. From thirteen the type joins, from sixteen the second letter. Load stops at 6.
- **What a child needs** from whoever raises them. D: something to win, and a clear limit. C: a net under them, and praise for what was new. N: time, and orders that do not contradict each other. H: somebody who listens and does not shame them.
- **Teaching a successor.** One watch a month raises one skill by 1 a year, up to yours. They keep the two most vivid things they saw you do. When they rule, every place starts them with half your picture.

## 16. The player's picture

The leader's `code` is null, so `read`, `decide`, `fill`, `own` and `hold` are never called for the leader. When a ruler above you asks, you answer yourself. How a person takes to you, `contact(person, leader)`, is `relatePicture()` with that person's `picture`, `far` while section 10 takes the value for the hall and `near` after that, so your relation to each is real and made by you. How you take to them, `contact(leader, person)`, is 0, and `room` leaves you out. A stranger begins with half the picture their informant has.

`nearestCode` runs once, at the end, on the pictures of everybody who comes, added up. They are never divided, because an average in whole numbers rounds most of what people saw to 0. Before that, nothing a player can open may show it.

## 17. From trace to spoken words

Every rule above pushes a trace row: rule, function, place, number, fact. `because` is the three heaviest, heaviest first. `line` names a family: `because.<kind>.<Fn><place>`, `answer.<does>.<aim>`, `sentence.<Fn><place>.<good or bad>`, `quiet.<reason>.<Fn>`, `done.<aim>` and `bent.<aim>` for a carrier who comes back, and `room.<heat, closure or hearing>.<high or low>`. [look-sound-words.md](look-sound-words.md), section 9, says how Voice picks a member, and [PLAIN.md](../PLAIN.md) what every line has to do first.

**Who says it aloud:** the person, at rung 1 or 2 about that reason; else a witness who talks to you; else only the back of the cloth.

| `manner` | What Voice does with it |
|---|---|
| `fn` | what they reach for: the strained function, or else their tool. From load 7 their own ground |
| `letter` | The order of what is said, and never how clear it is. D the answer and what is done next. C the answer, then how it came about. N the answer, then the exact facts. H the answer, then a real question. Null in a letter and from load 7 |
| `pull` | the strained function, for the tail of one line in four |
| `state` | `flaring`: harder, on own ground. `bare`: the core alone, as short as it can be said whole, no manners. `broken`: silence, and the page says that they do not answer |
| `speaks` | `words` bounds the colour and not the core: D 5 to 16, C 8 to 28, N 3 to 18, H 8 to 22, 1 to 8 when `bare`, 8 to 28 in a letter. `directness` 0 to 3: 3 for D, 2 for N, 1 for C and H, 3 when `bare`. `asks`, questions in ten lines: H 6, C 3, N 2, D 1. `reachesFor` lead and tool, `never` the brake |

`manner()` gives a first letter also in a letter and from load 7. That one is for drawing only, and `Manner.letter` is null there.

**Bearing,** first match.

- In every venue: `looking-at-door`, one breath of patience left in `affairs.meeting`. It is never softened and means nothing else.
- At the `table` or on the `road` only: `moved-closer` or `turned-away`, the breath in which the talk turns (section 3); `face-in-hands`, load 10 or a death near them within 7 days; `slumped`, load 7 or more; `turned-away`, an open injury from you; `laughing`, C and a good last reading; `moved-closer`, any other good last reading.
- Everywhere: `nodding-fast`, `fear`; `looking-at`, the heaviest reason is somebody present; `jaw-set`, an injury, a worse last reading, or pressure on place 1 or 5; `eyes-shut`, brake or eye; `leaning-in`, tool or hunger; `amused`, C with a good reading; `looking-down`, a silence at rung 3 or 4; else `still`, or `hands-busy` at the table and on the road.

In the hall, `temper()` *hardly visible* turns `nodding-fast`, `looking-at` and `jaw-set` into `still`. The study has a table of poses of its own, which the game does not use, because there somebody looks at the door for other reasons than patience.

`tired` is 0 until the letter in use shows load (4 for D and C, 5 for H, 8 for N), then 1, from load 7 on 2 (N from 8), at 10 3. `hands` is `gesture.<Fn>` of the strained function, or null.

## 18. Worked example

*Computed with these rules and version 2.1.0 of the study.*

Low Ferry opened its gate because you swore at its shrine that no store would be touched. Brold, who leads thirty riders, took a widow's grain and denied it. Before the riders and the town you take his riders from him and send the grain back: `judge`, `hall`, `why` the oath.

**Charges:** L+2 pressed on Brold and on Radda, who answers for him, and no harm, because a theft of size 2 earned it. F−3 pressed, harm, on both. R−2 pressed, harm, on Radda, because he is one of hers. S−2 gave to the town. E−2 shown, because it was public. P−1 shown, because the sacks were yours.

| Reader | Code part | Life | Row and what is left |
|---|---|---|---|
| **Bredo**, quartermaster, LSI-NHDC-L | L: lead, main, strained, ear 7, loudness 14, own half, +3. S: tool, loudness 6, +1. Held to 3 | none | +3, `sign-of-you`: "Same measure for everyone." |
| **Radda**, side captain, SEE-CDHN | F: lead, loudness 9, step 0, load 1. L: brake, −1, load 4. E would please her, but the act harms her. Load held to 3 | Brold is hers: −3 | −4, `insult`. An injury, and a bad sentence: "Shames his own before strangers." |
| **Oshenne**, priestess, EIE-CNHD | E: lead, loudness 8, own half, +2. R: eye, load 1 | the oath of her shrine honoured, +2 | +4, `sign-of-you`. Within the month she acts unasked through her tool, I: a yearly walk to the gate |
| **Corrow**, headman, SEI-HNCD | F: eye, loudness 6, step 0, load 1 | he hides forty spears and fears that you learn it: −2 | −2, `warning`. The spears, which a bearer you treated well had lifted to rung 2, go back to 3, and his reason is fear |

The act that reassured the town has silenced the one man with something to tell. Two signs remain: cart tracks behind the mill, and a son missing from the feast.

**Two weeks later,** in council, you order Radda to hold the ford and not to cross. A command of her own is her want, which her code doubles: +2. The injury is doubled too: −2. The sentence: −1. The asking lands on her lead and moves nothing. Total −1. She has an uncle with herds, so she `refuses` to your face and names a price: Brold. Holding is part of her post and adds no load. The ban lands on her brake and adds 3. If she began at 0, two weeks of rest at work took 1 off, and she now stands at 5 and is flaring.

- **You give Brold back before all.** The price adds 1, the total is 0, and holding a ford is part of her post: `usual`. Bredo reads the same act: the widow's right is set aside, L−2, loudness 14, the other half, −3. His sentence turns: "Same measure for everyone who cannot ride." And Corrow sees something done for the man who was punished. The spears return to rung 2. Ask him alone, at his table, and he tells you.
- **Or you have her to supper,** on an evening three others wanted. A meal mends her injury (it would do nothing for Bredo). The total is 1: `own-way`. Corrow stays silent.

In both cases she goes, and on the ninth day the far camp stands open. The temptation is `leans()` 3, less 1 for the ban, and in the first case 1 more for the open injury. She crosses.

- **Or both, with a reason and an `ifThen` for exactly this moment.** The total is 2, `as-you-would`. The temptation is 3 less 4. She waits for your sign.

Bredo at the same ford has `leans()` −2 and stays untold.

## 19. Cases to decide once

- **A fact by nobody** (frost, fire, hunger, illness, a death) moves load and mood by its charges and may trigger `own`. It fits no row and changes no stance: `read` hands back the one about the leader as it was, with `nothing`.
- **A fact without an act,** such as `unattended`, and all hearsay are read at the distance `hall`. Hearsay is read from `Heard.as`, never from the truth.
- **Several acts in one breath** are read in order of fact id, and load is held to 3 for the whole breath.
- **An act done on orders** is read against the doer. If the order is known, it is read against you too, with half the life part.
- **Two injuries** need two repairs.
- **Every division** rounds towards 0.
- **The dead** keep their stances to the end of the game.
- **The mild person** (`--stub=mind`): ear 2, step, lean, load, contact and `after` 0, no doubles, every tie at its plain weight, silence starts at 2 for fear.

## 20. What carries what

The contracts explain each type. A `Stance` holds what is between two people, one per direction.

**The study and the game.** Mind commits one table of whole numbers and ids (`tables/numbers.json`) and translates the study's rules (`port/rules.mjs`) line by line. The translation is right when every call in `golden/numbers.json` gives the same result. Nothing else of the study is ever committed, neither the engine nor its texts. `side_captain` and `listener` are `wing_commander` and `spymaster` there. Chance comes from `Dice`, keyed `code` or `card` and the person's id, for `drift()` by the person's id, `drift` and the year.

**Where the game goes its own way,** this file wins over the specification:

- The step of an act is that of its loudest charge, not a sum (section 5).
- A row of `goodLeader` or `cannotRespect` needs its verb, and its mode does not count (section 5).
- The reason somebody is deaf to is left out, and `presence` is added (section 6).
- A gap that no leaning fills goes to the letter in use (section 7).
- Of the weights of `tie()` only 3 and 0 count (section 12).
- `repair()` knows the kind `time`. The game reads it from `temper()` alone (section 6).
- Goals come from the life, and the study's table makes some of them likelier (section 13).
- Whoever heads a power is dealt once, by `court`. Four in five are then of the types the study expects there. With its second draw nine rulers would show four types, and now they show five or six.
- `wake` and `when` follow time-and-trouble.md, poses and `manner` section 17.
- The four lines of the notebook (PLAN.md, section 2.4) are places 4, 6, 8 and 7, in that order. What they cannot bear is the brake.

## 21. Order of building, cheapest proof first

Proving checks the proofs of stage 1, with tests of its own in `accept/rules/mind/`.

1. **Mind:** codes, ear, `land`, `charge`. *Proof:* section 18 as a text page, right to the number.
2. **Mind, Voice:** six hand-made cards, `read` and `decide`. *Proof:* a judge who sees no code sorts one refusal, by sixteen types and four letters, above chance.
3. **Mind:** `fill` and temptations. *Proof:* among people as they are dealt, a full briefing changes the deed, against the ban alone, for at least a third of D and C, and for under a tenth of N.
4. **Court:** the deal, posts, `Heard`. *Proof:* nobody mentions what they could not know.
5. **Mind:** load, contact, rooms and quarrels over ten years. *Proof:* of seven posts, nine people in ten meet one that leaves them `bare` within four years (trial 91 in 100).
6. **Mind:** silence, then `own`. **Court:** five ways to meet, then private life.
7. The turn of old relations.

## 22. Tests

A *reaction* differs when the total, the load or the loudest function differs. In the trial half of the readers stood in `on`.

| Test | Must hold | Trial |
|---|---|---|
| Swap the type | 25% of reactions differ at every distance | hall 64, table 70, letter 49 |
| Swap the first letter | 25% in the hall, under 8% at the table | 33, 6 |
| Swap the second letter | under 8% in the hall, 25% at the table | 3, 34 |
| The same at a table, not near | the first letter 25% before the turn, the second 25% after it | 26, 33 |
| Swap the strained function; the mood, on the road | 25% where one is touched | 59, 34 |
| Swap the third letter | two filled gaps differ within two years | in everybody |
| Swap the fourth letter | what a post leaves undone differs in 90% of posts held for a year. In the others the type fills both gaps | 92 |
| Replace one companion (run with three, has to be run again with two neighbours) | load state, a quarrel or who speaks last differs within two years in 25% | 57 |
| Set every relation to none (a knob in `tuning/mind.json`) | in half of all campaigns a named person leaves, breaks down or is reconciled differently within five years | 65 |
| The brake asked or pressed at size 2 or 3 | it answers in 90% | 97 to 98 |
| Good and bad surprises | within a third of each other | 16 and 18 in 100 |
| Answers with equal reasons | the code changes at least 15% | 27 |
| Best rule that knows verb, aim and post, not the person | right at most 60% of the time | 45 |
| Left waiting twice in a year without a word; with a word but no reason; with a reason | at least 80% hold an injury; at most 30%; at most 5% | 100; 26; 2 |
| Six orders without a `why`, each season to every officer | as many breakdowns as with none, within a tenth, even if chosen to relieve | the same |
| One dawn with nobody behind you and with thirty | the answer differs in a third of deals | 46 to 58 |
| Blind judge, twenty scenes | first letter 60%, type 40%. With shuffled codes 25 and 6 | not yet run |

**Against stereotype.** Over 1,000 deals, within each setting of `drawCode`, skill, honesty, courage, sex, people and family are independent of the code. Between settings the shares of types and first letters follow the study's table `odds` to within 3 points. Over all settings together, no people has a type or a first letter more than 4 points oftener or more rarely than everybody else. No kind of want is over twice as common in one type as on average. Every visible habit can come from two layers. Nothing on a screen names a trait, type, place or tie.

**Against mush.** No averages. A layer that fails its swap test is repaired or cut.

## 23. Do not build

A number for trust or mood. A type picker, or a hint of one. A second personality system for rivals or children. Compatibility shown before seating. A list of what works on whom. Letters that change over the years (`drift()`) before stage 3. Reactions of the outer ring one by one. A line that explains the theory.
