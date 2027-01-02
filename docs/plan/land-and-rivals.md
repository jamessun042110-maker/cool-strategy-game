*For the Land and Rivals teams. Where this file differs from [PLAN.md](../../PLAN.md) on what the player experiences, PLAN.md wins.*

# Land and rivals

> **Since 2 January 2027** the land is Mongolia in 1190. Of this page:
>
> | Holds | Holds, with new content | Gone |
> |---|---|---|
> | the five ties (5), how a person weighs them (6), the wave (7), what the map may claim (9), deputies (10), how rulers think (11, 12), threats and leagues (13), death and heirs (14), the proof (17), thirty years after (18), cases (19) | travel (3): the lengths come from [steppe.md](steppe.md), section 2. Customs (16): World's list of real ones. In the ties, *bread* is food and grass, and *pay* is a share of what was won | the region maker (2), the economy of grain, silver and the tenth (4): [city.md](city.md) takes its place, with herds, grass and trades. The nine ways to rise (15): [conquest.md](conquest.md), sections 5 and 6, and [steppe.md](steppe.md), section 5 |
>
> Names in the examples are from the old country. Town, household and harvest mean camp, tent and autumn slaughter.

Every number is a first guess and belongs in `tuning/land.json` or `tuning/rivals.json`. Names are invented. The words tie, margin, burden, door and wave are never on a screen, nor are type codes.

## 1. Ground rules

**Calendar.** Spring is months 1 to 3, then summer, harvest, winter. Sowing is month 1, first hay month 4, the cut month 7. Accounts are drawn at midwinter, day 315. Facts dealt beforehand have negative minutes.

**People decide on what they have heard** (`CourtApi.knows`), and Land lets them reckon in the minute they hear it (`System.news`). A tie stands in their mind until news of its end arrives. False news works like true news once it is believed. News from somebody who gains by it is held as `guessed`. It ends no tie and changes no belief until a second person who does not serve the teller says the same. If it proves false, whoever was told holds a broken word against the teller ([people.md](people.md), section 4, `tell`).

| Matter | Type that carries it | Note |
|---|---|---|
| Region | `Place`, `Road` | on rivers, `a` is upstream |
| One person's ties, burdens and doors | `Tie`, `Hold` | `LandApi.ties(who, to, s, knower)`, below called `tiesOf(who, to)`. It uses what `knower` has heard, or `who` if none is given |
| Who gave a post, and when | `Post` | `handedOver` and `unpaid` decide whether it counts |
| Who held a place before | `land.kept` | the `place.left` and `place.joined` of the last ten years. The kernel drops other facts after three |
| A place that answers to nobody | `answersTo: null` | as a door, `w:own:<place>`. Rivals makes a real `Power` when it is taken |
| What a ruler believes, and can see | `Belief`, `View` | `Ctx.view(head)`, and nothing else |

Land answers the verb `share` and the aims `feed`, `spend`, `collect` and `build`. It emits `place.left`, `place.joined`, `place.split`, `moved-house`, `starved`, `fire`, `shared`, `tenth.paid`, `store.short`, `stock.drawn`, `work.done`, `work.stopped`, `tie.ending`, `office` and the facts of the sky. The full list is `Emits` in the contracts. What people read in `store.short`, `starved`, `fire`, a flood, a good harvest and a `tenth.paid` above custom are their `charges`, and [people.md](people.md), section 4, gives them. It hears `came`, `stock.drawn`, `band.arrived`, `band.left`, `field.won`, `field.lost`, `raid.done`, `siege.set`, `gate.opened`, `place.burned`, `war.called`, `yielded`, `waited`, `person.taken`, `named`, `vow.made`, `vow.kept`, `vow.broken`, `person.died`, `person.married`, `person.fostered`, `post.given`, `post.taken`, `asked`, `answered`, `set-out`, `ruler.named`, `claim.made`. Only Land changes a stock: it takes every `stock.drawn` out at `from` and adds it at `to`.

## 2. The region maker

The frame is 1,100 by 900 units, 100 to a day on foot.

1. **Bones.** A river from the hills to a coast on the lower edge, and a ridge 200 to 260 units from the top.
2. **48 places.** Eight on the river, five harbours, three passes, seven hill camps, twenty-five elsewhere, at least 60 units apart. Five inland places become forts, four shrines.
3. **95 links.** Join two places when no third lies in the circle between them, then add the shortest links, at most six to a place. Only passes cross the ridge, and only river places and the coast cross the river.
4. **Households.** Camp 60 to 120, fort or shrine 80 to 200, town 250 to 900, harbour 400 to 1,400, the two great seats 1,500 to 2,400.
5. **14 gifts.** Two horses, two iron, three timber, two salt, three crossings, two shrines.
6. **Peoples.** Two settled peoples spread along roads from four seeds, two seeds each and never side by side at the start, one place in seven mixed. Two moving peoples have a head, bands and a yearly round of four stops: Walkers by the camps, Low Boats by the harbours and river mouths, Twice-Housed between a hill camp in summer and a valley place in winter.
7. **8 to 10 powers besides the player.** Two of 10 to 12 places with seats 7 days apart, the rest of 1 to 4. Four places or more answer to nobody. Every place begins with 27 to 36 sacks a household in the larders and 3 to 6 in the store, and a ruler's seat with silver, a great one with at least 900. Every ruler but you begins with one paid guard for each silver that comes in in a month and at least six months of their pay in the chest. War makes the band at the seat.
8. **Start.** A river town of 380 to 460 households with three links and the gift *crossing*, used by at least 8 places, four places under three masters within 3 days, and both great seats at least 4 days off. The player always heads a power of their own with its seat here, and every place that comes over answers to it. In two worlds of three this power stands under a great one (`Power.under`), which may draw from the seat what section 4 says and may call its men. The warden is confirmed when `post.given` arrives from above. Until then one refusal counts as two. Its larders hold 27 sacks a household, and the old steward's count says 30. The master who holds two of the four places is ill when the game begins, and Land puts his `body.turn` on Court's calendar for a day between 30 and 60. His second place has his word as its only tie, one burden against him, and another door than you within 4 days. Unless somebody brings him a healer or wins the place first, it changes its ruler in the first season.
9. **Holder and voice.** The voice is kin of the holder in one place of four, a rival family in one of four, the holder in person in one of twelve, otherwise of another trade. Land asks for them and for the heads of powers in `Outcome.cast`, with `kinOf` where they are kin, and Court makes them.
10. **Reasons.** Every tie rests on a dated fact with names, or does not exist.

**Reject the seed** unless every place can be reached in summer; the longest way is 12 to 19 days; at most 12 places are cut off in winter, never the start; a start exists; and three of the nine conditions in section 15 hold near it, Conqueror among them in one world of three.

**Two checks need robots.** One that only waits keeps the town two years in 9 runs of 10. One that visits, keeps a promise and offers becomes the door of at least two of the four neighbouring places within a year. They run in `packages/land/lab`, not in the game, and write `packages/land/src/seeds.json`, at least 500 seeds that passed. A new reign takes one of them.

## 3. Travel

`Road.days` is days on foot, `max(1, round(units × length / 100))`. The winter column holds in months 10 to 12.

| Link | Length | Winter | Cart | Boat |
|---|---|---|---|---|
| Road | × 1 | a day more from 2 days up | half pace | none |
| Track | × 1.25 | a day more. One in twelve is marsh, a day shorter when frozen | quarter pace | none |
| River | × 1 | same | half pace | 3 × downstream, 1 × upstream |
| Coast | × 1 | shut | none | 3 × |
| Pass | × 1.6 | shut | none | none |

A rider covers three foot-days a day, and so does the leader with ten companions. So two days of road take an army 2,880 minutes (4,320 in winter), a rider 960 (1,440) and a cart 5,760 (8,640). A flood shuts an unbridged crossing for 10 days. Carts lose a tenth of their load every five days, boats a fiftieth every ten. `travel` can start on a road.

**News.** A sent rider goes at rider's pace, and nobody has more than four ([time-and-trouble.md](time-and-trouble.md), section 3). Talk goes at foot pace and rests one day at each stop.

## 4. The economy

A sack feeds one grown mouth for a month. A household is five people, eats four sacks and has one hand. A hand is at home (`stock.hands`), on a work or under arms. *Away* means under arms, or on a work in another place. A hand on a work in its own place eats at home, and is not at home for a call.

**On the last day of each month,** place by place in order of id:

1. Silver gains dues and tolls.
2. Pay goes out of the stocks at a power's seat, by `stock.drawn`: War draws a silver for each paid guard, and a sack for each whom a siege did not feed that month (step 3), and Court 2 silver for each post held elsewhere, the oldest first. `Band.unpaid` and `Post.unpaid` go up by 1 in a month in which more than a tenth of what is due is missing, and back to 0 after a month without such a gap. What was missing is not paid later. Posts at the seat cost nothing.
3. Larders lose 4 sacks a household (6 in month 11), less 1 for each hand away. Grain gets from the store, `stock.grain`, into the larders only by `share` or `feed`. In a place under siege Land takes a sixth of a month's food for its households and its garrison every five days, from the larders and then from the store, and each time a sixth less is lost in this step ([war.md](war.md), section 13).
4. Both lose `floor(stock × 15 / 1000)`, about a sixth in a year.
5. In month 7: `grown = floor(households × 66 × harvest / 100) − 40` for each hand away the whole of month 7 `− 15` for each away the whole of month 1, and for fewer days in proportion (hands × days / 30). Each day of month 7 under siege takes a thirtieth of the cut. A tenth goes to the store, the rest to larders.

`sky.harvest` is 60 in one year of four, 100 in two and 129 in one, for the whole region. In the first year 80 takes the place of 60. Monthly dues are a twelfth of the households at a market (harbour, crossing, or 900 households) and a forty-eighth elsewhere. A crossing earns 3 silver a month, in months 1 to 9, for each place whose shortest way to market uses it. One silver buys 4 sacks, 2 after a bad cut, 6 after a good one, and only a place that is short or will be before the next cut, or a host, buys. A ruler may by custom draw half of a place's tenth and half its dues. The place brings them itself, with its own hands and carts: its dues on the last day of each month, its tenth in month 8, less what carts and boats lose on the way. Nobody is ordered to fetch them. All other grain moves only when somebody moves it. From the seat of a ruler who stands under another, the one above draws half the tenth and no silver, and its growth stays there.

**One town: 420 households, 60 guards, a crossing used by 8 places. Whenever the larders run short, somebody shares out of the store.**

| End of | Grown | Larders | Store | Silver |
|---|---|---|---|---|
| Start | | 11,340 | 1,400 | 180 |
| Month 1 | | 9,516 | 1,320 | 179 |
| Month 6 | | 796 | 940 | 174 |
| Month 7, ordinary | 27,720 | 24,948 | 2,772 | 173 |
| Month 12 | | 14,290 | 2,286 | 96 |
| Month 7 of year 2, bad | 16,632 | 16,751 | 3,328 | 89 |
| Month 3 of year 3 | | 1,505 | 2,503 | 9 |
| Month 6 of year 3 | | 0 | 0 | 6 |

In month 7 households need 1,680 sacks before the cut comes in, and in the first year they have 796. The guard eats 60, and the store can give the other 880. If 400 sacks have left it in spring it can give about 500, and 9 households go. Under a great power the store holds 1,001 at the end of the first year, and not 2,286. After the bad cut the town is short 1,253 sacks in month 6 of the third year and everything in month 7: some seventy families go in the two months and some twenty die, as the keeper of the store could reckon in winter. An ordinary cut with 100 hands under arms brings 23,720. The guard costs 84 silver a year more than the town earns, so the chest is empty in the third winter.

**Hunger.** When one household in ten still goes short (`store.short`), one in ten of those that go short leave that month for the nearest place within 6 days that has food (`moved-house`), and somebody speaks for them there. If the same place is short a second month running, or nobody within 6 days will take its people in, one in twenty of those that go short is lost that month as well. The fact `starved` names two adults who died, and Court makes `person.died` for them. Inside a siege nobody can leave, and Land takes the step of [war.md](war.md), section 13, every five days.

**Fire.** On the last day of a month one place in 200 burns in part, by the dice (`fire`): the larders lose a twentieth, the store a quarter. In 48 places that is about three a year. It is rolled a month ahead, and then somebody there says that the thatch is dry (`sign`). Its cause is empty, like that of the weather.

**Growth.** A place never short grows by 2 per cent a year. If it answers in full and lies within 5 days of its ruler's seat, this growth moves to the seat, unless the seat went short that year. The same holds for every ruler. If a realm grows evenly to 14 such places of 500 households by year 14, a seat of 420 has 1,875 in year 15, as many as a great seat at the start. With 7 such places by year 10 it has 1,380, as many as a large harbour.

**Works.** A third of the hands are free except in months 1 and 7: here 1,400 hand-months a year. A work needs somebody in charge. Canals and roads come later.

| Work | Hand-months, silver | Effect |
|---|---|---|
| Granary | 400, 40 | the store loses 5 in a thousand a month |
| Bank | 1,000, 0 | `wall` 1 |
| Bridge | 2,000, 150 | no floods, links here a day shorter (at least 1), rival crossings lose tolls |
| Stone wall | 5,600, 400 | `wall` 2 |

## 5. The five ties, tested

`tiesOf(who, to)` gives the firmest tie of each kind. A second stands ready if it breaks. The same call serves holders, voices, captains, deputies and lesser rulers.

| Tie | Firm (2) | Thin (1) | Carrier | Ended by news of |
|---|---|---|---|---|
| **Force** | bands within 2 days, their men allotted to the nearest places first at one for 8 households, and this place filled | bands within 5 days whose men, allotted in the same way, would fill it | nearest captain | the band gone, beaten or turned |
| **Need** | a firm row below | a thin row below | the supplier | the need over, or met by another |
| **Word** | a living marriage or fostering between the houses, or an oath under which the ruler still owes something, renewed face to face within 3 years | any other oath. A promise kept within 3 years. The joining itself, for 90 days after `place.joined`, but not if the place was taken (section 19) | whoever gave it on the ruler's side | a death, a broken vow |
| **Office** | `who`, or two people from here, hold posts of this power for 7 years | `who` or one such person, for 3 | the post-holder | a post taken without judgement or given to a stranger, a month without pay |
| **Name** | two deeds in 3 years for something `who` shares: people, god, declared cause, or a victory their men were in | one deed | whoever embodies it | a field lost by the carrier, the enemy gone, a better bearer |

| Need | Firm | Thin |
|---|---|---|
| Safety | raided, stormed or besieged, or a field fought against somebody who came to take it, here or next door within 12 months, and this power came. Whoever attacked the place themselves has not saved it | within 24 months, or raiders within 6 days and a promise |
| Passage | the way to market without this power's places is 4 days longer, or none | 2 or 3 days longer |
| Bread | its grain came in a short month since the last cut | since the cut before |
| Pay | silver for one hand in ten came here from its chest in each of the last 3 months | in one of them |
| Spoils | a share within 12 months | within 24 |

**What counts.** An oath or a promise is Word only if what the ruler owes or gave serves this person's `want`, `settlesFor`, `fear` or `protects`. What is owed is something given or done, with a date within two years. Once given, the oath is thin until something new is owed. An oath that something stays as it is, or that something will not happen, is always thin, however it is worded. Fostering is firm only while the child lives under the ruler's roof and has had an evening with the ruler in the last 60 days, otherwise thin. A post is Office only from the day it was handed over face to face, by the ruler or a deputy, and only while it is paid: 2 silver a month from the ruler's own chest, so that `Post.unpaid` is 0. Two posts cost 48 silver a year, and an inland town of 500 households yields its ruler about 62. Spoils are a `share` of what a field, a raid or a taken place brought in within the last 12 months. Bread and spoils count only from a silver, or 4 sacks, for every 8 households.

**Promised posts.** Office counts one lower while `who` knows that a door has promised to leave the posts alone.

**Deeds.** A deed for Name is a field won against at least two men for every three of yours, or something done before them for their people, god or cause that took the ruler ten days or 80 silver. A raid is none.

**Marriages outlive rulers.** The spouse carries the tie, which becomes thin toward the heir of the same house. Oaths and promises end.

**Burdens,** one fact each: more than custom drawn in 12 months, and a second if over double; each unrepaired injury, two of them at most; the lord who held the place within 10 years alive, free and not sworn to this ruler; two calls in a year, or men kept past `homeBy`; hunger while the ruler's store was shut; strangers quartered inside for a year; a host of this ruler that ate there within 12 months without buying ([war.md](war.md), section 4). For the voice also: a holder who has injured them.

**Doors.** A power is a door if it has a place or band within 4 days, has no open treaty with the present ruler, has done `who` no unrepaired injury, and has within ten years taken in a place that left its ruler, not by storm, or has let it be known that it would: an `offer`, `promise` or `swear` to `who` or to somebody they watch, or a cause named before others that covers them. Three neighbours who have left, with 900 households between them, are also one.

## 6. How a person weighs them

`MindApi.hold` returns a margin from ties, burdens and doors, and with it `Hold.after`, how many minutes this person waits before acting on a margin below 0. Mind owns those weights and lengths ([people.md](people.md), section 12). Land hands in the last two terms as `leans`, each a `Reason`, `others-gone` and `presence`.

> margin = ties as this person weighs them − burdens − others gone + presence

- **No tie at all.** Whoever has no tie that counts for them stands at −1 at best, before presence is added.
- **Which tie is loud.** F hears Force, S and P Need, R Word, L Office, E Name. At Mind's top weight a tie counts double, at 0 one less. An open injury weighs 2, and the fact it rests on counts as no other burden.
- **Who moves first.** T feels endings and I doors. Those whom Mind marks 2 or 3 lose 1 more when a door is open and one of their ties has an end in sight: a carrier ill, absent, beaten or over 62, `homeBy` within 60 days, 9 months without a raid, talk of peace. Land shows this in `Tie.ending`.

| Holder and voice | What the place does |
|---|---|
| Both at least 1 | answers in full |
| Neither below 0, one or both at 0 | sends 8 tenths, comes short to a call |
| One at least 1, the other below 0 | is split (`place.split`): 6 tenths and an excuse |
| One below 0, the other 0 or less, and a door | leaves, for the door toward which the holder's own margin is best, then the nearest |
| The same without a door | stays, sends 6 tenths, hides the rest, and somebody holds a `Silence` |

In a split place, a holder below 0 goes away within 30 days. A voice below 0 opens the gate to a door-power whose band is a day off.

## 7. The wave

Each place **watches** the nearest two places within 4 days and the largest of the nearest six. Compute this, never store it. People reckon on news of an ending or a door, at a call and at the accounts.

1. Work out ties, burdens and doors as holder and voice now know them.
2. **Others gone** looks back 360 days, at the watched places that answered to this ruler: 1 if one is known to have left, 3 if two have, or if the only one has and the ruler held four places or more.
3. **Presence** answers one piece of bad news. If the ruler came to the market after that news set out and kept a watch open there, it counts 2 for both people there (a deputy or captain 1), and 1 for watchers once they hear of it, in the reckonings that this news set off. Those include every `place.left` whose `cause` leads back to it. It lasts 10 days beyond the stay, then both reckon again. It never counts for a visit made before the news, at a call or at the accounts.
4. **Delay** is `Hold.after`. Where it is 5,760, Land ends it early once two watched places are known to have gone. Then reckon again and act. Whichever of the two is ready first acts for the place.
5. A place that leaves emits `place.left`, and `place.joined` if a ruler takes it in, both caused by the news. Everyone who hears starts at 1.

**Coming in without a war.** *By oath:* Land hears `vow.made` for an oath to the holder or the voice of any place, with `gets` and that place in its `want`, once they have answered it with `as-you-would` or `own-way`. Both then reckon toward the giver as if the place answered already, less 1 for the freedom they give up, or less their margin toward their present ruler if that is more. If both are at least 1, the place comes in (`place.joined`), so an oath to the holder alone is seldom enough. A place that answers in full to its ruler (section 6) does not come in by oath. Look for one where somebody wavers. A head with one place counts as such a holder. The holder stays, and a head who comes in is a head no longer. *By terms:* at the accounts, a place that answers to nobody, or a ruler of up to four places, comes in to the only power that is a door for them, if that power's paid guard has been three times theirs since the cut (men under a call do not count) and one man for every eight households of theirs and the ruler, asked through `decide`, does not refuse. The player is asked by an envoy, and answers. The ruler keeps the seat as its holder, under an oath. Their other places follow or stay behind as under a deputy (section 10), and those that stay behind answer to nobody. Rulers come in to each other in the same way. Whoever takes a place in has the joining itself as a thin Word for 90 days, and must have found a better reason by then.

## 8. One loss followed through

**Before.** Ruvane (ESI) wants Jorva back, a toll town that was her brother's. She has taken two places in within ten years, so she is a door for everybody within 4 days of her. She believes your towns follow you for two won fields, and that your one band nearby, Tovrel's, goes home at the cut. Her best plan is to shut the river (9 points). Her master of boats lives by it and refuses. Taking Jorva in month 6 (8 points) wins over her captain and steward. Hay is bought in two towns, and her envoy rides to Galder. You hear of the hay.

**Day 0.** You lose at Jorva in person and Tovrel's band is broken. Name and Force end wherever the news arrives. From there Bellmarket is 3 days on foot, Fenmoor 5, Galder 6. Bellmarket is 2 from Fenmoor and 4 from Galder, Fenmoor 2 from Galder.

**If you go home:**

| Day | Who hears what | Reckoning | Result |
|---|---|---|---|
| 4 | Bellmarket, of the loss. Holder Pell (LSI-NHCD) | no tie, 1 burden: −1 | would wait 6 days |
| 4 | Voice Sivra, a miller (IEE-CDNH) | the same: −1 | acts at once, and the town goes to Ruvane |
| 6 | Fenmoor, of the loss. Holder Dorrim (SEE-DCNH) | thin Need, loud, 2 − 2 burdens = 0 | wavers |
| 6 | Voice Anwe, a priest (EII-HNCD). You swore her shrine its winter grain, four years ago | thin Word, loud, 2 − 1 burden = 1 | holds |
| 7 | Fenmoor, of Bellmarket | Dorrim 2 − 2 − 1 = −1. Anwe has a door now, you are beaten, and she moves first: 2 − 1 − 1 − 1 = −1 | leaves on day 8 |
| 7 | Galder, of the loss. Teml (ILI-NCDH), your judge for 4 years, paid and appointed face to face, is holder and voice | thin Office, loud, 2 − 1 burden = 1 | holds |
| 9 | Galder, of Bellmarket | 2 − 1 − 1 = 0 | wavers |
| 11 | Galder, of Fenmoor. It watches only these | 2 − 1 − 3 = −2 | leaves on day 17 |

**If you ride to Fenmoor** you arrive on day 2 and keep a watch open in the market. On day 7 Dorrim and Anwe both stand at −1 + 2 = 1, and the town answers. On day 9 Galder hears of Bellmarket, and of you in the market: 2 − 1 − 1 + 1 = 1. One town is lost. If you leave on day 3, both reckon without you on day 13. Swear again with Anwe face to face and her tie is firm, 4 − 1 − 1 − 1 = 1. Take one burden from Dorrim and he has 2 − 1 − 1 = 0. Then the town stays and sends 8 tenths.

**If you ride to Bellmarket** you arrive on day 1. Pell and Sivra both stand at −1 + 2 = 1, so all three towns stay while you do and ten days longer. Ruvane's army is three days away.

You are shown Pell's letter asking after your health, and hear of the miller with a stranger.

## 9. What the map may claim

| Thread | Condition in the `View` |
|---|---|
| Tight (`proven`) | within 360 days the place paid, came, let your men in or took your judgement, and the claim is `saw` or `counted` |
| Loose | only `told` or `guessed`, or the proof is older |
| Garrisoned | a band of its ruler was inside at last report. Sewn level, every other place at its own angle |
| Faded | paler when the newest claim is 30 and 180 days old |
| Holes | you have heard that it left |

A wrong map gives no hint of it. Wavering shows only in what people say.

## 10. Deputies

A deputy holds the post `governor`, with one place or more in `Post.at`, and carries out `govern` there. New oaths there are sworn to the deputy, and a band 360 days under them counts them as captain. The ruler's own oaths thin without a meeting, so Word moves over by itself. A deputy may hand over posts face to face. They count for the power that pays them, except those given to the deputy's kin. Name moves only when the deputy wins fields.

A deputy has `tiesOf(deputy, ruler)` like anyone. If they leave, every place whose margin toward them is at least 1 goes too.

No rule limits how many places one person can hold. In the trial of section 17 the ties of 16 places cost their ruler two weeks on the road a year. Deputies are needed for what happens there the rest of the time.

## 11. How rulers think

A turn comes each season, offset by id, and at once on news of a death, a door, an attack or a loss. Turns are 20 days apart or more, eight a year at most. Rivals decides from `View` and `Heard` only.

1. **Look.** Update the belief table with source and date. What is only `guessed` changes no belief. Beliefs older than 360 days count as thin.
2. **Want.** From the `Card`: the want, the opposite of the fear, and keeping what they have.
3. **Search.** For each place within 8 days or named in a goal, take its ties as this ruler believes them (`LandApi.ties` with the ruler as `knower`), and ask what in the table below cuts, supplies or waits out each one. Serves the want 3, answers the fear 2, brings a place 1, leaves a margin below 0 with this ruler as nearest door 3. Subtract 1 for each 30 days, 100 silver, or 100 hands away at the cut. Keep six.
4. **Try forward** on beliefs: eight runs of four seasons over the 16 nearest places. The others may defend, take the nearest door or sit still. The want is worth 6, what they would settle for 3, the fear −6, a lost seat −8, each place 1.
5. **Liking.** Ask `mind.decide` with the ruler as speaker and hearer, and add what `does` is worth: `as-you-would` 3, `own-way` 1, `usual` 0, `asks-for` and `stalls` −1, all else −3. Style enters only here, through Mind's own charge table.
6. **Consent.** `show` it to the council and `order` it to those who must carry it. A carrier's refusal or half the council kills it. A request costing under 2 points is granted. One overruling a year is possible, and is an injury.
7. **Commit.** The `Sentence` goes into `plans`. Drop it only when a belief it rests on changes or another plan is better by 3. Signs appear at least 10 days before the blow.

| Plan | `Sentence` | Works on | Signs |
|---|---|---|---|
| Take a place | `take`, at | Force | hay bought, a muster |
| Raid to draw off, or burn as a warning | `raid` or `burn`, at | Force, Need | horses gathered, own herds moved back |
| Shut a way | `hold`, a crossing | Need | toll raised, boats called in |
| Win a person | `win-over`, person | Word | the same envoy twice, a new horse |
| Have a gate opened | `open`, person | a split place | a band a day off, a night letter |
| Marry or foster | `marry`, person | Word | a daughter called home, cloth bought |
| Shelter a claimant | `guard`, person | Name, old lord | a guest with a guard of their own |
| Meet their need | `feed` or `guard`, at | Need | grain carts, a new patrol |
| Call a league | `bring`, power | Force | three envoys in ten days |
| Make peace | `send-word`, power | an enemy's Name | a surety sent home, an envoy received |
| Mend own ground | `build`, `govern` | own Need, Office | judges named, timber carts |
| Change the holder | `govern`, at | a place under them whose holder refused twice, or whose voice asked for it | an inspector, the other family received upriver |
| Wait for a sign | `find-out` and `ifThen` | harvest, age, end of raids | a stranger asking the king's age, spies in the market |

**Budget.** At most 192 season-steps a turn, and 3 of the 10 seconds of a 20-year campaign. Count steps, never milliseconds, or replays differ. Rulers over 10 days away take two turns a year with three plans. **Difficulty** (`Setup.rivals`, 0 to 2) raises the skill of councils and the speed of their news, and nothing else.

## 12. Sixteen rulers

A test of Mind: in equal positions rulers should lean this way, and councils should cover the last column. The columns are places 4, 6 and 7 of the type ([people.md](people.md), section 2). An act done to a ruler always reaches them. What they only witness passes the ear first.

| Type | Grows by | What starts them | What steers them | Weak spot |
|---|---|---|---|---|
| ILE | openings, odd allies | a shaken mood | good hosting | duties to touchy friends |
| SEI | being easy to live under | a clear account of dues | a pleasant new prospect | months of levies |
| ESE | feasts, then pressure | a sudden chance, even a swindler's | cool argument | having to wait |
| LII | charters, a plan kept for years | hunger or illness nearby | warm encouragement | armed pressure |
| EIE | a cause with an enemy in it | a strong opponent | cool argument | mud, sickness, long sieges |
| LSI | posts filled and kept | a date or forecast | open grief, never an ultimatum | doubt that drags on |
| SLE | seizing what nobody watches | a shaken mood | a sure word about when | obligations that need tact |
| IEI | the right hour, quarrels healed | a clear account of dues | a strong protector | stores and workloads |
| SEE | allies, gifts, sudden grabs | a visible part | a sure word about when | written procedure |
| ILI | others' mistakes, one good toll house | sincere good will | a measured push | scenes and fervour |
| LIE | several ventures at once | a challenge by force | trust, a call on conscience | cold, illness, camp food |
| ESI | taking back what was theirs | a date or forecast | shared work that pays | open uncertainty |
| LSE | works, taking over what runs badly | a sober new option | hearing they did right | having to wait |
| EII | shelter, fostering, patience | hunger or illness nearby | shared work that pays | armed pressure |
| IEE | able people others passed over | a visible part | good hosting | written procedure |
| SLI | sound works, few promises | sincere good will | a pleasant new prospect | scenes and fervour |

## 13. Threats and leagues

A ruler rates another 0 to 3 on four things: what they could do to me, by men within 6 days (F, P); what they did to people like me, by rulers unseated in 5 years (S, T); whether I believe what they say they want, by vows broken less vows kept (L, R); who would stand with them (E, I). The one whose brackets hold `mind.manner(ruler, 'letter').fn` counts double. From 8 it is a threat.

A **league** (`league.made`) is a `treaty` vow with an aim, a commander, a division and an `until`. Its convener sees a threat and wants something in the aim. Up to four more join through `mind.decide`. Envoys can be seen, and members split off. It ends (`league.ended`) when the aim is met, on its date, when the commander dies, or after 60 idle days. Expect one to three in twenty years.

## 14. Death, heirs and beaten rulers

| Custom | Who follows | Where it splits |
|---|---|---|
| Eldest child | the eldest adult, or a guardian for a minor | guardian against uncle |
| Sister's child | the eldest of these | against the ruler's children |
| Division | each child, the places nearest home | everywhere |
| The muster chooses | the best sum of captains' margins | between two captains |
| The shrine names | whoever the priest's `Card` favours | when the priest is bought |
| The ruler names | the named heir, if two witnesses live | when nobody was named |

Oaths and promises end as the news arrives. From that news until the funeral nobody in this ruler's places acts on a margin below 0, so there are some days in which to ride. Each captain answers for their own band. The funeral is on day 10, and custom gives a name (`ruler.named`). Anyone custom could have named, or who has Word with two holders, may claim (`claim.made`). Then everybody reckons again. Holders and voices answer to the claimant with the best margin of 1 or more, and whoever has none goes by the table of section 6. Two claimants with three places each are two powers. An attack within 40 days of the funeral gives the attacked heir one deed for Name.

**Beaten rulers live.** The victor may keep, release or resettle them, or they flee to another court. They get a new want, and their children and council look for a place.

## 15. Nine ways to rise

| Way | The world must deal | Stands on | Ends when |
|---|---|---|---|
| Conqueror | a ruler within 4 days who has a wavering captain or an injured holder, and no treaty with a great power | Force, Name | the first field lost, or no neighbour left who fights alone |
| Shield | 3 places within 3 days raided in 2 years, their ruler 5 days off | Need | 24 months pass without a raid |
| Gate | your crossing on 8 places' way to market | Need, silver | another bridge, or users unite |
| Sharer | 2 powers within 5 days with under 1 armed man for 20 households | Need, Name | none such within 8 days |
| Arbiter | 5 small masters within 4 days, 2 open injuries, oaths that bind strangers | Word, Office | a verdict against the strongest |
| Loyal hand | a great power over you, its ruler past 50 or without heir | their Office and Force | you are likeliest heir and suspect |
| Voice | one people in 12 places under 3 powers, one foreign | Name | the last foreign ruler goes |
| Settler | 2 places near you half empty, a war elsewhere | Need, Office | 8 quiet years, and the fullest store around |
| Broker | 2 great powers within 6 days, equal within a quarter, no treaty | their lack of a door | they make peace |

## 16. Customs that change land rules

`Usage.rule` names a function in the `usages/` folder of the package that owns the hook: `tie`, `burden`, `door` and `draw` in Land, `call` in War, `heir` in Rivals, `vow` and `delay` in Court, `decide` and `silence` in Mind.

| Custom | `rule` | Hook | Effect |
|---|---|---|---|
| Oaths bind over running water, writing does not | `running-water` | `tie` | oaths sworn elsewhere are thin, letters nothing |
| A town that opens its gate keeps its wall | `open-gate` | `burden` | a garrison there counts 2 |
| Nobody marches before the first hay | `first-hay` | `call` | earlier calls bring excuses |
| Who has eaten your salt may pass | `salt-passes` | `door` | a guest of this year is a door at any distance |
| The tenth is taken in the field | `field-tenth` | `draw` | the ruler's half of the tenth goes only to somebody of the ruler's who is there on the last day of month 7, and none is brought in month 8. Dues go on as usual |
| A widow keeps the post for a year | `widows-year` | `tie` | Office survives the post-holder by 360 days |
| The mill is his who mends it | `menders-toll` | `tie` | whoever repairs a work carries its Need |
| A new ruler walks the bounds | `walks-bounds` | `heir` | places not visited in a year are free |
| No town is taken in its forty days of mourning | `forty-days` | `burden` | doing so injures all who watch it |
| Bad news waits for market day | `market-news` | `delay` | talk rests up to 5 days here |

## 17. The proof without a screen

Build it in `packages/land/lab/` and send Direction one page. Tempo checks it with a test of its own in `accept/rules/land/`.

**Is one mixture always safe?** Sixteen scripts (five pure, ten pairs, one even spread) pay for their ties in minutes, riders and silver at the prices of [time-and-trouble.md](time-and-trouble.md), section 3, with no allowance of visits. Six more scripts are added: posts and promises by letter everywhere, a ride that never stops, a foster child from every house, the same oath to everybody, two men left in every place, and a silver a year shared out to every place. Another ruler, the **reader**, knows the true ties and changes ground in time. In every world a rival cuts the commonest tie. Run 400 worlds for 15 years, then 10 without the ruler, and count households still answering at both dates.

**Glass or stone?** Take realms that have held 12 places for a year, one mixture for each way of section 15, under a ruler who stays at home when bad news comes. Then run the same waves again with one ride.

| | Pass | Fail | Trial |
|---|---|---|---|
| Worlds in which one mixture is best | at most 20 per cent | over 30 | 17 |
| Worlds in which one mixture is within a tenth of the best | at most 40 per cent | over 50 | 30 |
| Reader beats the best fixed mixture | at least 65 per cent | under 55 | 67 |
| Realms that lose half their places within 60 days at some point in ten years | 10 to 33 per cent | outside | 12 |
| Waves of two places or more in which the best single ride saves two | at least 50 per cent | under 35 | 56 |
| The same for the most watched town, chosen without knowing who wavers | at most 25 per cent | over 40 | 11 |

**The trial** was a throwaway model with the numbers of sections 5 to 7: 1,000 worlds, realms of 16 places, Mind's weights. The reader, the lost halves and the best ride pass by little, so watch them on the real map.

| Per cent of households still answering | after 15 years | 10 years after the ruler |
|---|---|---|
| Reader | 94 | 49 |
| Need and Word; Word and Office; even spread | 72; 72; 68 | 26; 20; 28 |
| Word alone; Force alone; Office alone | 62; 40; 34 | 15; 16; 15 |
| Same oath to everybody; a foster child from every house | 47; 38 | 14; 13 |
| Endless ride; letters; doing nothing | 28; 25; 24 | 13; 12; 12 |

Conquerors who never changed ground lost half in 54 cases of 100, sharers in 23, the voice of a people in 15, all others in 6 or fewer. With "others gone" left out, it was 5 realms in 100. The reader was on the road two weeks a year for 16 places and six for 40.

**Measured on the real map** on 27 December, 400 worlds for the first three lines and 993 waves for the others: 22, 35, 70, 20, 60, 23. So no mixture is always safe, and realms are neither glass nor stone. The first line is over by two, with an error of two. It rests on the guard at the seat: a ruler who pays for none and puts the silver into posts and gifts makes the even spread best in 32 worlds of 100. So **a seat without a guard is an easy ride.** Any ruler who knows of one that lies four days' ride away or less has the raid on it among the first plans to weigh, whatever the ties there, and what they win is what lies in the chest. Rivals and War show that somebody comes within two years in at least eight campaigns of ten, and that the player could have seen it.

**Two chances to notice.** In a world told from beginning to end the player could have known twice. Before the wave five towns gave the same reason for staying. After the lost field there were two days in which one ride would have saved everything. So a place always says *why* it stays, in one line, and the news of a lost field reaches the ruler no later than the places that hang on it.

**Tempo, Mind and Rivals must confirm** what the trial assumed, and the runs are repeated once Court, Rivals and War play with their real parts. Of 27 matters a year at home, a third of those that fall into an absence injure somebody. Three people in ten want nothing this ruler could give, and one want in four costs somebody else in the realm. A rival cuts a tie every second year. One holder or voice in 40 dies each year. After six rulers' deaths in ten a claimant takes every place without a margin of 1.

**If it fails,** change one thing at a time, in this order. Glass or stone: others gone, presence, the 2 and 5 days of Force. Reader too weak: the days of Force, then the 360 days of others gone. Office too safe: years to grow, pay, then the promised-posts rule. Word too safe: what the ruler must owe, and to whom it counts. If nothing works, Direction decides whether five ties are too many. Never add a penalty for size.

## 18. Thirty years after

The last act is one `wait` of thirty years. The same systems run without a player, and Rivals runs the heir. Rulers take one turn a year with three plans, `WarApi.strength` settles fields, and Land runs in full. `Kernel.run` gives one `View` a season, 120 in all, with the cause of each change. Allow 15 seconds.

## 19. Cases that would be decided twice

| Case | Rule |
|---|---|
| Holder and voice are one person | reckoned once, never split. A death empties both seats |
| Holder dies without an heir, flees or is sent away | `holder` is null until the ruler names somebody, within 30 days, by `appoint` with the post `governor` for this one place. Whoever is given that post while the seat is empty is its holder. Beside a living holder a governor is a deputy (section 10). If nobody is named, the voice takes the seat, or else the oldest post-holder. Meanwhile the voice alone reckons |
| No door | it stays and hides, watchers hear nothing, and it reckons again the day a door opens |
| Two claimants of one succession (`claim.made`) want it | `answersTo` follows the holder's higher margin. On a draw it stays, and each gets half |
| A garrison sits in a place that wants to leave | with a man for 8 households inside, it stays, sends 6 tenths and hides the rest. A smaller garrison is put out at night: the place leaves, and the captain fills the gap about where to march |
| A place is taken | once `gate.opened` is made and a band is inside, it answers to that band's power ([war.md](war.md), section 13) |
| A place is burned | larder, stocks, works and households are 0. One household in ten is lost, the others move as in hunger, but never to a place that answers to whoever burned it. The place is empty land |
| The player holds nothing | the power lives while its head does and one person has Word with it. Its seat is where the head stands |
| The leader is the holder | only the voice reckons. Below 0, once `Hold.after` is over, the voice looks every morning at 06:00 who would stand with whom, and nobody hears of it. With it stand thirty hands, as many more for each other family at your table whose head is below 0, and the riders of whoever gave it their word, if they are less than a day away. Behind you stand the guard, if it is at home, and the other families. On the first morning on which the voice has more, it stands in your yard (`office`): a meeting before others, as at the first dawn. At 10:00 they are counted again. If the voice is still below 0 and still has more, the place goes to the ruler who gave it their word, or to the one above you, or stands alone, and you hold nothing there. Otherwise the place is split, and the voice leaves. It waits for its morning for ninety days from the first yes of another ruler, or else from the day it had enough |
| Dismissed from above while the voice answers to you | you may stay. Your power then stands under nobody (`Power.under` is null), and the old one is an open enemy |

## 20. Order of building

**Land:** (1) region maker and checks; (2) ties, burdens and doors, tested by section 8; (3) the wave and section 17, first with the stub of Mind, then with Mind's tables; (4) the month step, tested by section 4, with hunger and the growing seat; (5) the checks with robots, and `seeds.json`; (6) seasons, granary, bank, bridge; (7) customs; (8) stone wall, thirty years.

**Rivals** starts when `packages/whole` runs with stubs on main: (1) beliefs, tested by a ruler who acts on a false report; (2) search with four plans: take, win a person, meet their need, wait; (3) consent, where the first choice should fail in 25 to 45 per cent of turns; (4) signs; (5) the other plans; (6) succession; (7) leagues.

**Do not build** a loyalty number, a display of ties or threat, weekly prices, a cap on places, random revolts, a far empire beyond the edge, or vassals of vassals.
