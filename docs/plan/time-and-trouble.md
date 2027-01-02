*For Tempo, Keel and Screens. Where this file differs from [PLAN.md](../../PLAN.md) on what the player experiences, PLAN.md wins.*

# Time, trouble and the door

> **Since 2 January 2027** the place is Mongolia in 1190. Of this page everything about time holds: the clock, what acts cost, patience and nights, the strip of days, affairs, undertakings, knots, the door, the rhythm. **New:** the first night has the same frame and another story ([opening.md](opening.md)), and the affairs of section 14 give way to matters that come out of the camp by themselves and pass six gates ([city.md](city.md), section 6) and to demands that the neighbours of 1190 really make ([steppe.md](steppe.md), section 4). Month 1 is March, and the strip shows real dates.

All numbers are first guesses and live in `tuning/tempo.json` or `tuning/keel.json`. Types are those of [the contracts](../../packages/contracts/src/index.ts).

## 1. Data

The slice `time` belongs to Keel, the slice `affairs` to Tempo. An `AffairKind` is content and an `Affair` one person's instance of it. A `Demand` is a thing that needs the leader, a `Matter` in the View. A `Standing` is one of at most three words left with the doorkeeper, by an `order` with the aim `wake-me` or `keep-from-me`. It must name a thing or a kind of news. Only Tempo makes the facts `wake`, which stops the clock, `unattended`, `met` (a meeting has opened) and `waited` (somebody keeps a watch open here).

**Spots.** The id of a gate or granary extends the town's: `l:two-ovens/gate`. A work is named by the spot where it stands or will stand: `/granary`, `/bank`, `/bridge`, `/wall`. A thing without an id is named by the fact that brought it up. Walking between spots costs nothing. A river without a bridge costs 60 minutes each way by boat.

**Roles.** Content names people by role: `p:$me`, `p:$leader`, `p:$kin`, `p:$foe`, `l:$home`, `l:$near`, `w:$chief`. Tempo binds them at birth. If a role finds nobody, the kind does not apply.

## 2. The clock

Minute 0 is midnight, and day 0 the first of spring. The rest of the calendar is in [land-and-rivals.md](land-and-rivals.md). The midwinter stop is day 315. Waking watches begin at 06:00, 10:00, 14:00 and 18:00, night watches at 22:00 and 02:00. The game opens at minute 1320.

### `Kernel.run` and `Kernel.play`

```
run(s, act):
  L = the leader
  if act is not bodies[L].paused.act and no form in view(s, L).can covers it:
    fact 'cannot' with its reason; return                 // no time passes
  if act is `wait` and a meeting with L is open: queue the due `door.close` for Tempo, now
  else if act is bodies[L].paused.act: go on with it for the minutes left, a `see` until the end it was given
  else:
    if act is `go`, `wait` or costs a watch, and no meeting that L opened is open: forget paused
    begin(act); if it could not: return
  repeat:
    m = queue.first.at; now = m           // Keel's marks at 06:00 and 22:00 keep the queue filled
    while queue.first.at == m: handle(queue.pop())
    gear = gearFor(s)
    if paused.act is a `see` and no meeting is open: go on with it until the end it was given
  until bodies[L].doing is null
     or bodies[L].doing is a `see` and its meeting is open
     or bodies[L].doing is a `wait` that is over (below)
     or a 'wake' fact was made at m, and L is not in the middle of a breath
     or L died at m
  if bodies[L].doing: move it to paused, and take its ending out of the queue
  return state, act, happened = the facts L saw or was told since the commit, in order

handle(item):
  an ending: free the body if its time is over; keep(answer(act))
  a due:     keep(system[due.to].due(due))
  repeat:
    while facts or news is not empty:
      if facts is not empty: f = facts.shift(); give it the next id; store it
        for sys in time, court, mind, land, war, rivals, affairs, chronicle, voice: keep(sys.hear(f))
      else: n = news.shift()
        for the same nine in the same order: keep(sys.news(n.who, n.news))
    for a in later: begin(a)
    for every body that was freed and is still idle: begin the first act in its `then`
  until facts, news and later are empty

keep(o):   the slice = o.mine; queue o.dues; append o.facts to facts, o.told to news, o.acts to later
answer(a): a `go` with an aim: the one system whose `aim` has it. Anything else: whoever's `act` has the verb

begin(a):
  if a.by is dead or unable, or stands in `war.taken` and the verb is not ask, tell, offer,
    promise, swear, threaten, refuse, yield or wait: fact 'cannot'; return
  if a.by is the head of a power and no form that `can` returns for them covers a: fact 'cannot'; return
  if a costs nothing: queue its ending now and leave the body alone; return
  if the body is busy:
    if a answers an 'order.given' of this minute: empty `then`, break off travel or waiting
    else: put a in `then`, or fact 'cannot' if three stand there; return
  if a.at is another place and a is no letter: walk(a), else work(a)

walk(a):                                  // one link of the way at a time
  doing = a; fact 'set-out', seen by whoever is there; queue Keel's due `arrive.link` at the next place
  when it comes: fact 'came', seen by whoever is there; walk(a) again, or work(a) if this is a.at

work(a):
  a `wait`:                      doing = a until its end. It uses no number, and nobody answers it
  a `see`, no meeting open:      doing = a for its price; queue its ending NOW
  L, at the price of a watch,
    in a meeting that L opened:  queue its ending and `door.close` now. The meeting has paid for it
    or in gear Run at L's seat,
    unless section 3 lets it off: queue its ending now; doing = a `wait` of seven days
  anything else:                 doing = a for its price; queue its ending at the end of it
```

An *ending* is the minute in which the one system answers. `play` is `run` taken to its end.

- Facts are finished before anybody acts on them, so everybody reacts to the same news. Court's `hear` returns `told` for those in `seenBy` and queues the arrival for all others. An order or a request takes two dues of one minute: it is heard and read, and then answered (`arrive.answer`, [people.md](people.md), section 6). Voice hears last, when the rest is settled.
- Control returns only when a minute is complete. Three arrivals at noon are one stop.
- **One price.** Section 3 is one function in the kernel. `begin` pays by it, and the kernel writes it into `costs` and `full` of every form that `can` returns.
- Nobody except the leader begins more than three free acts in one minute. The fourth waits for the next.
- While the leader is busy, `run` yields a `View` after each 06:00. If `true` is sent in and `act` is a `wait`, it ends there, and the `act` returned has that minute as its `until`.

**The same minute.** Items are sorted by lane: 0 sky and body, 1 arrivals (letters, and any `go` that ends), 2 other acts that end, 3 the rest of the calendar, 4 the door. A due takes its lane from the start of `what`: `sky.`, `body.`, `arrive.`, `door.`. Within a lane, whoever *began* earlier goes first, then `dice.int(0, 999999, 'tie', minute, person)`. In the field, War stores the acts of lane 2 and resolves them all in lane 3.

**Everybody else** starts watch-long acts only between 06:00 and 22:00, and otherwise at the next 06:00. Guarding, chasing, fleeing and carrying letters are exempt, and so is everybody on the first night.

### What interrupts

| You are | News that always stops the clock (section 8) | Anybody else who arrives |
|---|---|---|
| letting time run, or in a quiet week | stops | the doorkeeper decides |
| asleep | stops | the doorkeeper decides, two points stricter |
| keeping a watch open, or waiting in watch gear | stops | comes in, in order of arrival |
| in a meeting or the rest of its watch, inspecting, briefing | stops after this breath | waits, drawn at the door |
| on the road | stops when the bearer reaches you | stops you |
| in the field | heard with the next breath | waits until the day is over |

The interrupted act is paused. `can` lists it first, and committing it again finishes it. A journey, a wait or an act of a watch gives it up.

### Letting it run

`until` is a minute, a `Goal`, or `null` for "until somebody needs me". A `wait` ends at the first of these: the minute named; the goal, once the leader has *heard* that it is true; a `wake`; 06:00 on the last morning from which you could still be there a watch before a vow of yours or a demand you know of falls due; midwinter. The day is the one you were told, right or wrong (section 5). It makes no fact, and no system may read it. **Test:** waiting 30 days gives the same hash as waiting 10 and then 20. So *Stop* on day N is saved as `wait` until day N.

### The end

At the deal Court fixes the leader's last day, a due `body.leader` between year 12 and year 24, from the dice key `end`. From year 12 `can` also offers `appoint` for the leader's own post, and that is stepping down. Being killed on a field ([war.md](war.md), section 11) can end a reign at any time.

Then the scene is `end`, and `can` holds only `name` with `words` for the last caption, a `wait` for each visitor, and a `wait` of thirty years. `begin` accepts these from a dead leader, the loop no longer asks whether the leader lives, no `wake` is made, and `run` yields once a season.

### Forgetting

Court cuts a person's `heard` to the newest 60 when it reaches 120. At midwinter the kernel drops every fact older than three years whose id stands nowhere in the slices, nor in the `cause` of a fact that a picture points to. Look things up in `State.about`. **Test:** the state of year 20 is under 15 MB.

## 3. What acts cost

**b** is a breath of talk (5 minutes), **f** a breath in the field (30), **W** a watch (240), **T** the minutes from `LandApi.travel`: per marching day 1,440 on foot or with a band, 480 for a rider, 2,880 for a cart. An act that costs W ends with the present watch if 120 minutes of it are left, otherwise with the next. In gear Run at your own seat it takes a week, with the exceptions below.

An `order` is a **briefing** once `why`, `doNot` or `ifThen` is filled. Without them it is a **line**. With every other verb a reason costs nothing extra. War prices the sentences of a battle plan. Who answers is in `AnswersVerb` and `AnswersAim` of the contracts.

| Verb | In an open meeting | Under your roof, no meeting | Elsewhere or by letter |
|---|---|---|---|
| go | no | 0. To inspect (`find-out`, `count`): W | T. To inspect: T + W |
| wait | ends it | until its end. At night it is sleep | the same |
| see | b, lets somebody in | W, one to six people | T + W |
| see, nobody named | no | W: the watch is left open | the same |
| ask | b | b, answered as in the hall | 0, answer after 2 T |
| name | b | b | 0, after T |
| show | b | b. The seven are at hand while you are at home and awake, and round the map they are the hall | no |
| tell, promise, threaten, refuse, appoint, dismiss, order as a line | b | 0 | 0, after T |
| order as a briefing | b for one person if you opened the meeting, else W | W | W, after T |
| offer | b | no, `see` them | 0 for one thing against one, else W; after T |
| swear | b at table or road, W in the hall | W | no |
| seat | 0 | 0 | no |
| judge | b at table, W in the hall | W | 0, after T, read out by somebody |
| share | W | W | 0, after T, done by somebody |
| call | b | W, said aloud in the hall. The same call may name people elsewhere, and riders leave with it | 0, after T |
| yield | b | no | 0, after T; f in the field |
| stand, ride, send-rider, loose, shout, break-off | f, field only | no | no |

- **A visit.** `see` opens the meeting at once, and each breath takes 5 minutes of its watch. The end of that watch is fixed when the meeting opens: when they go, or you `wait`, the clock runs on to it. That is the whole price. An act of a watch inside a meeting you opened ends the meeting and is paid with it.
- *Go* on the mark of a demand in your own town commits a `see` at that spot.
- A meeting forced on you costs its breaths. An open watch admits three callers. Taking somebody aside costs b.
- Recalling is `order` with aim `come-back`. A rider catches a marching band after half as many days as it has marched, and never catches a rider.
- Everybody pays these prices. Between characters no breaths are simulated.

### Evenings and quiet weeks

**One evening a week is your own.** An *evening* is time with one person that no demand asks for, a supper, a visit or a lesson, each of them a `see`, and it belongs to whoever stands first in `to`. Only an evening mends by a meal, counts towards *near*, answers the sixty days of [people.md](people.md), section 15, and carries the R+1 of a visit. You have one in seven days, in every gear and in every place, and `time.evening` says when the next begins. Anybody else at that table is *company*: they hear the same thing, sit beside somebody and show the first letter unless they are near to you, and it is no evening for them. In watches you may see as many people as there are watches. It is business then, and counts for nothing more.

**The week.** An act priced W that you begin in gear Run at your own seat is done at once, and then the clock runs seven days (`time.quiet`), which go to the ordinary work of your post. The seven days pass like a `wait`: the doorkeeper decides about callers, and a date that ends a `wait` ends them. An interruption never undoes what you did, and it gives you no second week. Whatever act took the week, it takes the evening too, and `time.evening` moves to seven days after it began. Until `time.evening` the other acts of a watch are `blocked` in gear Run, and the form names the day.

**Not the week.** An act that answers a demand costs its watch, and so does one that keeps a dated vow which somebody had asked you for (the `cause` of `vow.made` leads to their asking), and the `see` that opens the meeting in which you do it. These are never blocked. A visit that was all you promised is a visit. Away from your seat no week passes, and an evening already spent blocks nothing: an act there costs the way and its watch.

**On the road** you may talk with a companion. While you march with a band that is one talk a day, otherwise one in seven days. The first in seven days is the evening.

A year without trouble has room for about 48 evenings. Some fifteen people want one every two months, which makes 90.

### Riders

Every letter, call and recall needs a rider, and so does an order to somebody elsewhere. Whoever heads a power has four, who start from where that person is. Any other holder, captain or holder of a post has one. A rider carries any number of letters written in one minute to one place, and is away for 2 T. With none at home the form is `blocked` and says who is still out. Court takes the rider and queues the arrival for every act with the venue `letter`, whichever system answers the verb. That system is asked when the letter arrives. A call is passed on: each holder it reaches sends their own rider to the next. News that must reach you by section 8 never waits for a rider.

### What a carried sentence does

`MindApi.fill` turns a sentence into acts, and puts an aim of the carrier's own in place of `decide-yourself`. The deed among them is always a `go` whose `say` is the filled sentence, also when it is done on the spot. An `order`, `ask` or `offer` with an aim only asks for it. The work begins when the way is over, and at its end the owner of the aim answers.

| Aim | Work | Skill | What is then so |
|---|---|---|---|
| `find-out`, `count` | W | scout, count | the carrier has `Heard` every fact about that spot or prisoner that somebody there holds at rung 1 or 2, and `count` has a stock as `counted` |
| `bring` | the way back | ride | a person was first asked through `decide`. Goods make `stock.drawn` |
| `open`, `hold`, `guard` | 60 | command | `spots` has it as open, shut or watched until somebody is told otherwise. A gate also makes `gate.opened` |
| `feed`, `spend`, `collect` | 120 | trade | `stock.drawn`, from the store or place that `about` names. If `spend` is about a band, War sets its size instead (war.md, section 13) |
| `build` | W | build | a `Work` has begun, with the carrier `inCharge` |
| `settle`, `win-over`, `marry`, `promise` | W | speak | an `offer` or `promise` was made in the sender's name, binds the sender, and was answered through `decide` |
| `govern` | W | judge | the carrier is deputy there (land-and-rivals.md, section 10) |
| `take`, `raid`, `chase`, `escort`, `cross`, `burn` | by war.md | command | what war.md says. Without a band, a person or goods are taken as by `bring`. `burn` makes `place.burned` |
| `send-word` | 0 | | a `tell` |
| `come-back`, `leave` | 0 | | the way is all there is to it |
| `wake-me`, `keep-from-me` | 0 | | a `Standing` |

- **Skill** 0 or 1 doubles the work, 4 or 5 halves it. If `means.people` sends somebody along to work, it takes `MindApi.pace` per cent of that. The way takes everybody the same time.
- **Somebody objects** if the deed goes against their `want`, `fear` or `protects` and they are there. The first of them, by post, is asked once through `decide`, and whichever of the three the deed goes against counts there as `fear`. If they refuse, the side with more hands present has its way, and on a tie whoever was there first.
- **The result** is `order.done`, or `order.bent` with the reason in `because`. Either carries in `act` the deed as it was done, with every gap filled, and leads back to the order through `cause` (people.md, section 7). The sender learns it from whoever brings it.
- **An illness** turns at a minute that is dealt when it begins, Court's due `body.turn`. It turns for the better only if somebody with `heal` 3 or more has been there for a watch by then.

## 4. Gears, patience, nights

**`gearFor`.** *Breath:* a meeting is open, or your standard is in a field. *Watch:* it is the first night or the day after it, until 22:00; two dates that others have set lie within the next three days, by the days you were told; an enemy is in sight of you or you are inside a siege; somebody came to your door within the last watch; you march with a band; or you heard within the last three days that a place has left you. *Run:* everything else. Others have set a date if it closes a demand, or if somebody outside your household named it without being asked. What you promised or ordered yourself, a rider's way home, a forecast and a custom hang on the strip and change no gear. A single known date allows Run, which then ends on the morning that section 2 names. In watches you may wait longer than one, and every arrival stops you.

**Patience** is 3 breaths, plus 1 if they came to get something or you asked them to your table, 1 if they owe you, 1 if the letter they show here is N; minus 1 for D, 1 if they waited over a day, 1 at load 4 or more. Keep it between 2 and 5, on the first night at 4 or 5, and at 4 or more for everybody who stands there while a post is given. Each breath uses one from everybody in the meeting, whoever you speak to, except the first straight answer to what they asked. Turning to somebody who is not part of it uses two and is a fact they have seen. So three candidates give you a question each, and the naming. At nought, `MindApi.decide` says what they do. With one breath left their `Bearing` is `looking-at-door`, and nothing else shows it.

**Nights.** Control returns at 22:00 unless time runs. A night in which you work either watch adds one to `nightsAwake`, which falls by one after two nights slept in a row. Working the second watch also costs the first whole watch of the next day at whose start nothing is forced on you: you sleep through it, a `wait` that stood in `then`. At 2 you sleep from 06:00 to 18:00, and it is 0 again. A ride of up to 480 minutes may cross the night and counts as work. Longer journeys include sleep and end between 06:00 and 22:00.

## 5. The strip

Pegs come from dated vows, news, promised reports, estimated journeys and explained customs. **A peg stands at the date that was said.** Two people who disagree make two pegs. If the day passes without the thing, the peg falls after three days, and the leader has a fact that this person was wrong. Vows are exact. Other dates pass through `MindApi.when`, whose stub is exact. The error depends on the position of T in the speaker's type:

| T is their | Types | The date they give |
|---|---|---|
| 1st, 2nd | IEI, ILI, LII, EII | right |
| 3rd | SEI, SLI | the nearest full ten days |
| 4th | LSI, ESI | a quarter early if over 30 days off, else right |
| 5th | LIE, EIE | right for their own plans, a tenth early for others' |
| 6th | SEE, SLE | whatever the last person told them |
| 7th | LSE, ESE | a third early |
| 8th | ILE, IEE | a quarter early or late, always the same way for one person and subject |

Errors are shares of the days still to go, times (5 minus the better of `count` and `scout`), divided by 5.

## 6. Affairs

**Birth.** On a day of their own, once a month if close to you and otherwise once a season, each person with a `Card` is checked against all kinds whose `who` goals hold, whose roles find somebody and whose season fits. A kind scores 4 if its wish matches their `want`, 3 if it answers their `fear` or an unrepaired injury, 2 if it serves `settlesFor` or `protects`, and otherwise drops out. Score times `weight` gives the odds of a keyed pick. `since` is the fact that gave the reason.

**Limits.** One open affair each; two for rulers, people at your table and anybody injured this year. Sixty in all. A kind is open at most twice, and nobody repeats one within a year. `own-wish` is free of the last two limits.

**The next act.** Tempo binds the roles in every way and drops those that cross the person's `line`, have failed twice, or cannot have their needs within 120 days. `MindApi.own` receives the rest as `could`, in the order of the file, and returns one or null. The stub takes the first. `notBefore` is the day the needs can be met plus 5 to 40 days of preparing, which leaves 40 to 110 days between steps. The way's sign appears 1 to 10 days before the step, as a fact seen by whoever is there.

**Waiting until you are busy.** Some ways need the leader away or busy, *as this person has heard*: you set out for a place two days off on foot or farther, called a muster, keep two people waiting at your door, are ill or in mourning. When such news reaches them they may start at once. After 60 days they take another way or go ahead. Aim for this need on half of the steps that touch the leader.

**From step to demand.** A step becomes a `Demand` if it is addressed to you, or if it harms a place, person or vow of yours and a witness brings the news. A demand opens when the news reaches you or whoever keeps your door. It closes with the act behind it, but never while you are in a meeting at its spot. If somebody only asks, that is after 1 to 6 days. If somebody has begun a deed, it is 1 or 2 watches after you could be there. So a crowd of them cannot often be visited in turn. If it comes by letter, it is 10 to 20 days after an answer could have come back, reckoned from the last day on which your doorkeeper would tell you (`Held.tellBy`). The minute is fixed when the letter arrives. A call from the power over you, an ally or a league is a demand that closes on the last morning from which your men can be there in time ([war.md](war.md), section 3). You *went* if, before it closed, you opened a meeting with whoever it is about or whoever speaks for them, or began an inspection there. To a letter you also went if a `promise`, `offer`, `refuse`, `judge` or `share` of yours that answers it was sent in time.

**Ends.** The wish came true or became impossible; every way failed, and `settlesFor` may start a new affair; no step was possible for 360 days; or the person died, and somebody who cared for them may start one with that death as `since`.

**Shaping.** `shape()` runs at 06:00 and moves at most one step that would touch the leader. The first rule that applies is used:

1. More than seven demands would be open in the next four days: push the latest back.
2. No knot for 60 days, and two to four demands fall in the next four days: bring one forward from the next 14 days, preferring a `hurts` that is missing.
3. No demand for 35 days and none ahead in ten: bring the nearest forward.

A step moves once, by ten days at most, and eight move in a year at most. The function receives only dates and `hurts`. It may never invent, cancel or change a step, start one before its needs hold, leave the season, or move one that is on the strip, has shown its sign or has begun. Moves are logged for the back of the cloth.

### Undertakings

Something you want and nobody asked for, such as a bridge, a peace or a town, is an `Affair` of the kind `undertaking` whose `of` is the leader. Three can be open at once, beside the limits above.

- **Beginning.** An `order` with the wish in `want`, whoever is to be in charge in `to`, and at least one hearer in `before`. Its `say` is null, so nobody sets out yet. Tempo hears `answered` and opens the affair, with nobody in charge if the answer was no. A plain `order` to `build` opens the same undertaking, and its first step is taken at once. If three are running, it is an order and nothing more.
- **Steps.** The first comes within 20 days, the others at most one a season. `MindApi.own` picks it for whoever is `inCharge`, from the ways of all kinds whose wish has the same `that` and is about the same sort of thing (a place, a person, a post or a stock), and from `go` with an aim that serves the wish. They come to you for what it needs: hands, silver, a letter, an evening. Once you or somebody else has given that, it is taken. Otherwise, or with nobody in charge, the undertaking stands still. A step for a place goes to its holder and its voice on one journey, and what is promised there with your consent is your oath, thin until you have stood before them ([land-and-rivals.md](land-and-rivals.md), section 7).
- **Against it.** Whoever the wish or a step would hurt may start an affair of their own, with that fact as `since`.
- **Giving it up** is an `order` as a line with the aim `leave` and `about` the affair, to whoever is in charge, or to anybody in the room if nobody is. Tempo hears `order.given` and closes the affair. Those who stood in `before` hear of it as news.
- In the first season `can` offers at least two, and one of them would bring a second place.

### The deal starts in the middle

At minute 0 there are 45 affairs open, each with a dealt fact of negative date as `since` and a `notBefore` on a random day from 3 to 75. In these first steps nobody waits until you are busy, because everybody knows that you have just arrived. Tempo deals the days again, up to 300 times, until, besides the first letter, one step touches the leader by day 10, two by day 25 and five to nine by day 60, and a knot falls between days 45 and 80. In a trial half of the campaigns needed at most 23 deals, and the slowest of 1,500 needed 279.

The old household stands. `steward`, `watch_captain`, `priest` and `factor` (the boat master) keep their posts and the lamp-bearer the door, so five seats are filled and two are empty. The View shows somebody in a seat once you have met them. One post, `tollmaster`, `works` or `horse_master`, has nobody. Its three candidates stand in your hall on one and the same morning between days 3 and 6: one from each family, and one able stranger who came about something else and does not ask. The lamp-bearer names the day on the first afternoon, so it is a demand you know of, and a run ends for it. This one day everybody names exactly.

### Loose stones

World writes them. On the first of each month Tempo checks the `when` goals of every `Stone` that has not gone in this reign and lets at most one go. Its signs appear over the next 10 to 40 days, and then Tempo makes the fact in `makes`.

## 7. Knots, and what you leave

**A knot** is a window of four days with at least four demands you know of, two of which close inside it. It ends after two days without one. Aim for four to seven demands, with your undertakings on top. No screen says that it is one.

**Shown at once:** five demands, three on the first night, ordered by when they are said to close. One line says how many more wait. Each shows who told you, when it closes *as they say*, and `nearest`: the free person who could be there first. A person is nearest for one demand only, in order of closing. You may go, send somebody, or leave it, which is no act. If you have sent nobody, whoever is nearest does what `MindApi.own` says, in the last watch before it closes, from the minute in which you begin something else that takes time, a `wait` included.

**The Unattended.** If a demand closes and you did not go, word from you still counts for three more days. Then Tempo makes the fact `unattended`: the demand, who waited and for how many minutes, whom you `sent`, which `word` of yours reached them, and `toldWhy` if it gave a reason. Its `by` is the leader. It carries T+2 asked of whoever waited, with the id `kept_waiting`, and `harm` if neither anybody nor a word came. Those who waited have seen it, and [people.md](people.md), sections 4 and 5, says how they read it. No screen shows a count.

## 8. The door

It decides while time runs, while you sleep, and at your seat while you are away. **The door is never empty.** Without a doorkeeper, or while the doorkeeper is out of the house, whoever has been longest under your roof keeps it, by their own code, and takes over what was held.

`MindApi.wake` adds the four rows. **Three points wake you, five if you are asleep.** If you are away, waking means a rider within one watch.

| Part | Points |
|---|---|
| What it seems to matter to *them* | the highest of: 4 somebody they care for or protect; 3 their own want or fear; 2 a place, post or near date of yours; 1 a person of weight; 0 |
| Their code, by the letter shown in the hall | D: −1, or −2 if one order would settle it. C: +1 if nothing like it came for 60 days, else −1. N: +1 if a standing word or custom covers it, else −1. H: +1 if the bearer is upset, −1 for bad news before noon |
| Your answers to their last two wakings | +1 if you thanked them or acted that day both times, −1 for each time you scolded them |
| The last doorkeeper lost the post for holding something back | +2 for 90 days |

A standing word "wake me for this" is always obeyed. "Hold this" takes off 3. The kinds of news that a word can name are `fire`, `raid.done`, `person.died`, `place.left`, `place.joined`, `war.called`, `store.short` and `post.empty`. Your own seat and you yourself are no thing to name, because three such words would switch the door off.

**The door gathers.** About 25 matters a year stand alone, and a stop for each would mean a run of two or three seconds. So whatever would stop the clock but can wait (it closes in more than three days, and none of the protections holds) is kept for a second one: two days at most with D, three with C, five with N or H. Then the leader hears both at once, or the one alone when the days are over. *"Two things. Which first?"* Such a matter still has two days or more when it is told, is no `held` and leaves no signs. A standing word *wake me at once* turns gathering off. Tempo measures whether the knots bear it.

**A held matter** (`held`) stays at least two days. The doorkeeper tells you (`told-late`) after 7 days (D), on the first of the month (N), after 10 (H) or 21 (C), and never later than 30. You hear it sooner if you ask them alone, or if the bearer is still there when you leave a watch open. If it closes while held, its `unattended` fact names the doorkeeper.

**The protections, as tests over all robot campaigns:**

1. Four kinds stop the clock in the minute somebody beside you knows: `enemy-in-sight` (a band of a power at war with you within one marching day of you, of your men or of a place of yours, or ten unknown armed men within half a day of you), `fire` where you are, `person.died` of kin or of anybody under your roof, `office` (somebody moves to take your post). If only your seat knows, a rider leaves within 240 minutes.
2. Every `Held` is told within 43,200 minutes, with `by` and the first reason of `because`, which rests on a real fact.
3. For every `Held`, two facts of kind `sign` caused by it are seen before the telling. For every two such signs, one with an innocent cause appears. Each is written under *Meanwhile* with its day and stays there for thirty days. After a new one, true or innocent, the run slows to one day a second for two days. The screen that brings the telling still shows both. The test counts the views that `run` yields.
4. In the same world, a new standing word, an open watch or another doorkeeper changes what happens to the next such matter.

**In a siege** War's signs (a quarter or ten days of larder left, relief five days off, word from inside) also stop the clock if you are inside or with the host before the walls. Anywhere else the doorkeeper decides about them.

**The switch** is the knob `door.decides`. At 0 every arrival stops the clock, the sum only sets the order, and nothing is held.

## 9. The first night

At 22:00 two night watches are left. The lamp-bearer keeps the door and can also be sent. Then whoever is longest in the house keeps it. **The deal** draws one demand marked *dawn*, whose people come at 06:00 whatever happened, and two others that both close at 02:00, so you can be at one of them. Place, person and word are each touched once. At least one of the three comes from outside the town, and none is in `Setup.lastNight`, the list of the last reign. Thirty-two deals are legal and equally likely, and after any of them at least six are left for the next reign. Whoever is met at one of those two stands among people, and the first two letters of their code differ.

**The frame** is dealt afterwards. The old warden drowned, was stabbed at his own table, died of fever, was called upriver and has not come back, or left in the night with the silver. You were chosen by the two families or by the guard, and whoever chose you stands in the yard at dawn. Before that you kept the old warden's accounts, served in the guard, or came home after years away. This decides only words. The player reads all of it on the page *Your town* before the first knock ([screens.md](screens.md), section 5). If the town answers to a power upriver, that power has yet to confirm you. `bier` needs a body, so the last two ways of going cannot stand beside it. The death in `cellar` is the old warden's if he drowned, otherwise a ferryman's.

The first four rows are *dawn*, all others close at 02:00. A star means from outside the town.

| Id | What the lamp-bearer can say | Who is there, and wants | Hurts | They might try | Nearest |
|---|---|---|---|---|---|
| `far-bank` * | Forty horses across the river | a rider captain: to cross with the herds | place | ask; go+take | ferryman |
| `chair` | Torches on the hill road | the old warden's brother-in-law: his chair | place | tell; call | gate watch |
| `lender` | A man with a tally and twelve guards | a silver lender, dealt from any people: surety for the old warden's debt | word | ask; go+collect | clerk |
| `unpaid` | Our own levy, camped outside | their eldest: the pay they were promised | word | ask; go+take | somebody's brother |
| `carts` | Oxen harnessed at the granary | the old warden's nephew: what he calls his share | place | go+collect; offer | store watch |
| `ridge-fire` * | Larkacre is burning. You can see it from the wall | the holder's brother, on a blown horse: forty men, now | place | ask; go+bring | gate watch |
| `two-keys` | One of the two toll clerks is packing | that clerk: to be gone before the count | place | go; offer | other clerk |
| `boat-rope` | The river is up and the great boat pulls | the boat master: twenty hands | place | ask; order | miller |
| `shut-gate` | Sixty farm people outside in the frost | the gate captain: an order from whoever may give it | person | refuse; ask | his second |
| `fever` | A woman is very ill, the healer is across the river | her husband: the boat, now | person | ask; go+bring | boatman |
| `rider-taken` * | The guard took a rider alive. He says there are more | the guard captain: leave to question him in his own way | person | ask; go+find-out | his second |
| `barred-door` | The old warden's sister has barred herself in his room. She has his seal | her: a safe road out before the families come | person | refuse; offer | old groom |
| `cellar` | They caught a man on the bank | the ferrymen: that he pays for a death, now. The old warden gave his word that nobody is punished unheard | word | judge; threaten | cook |
| `bier` | Two families hold the poles of the bier | both heads: to carry it in, which by custom names the successor | word | go+bring; swear | priest |
| `sunrise-answer` * | An envoy has sat in the hall since noon | the envoy: the answer the old warden swore to give | word | ask; go | table servant |

- **The second watch belongs to the dawn.** What you send somebody to do inside the town before 02:00 is over by then, whatever their skill. At 02:00 they are back, and three things are offered, each a watch: see somebody who knows the people of the dawn (their want, fear or line, as a claim), ask the head of one family for people at your back (a `see` at their house, with the `ask` in it, and nobody else opens before dawn), or sleep and keep the morning.
- **Who stands in the yard at dawn.** Behind the other side: forty in `far-bank`, thirty in `chair`, twelve in `lender`, forty-five in `unpaid`. Behind you: the lamp-bearer, and whoever you won that night. The head of a family who agrees brings thirty people, fifty if the answer was `as-you-would`, ten if it was `says-yes-does-little`. The sixty paid guards keep the wall and the crossing until the morning is over. No form offers them before that, and they count on neither side. The lender is owed 90 silver, half of what is in the chest, and the levy 60.
- **The morning.** The dawn meeting is over about seven, and one act of a watch fits before ten. If you worked the second watch, you then sleep until 14:00. At 14:00 whoever you left waiting walks in, and a reason still counts.
- **Whoever is held can be met.** The man in `cellar` and the rider in `rider-taken` have a name, a face, something they want and something they know. They are in the room or one door away, can be taken aside in the same watch, and can be set free. Strangers went to the cellar for that man, and he was not there.
- **`ridge-fire`.** The fire is a raid of that noon (`raid.done`), and the forty are hands of the town ([war.md](war.md), section 4). Sent before 02:00 they leave at once, are there after one marching day and home by day 5. That you came is a firm Need for Larkacre ([land-and-rivals.md](land-and-rivals.md), section 5).
- **`fever`.** The `body.turn` is at 06:00. By then the healer must have been there for a watch, and the boat takes 60 minutes each way.
- **The first letter** from outside is an ordinary affair, `chief-counts` or `test-you`, and arrives between days 4 and 20. If `Setup.first` is true, `Kernel.begin` deals the lamp-bearer and the letter again, up to 40 times, until the doorkeeper's own rules hold it for 6 to 12 days and it can still be answered for at least three days after you are told. Every later reign takes what the deal gives.
- **The order of the deal** is land, rivals, war, court, mind, affairs, chronicle, voice, time. Whoever comes before Court names the people it needs in `cast`, and Court makes them. Facts of the deal are stored and handed only to Court's `hear`, which tells those who saw them.

## 10. One affair, followed all the way

Vennick holds Larkacre, one marching day from your seat. His grown sister Timsel is your steward, sent as surety to the old warden. Ossa keeps your door.

- **Day 100.** His `want` is that Timsel `returns`, so `surety-home` scores 4. `since` is the old warden's death. `own` returns the first way, `go`+`bring` while you are away. `notBefore` is day 145. You are at home then, so he waits, until day 205 at most. The sign, on day 140: a rider from Larkacre asks your groom how long you will be gone in summer.
- **Day 160, 06:00.** You march two days to Pikewater, where you swore to attend an oath on day 162 before 18:00. A man of his leaves your yard at 18:00 and tells him at 02:00. Vennick leaves at 06:00 on day 161 and stands in your yard at 14:00.
- **The door.** Ossa cares for Timsel: 4. She shows H, the bearer is calm, it is past noon: 0. You once thanked her and once scolded her: −1. Three points, so a rider leaves at once, needs 960 minutes and arrives on day 162 at 06:00, minute 233,640, with you. Both are in lane 1, and you began earlier, so you go first. It is one stop. Had you scolded her both times, the sum would be 2, and she would hold the matter for 10 days. The signs: a strange horse, and a second bowl in the steward's room.
- **The knot.** You know of four demands: the oath (word, closes 18:00), strangers at the mill (place, 22:00), Vennick (person, day 163, 06:00, because he has begun to act), and a count of men for the power you answer to (place, day 165). You inspect the mill until 10:00 and hold the oath-taking until 14:00. A line to Ossa, *Keep Timsel until I come*, gives no reason and costs one of your four riders until day 163, 14:00.
- **Unattended.** The demand closes on day 163 at 06:00, after 2,400 minutes of waiting. No word from you reaches Vennick in three more days, so on day 166 at 06:00 the fact is made, with `sent`, `word` and `toldWhy` null. If Timsel is still with you, `own` is asked again.

## 11. The rhythm experiment

Do honest collisions of forty kinds give a rhythm? With timers in place of people, 27 demands a year gave 2.4 knots of five demands each, 2.5 with shaping, and 18 demands gave one. So change how many steps touch the leader first, shaping last.

`npm run rhythm -w @holds/affairs` plays 200 worlds of 12 years on the stubs with four authors, each with and without undertakings: one always waits, one goes to whatever closes first, one sends whoever is nearest, and one never waits and fills every watch with the most useful visit, supper or lesson. A *stretch* is 45 days, dull if no demand opened.

| Measure | Pass | Fail |
|---|---|---|
| Demands in days 1 to 60 of year one | 5 to 9 | under 3 |
| Knots a year | 2 to 3 | under 1.5, over 4 |
| The same without shaping | 1.5 or more | under 1 |
| Knots with four to seven demands | 80 per cent | under 60 |
| Knots touching place, person and word | 50 per cent | under 30 |
| Knots in which whoever goes to what closes first is at every demand | 55 per cent at most | over 70 |
| Demands where somebody has done something and not only asks | 50 per cent | under 35 |
| Campaigns with more than two dull stretches running | 5 per cent at most | over 15 |
| Knots longer than six days | 5 per cent at most | over 15 |
| Stops in Run outside knots, a year | 12 to 18, half of them with more than one matter | under 8, over 28 |
| Watches played in watch gear, a year | 14 to 30 | over 45 |
| Largest share of one kind among demands | 8 per cent | over 15 |
| Lead of the fourth author over the one who goes to whatever closes first | at most a tenth | over a quarter |
| Robots that start nothing keep up with those that start something | no | yes |
| Protections broken (section 8) | 0 | any |

Between pass and fail, change numbers. If the fourth author leads, let repeated visits give less, and add no chores. On a fail, report no to Direction.

## 12. Edge cases

| Case | Rule |
|---|---|
| The player only ever waits | The campaign must reach an end without an error |
| Two orders to one person | The second replaces the first. If in the room, they ask once which one holds |
| Two people call the same person | The call that came first has the body. The other stands in `then`, and its sender is told by letter |
| Somebody dies in a meeting | The meeting closes, and the rest of the watch is given back |
| The bearer of an order dies | Nobody has the order. The sender notices when no answer comes |
| The news is about the doorkeeper | They still decide. The telling names somebody else as its source |
| You are taken, or lose your seat | Same clock, no door. Open demands become unattended. A captive has only the nine verbs of war.md, section 11 |

## 13. Order of work, and what not to build

Tempo's order of work stands on its card in PLAN.md. The rhythm experiment starts as a timer model without a kernel, goes on with twelve kinds on the stubs, and ends in a yes or a no that Land checks with a test of its own in `accept/rules/affairs/`. Keel's clock passes when a split wait gives the same hash and no author gains by its place in a list.

**Do not build** a real-time timer, a task list, a warning of knots, an urgency number, a kind that names another kind, reminders, doorkeepers for deputies, or a second piece of code that can stop the clock.

## 14. The forty kinds

One file each in `content/affairs/`. Ways are verb or verb+aim, in the order the stub tries them, and `*` needs the leader away or busy. In most kinds the first way is a deed and not a request. The last row is for a wish that no other kind serves, because everybody of weight must be able to try something. No file says what happens next. Each way has a sign of its own, something anybody there could see: the best cloak on a plain day, a lamp in the store at night, smoke where nobody lives. Tempo drafts the signs in `content/affairs/signs.md`, by key, and Voice makes the lines from them in its own folder.

| Id | Who can have it | Wish | Ways they might try | Needs |
|---|---|---|---|---|
| `passed-over` | officer | gets a larger post | go+govern*; ask; offer* | two years in one post |
| `own-man-in` | officer | kin gets a post | order+govern*; ask; show | grown kin without work |
| `short-count` | steward, tollmaster | the store matches the tally | go+collect; tell; ask | a count is due |
| `leave-to-go` | officer from elsewhere | returns home | go*; ask; order+govern* | kin ill, or harvest |
| `wants-a-war` | captain | is asked to lead | go+raid*; tell; ask | a weak neighbour |
| `wants-no-war` | anybody with kin abroad | kin's place holds | go+send-word*; ask; offer+settle | talk of a muster |
| `one-too-many` | anybody injured by another | the other loses a post | refuse; show; ask | both at your table |
| `successor` | officer over 55 | a pupil gets the post | order+govern*; show; ask | a pupil |
| `debt-due` | anybody who owes silver | pays | go+collect*; ask; offer* | a creditor |
| `no-credit` | anybody robbed of credit | is asked about it | name; tell; ask | another was praised |
| `lower-dues` | holder | pays less | refuse*; ask; tell | harvest |
| `wall-of-ours` | holder who fears a raid | the place holds | order+build*; ask; offer | hands |
| `boundary` | holder | gets a field | go+take*; ask; swear | a place next door |
| `lost-crossing` | holder of an idle crossing | gets the traffic back | order+build; ask; offer | another crossing |
| `wrong-holder` | voice of a place | the holder loses the post | refuse; tell*; ask | voice is not holder |
| `other-lord` | holder with burdens | is asked by another power | go*; offer*; ask | another power near |
| `guests-out` | holder with your garrison | loses the garrison | refuse+feed; offer; ask | the garrison |
| `empty-land` | speaker of landless people | gets a place | go+build*; ask; offer | empty land |
| `market-day` | holder of a trading place | gets the market | order+build; offer; ask | another market |
| `your-doing` | anybody who lost by your act | you pay | ask; go+collect*; tell | that act |
| `house-tie` | head of a family | grown heir marries into a house | offer+marry; ask; see | both grown, unmarried |
| `against-both` | an adult | marries into a hostile house | go*; ask; swear | both grown and willing |
| `passed-heir` | an heir's elder sibling | gets the inheritance | call*; tell; ask | an heir is named |
| `last-days` | anybody with a dying parent | stays beside them | go*; ask | the illness |
| `fostered` | parent of a foster child with you | the child returns | go+bring*; ask; offer | the fostering |
| `blood-price` | family of a dead man | somebody pays | go+find-out; go+burn*; ask | somebody is blamed |
| `widows-field` | widow or widower | holds the land | go+hold; swear; ask | in-laws claim it |
| `friend-accused` | friend of an accused | the friend stays | ask; go+escort*; promise | an accusation |
| `old-oath` | anybody sworn to another lord | loses that bond | ask; go*; refuse | that lord lives |
| `one-more-place` | ruler | gets a certain place | offer; go+take*; tell | they think it ripe |
| `league-maker` | ruler who fears you | others are asked to join | swear; offer; see | two share the fear |
| `test-you` | neighbour's heir or captain | learns how you answer | go+raid*; go+find-out; ask | a common border |
| `surety-home` | holder, ruler | kin returns | go+bring*; ask; offer | kin is somebody's surety |
| `quiet-back` | ruler at war elsewhere | you stay at peace | offer+settle; offer+marry; promise | that war |
| `chief-counts` | the power you answer to | you pay in men or grain | ask+count; order+find-out; call | you answer to them |
| `exile` | beaten ruler or captain | returns to a place | ask; offer; go* | a host |
| `hired-band` | captain of unpaid men | somebody pays | go+collect*; offer; ask+feed | no paymaster |
| `herd-road` | speaker of a moving people | gets a passage | go*; ask; offer | spring or harvest |
| `shrine-share` | priest | gets a say | name; refuse; ask | a feast ahead |
| `corner` | trader | gets the salt first | go+collect*; offer; tell | harvest or winter |
| `own-wish` | anybody whose `want` no kind above serves | their own `want` | ask; offer; go+bring* | nothing further |
