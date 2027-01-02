# Screens

> **Since 2 January 2027** the map is the real steppe with borders. The four rules, the sentence, the meeting, commit and undo, refusals, *Why?*, empty and broken states, eyes and hands, saves and budgets hold. **New, and the drawn pages of Taste are the measure for them:** *Your people* in place of *Your town* ([opening.md](opening.md), section 1). The map page: what needs you stands beside the map with a face, one sentence, and *If you say nothing, …*, each matter has a number, and the same number stands on the map where it happens. At the foot stand the riders who would come and the food that is left. Then the camp and walking in, the count, the skills to read ([city.md](city.md)), and the book ([record.md](record.md)). The steps of the first night keep their frame and get a new story.

*For Screens, who build the interface, and Proving, who let strangers loose on it. Where this file and [PLAN.md](../../PLAN.md) differ on what the player experiences, PLAN.md wins. Every number here is a first guess and belongs in `tuning/screens.json`, except those marked (plan).*

## 1. Four rules that settle most questions

1. **The View decides the base, the player decides the leaf.** The *base* is what is happening: a map, a meeting, a field. A *leaf* is one sheet of birch, opened to read or to draft. A leaf is free and never an `Act`. One is open at a time.
2. **Only what is in `view.can` can be done.** Screens invents no action and computes no rule.
3. **Screens writes no sentence about the world.** Lines, postures and the words for a `Goal`, a `Ref` or a part of an order come from Voice, through one function `phrase(view, part, value): string`. Buttons and headings live in one file, `apps/game/src/words.ts`, owned by Screens and read by Taste.
4. **The page is complete without its pictures.** Everything is built first as text and buttons, with canvas laid behind. This *plain view* stays, as a setting and as the fallback when drawing fails. Grey stand-ins for Cloth, Faces and Sound live in `apps/game/src/grey/`. The folder `plain/` is Keel's until the skeleton is done, and its page always opens at `?plain`.

## 2. The one main screen

Regions never move. One with nothing in it yet is bare oak without a frame.

| Region | 1440 x 900 (x, y, width, height) | 1280 x 720 | Reads from `View` |
|---|---|---|---|
| **Table**, seven seats | 64, 0, 1256, 248. Seat 170 wide | 56, 0, 1120, 196. Seat 152 | `table`. `null` is an empty stool |
| **Lamp** | 1320, 0, 120, 248 | 1176, 0, 104, 196 | `now`, `gear`, `evening` (when the next free evening begins, null if it is free now; Keel adds it to `View`): four levels by day, a low flame with two levels at night, a small steady one in a quiet week |
| **Tallies**, three sticks | 0, 248, 64, 440 | 0, 196, 56, 356 | `stocks` |
| **Map** | 64, 248, 1256, 440 | 56, 196, 1120, 356 | `places`, `roads`, `bands`, `matters`, and `at` for your own mark |
| **Leaf**, over the map's right side | 900, 248, 420, 440 | 796, 196, 380, 356 | whatever was opened |
| **Meanwhile**, three lines over the map's lower left | 64, 604, 820, 84 | 56, 468, 724, 84 | `meanwhile` |
| **Door**, a bridle for each rider, below them up to five figures | 1320, 248, 120, 440 | 1176, 196, 104, 356 | `riders`, `door` |
| **Strip** | 64, 688, 1256, 40 | 56, 552, 1120, 36 | `strip`, `date` |
| **Hem**, by-name and latest eight pictures | 0, 728, 1440, 140. Pictures 104 wide | 0, 588, 1280, 104. Pictures 80 | `myByNames`, `hem` |
| **Foot**, a row of words | 0, 868, 1440, 32 | 0, 692, 1280, 28 | *Places, People, What was said, What you began, Notebook, Settings, Keys, Report,* build number |

**Three pictures from Taste come before these numbers** (`build/taste` in the shared folder: `belong/table.png`, `hall/then.png`, `field/then.png`). Map and hem are one cloth with a wooden edge, on which the people lean. The door stands up beside them and the candle below it. A talk before others is the same page as a talk alone, with people standing behind, and no sheet lies between what somebody says and what can be answered. The field is sewn. Where a picture and the table differ, Screens follows the picture and corrects the table's numbers in `numbers.ts`.

- **Strip:** date and place at the left (200 px), the days ahead, *Let time run* at the right (150 px), which also offers *Keep the morning open for whoever comes*. It shows ten days, and forty in gear run. A peg reads its label, its date and who said it. Overlapping pegs become one button, "3 things on the 14th".
- **Lamp:** "Midday. The afternoon and the evening are left." "Night. Half of it is left." In every gear: "Your evening this week is free." Once it is spent: "The next free evening is on the 12th." In gear run it begins "A quiet week."
- **Meanwhile:** each line has its day. The three newest show. *Earlier lines* opens the rest, with every sign of the last thirty days.
- **Bridles:** one on its hook is a rider at home. Focus gives the words: "Two are out. One is back on the 14th."
- **Map:** pans, with two zoom steps. When a leaf opens, the place concerned is brought clear of it. Every place is a button over the canvas, at least 32 px. Thread is tight or loose by `proven`, and fades by `whose.asOf` (steps at 30 and 180 days). News older than 30 days has its date beside the name. Of the `matters` at most five show, the first to close first, and a line says how many more wait. One without a place stands at your seat.
- **Hem:** each picture is a scrap of its own, sewn on at an uneven height, with bare cloth of at least a quarter of its width before the next. *Earlier* and *Later* turn a year at a time.
- **Tally:** notches, and the claim in full: "Grain, 410 sacks. Counted by Ulpet on the 3rd."

**Never to be added:** a top bar, icon rows, a second small map, goals set by the game, an end-of-turn button, unread counters, hints, a tutorial, an encyclopedia, progress bars, achievements, graphs, monthly income, a fourth tally, an eighth seat, notices that vanish by themselves, windows with a cross in the corner. A new feature lives in a region, on a leaf, or in a person's mouth.

## 3. Every state

`data-state` carries the id for our own tests. `tools/play` never prints it. Once a reign is open the View settles the base, in this order: broken rules (section 10), `woken`, `pause`, a `scene` other than the map, `captive`, `name`, the map. A base goes when the View no longer asks for it.

| Base | Entered when | What is on it |
|---|---|---|
| `title` | the game opens | *Go on* (place, date, by-name), *New reign, Open a copy, Settings*, build number. From the second reign on, *New reign* asks how well the neighbours are advised (`Setup.rivals`) |
| `name` | a `name` form about yourself is in `can` (first night) | her question, a field of 24 characters. Empty means "the Warden" |
| `map` | `scene.kind` is `map` | all regions |
| `hall` | meeting, venue `hall` | the visitor, 300 px tall over the left of the map, their people behind. Words and verbs on the leaf. With one breath of patience left: "He is looking at the door." |
| `close` | meeting, venue `table` | table row, hem and tallies gone. One face, 420 px (360 at 720), bareheaded, other clothes. At a supper the others sit beside it at 170. Somebody who hardly knows you begins as in the hall, and you see the change |
| `road` | meeting, venue `road` | as `close`, outdoors. The weather stands in words |
| `letter` | meeting, venue `letter` | the words, who wrote them, the day written and the day it came. No face. *Answer, Put it down* |
| `run` | *Let time run*, a journey, or an act that takes a quiet week | the map alone moves, six days a second, and one day a second for two days after a line that nobody speaks is sewn under *Meanwhile*. After *Let time run*, *Stop* has the focus. A journey and a quiet week show no *Stop* |
| `woken` | `view.woken` is set | `hall` with the doorkeeper, the news, the day it came, *Let me sleep* |
| `midwinter` | `view.pause` is set | accounts read by whoever counted, open promises, who came and who went. *Go on*, or *Put out the lamp*, which returns to `title` |
| `muster` | `scene.kind` is `muster` | standards in a row, men as claims, a gap and a name for each who is missing |
| `eve` | field, phase `eve` | four watches. The ground, the parts and the reserve, each with a captain and one sentence, where you will stand. Last year's plan, or the oldest captain's, is filled in |
| `field` | field, phase `day` | section 7 |
| `after` | field, phase `after` | three breaths, six places to be, who is at each |
| `tent` | `view.captive` is set | a close room in another's camp, your map as it was that day, visitors, the few verbs left |
| `last-words` | end stage | the whole cloth, a field of 54 characters on three lines of 18, which takes only what the stitched alphabet has. *Sew this* (`name`), *Leave it to her* |
| `they-come` | end stage | one person at a time, what they say, and *sewed, mended, cut, unpicked* or *stood there*, in words and on the cloth. *Let the next one in* (`wait`) |
| `years-after` | end stage | the map running, a picture every few years, *Stop, Go on* |
| `the-back` | end stage | section 9 |

| Leaf | Opened by | What is on it |
|---|---|---|
| `place` | the map or *Places* | whose it is, who says so, when. Holder and voice if known. Roads in days. *Go, Send somebody, Begin something here* |
| `matter` | its mark on the map | what is wanted, by whom, how long it can wait and who says so, who is nearest. *Go, Send somebody, Leave it*. A call from the power over you, an ally or a league is a matter too: how many men, by when, what for. *Promise it, Offer less, Refuse, Leave it* |
| `person` | any face or name | where they were last known to be, what they said, what others said and where they knew them, promises between you, notebook, verbs. With the doorkeeper, your three standing words. From year 12, *Give them your place* (`appoint` with your own post) |
| `sentence` | a verb that binds or sends | section 4 |
| `begun` | *What you began* | your undertakings (`View.begun`), at most three: what you want, before whom you said it, who is in charge, what it still needs, the last word with its date. *Begin something, Give it up* (an `order` with the aim `leave`, to whoever is in charge) |
| `town` | foot, *Your town*, and by itself once before the first night | section 5: what you run, who decides, what happened, who is stronger than you, what you have, what you can do |
| `places`, `people` | foot | the same as lists, nearest first and last seen first |
| `corner` | a picture in the hem | section 9 |
| `notebook` | foot, person | the four lines of PLAN.md 2.4 for each person, three entries to a line. *Keep* beside spoken words puts them there. Nothing is ever confirmed |
| `guess` | beside commit | 120 characters. Offered for promise, swear, threaten, refuse, judge, appoint, dismiss, share, yield |
| `said` | foot, *Earlier lines* | the ledger, one search field, filters for promised, threatened, dated, meanwhile, left alone |
| `settings` | foot | text size (three), motion, music, sounds, plain view, *Keep a copy, Open a copy* |
| `report` | foot, error | section 11 |

An interrupted act stands first among the verbs as *Go on with it*. When the base changes, the open leaf closes and its draft is kept. Over `run`, `they-come` and `years-after` only `report` opens.

## 4. The sentence builder

### How it draws itself

It takes one `Form` and the View, and gives one `Act`, with `at` and `venue` copied from the form. No verb has code of its own.

1. The sentence stands on top as running text, 20 px. Each part in it is a button. It is the only thing the player ever says, so it reads as speech to the person in front of them: the short name once, *you* for them, *I* for the player, no label. Once said it stays in the talk, above the answer to it.
2. Only parts in `Form.parts` are drawn, in the order of the table. A part the form lacks is not a gap.
3. **The sentence is whole at every moment.** What you have not said is no gap in it. It stands below as *Left to Daro*, in the dye of whoever will decide it, over a broken thread: *which way he goes*. At most three, and only what will really have to be decided. Which ones for which aim is Taste's list, `docs/taste/left.md`. Whatever you say yourself goes from there into the sentence, and nothing moves up in its place. Nothing is red, counted or called missing. Its name in the page is "Which way he goes, left to Daro".
4. Choosing a part, above or below, lists its values. The last is always *Leave it to him*, and that is also how you take back something you have said. Beside it stands what you have seen or been told of the last time you left him the same (`Form.leaves`), or "You have never left him that." It is never a guess of ours. One line below offers *Forbid him something*.
5. Offer, promise, threaten, swear, share, judge, call and yield add the lists their form has: *I give* (`goals.give`) and *I want* (`goals.want`), up to three on each side. In a judgement the first is what the wronged get, the second what the judged person loses, and an empty one spares them. A stock has a field for the amount (`Goal.n`). A call also asks *For how long?* (`Form.untils`).
6. Tell adds *I say that* (`goals.claim`). Beside each stands what you have been told about it, or "Nobody has told you this." Either can be said.

| Part | Question | Reads as | Values from |
|---|---|---|---|
| `to` | Who? | *Gorvin,* | `Form.to` |
| `aim`, `about` | To do what? | *hold the mill road* | `Form.aims`, `Form.about`. Every sentence has an aim. A refusal takes over the aim of the request. A promise, an offer or an oath with no other aim has `promise`. Only an order that begins an undertaking has no sentence |
| `at` | Where? | *at Brenska* | known places |
| `by` | By when? | *before the ford closes* | pegs, then 3, 7, 14, 30 days |
| `means` | With what? | *with forty hands* | `Form.means` as ceilings |
| `doNot` | One thing not to do | *Do not cross the river.* | `Form.nots` |
| `ifThen` | One "if" | *If they come by the ford, come back.* | `goals.sign`, `Form.aims` |
| `tellMe` | When will you hear? | *Tell me when it changes.* | three values |
| `why` | What is it for? | *It is for the winter bread.* | `goals.why` |

**Beginning something.** An undertaking is an `order` with your wish in `want`, the person in charge in `to` and at least one hearer in `before`. *Begin something* lists the order forms that have `goals.want`. While three are running those forms are blocked, and the reason names the three.

### How it begins

An order begins with the name and one open line, and up to four whole sentences under it, each with the reason in small words: *take Bellmarket. Kolmet has asked for it twice.* They come only from what people have brought before you (`View.matters`, `View.asked`), the soonest first and never the best first, or we would play for the player. Below them stands *Something else*, which opens all other verbs. Over the map it reads *Something else, or point at the map*. It is the same with the keyboard.

- **The way back is on every page,** as a button and in the same place: *Nothing for now*. Beside it stands *Ask him something first*.
- **Who hears it stands above the sentence,** and a press on that line takes him aside: "Sunnet and Kolmet hear it. Say it to him alone." That costs what an aside costs.
- **He asks back, once an order at most.** He repeats what he has understood and asks for one of the parts left to him: "Bellmarket. By when?" It is the part for which nothing in him leans either way (`leaning()` in Mind is 0). What he would do in his own way anyhow he does not ask about, so whoever listens learns where he has already made up his mind. H asks most often, D hardly ever (`speaks.asks`). He never says what he thinks of what you chose. For that you ask him, or show the plan to the table. Otherwise one could press through all values and read the best one off his face. Mind names the part, it comes with the form, and Voice writes `hears.<gap>`. It is built after the sheet.
- The first order of the first night has one line under *Left to Nessit*, and it is the one that comes back an hour later.

Three strangers of three knew from this page what Daro would decide and how they knew it, and three judges of three took it over the seven dashed gaps of before. What they stumbled over is repaired in these sentences.

### Answering

**How every page with a choice looks** stands in [PLAIN.md](../PLAIN.md): who this is to you, what they say, what it means and what happens if you do nothing, and then *What do you say?* The owner could not follow nineteen lines in twenty of a page that had only a name, a speech and eight verbs, and three strangers of six had looked for a yes, a no or a word of their own among them.

- **Answers come first, three to six of them.** They are whole sentences in the player's mouth, and each would settle the matter or begin to: a yes, a no, and what the other side could accept or you could ask for. They come from the forms that are allowed now, from `View.asked` and from what settles the demand, and never from a list written for the scene. Beside each stands, in small type, what it costs or what is sure to follow: "Let them cross, ten at a time. *The animals still eat your grass.*" What you do not know is not there.
- **A press lays the sentence out filled in,** and a second press says it. In between every part of it can be changed. A plain yes or no is said with the first press. Beside the no stands *because*, which opens the list of reasons.
- **Then *Ask him something first*, and last *Say something else*.** That opens all other verbs. Each has its plain name ("Give in to him", "Make him an offer") and below it an example in real words from what is possible now. Here anything can be said that the rules know, so the answers are a short way and never the list of what can be done.
- **After every act one line says what came of it:** "Oddoc refuses." "Ulpet agrees, if you pay her beans back before the sowing." "He has not answered your question."
- A question you left open is a mark on the person's face and a line under *What waits for you*.

For the real rules the page needs two things in the View that are not there yet: how a matter stands, in the words of whoever told you (who, what they want, by when, what happens if you do nothing), and what came of an act. Screens settles the fields with Keel, Tempo supplies the first and Mind the second, and Voice and World write the words.

**One value, one press.** If every part of a form has only one possible value, the verb says it at once and no leaf opens. So the first words of the game, *"Who is it?"*, are one press.

**Every deed is answered on the same screen:** by words, by a body that moves, or by a line that says what happens now, who does it and when you will hear. *"He pays on the 9th. Oddoc's men count it."* A bargain that was accepted is said to be accepted. A sealed guess comes back, opened, on the day the thing is decided.

**The order comes back in two hands.** When somebody reports, the sentence lies under what they say, as it was said, without a press. Under each of your words, the thing itself included, lies a thread in the other one's dye: closed if they say they did it so, broken if they have not said a word about it. What they filled in stands among your words in italics, and reads on in your sentence. A part that was not done as you said is sewn through, still legible, with the new one beside it. Better than asked is not otherwise: *by the 12th* keeps its closed thread when he was there on the 9th. What they keep back stands in a line of its own below, and names the thing: "What he did at the gate, he has not told you." Asking about it stands first among the verbs. Every line that stood under *Left to Daro* is somewhere on the sheet, filled or broken. A part that cannot be said in the sentence is left out, never listed. Taste's two pictures (`build/taste/hand` in the shared folder) come before these words. Six strangers of six said from one of them what the game is about, so it comes with the very first order of the first night.

**Judging.** *Goes free* stands in the list like any other judgement, and first if nobody has been heard. Whoever is judged can be met where they are held, also alone, in the same watch. You may judge somebody unheard, and then a line says so before you commit: "He has not been heard."

### Price and hearers

Above the commit button stand plain lines that hold only what is certain.

- **Time.** "Said in passing. Takes no time." Once *do not*, *if* or *why* is filled the price becomes `Form.full`: "Explained properly. Takes the afternoon." Those parts say so before anything is picked. Going to somebody: "Takes the rest of the morning, however short the talk." When it takes the week's evening: "Takes this week's evening, and it is hers." Everybody else in `to` is named after it: "Oddoc keeps you company." At home in a quiet week: "Seven days go by." The lamp shows a notch where it would stand, and the strip a hatched bar over the days used, with the pegs still readable beneath.
- **What leaves you.** "Forty hands. The seat beside Ulpet would be empty. By the road you know, there on the 12th." A letter: "One rider, back on the 16th. Two would be left." A second letter to the same place, written before time moves on: "Goes with the same rider."
- **Who hears.** "Gorvin hears this, and so do the four at the table." Or: "Nobody else hears it."
- **What else is certain** (`Form.also`). What you promised about this before. "You lose tomorrow morning", when a night is worked through.

What must not stand there is in section 15.

### Commit and undo

- The commit button names the deed: *Say it, Send it, Swear it before these four, Go.* Nothing asks "are you sure", except starting a new reign over a running one. Giving away your place has the line "Your reign ends here."
- Before commit every change can be undone (*Undo*, Ctrl+Z). Closing the leaf keeps the draft, one for each person, and marks them: "A sentence for Gorvin, not said yet."
- If somebody died or a place closed since, that part is open again and a line says what went.
- After commit nothing is undone, and a second press does nothing. *Send after him* stands on the person while the message is on the road.

**Keyboard.** Tab moves between parts. Enter opens the values, arrows move in them, a letter jumps, Enter picks and returns. Backspace leaves a part to whoever does it. Commit comes last and acts only when it has the focus.

### Showing a plan to the table

*Show this to the table* stands beside commit when a `show` form exists. It takes a breath. The act has `to` the seated, `about` the person who would carry the plan, and `say` the draft (`give` and `want` for an offer). The bearings are also listed as text: "Gorvin leans in. Ulpet has her eyes shut." The draft can still be committed, changed or dropped, and keeps the line "They have seen this." Screens never adds the faces up.

### Worked example

The first night of section 5, at Eelford. Sixty farm people stand outside the gate in the frost, and Gorvin, the gate captain, opens only on an order. The player opens Nessit, who holds the lamp, and picks *Order*. The form has `aims: ['open', 'find-out', 'decide-yourself']`, `parts: ['aim', 'about', 'means', 'doNot', 'tellMe']`, `costs: 0`, `full: 235`, `seenBy: []`.

The leaf reads: *Nessit, open the gate to them. `______ with what`. `______ one thing not to do`. Tell me when it is done.* Below: "Said in passing. Takes no time." Nessit: "I am going now. I need the lamp, so you will sit in the dark until I am back." "Nobody else hears it." Explaining would take half the night, so the player leaves both open and presses *Say it*:

```ts
{ by: 'p:you', verb: 'order', to: ['p:nessit'], venue: 'table', at: 'l:eel-weir', before: [], about: 'l:eel-weir/gate',
  say: { aim: 'open', about: 'l:eel-weir/gate', at: null, by: null, means: { stock: {}, bands: [], people: [] },
         doNot: null, ifThen: null, tellMe: 'when-done', why: null, left: ['means', 'doNot'] },
  give: [], want: [], until: null }
```

`left` names only parts the form offered. `mind.fill` supplies them from who Nessit is. Nobody had said where sixty people should sleep. When she is back a line stands under *Meanwhile*: "The sixty people are inside. I put them in Ulpet's barn, and they are eating her beans. I promised her that you will pay her back. Was that right?" *Why?* opens: "You did not tell me what I could use. Ulpet's barn was the nearest place with a roof." *What was said* now holds a promise made in your name. An open gate is sewn on the hem. After midwinter its corner lifts to show your sentence with two gaps, and Nessit's words beside them.

## 5. The first night, step by step

### Before the first night: *Your town*

The owner began to play and did not know what town they ran, who governs it, how many people live there or what had happened. So a new reign opens with one page that says it, before the first knock and before the first decision. It is one page with the sewn town beside it, without scrolling at 1280 by 640, and it closes with one button, *Begin the first night*. **The same page can be opened at any time** from the foot of the screen, under *Your town*. There it is always as of today. A person, a place or a number on it can be pressed and leads to its own page.

It answers seven questions in this order, each under a short heading and in two or three sentences. These are the words for Eelford:

> **You are the new warden of Eelford**
>
> **The town.** Eelford is a small town on a river, and most of its people are farmers. The town matters because of its crossing: for two days' walk in either direction, this is the only place where carts, herds and armies can get across the river.
>
> *2,100 people. 60 guards. 180 pieces of silver. 1,400 sacks of grain in your store.*
>
> **Who decides.** You command the guard, judge crimes, keep the town's grain and silver, and decide who may cross the river. Two families own most of the land: Ulpet's family has the fields, and Harket's has the river bank. They choose the warden. If they lose faith in you, they can choose somebody else.
>
> **What happened.** The river has flooded the farms below the town. Tonight the old warden went out in a small boat to help there, and he drowned. Each family wanted one of its own people to become warden after him, and neither would give in. So they chose you. You kept the old warden's accounts, and you belong to neither family. You have never led a town.
>
> **Who is stronger than you.** Marroc rules Oxwait, a big town two days' walk up the river. Every year he takes one sack in twenty of your harvest. He has not accepted you as warden yet, and if he refuses, he may come with soldiers.
>
> **What you can do.** Keep your people fed, and keep them on your side. Then you can win other towns, first the four small ones around you, by war, marriage, bargains or fear. You do it by telling people what you want. They do it in their own way, and that is not always what you meant. Time passes only when you do something.

Beside it lies the town as Taste drew it (`build/taste/plain/your-town.png` in the shared folder): your hall, the gate with *eleven guards on duty tonight*, the crossing, both families with their faces and what they own, Oxwait in its own colour, and the four places, each with its name and one small line on what it is to you.

Opened later, *Your town* has the same headings with what is so today, and three more: **Who matters here** (everybody you have met: name, job, one line on what they do and what they have asked you for), **What is waiting** (the open matters, each with its last day), and **What you said you came for.** Every figure says who counted it and when. With a second town the page is called *Your towns* and begins with a list of them.

In a dealt world the sentences are World's, with slots, in the families `brief.town`, `brief.rule`, `brief.happened`, `brief.above`, `brief.have` and `brief.can`. Land supplies the figures, Tempo how the old warden went, who chose you, and **who you were before,** which is dealt out of three and decides only words: you kept the accounts, you served in the guard, or you came home after years away. The page shows nothing that a person in your place would not know. It names nobody who has to be found out.

After that page the night may begin in the middle, because the player knows where they are.

### The steps

Three demands are dealt by [time-and-trouble.md](time-and-trouble.md), section 9, and the screen must work with any deal. One comes to you at dawn. The other two close at 02:00, so you can be at one of them. Each has a place, a line from the lamp-bearer, somebody nearest, and a person who can be met before others and then alone.

| | Clock | On the screen | Learned |
|---|---|---|---|
| 1 | 22:00 | `woken`, by nobody yet, after *Your town* was read. Black. *It is ten at night. Somebody is knocking hard at your door.* A voice in text. *Open the door, Ask who it is* | Nothing hurries me |
| 2 | one breath | `name`: a lamp, one face. She says who she is and that three things cannot wait until morning. She asks what to call you | People tell me things |
| 3 | 22:05 | `map`, as far as she describes it. At the top: *Three things cannot wait until morning. You can go to one yourself and send Nessit to another.* Three marks, and for each what has happened, who is there, and what happens if nobody goes. A strip that ends at dawn | I know what I am told |
| 4 | free | A mark's leaf. *Go, Send Nessit, Leave it to the cook* | Three of them, one of me |
| 5 | free | If sending, a sentence with two or three open parts. She takes the lamp | I may leave things open |
| 6 | breaths | `hall`: whoever you went to, their people behind them. The page with a choice (section 4), and *Talk to him alone* | He will not stand there for ever |
| 7 | breaths | `close`: the same person. At the second breath, or the first straight answer, posture and words change | He is different alone |
| 8 | to 02:00 | You leave, and the lamp drops by half the night. *Meanwhile* lines from elsewhere, each with *Why?* | The rest goes on without me |
| 9 | 02:00 | What you sent comes back, done their way. *Why?* or an answer | They filled my gap |
| 10 | free | The mark of whoever comes at dawn, with three offers, each for the rest of the night: *See somebody who knows them, Ask a family for people, Sleep until they come* | I can prepare |
| 11 | 06:00, breaths | `hall` at dawn, one verb a breath. Behind you stand exactly those the night left you, by name. It counts how many | What I did is what I have |
| 12 | one breath | Whoever chose you asks before everyone what you came for. Four to six answers, or *I will say when I know*. Behind each stands a goal from `goals.give` that the rules can check, but what is read and picked is a sentence a person would say about why they are here. The answer is a `promise` to them without a date, open under *What was said* until the reign ends. It keeps these words, and people quote them back, on good days and on bad ones | I said it, and they heard |
| 13 | to 10:00 | Early morning. One act fits before you must sleep, or you sleep now | A night is paid for |
| 14 | 14:00 | "You slept. It is past midday." What you did not go to walks in as a person and asks for nothing | Not going was something I did |
| 15 | days | *Let time run*, with two or three things to wait for, *Stop* | Weeks can pass |
| 16 | two weeks on | `woken` for a letter that has lain here for days. *Why now?*, read, answer her | Somebody decides what reaches me |

- *Leave it* sends no act. It folds the mark and says "Nobody goes to the gate. The cook is the nearest person there, and she has no orders." Sending word why is an act, offered there and for three days after.
- *Go* on a mark in your own town is a `see` at that spot: "This will take half the night." The matter does not close while you are in that meeting.
- **A life is told by a person.** A line under *Meanwhile* that is about somebody's life (`person.died`, `starved`, or somebody wounded, taken or born) does not stand at the edge. Whoever brings it stands at the door and says it, one sentence, and the map waits for the next click. This alone ends no run: after the click it goes on from the same day. The line stays under *Meanwhile* afterwards. One in a night and one in a day at most: if there are more, the nearest to you is told, and the others are lines. What is about a thing stays a line. This holds for the whole reign.
- A player who goes nowhere meets steps 6 and 7 at dawn. While Nessit is away her lines stop, and a peg says when she is expected.
- Step 16 is certain only in the first reign played in this browser (`Setup.first`). The browser also keeps `Setup.lastNight`, so no demand comes twice running.

### The worked night

*Computed with the rules of time-and-trouble.md and [people.md](people.md). The codes are for builders.*

- `shut-gate` (a person, 02:00): Gorvin keeps sixty farm people outside in the frost.
- `cellar` (a word, 02:00): the ferrymen caught a man on the bank and want him to pay for the drowning now. The old warden had given his word that nobody is punished unheard.
- `far-bank` (a place, dawn): Drusk of Tave means to bring his herds across at first light.

| Clock | What the player does, and what the rules say | On the screen |
|---|---|---|
| 22:00 | Opens, gives a name. Nessit, ESE-HNCD, holds the lamp and keeps the door | "Forty riders have put up their tents across the river. I do not know what they want. Somebody should find out before it gets light." |
| 22:05 | Sends Nessit to the gate, free. Sum 0, and an errand of the house: `usual`. Opening takes 60 minutes. Her type fills *with what*: the least, the rest borrowed | she takes the lamp |
| 22:05 | Goes to the cellar. Oddoc, LII-NHDC, speaks for the ferrymen. Patience 3, and 1 for N: 4 | `hall`, his men behind him. "We pulled the old warden out of the river tonight. He was dead, and this man was holding his cloak. We think he killed him, and we want him hanged tonight." |
| 22:05 | Offers: the man is heard before everybody on the 4th, and nobody touches him till then. Oddoc would settle for that, +1. He fears to give way before his men, −1, and six stand behind him and nobody behind you, −1. Sum −1: `refuses`. Your first straight answer costs no patience | "No. My men carried the dead warden up from the river. I cannot tell them to wait three days." His face does not move |
| 22:10 | Takes him aside. Patience 3. He hardly knows you, so N still answers | `close`, on the cellar stair. The same face |
| 22:15 | Offers the same. None of his men are there: +1, `own-way`. Patience 2. It is the second breath, and H answers. The ban is his type's: he always adds one | he has moved closer. "I agree to wait until the 4th, if you agree to two things. He stays in our house until then, and none of your people talk to him." |
| 22:20 | Asks how the warden came to drown. A silence about his own mistake, rung 3, one better because he hardly hides bad news. At 2 he tells if asked alone. Patience 1 | "The old warden drowned because his boat leaked. It was my boat. I knew that it leaked, and I did not warn him. Do I have to say that in front of everybody?" He looks at the door |
| 22:25 | Lets him go. The rest of the watch is gone. The offer is a vow, due on the 4th | the lamp drops, and a peg stands on the 4th |
| 02:00 | The gate has been open since 23:05. Ulpet has heard who sleeps in her barn. It was asked for, and Nessit promised to make it good, so it leaves no injury | Nessit's line, as in section 4 |
| 02:00 | Goes to Ulpet, ESI-CNDH, head of one family, for people. Sum 0, and no errand of hers: `asks-for`. Promises her beans back within the month: +1, `own-way`. The night is gone | "Yes. You get thirty of my people in the morning. They will stand behind you in the yard, but they will not go down to the river." |
| 06:00 | Offers Drusk, SEE-DNCH, the ford by tens and in daylight, for twelve silver. Patience 4, the least on this night. His want, +1. Thirty-two behind you, forty behind him: neither has half as many more. Sum 1: `own-way`. Alone you would get 0, and he would ask for the ford for good, without a toll | Ulpet, thirty of hers, Nessit. "Agreed, twelve silver. But I decide who crosses first. Ten riders come over now, and the last ones are across by noon." |
| 06:05 | Answers the heads of both families, Ulpet and Harket: nobody takes this place. Then sleeps. The second night watch was worked, so the one from 10:00 is lost | the same yard. Ulpet looks at Drusk |
| 14:00 | Gorvin, LSI-DCNH, waited for you and got Nessit. Unless a reason reaches him within three days it counts −1, with load 2 and no injury | he walks in. "I waited for you at the gate last night, and you sent Nessit. I opened it, because she said it was your order. Sixty people came in, and one of them had to be carried." |
| the 17th | A letter came from upriver on the 7th. To Nessit it touched a date of yours, 2, and she wakes for 3. H holds it 10 days | `woken`. "This letter came on the 7th, ten days ago. You were asleep, and I did not wake you. I think now that I should have. Was that wrong?" |

## 6. How new things enter

An element appears in its final place when its View field first holds something, and stays. Nothing is marked as new. Somebody speaks of the thing at the same moment, which Tempo and Voice supply.

| Entered by (plan) | What appears |
|---|---|
| First night | map, marks, lamp, strip, sentence with few parts |
| First weeks | door, *Let time run*, the week's one evening, *People*. Seats, each once you have met whoever holds it: five belong to the old household, and Nessit's is the first. *What was said*, with the first vow. Bridles, with the first letter sent |
| First season | tallies as they are counted, moving seats, *Show this to the table*, guess, *What you began*. Notebook, once two others have described somebody. A nearby town changes its ruler, and somebody who was there says why |
| First year | muster, eve, field. *If* and bands among the parts, with the first eve. Lifting a corner, with the first midwinter |
| Years 2 to 4 | a second place's holder |
| Later | thread pulled out along roads, several by-names |

## 7. The field

The map gives way to the ground as seen from where you stand. Left, middle, right and reserve are four large buttons, or front and reserve on a small field. The act `loose` reads *Send in the reserve*, with the name of whoever leads it, and then asks where: into the front, or round the left or the right side. Of six strangers nobody had known who *the reserve* was. What you see is sewn. What you only heard of is an outline in basting. Over the cloth sits only whoever stands beside you, never a captain who has a place in the line, and the strip counts breaths, ten at most, and no days. A part in sight is described by its stance: standing straight, leaning, bunching, leaking from the back, running. A part out of sight says so and gives the last word you had: "The right cannot be seen from here. A breath ago: standing."

Below are **one** rider with his news, the riders left as a word, and the acts in `can`. One act, then everybody moves. Opening a part shows the sentence its captain was given. Weight, nerve and odds never appear. After the last breath *Ask what happened* gives one line from somebody who was there. Taste's two pictures (`build/taste/field/v2` in the shared folder) are the measure.

## 8. Refusals, setbacks and "Why?"

| Case | What the screen does |
|---|---|
| **Somebody refuses** | The first reason is already in the refusal. *Why?* beside it is an `ask`, costs a breath, and is answered or met with silence |
| **Something went wrong elsewhere** | *Why?* beside the report opens the teller's reason (`because`), free |
| **The teller does not know** | *Why?* names who might (`Line.couldSay`): "Nessit does not know. Gorvin was there, and he is at the mill." |
| **Something was held back** | The line says by whom, since when, and their reason. The two signs still stand under *Meanwhile* |
| **It cannot be done now** | The verb stays with its reason from `blocked`: "The pass is shut until the thaw, says Ulpet." "All four riders are out. One is back on the 14th." No grey control stands without a sentence |

A *Why?* that opens nothing is a fault.

## 9. Looking back

- **A picture** in the hem opens at 420 px with caption, date and place.
- **The corner.** Every picture is *finished* at the first midwinter after the deed, all alike, so an unfinished one betrays nothing. The back is true: up to three reasons, each with whoever knew it. A reason still hidden is absent, and so is a lie you were told. Every back ends with the same words, *This is what has come out*.
- **The guess** is laid beside the first line that answers the act (`Line.act`): what you wrote, what they did, why. No mark is given.
- **An unpicked seam** stands in the hem at each date in `Save.opened`. The View does not know of it: Screens hands the dates to Cloth with the pictures.
- **At the end** `the-back` shows the cloth reversed, every picture a button, everything hidden now there, each person's code beside their name, and the code you came nearest to. Codes appear on no other screen.

## 10. Empty, slow and broken

| State | What is shown |
|---|---|
| empty seat, uncounted tally | a stool, "Nobody sits here"; bare oak |
| no marks | the map and *Let time run*, without a suggestion |
| empty ledger, notebook, search, `begun` | "Nothing has been promised yet." "You have written nothing about her." "Nobody said that." "You have begun nothing." |
| you are away, or have lost your seat | the stools hold whoever is with you. The door is bare: "Nessit keeps it, two days from here." |
| the world moves for over 200 ms | the needle on the strip, and "Day 14" |
| over 10 s | "This is taking too long." *Keep waiting, Report* |
| canvas, face or sound fails | that region falls to its plain view |
| rules fail, or `can` is empty | the last good View stays. "Something broke in the game. It was not the story." *Take back the last thing, Go back to midwinter, Report* |

## 11. Rules for every pair of eyes and hands

**Motion.** The needle sews a result in 4 seconds at most, and a wave in 5.5. The new page is complete and clickable from the first frame, words included. Any key or click ends the sewing and still does what it aimed at. Faces blink every 3 to 7 seconds and the lamp flickers. With reduced motion (system or setting) all of it stops, and `run` steps by ten days. Nothing slides, bounces, glows or fades in.

**Operating**

- Every control is a real `button`, `a` or `input`, with a name that makes sense alone: "Go to the cellar".
- All words are text in the page, sewn captions included. Canvases are hidden from screen readers.
- Every place, person and peg is also in a list. Nothing needs dragging: *Move*, then a seat.
- Nothing is told only by colour, sound or movement. What pointing shows, focus shows too.
- New lines go to a polite live region. Focus goes to the heading of a new base, and back to its opener when a leaf closes.
- Reading text is 18 px, never under 17, labels never under 14, contrast at least 4.5 to 1.
- **The page is whole at 1280 x 640.** A browser on a laptop leaves about 660 points of height, and that is what the owner plays in: there the candle or the strip of days was always cut off. Below that it scrolls, and what is said and the answers come first.
- Keys: 1 to 7 seats, M places, D door, T let time run, N notebook, L what was said, B what you began, F6 next region, Esc close. They are off in text fields, and none commits an act.

**Settled.** `<html data-settled="true">` means no act running, no sewing, fonts loaded, visible map drawn. Blinking does not count. It turns `false` at the instant of a commit.

**Report** is on every state, errors included. It asks "What happened? What did you expect?" and makes one file: the `Save` with its desk, the last 200 clicks and keys with control names, state id, View hash, window size, browser, last error. It is offered as a download and as text to copy. Nothing is sent anywhere.

## 12. `tools/play`

One file, `play`, owned by Proving. It serves the frozen build beside it on a local port and drives the container's browser through Playwright. The browser stays open between commands. Nothing prints source, ids or `data-` attributes.

| Command | Does |
|---|---|
| `help` | prints this table, and nothing about the game |
| `open [--as name] [--size 1440x900] [--save file] [--still] [--frame]` | starts, at 1280 x 720 unless told. `--still`: reduced motion. `--frame`: inside a frame without downloads, dialogs or storage |
| `look`, `read [region]` | saves a picture and prints its path; prints headings, lines and numbered controls |
| `click <number or "name">` | clicks, prints what changed. If two controls share a name, lists both |
| `type "text"`, `key <Key> [times]` | types or presses, prints what has the focus |
| `wait [seconds]` | until settled, at most 30 s. `click`, `type` and `key` do so by themselves |
| `note "text"` | keeps the tester's words with the state, the date in the game and the minutes played |
| `report "text"` | uses the page's own Report, prints the file's path |
| `done` | asks for a last note, closes, prints the transcript's path |

```
$ ./play open --as tester-3
Build 0.1.7, 1280 x 720. Settled.
$ ./play read map
  Nessit: "The ferrymen caught a man. They have him in the cellar."
  [4] The gate   [5] The cellar   [6] The far bank
$ ./play report "I cannot tell whether he is waiting for me"
Saved: /mnt/project-files/play/reports/0.1.7/tester-3/r-0007.json
```

Reports, notes, pictures and transcripts all go to `/mnt/project-files/play/reports/<build>/<tester>/`.

## 13. Saves

- **One running reign,** written after every act and every change on the desk (drafts, notes, guesses, settings, what has entered), before the sewing starts. There is no save button. *Go on* returns to the same View and draft.
- A snapshot from each midwinter lets a late reign load in 3 seconds. If a new build replays to another hash, play goes on from the snapshot and the next report says so.
- **Stopping a run** stores the day reached as the act's `until`, so the replay is exact.
- **Two stores.** Browser storage holds everything. Where the page has a database of its own, seed, setup and acts go there too, after every midwinter and whenever the page is hidden. The newer one wins. If neither works, `title` and `midwinter` say "This browser will not keep your reign. Keep a copy of it."
- ***Keep a copy*** gives a file and the same text. ***Open a copy*** takes either, which is also how testers get prepared saves. A copy older than the running reign may be opened. It says "Your reign goes on from this day, and the cloth will show it", and waits for one more press. The date goes into `Save.opened`, and nothing else changes.
- **Two windows:** the one opened last carries on. The other offers *Bring it back here*.

## 14. Budgets

| Measure | Limit |
|---|---|
| Download before the first night | 6 MB, with script 700 KB packed and fonts 300 KB |
| Opening to step 1 | 3 s |
| A click to a visible change / an act answered by the worker | 100 ms / 300 ms |
| Whole map / one change on it (plan) | 2 s / 100 ms |
| One face drawn, then kept | 80 ms |
| A month in `run` (plan) | 5 s, at 30 pictures a second |
| The View in year 15 / memory after 8 hours | 300 KB / 400 MB |

## 15. Words in the interface

- Buttons begin with a verb and name their object. Headings are places or people.
- **Every word follows [PLAIN.md](../PLAIN.md).** The game's voice says who somebody is, what is going on, what is at stake and what happens if you do nothing, as far as you know, and who said so. It does not judge and gives no advice.
- A date says what is on that day and who it is about: "Trial of the man in the cellar", and not "He is heard before everybody".
- No sentence speaks about how the game is made. What does not work yet is not offered.
- Time is said as the day: "takes the morning", "until dusk", "half the night". The interface never says *watch* (as a time), *breath, gear, knot, affair, undertaking, demand, tie, load, nerve, venue, base* or *leaf*, and names nothing that [things.md](../taste/things.md) leaves out.
- British spelling, no exclamation marks, no abbreviations. An error says what happened and what can be done.
- Two known people with one name both carry a place or a trade.

**The interface must not show:** a code, type, name of a relation or trait word (except on `the-back`, codes only); load, nerve or patience as a number; a figure for loyalty or trust; how near somebody lets you; a list of ties; before an act, how anyone will take it, a chance that they agree, or that a date will be missed, a promise broken or a limit heard as distrust; anybody's plan; which matter counts most; who suits a post; that somebody lied; that something is being held back, except when you asked and got no answer; the length of the reign; a score; a figure without its source. The kernel keeps these out of the View, and Screens must not rebuild them, for example by counting nods.

## 16. What Screens reads and writes

The calls are written out in `packages/contracts/uses/screens.ts`.

- **One price per `Form`.** People who cost the same stand in one form, and `arrives` gives each their own date. Where a verb has two prices, `can` holds two forms.
- **`Kernel.run`** hands over one View a day. The worker posts it, waits for one `setTimeout(0)`, and sends in whether *Stop* was pressed.

## 17. Order of building, cheapest proof first

Strangers here are helpers that Proving starts, each used once.

1. **Plain view of a canned View.** *Proof:* a stranger clicks through a canned first night on text alone and says what uses up time.
2. **The builder from ten canned forms:** order, offer, promise, see, go, appoint, seat, show, wait, a captain's sentence. *Proof:* the right `Act` for each, by keyboard.
3. **Hall against close,** in grey shapes. *Proof:* a stranger shown both without words says which is private.
4. Regions at both sizes, needle, settled, report file.
5. The kernel behind it in the worker: saves, run, stop, woken, riders, the quiet week.
6. *Why?*, ledger, notebook, guess, corner, undertakings, a call from above.
7. Muster, eve, field, after, midwinter, tent, then the end.

`?canned=<name>` opens a canned View from `packages/contracts/canned/<name>.ts` in development builds. The twelve: `night-door, night-map, cellar-hall, cellar-close, dawn, woken, supper, late-winter-no-grain, muster, battle-breath-four, wave, they-come`. The first six come from the worked night.

**Not to be built either:** a phone layout, changeable keys, a second save, a map of past years, typed orders, a judgement on the year, a sandglass, a gallery of old reigns.

## 18. Accepted when

1. The first-night test of PLAN.md 2.12 passes with five different deals. After the first year six of ten can say why one town obeys them.
2. The first year can be played by keyboard alone, and in the plain view alone.
3. At 1280 x 640 and the largest text, no control is covered or cut in any canned view.
4. Every `Form` met in 60 monkey campaigns is drawn and gives an `Act` the kernel accepts.
5. Unless somebody interrupted, the time, stocks, riders and hearers shown before an act match what the rules did.
6. Every *Why?* opens a line or a name.
7. Before the end, 200 random pages hold no code pattern, trait word or raw line key, and `words.ts` holds no barred word of section 15.
8. No two controls on a page share a name.
9. A click during sewing acts on what is visible, and the page settles within 6 s of any act outside `run`.
10. Closing at 50 random moments and returning gives the same View hash and draft.
11. With storage off, a year can be played, kept as text and opened again, also inside a frame without downloads or dialogs.
12. A report from any state replays to the same View hash.
13. An error thrown on purpose in any package leaves the game playable, and with reduced motion nothing moves outside `run`.
14. The budgets hold on saves from years 3, 8 and 15.
15. From prepared saves, by clicks alone, a tester reaches every base and leaf of section 3, begins an undertaking, runs out of riders, spends a quiet week, answers a call from above, opens an old copy and receives every visitor at the end.
