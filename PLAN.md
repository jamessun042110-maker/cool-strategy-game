# What Holds: the plan

*Working title: it means the ties that hold a realm together, and the stitches that hold the cloth it is drawn on. Written 26 December 2026. This file is the whole plan. Six companion files in [`docs/plan/`](docs/plan/) hold the numbers and tables that single teams need, and [`packages/contracts`](packages/contracts/src/index.ts) holds the agreed types. Where they differ from this file on what the player experiences, this file wins. On a number or a type, the companion file or the contract wins.*

**Contents:** [1 In short](#1-the-plan-in-short) · [2 The game](#2-the-game) · [3 The code](#3-how-the-code-is-put-together) · [4 The teams](#4-the-teams) · [5 Order of work](#5-order-of-work) · [6 House rules](#6-house-rules-for-every-team) · [7 Coming together](#7-how-it-becomes-one-game) · [8 Robots and balance](#8-robots-and-balance) · [9 Ten strangers](#9-ten-strangers-and-the-repair) · [10 Risks and cuts](#10-what-could-sink-it-and-what-goes-first) · [11 Companion files](#11-companion-files)

---

# 1. The plan in short

## The game

**What a player would tell a friend:** I told a man to hold a river and did not say why. By harvest nine towns had left me, and I could name the person behind every one of them.

You start as the warden of a small river town in an invented country, about two thousand years ago. The old warden is dead or gone, you were chosen because nobody could agree on anybody else, and somebody is hammering on your door. From there you take more towns, by war, marriage, bargain or fear. Eight to ten other rulers want the same land. If you are very good, everything on the map can be yours before you die.

**The world moves only when you do.** You can think for an hour with a rider waiting in the yard, and it costs nothing. But seeing someone, going somewhere, or sitting down to explain an order properly takes part of a day, and three other people wanted that part of the day. The pressure is meant to come from there, and never from a ticking clock.

**You conquer through other people.** You have one body. You can lead one army or sit in one hall, and somebody else does the rest in their own way. You give an order as one sentence, and they fill in whatever you left out. The bold captain crosses the river you told him to hold. The careful one holds it while the enemy's camp lies open. In a battle you see a third of the field and can do one thing at a time. So it matters most to know who you are sending.

**A town stays yours for a reason.** Your soldiers are near, it needs your grain or protection, its lord swore to you or married into your house, its judges owe you their posts, or its people believe in you. When the reason ends, the town looks for another ruler. If twelve towns follow you only because you keep winning, one lost battle can cost you most of them. You can bring down a stronger king in the same way.

**The other rulers are people too.** They play by your rules, with news as late and as wrong as yours, and with a council they must win over. They plan against you, marry, form leagues and remember what you did. The same struggle goes on inside your own hall, over posts, over land and over who comes after you.

**What a Civilization player will miss:** turns, a technology tree, build queues, unit types and a number for loyalty. They are left out on purpose, because a routine can be built from them. The land, the people and what they want are new in every campaign.

**When you die, the map goes on.** The same world runs for thirty years without you, and you watch which parts hold. We expect one life to take about twenty hours if you let the quiet weeks run, and thirty-five if you fill half of them with visits. Stage 2 measures it, and if a life turns out longer than that, we shorten the reign.

## What was asked for

| Asked for | What the plan does |
|---|---|
| **To decide as a leader, and not as a player who repeats a routine** (the first request) | The same order works with one person and fails with the next, so you have to know your people, and knowing them has to be what wins. We check that. Robots with fixed habits play thousands of campaigns, and a robot that pays attention to its people must beat the best of them in at least 65 worlds of 100, measured by how much still holds thirty years after the reign. If it does not, we change the rules (8) |
| **Easy to start, no complex tutorial** | Six plain rules. The first night teaches five of them by letting them happen. The remaining one, why a town obeys you, comes when a neighbouring town first asks for something or changes sides (2.12) |
| **Thrilling, high pressure, with time to think** | Thinking is free and acting costs time. Every few months several things fall due in the same few days, and you cannot be at all of them (2.2, 2.6) |
| **No predetermined decision tree** | Nobody writes what happens next. Writers only describe what kinds of things people want and how they talk, and events come out of who is there. We check it by running the same world twice with one act changed. In at least seven cases of ten the player should notice a difference within three months (2.10, 8) |
| **Randomness** (the sentence broke off in the request, so we had to complete it) | Chance comes from people and events, and never from a roll at the moment you decide. It lies in who was born with what character, in weather and fire, in illness, and in two people's plans meeting on the same bridge. You could have found out most of it beforehand (2.10) |
| **SHS inside every character** | SHS is the School of Humanitarian Socionics, a theory of personality (2.4 says how to read its codes). Each of about 300 people has a complete code such as SEE-CNHD, dealt in the usual proportions, so nearly half belong to two of the sixteen types, LSI and EIE. The four communicative distances are four places in the game. In public you mostly meet the first subtype. When somebody lets you closer, you meet the second. In correspondence, and over the years, you meet the type. On the road you meet the state of the moment. Relations between types decide who works well beside whom, who wears whom out, and who ends up in conflict (2.4) |
| **People, relationships, staffing and hiring** | Finding, placing, seating, marrying, promoting and losing people is the main skill. A candidate you have met only in public has shown you a quarter of who they are |
| **A conqueror around BC to AD, not a copy of anyone** | An invented region of about 48 places with invented peoples and customs, new in every campaign. Knowing history does not tell you what will happen |
| **Small towns can grow** | You win other towns, and the town you sit in grows with your realm. What you could walk across in the first year can be a city by the fifteenth (2.3) |
| **Knowledge from later times** | It goes into how people behave and never into objects. Orders that give the purpose and leave room, staff who hide bad news, leagues, and deputies who outgrow their master come from the study of 36 leaders, most of them far later than the game |
| **Commercially viable, and really loved by a few** | Every picture, line and note is ours or openly licensed. The game is one folder that needs no server, so a finished copy could be sold in a store and costs nothing to run. Not done yet: checking that the name is free, a store page and a price. Our test for love is modest: the next day, most testers can name four people from the game and retell one event (9) |

**Nothing that was asked for has been refused, but two points had to be interpreted:** what randomness beyond dice means, and "small towns can grow", which the plan reads in both ways, as winning towns and as your own town becoming a city. The earlier research had suggested one town and no map. The owner decided otherwise, and the plan follows the owner.

## Choices the owner may want to change

Each can be changed later at a cost. None has to be answered now.

1. **No code is visible while you play.** You work people out from what they say and do and from what others tell you, and you can keep notes on each of them. At the end of a reign every code is shown.
2. **There is no score and no victory screen.** You can take the whole map, and the people around you will say what they think of it. At the end you see what became of what you wanted, and who would follow you again.
3. **There is one running save.** You live with what you decided. You can open an old copy, and the cloth shows the seam.
4. **Your reign ends by itself** after 12 to 24 years, or earlier if you are killed in the field, and you are not told when.
5. **Your own character has no code.** The people around you form a picture of you from what you do, and react to that. At the end the game says which code you came closest to. Choosing one beforehand would mean playing a class instead of yourself.
6. **The code never decides skill, honesty or courage.** It decides what someone notices, what feeds them, what wears them out, and how they go wrong. A bad treasurer can have any type.
7. **Your doorkeeper decides what to wake you for.** You can let days or weeks pass in one go. While they pass, your doorkeeper decides which visitor or letter is worth stopping for, and decides according to their own character. So you can miss something because of whom you put at the door. This is the boldest rule in the game and may annoy people. The testers will tell us, and a milder version is ready (2.6).
8. **The game is drawn as one piece of embroidery,** with your people standing around it (2.13). It gives all the workers one style to draw in, and we know of no strategy game that looks like it.
9. **No language model runs in the game.** Rules decide what people do, and the lines are written beforehand. Generated voices can be added later as an extra. The game has to be good without them.
10. **Cruelty is possible and never rewarded with a bonus.** Nobody in this world is owned, bought or sold, and no people or nation has a type.

## How it gets built

Nineteen teams of AI workers, some with two or more. **Thirteen can start straight away.** Six more start as soon as the first small version runs, and writers and a balance worker join after that. Every team owns its own folders, so nobody edits somebody else's files. A small playable game exists from the first days and never stops being playable, and each team replaces a simple part of it with a real one (sections 4 to 7).

Robots play thousands of campaigns to look for a recipe that always wins. If they find one, the design has failed there and we change it (section 8). Then ten AI testers that know nothing about the design play through the screen, their findings are repaired, and new strangers check the repairs (section 9).

**What the owner sees, and when.** During the second stage comes the Lab, a private page where you type a code such as SEE-CNHD and watch that person meet twelve situations in public, at supper, by letter and on the road. The owner knows SHS better than the teams do and can say where a person rings false. The whole game comes after the testers and the repairs, as a private page that opens in a browser. Nothing is installed on anybody's computer. There are no dates, because each stage ends when its tests pass.

**What the plan cannot promise.** AI testers find faults and confusion. They cannot tell us whether the game is fun. The owner will be the first person who can.

---

# 2. The game

*This section is the design. Every team reads it. It is written so that two teams reading it build the same game.*

## 2.1 Six rules the player learns

1. **The world moves when you do.** Thinking, reading and drafting are free for ever.
2. **You are one body, in one place.**
3. **Whoever you send fills in what you left out.**
4. **The map shows what you have been told,** by whom, and how long ago.
5. **A place is yours because of a person or a need.** When that is gone, the place can go too.
6. **What you do not go to still happens,** and whoever waited for you remembers.

Everything else in this section is machinery behind those six sentences. The player meets the machinery through people and pictures, never as a table of numbers. A rule that cannot be learned by watching something happen is cut or hidden.

## 2.2 Time

There is one clock, counted in minutes of the world. It never follows real seconds.

| Gear | One step is | It applies when | Roughly |
|---|---|---|---|
| **Breath** | one thing said in a talk, or half an hour of battle | somebody stands before you, or you are in the field | 40 seconds of play |
| **Watch** | a quarter of the waking day | things are dense | 50 seconds |
| **Run** | until something you name, or until somebody interrupts | nobody has just come, and no two dates that others have set crowd the next three days | a month in 5 seconds |

The player never picks a gear. The clock drops into watches on the first day, when two dates that others have set fall within the next three days, when an enemy is in sight, when someone arrives, when you march, or when a place has just left you. A single known date lets time run until the last morning from which you can still be there in time.

- **Free:** thinking, reading what you have been given, turning the map, searching what was said and promised, drafting an order.
- **Costs time:** seeing someone, going to look, travelling, explaining, leaving a watch open for whoever may come.
- **Going to somebody costs the watch.** The talk itself runs in breaths, and when it ends the rest of the watch is gone.
- **One evening a week is your own,** in quiet times and in crowded ones. An evening is a supper, a visit or a lesson. It belongs to one person, and only an evening brings anybody nearer to you. Everybody else at the table is company. In quiet weeks the daily work of your post fills the other days, and a visit uses up the week. So a calm year holds about fifty chosen evenings, and the fifteen or so people who want one every two months could fill ninety. Going where you are needed and keeping a promise somebody asked you for cost a watch and never the week, but a visit that was all you promised is still a visit.
- **Clarity costs time.** A one-line order to somebody in the room is free. A proper briefing (what it is for, one thing they must not do, one thing to do if matters change) takes a watch with them.
- **Someone standing before you will not wait for ever.** They have patience for two to five breaths, and it shows in how they stand. If three stand before you, every breath costs each of them one, whoever you speak to. Turning to ask your clerk costs them two, and it is seen.
- **A letter needs a rider,** and you have four. One rider carries any number of letters to one place and is away for the way there and back. An order is recalled only by a faster horse: an army covers one marching day in a day, a rider three, a cart half.
- **Four watches and a night.** Work until dawn and you lose the next morning. Work two nights running and you fall asleep, and your doorkeeper decides what happens meanwhile.

Under the map runs a **strip** of the days ahead with known dates pegged to it, and every peg names whoever told you. Some people are bad with time, and you will learn who.

A year takes a little over an hour to play if you let the quiet weeks run, and every evening you fill adds about two minutes. That is reckoned and not measured, and Tempo measures it in stage 2. A reign lasts 12 to 24 years unless you are killed in the field, and you are not told how long. So a life is fifteen to twenty-five hours, or about thirty-five if you fill half of your evenings. Midwinter is a natural place to stop. There is one running save.

*Detail: [time-and-trouble.md](docs/plan/time-and-trouble.md).*

## 2.3 The land and what holds it

**The region** is about fourteen days' walk across: 48 places (towns, forts, shrines, harbours, camps) joined by about 95 roads, rivers, tracks, coasts and passes whose lengths change with the season. At the start it holds eight to ten powers, two of them large, and two peoples who move with their herds or boats.

**Every place has two people who matter.** The *holder* runs it. The *voice* is the one others would follow if it turned, and may be a miller, a sister or a priest. The holder is easy to meet. The voice has to be found out.

**Five kinds of tie hold a place to a ruler.** Each has a person who carries it and an event that breaks it.

| Tie | True when | What breaks it |
|---|---|---|
| **Force** | soldiers who would act for you are within a few days | they march away, lose, or stop obeying their captain |
| **Need** | something they live on stops without you: safety, the way to market, bread, pay, spoils | the need ends, or somebody else meets it |
| **Word** | an oath, marriage, fostering or kept promise between two living people, about something that matters to them | either dies or breaks it |
| **Office** | local people have a paid post that you handed them in person: judge, officer, priest | the pay stops, a purge, posts given to strangers. Takes years to grow |
| **Name** | they feel part of something you stand for: a people, a god, a cause, a run of victories | a defeat, the enemy vanishes, somebody carries the name better |

Every tie costs something that runs out: soldiers, grain, silver, evenings, grown people in your house who are willing to marry. A free letter to everybody ties nobody.

Ties are worked out from facts whenever somebody has to decide. No loyalty number is stored. Holder and voice each weigh their ties against their *burdens* (what you take beyond custom, injuries never repaired, an old lord still alive), **and their SHS code decides which tie weighs most with them.** When neither of the two still holds, the place leaves, if there is a door: another power that would take it, or enough neighbours to stand together. You become a door when you have taken in a town that left its ruler, or when word goes round that you would. With no door, a place stays and hides the grain. When only one of the two wavers, the place is split, and that is an opening for whoever hears of it.

**The wave.** When a tie breaks, everyone who hangs on the same carrier decides again as the news reaches them, and each looks at the two or three places they watch. A collapse is a front moving along roads, and it can be outridden: be standing in the market of the town the others watch before the news arrives. The same thing works for you. Beat a king who stood on his Name, and nine gates may open in eleven days.

**The muster.** You do not own an army. You keep a paid guard and *call* the rest, saying what for and for how long. Once a year, or in danger, you stand on a field and see who came. It is the only cheap, true measurement of your realm. You can see, for example, that the men of Sallow Weir have not come.

**The map shows evidence.** A place is sewn tight in your colour if it did something for you this year, loosely if somebody only says it is yours, and it fades as your news of it ages.

**Three stocks:** grain, silver and hands. Soldiers are farmers, so a hand under arms is missing at harvest and everybody knows the date your army goes home. In the first spring the larders are low, so the first decisions about grain are felt before the first cut. If a place goes short, some of the families who go short leave, and in the second month people starve. Works such as a granary, a bridge or a wall take months or years and a person in charge. There is no technology tree, no build queue and no list of unit types.

**Your town grows with your realm.** Young families from the places that answer to you move to where the ruler sits. The town you could walk across in the first year is a city by the fifteenth, if seven or more places answer to you and you kept it fed.

**You can hold only as many places as you have people to leave there.** Every place costs visits, silver and somebody who answers for it. Past about seven you will rarely be there when it matters. Then you need deputies, and the ties attach to *them*.

*Detail: [land-and-rivals.md](docs/plan/land-and-rivals.md).*

## 2.4 People

About 300 people live in a campaign. Ten to twelve are close to you, and about 40 you will know by name. Each is **a code and a life**.

- **The life answers "about what":** job, skill, want, fear, a line they will not cross, whom they love, what they wrongly believe, what else they could do, what happened between you.
- **The code answers "how":** what they notice, how an act lands, what feeds them, what wears them out, what they do unasked, how they argue, go silent, lie, command, stop and leave.

**How to read a code.** SHS is the School of Humanitarian Socionics, founded by Viktor Gulenko. It is a theory of personality and not established science. The game uses it because it gives people who are all of a piece and whose behaviour can be understood afterwards. It sorts what people notice and do into eight *functions*: force, comfort, open feeling, bonds between people, openings, timing, work and gain, rule and measure. The three letters before the dash are one of sixteen *types*, such as SEE or LSI. The type says which functions are strong in somebody and which are a sore spot. The four letters after the dash are the *subtypes*, in the order in which they show: **D**, dominant, pushes towards a goal. **C**, creative, starts new things. **N**, normalising, orders and finishes. **H**, harmonising, keeps the peace and feels early what is coming. A last letter, if there is one, is the *accentuation*, one function that is always overdone.

Codes are dealt in the ordinary distribution of types and subtypes for where somebody works. About one person in eight has an accentuation.

**One procedure runs everybody who is near enough to matter,** about 160 people at a time, rival kings included: those close to you in full, and everyone who holds a place, speaks for one, leads men or sits on a council whenever they have to decide. The others come to life when they come near you.

Every act is written down once. The program decides who knows of it. Each person who hears reads it through their code and their life: a kindness, a price, a debt, an insult, a warning, a sign of what you are. The reading changes what they hold about you: a sentence in their own words, debts, injuries, what they have seen done to others. With some people an injury passes in time, and with others it stays until you make it good. When you want something from them, their reasons for and against are added up, and the code decides which reasons count double. Every answer carries its strongest reason, and somebody can always say it aloud. **There is no trust bar anywhere.** The same kindness done again within a season adds nothing, so nobody can be kept happy by routine.

**How near you are to someone decides which layer you meet.** The four levels of communicative space in SHS are four places in the game: the hall is the social level, the table the psychological, the letter the intellectual, the road the physical. This is how the whole code becomes playable.

| Layer of a code such as SEE-CNHD-T | Where the player runs into it |
|---|---|
| **First letter (C)** | In the **hall**, before others. It is the first impression, and what everyone says about them |
| **Second letter (N)** | At your **table**, or alone with you. Behind a closed door a stranger begins with the first letter. After a breath or a straight answer they move closer or turn away, and you see it happen. With somebody you are near to, through two earlier evenings, a hardship shared or a season under one roof, it is there at once. Different from before, and nobody was lying. (When all seven stand round the map, that is a council, and in council everybody shows the first letter) |
| **Third letter (H)** | It breaks out now and then as an ambition, and falls behind again |
| **Fourth letter (D)** | What they leave undone. A predictable gap in any post you give them |
| **Type (SEE)** | In **letters**, and over years: what they keep doing again, whatever post they hold |
| **Accentuation (-T)** | The one thing they always overdo, wherever you meet them |
| **State and load** | On the **road**, in camp, at a sickbed. Too much load and the letters fall away, leaving the bare type, who is not the person you hired |
| **Relations between types** | Who grows beside whom, who drains whom, who starts fires together. First impressions mislead: two who hit it off may drift apart, and two who ignored each other may turn out to be the best pair after one hard week. Some relations run one way only |

**Load** comes from posts that do not suit someone, from bad company and from hard acts, and it adds up over months. At first they flare, and are often brilliant for a few weeks. That is your warning. Then the manners go. Then they stop, at the one kind of pressure they could never bear. So the ablest person in every post, forever, is a losing plan.

**Hiring** shows a different part of a person each time: an audience, a letter, a supper, a week on the road, or someone who served with them. References contradict each other and are both true. The good question is "Where did you know him?"

**Seating.** Seven people sit at your table, and neighbours affect each other. Moving somebody down two places is the simplest way to play with relations between types, and no one needs it explained, because everyone has planned a dinner.

**A private life.** You can marry for a tie or for love, raise or foster children, keep a friend who wants nothing from you, teach somebody your work. These people have codes too. A child shows the first letter early and the type only from about thirteen. Evenings with them cost the same as everything else.

**Bad news stops for reasons.** Whoever holds an unwelcome fact is on one of four steps: comes unasked, tells if asked alone and face to face, dodges, denies. How you treated whoever brought you the last one moves everybody a step, but never to the top one. There are six kinds of silence and each opens differently, so "be nice to messengers" is not a rule that solves it.

**The player reads people without codes or bars,** through what people say, how they stand, what others say about them, a notebook of four blank lines per person (*what wakes them, what feeds them, what wears them out, what they cannot bear to be told*), and, before a serious act, a sealed guess about how someone will take it. Afterwards the guess lies beside what happened and why. It earns no points.

**The leader has a picture, not a code.** What people have seen you do, in public and up close, adds up to a picture in the same eight functions, and each person's relation to you comes from it. Acting against your own picture lands harder.

*Detail: [people.md](docs/plan/people.md). The theory comes from the SHS study, which is kept outside this repository.*

## 2.5 What you do

Everything is a sentence spoken to somebody. The player builds it from parts by clicking. It is whole from the first part on, and whatever the player has not said stands below it as *left to Kolmet*:

> *Kolmet*, **hold** the mill road. **Do not** cross the river. **If** my standard moves left, stay where you are, I am coming back. **Tell me** when it changes.

One "do not", one "if", never two. A limit someone did not need is heard as distrust. A gap is filled by who they are. How long it takes and whether it works depends on what you asked, on their skill and on who stands in the way, and it comes back as a fact with a reason.

The verbs: go, wait, see, ask, tell, show a plan to the table, order, offer, promise, swear, threaten, refuse, appoint, dismiss, seat, judge, share out, name (say what an omen means, what a deed was for), call the muster, yield. War, taxes, building, marriage and treaties are all made of these. There is no menu of policies. You may say things that are not true. News from somebody who gains by it is believed only when a second voice says the same, and if it proves false, you have broken your word.

**Showing a plan to the table** is an act: it takes a breath, the seven react with their faces, and from then on they know. People who are afraid of you nod. Seven nods can therefore mean that seven people are keeping something back, and the game does not point this out.

**You start things too.** An *undertaking* is something you want that nobody asked for: a bridge, a peace, a town that is not yours yet. You say it before somebody and name who is in charge. From then on it is an affair like any other, with you as its owner. It moves at most one step a season, and only while somebody carries it and somebody gives for it. Whoever it hurts may start an affair of their own because of it. You can have three at once.

## 2.6 Trouble

**Affairs.** Every person of weight, friend or rival, is trying to bring something about: a wish, the next thing they would try, what it needs, and the earliest it could happen. Writers write about 40 *kinds* of affair. Nobody writes which ones meet, or how they end. They collide because people wait until you are busy, because harvest, tolls, marriages and wars share the same few months, and because your own plans hang dates on the wall. A campaign begins in the middle: about 45 affairs are already under way when the old warden dies.

**The knot** is a dense stretch of two to four days. Four to seven things need you, your own plans come on top, a day has four watches, and two of the things cannot be done later. A good knot threatens a place, a person and a promise, and you can save two. Nobody can say how many sacks a broken promise is worth, so there is no sum to solve.

One small piece of code may shift a step by up to ten days to shape the rhythm. It may never invent a step, or move anything already on your strip.

**What you left alone** is kept as carefully as what you did: who waited, how long, and whether you told them why. A word with a reason softens it. Silence twice in a year is an injury. A demand from somebody who only asks stays open for one to six days, by letter for longer. A deed that somebody has begun is over a few hours after you could have been there.

**The door.** When time runs, your doorkeeper decides for each arrival whether to stop the clock. Five things settle it: how much it seems to matter to *them*, their code, up to three standing words from you, how you behaved the last two times they woke you, and whether the last doorkeeper lost the post for holding something back. The door is never empty: if you name nobody, whoever has been longest under your roof keeps it. Four protections keep it fair:

1. An enemy or a fire in sight, a death in your household, a move against your office and the signs of a siege you are part of always stop the clock.
2. Anything held back reaches you within thirty days, with the name of whoever decided and one true reason.
3. A held matter leaves two signs you could have noticed, and both stay readable for thirty days.
4. You can change the standing words, keep an open watch, or change the doorkeeper.

*Fallback, a single switch:* the clock always stops, and the doorkeeper only decides the order. We use it if more than three of ten testers say that the game cheated them. If they say that the doorkeeper let them down, the rule works.

## 2.7 War

Most men stop fighting because they think the men beside them are about to run. So battle runs on the same machinery as everything else: who sees what, what they make of it, and whether they believe the rest will hold.

- **Before the war** you say aloud what it is for. That decides who answers the call, who else takes fright, and where you can stop without looking beaten.
- **You can be called too.** If you stand under a greater power, it calls on your men, and refusing has consequences you can foresee.
- **The eve** is four watches: walk the ground, sit with a captain, question a prisoner, be seen sleeping.
- **The plan** is three places and a reserve, a named captain in each, one sentence each. At the evening council every captain gets an aim and one clause for nothing. A second clause or a reason takes a watch with that captain. A first small battle has one place and a reserve, and the council opens with last year's plan already filled in.
- **The day** is usually five to ten breaths. You see a third of the field, you hear one rider, whose news is a breath old, and you do *one* thing: stand, ride, send, send in the reserve, call out, break off. Then everybody moves at once. When a captain's place is close to breaking, they stop following your sentence and become themselves.
- **Your standard is read.** Leave the middle without having told them why, and the middle thinks you are running.
- **The hour after** is three breaths and six places to be: the pursuit, the baggage, the enemy who will yield only to you, your wounded, the open gate, the captain claiming the credit. What you allow at the gate, down to burning the town, is what the next four towns will have heard.

No one dies by a dice roll at the moment you choose, you included. If your place breaks, you may run or stay. If you stay you may be killed, or taken, and then the game goes on from a guarded tent. Most wars should end without a battle, and most sieges end when somebody inside opens something for a reason you could have learned.

*Detail: [war.md](docs/plan/war.md).*

## 2.8 Rivals

Every ruler plays by your rules: one body, ties, calls, deputies, news that arrives late and wrong. They can do nothing you cannot. A few times a year each looks at what they *believe* about the map and asks how to get the particular thing they want, which comes from their own life. They work out which tie of which neighbour they could cut, replace or wait out, and play the best few plans through in their head. Then they have to win over the people who must carry the plan out. So the second-best plan often wins. Then they commit, and that leaves signs: envoys on roads, horses bought, a daughter called home.

Their code gives them a style, a handle and a weak spot, and their council covers the weak spot, so the loss of one adviser can matter more than a battle. Leagues need somebody who wants one, a stated aim, a commander and an end date, and you can see them forming and split them. A beaten rival stays in the world with memories, skills and children. When a ruler dies, every tie of Word they carried snaps, and three armies may come to the funeral.

Harder difficulty means better councils and faster news for them. It never means free soldiers. The choice is offered when a second reign begins, not before the first.

## 2.9 Many ways to rise

None of these is named in the game. Players fall into one by solving what is in front of them: beating a neighbour in the field and taking what he held, protecting raided towns, holding the crossing everyone uses, feeding a war band on spoils, judging between quarrelling towns, rising inside a great power, uniting a divided people, settling empty land, or living between two giants. **Each one ends by succeeding.** The victories stop, and so does the fear. The raids stop, and so does the reason to pay you. The high skill is changing what your realm stands on before the old reason runs out.

## 2.10 Chance, and no tree

**Nothing is rolled at the moment you choose.** By then whatever decides the matter is already true somewhere, and most of it you could have found out. Chance enters earlier, in four places:

1. **The deal:** people, codes, wants, secrets, customs and the shape of the land, new every campaign.
2. **The sky:** rain, frost and flood, fixed a season ahead, with signs, the same for everyone. A fire in the thatch belongs here too.
3. **The body:** illness, births, a fall from a horse.
4. **The road:** two plans meeting. Your envoy and the king's hunting party were on the same bridge because each had a reason to be. Nobody could have predicted it, and everybody can explain it.

Every result can be traced back to named causes, or to the sky and the body. Going back to an old copy buys the same rain, and the cloth shows the seam.

**Three guards against the decision tree.** Writers have no field for a consequence, so a branch cannot be written. Every act by anybody goes through the same verbs, so the player can do things no writer thought of. And a nightly test runs the same world twice with one act changed: in most pairs, something the player could see must differ within three months, and nobody may have planned how.

## 2.11 How the job changes, and how it ends

| Years | You are | Scarce | Who can ruin you |
|---|---|---|---|
| 1 to 4 | warden of a town you can walk across | your own attention | whoever appointed you, your council |
| 3 to 9 | protector of a few places | captains, grain | one defeat, two neighbours talking |
| 7 to 15 | a power, with news three to nine days old | people you can send | your deputies, a second front |
| 12 on | a realm | the truth, an heir | your generals, your own success |

No stage is announced. When you are plainly strongest, holders who see no other door come to terms by themselves, so there is no mopping up. Losing your seat is not the end either. Forty people at a stranger's gate is a strong second beginning.

Unless a field kills you first, you die or step down some time between year 12 and year 24. Then:

1. The cloth is rolled out, and you are asked for the last caption.
2. **They come.** Six to nine people, some of whom you had forgotten, each deciding from what they really hold for or against you. One sews a stitch. One cuts a town out of the cloth. One stands for a while and leaves.
3. **Thirty years run without you,** in the same simulation, on the map. Word goes first. Force goes to whoever commands it. Need and Office mostly stand.
4. The cloth can be turned over. Everything is there: who lied, who covered for you, who tried twice to tell you, what code each of them had.

There is no score. There are two questions, never added together: what became of what you said you came for, and who would come with you again.

## 2.12 The first fifteen minutes

There is no tutorial. **One page comes before the first decision:** what town this is and how many people live in it, who decides what, what happened tonight and how you came to be warden, who is stronger than you, what you have, and what you can do. It stays within reach for the whole game as *Your town* ([screens.md](docs/plan/screens.md), section 5). Every later page says in plain words what is going on and what you can do ([PLAIN.md](docs/PLAIN.md)).

You are woken at ten in the night, and there are two watches until dawn. You have just been chosen, and in most worlds a great power upriver has yet to confirm it. Three things need you, and at least one of them comes from outside and could cost you the town or win you another. One will come to you at dawn, whatever you do. The other two are over by two in the morning, so you can be at one of them. Somebody with a lamp tells you what she knows, and the map is drawn only as far as she has described it. Beside each thing you can go, send someone, or leave it to whoever is nearest, whose name is shown. You meet one person among people and then alone, and they are plainly different. What you sent somebody to do comes back done their way. The second watch is for preparing: learn something about who is coming, ask a family for people at your back, or sleep. At dawn there is a confrontation in breaths, and who stands behind you is what the night produced, and it counts. In the afternoon somebody you left waiting walks in and asks for nothing. Then you let time run for the first time, and are woken late for a letter that came days ago.

The three demands are dealt from fifteen, with new people each time, and none that stood in the last reign. How the old warden went and who chose you are dealt too.

**Test:** of ten newcomers, eight can say afterwards what uses up time and what happens to things they do not go to, and six can say who decides when they are interrupted. After the first year, six can say why one town obeys them.

**What enters when.** Nothing appears before something in the world needs it.

| Entered by | What is new |
|---|---|
| The first night | go, send, leave; the strip; one person in two places; the sentence with gaps |
| The first weeks | the door, letting time run, three people wanting one post |
| The first season | grain, silver, hands; seating; a neighbour's request; a first supper; the first undertaking; a nearby town changes its ruler, and somebody who was there says why |
| The first year | a promise that hurts; the muster; the first battle or the first refusal to fight |
| Years 2 to 4 | a second place and somebody to hold it; a rival with a council; load showing |
| Later | waves, leagues, deputies, heirs, the realm that knows you only by reputation |

## 2.13 What it looks, sounds and reads like

**The whole game is one embroidered cloth, and your people stand round it.** You look across a dark table. On the far side sit up to seven people, head and shoulders, close enough to see where they look. Between you lies the map, sewn on dyed cloth. Below it runs the *hem*, where every deed people talk about becomes a small sewn picture on its own scrap of cloth, with a flat caption: NOBODY ASKED TESKE. At the right is the door, with the shapes of whoever is waiting. A lamp shows how much of the day is left.

- **Tight stitches mean somebody reliable saw it. Loose stitches mean somebody says so.** When a town leaves you, the thread is pulled out along the road, and the holes stay.
- **The back of the cloth is the truth:** from the first midwinter after a deed you can lift a corner of its picture and see why it happened, as far as it has come out. What somebody still hides is simply missing. At the end nothing is.
- **One program, the stitcher, draws everything** from plain outlines. So the work of many workers looks as if one person had sewn it.
- **The models are textiles of the right age:** the felt hangings from Pazyryk, the embroidered mantles of Paracas, the woven portraits found along the Tarim desert. **Everybody will think of the Bayeux embroidery, so these are banned:** a caption that begins with HERE, filling tied down with cross threads, pictures joined in one strip, animals in a margin.
- **Faces are drawn at random and mean nothing.** Posture and gaze mean something.
- **You will be called something,** and you cannot choose it. By-names come from the deed most retold, separately for each people. In one valley you are the Lawgiver, in the next you are Shut the Gate.
- **The hem is sewn by an old woman with opinions,** and its margin by a child who is nine when you begin and sews the kitchen's gossip as spoons, boots and bent nails. Later the child takes over.
- **Voice:** everybody is understood at the first reading. People say what has happened, what they want and why, in common words, and they differ in what counts for them. Sometimes they are funny, never when somebody is about to lose something. The game's own voice says who somebody is, what is at stake and what happens if you do nothing. It gives no advice and no adjective of character. *The rule for every word: [PLAIN.md](docs/PLAIN.md).*
- **Music:** one piece in seven parts, one part for each place at your table. When you send someone away, their part stops.

The owner has chosen this look. Strangers are asked in the first stage whether they can read it, and what it reminds them of. *Detail: [look-sound-words.md](docs/plan/look-sound-words.md) and [screens.md](docs/plan/screens.md).*

## 2.14 The world, and lines we do not cross

Each campaign deals four peoples out of six written ones and ten customs out of forty, in combinations no history contains: an oath over running water binds and writing does not, a town that opens its gate keeps its wall, nobody marches before the first cut of hay. You learn a custom by being told, or by breaking it. Places have plain names that somebody once had a reason for (Two Ovens, Oath Stone, Widow's Ford). Beliefs are written with respect, and an omen changes nothing except what people do about it. [things.md](docs/taste/things.md) lists what exists in this world and what does not.

**The stakes are real.** Towns can be burned, sieges starve people, and some of the dead have names. No screen offers deaths for a gain. Those who pay for a decision have names before it is taken and can do something afterwards. No bonus is named after a killer. Nobody is owned, bought, sold or made to work as a prisoner, and no line hints at it. Captives are ransomed, released or, if they agree, settled. No people, sex, class or family has a type. No real person appears. No child is in a romantic or sexual situation, marriages of minors do not exist in this world, and nothing sexual is shown.

## 2.15 What it must not slide into

| Easily mistaken for | We share | On our screen this must be different |
|---|---|---|
| King of Dragon Pass | seven people, invented peoples, omens | the seven never advise on a written scene, and there is no list of answers. They carry out your sentence in their own way |
| Crusader Kings | marriages, heirs, vassals who leave | no trait and no opinion number. You can ask the person who left |
| Suzerain | a table and petitioners | no chapter is written, and you start things yourself |
| Total War | a map and battles | you move no unit. You gave each captain one sentence the night before |
| Civilization | your colour spreading on a map | the colour can be wrong, and it leaves when a person does |
| Pentiment | a game drawn as an object of its time | the cloth is evidence, and somebody with opinions sewed it |

---

# 3. How the code is put together

## 3.1 One waist

The game passes through two things. **An act is the only way anything is done, by anybody:** player, officer, rival king, test robot. **A fact is the only way anything is known,** and it names what caused it and who saw it.

```
   screens   robots   rivals' minds            all write ACTS
        \       |       /
         \      |      /
          the KERNEL            small, pure, one owner. Moves the clock, hands out acts, facts and news.
         /   /   |   \   \
     mind court land war affairs rivals chronicle voice    each owns one slice of the state,
                                                           hears every fact, answers with facts and acts
```

Four things follow without extra work. Rivals cannot cheat, because they have the player's verbs and a player's limited view. Robots can play from the first day. A campaign is a seed and a list of acts, so every bug can be replayed exactly. And "why?" always has an answer, because a decision without a reason does not compile.

## 3.2 The stack

TypeScript in strict mode, npm workspaces, Vite, React for text and controls, plain canvas for the cloth, Vitest, Playwright. The compiler checks the content files. **No other runtime library without Harbour's consent.** The game is one static folder and needs no server, no account, no network and no key. The rules run in a web worker in the browser and in plain Node for robots, from the same code.

## 3.3 Who owns which folder

`OWNERS.json` holds this table for the gate. A longer path wins over a shorter one.

| Path | Owner | May import |
|---|---|---|
| `packages/contracts` | Keel (`uses/<team>.ts` belongs to that team) | nothing |
| `packages/kernel` (clock, queue, dice, view, save, replay) | Keel | contracts |
| `packages/stubs` (one simple stand-in for each system) | Keel | contracts |
| `packages/whole` (joins kernel, systems and stubs into one game) | Keel | every package except cloth, faces, sound, robots |
| `packages/mind` (SHS, reading, deciding, filling gaps, relations, load, silence) | Mind | contracts |
| `packages/land` (region, roads, seasons, stocks, works, ties, the wave) | Land | contracts |
| `packages/affairs` (what people are up to, undertakings, knots, the door, the strip) | Tempo | contracts |
| `packages/court` (births, posts, hiring, news, vows, kin, ageing) | Court | contracts |
| `packages/rivals` (beliefs, councils, plans, leagues, succession) | Rivals | contracts |
| `packages/war` (calls, bands, marches, battle, siege, the hour after) | War | contracts |
| `packages/chronicle` (the hem, by-names, the back, the end, the years after) | Chronicle | contracts |
| `packages/voice` (turns facts and people into lines) | Voice | contracts |
| `packages/cloth` (the stitcher, map drawing, motifs) | Cloth | contracts |
| `packages/faces` (portraits, bearing, ageing) | Faces | contracts, cloth |
| `packages/sound` | Sound | contracts |
| `packages/robots`, `apps/league` | Robots | contracts, whole, and robots for the league |
| `apps/game` | Screens (`src/plain`, the plain page: Keel) | contracts, voice, cloth, faces, sound. Its workers alone import whole. Never `State` |
| `apps/lab`, `e2e`, `tools/play` | Proving (Keel writes `e2e/skeleton.spec.ts`) | contracts, whole, faces, cloth, apps/game |
| `accept/rules/**`, `accept/seen/**` (acceptance tests) | Robots, Proving. In stage 1 `accept/rules/land` is Tempo's, `affairs` Land's and `mind` Proving's | contracts, whole and the Lab, and robots for the rules |
| `content/lines/**` | Voice (`world/**`, with the names of the months: World. `captions/**`: Chronicle) | |
| `content/world/**` (peoples, customs, place names, and *loose stones*: rare events set loose by conditions, run by Tempo once a month) | World | |
| `content/affairs/**`, with `first-night/**` | Tempo | |
| `content/posts/**` | Mind | |
| `content/motifs/**`, `content/heads/**` | Cloth (`hem/**`, the compositions: Chronicle), Faces | |
| `tuning/<team>.json` | that team, from stage 3 Balance alone | |
| `tools/**` except `tools/play`, root files, lockfile, `OWNERS.json` | Harbour | |
| `PLAN.md`, `docs/PLAIN.md`, `docs/plan/**`, `docs/GAME.md`, `docs/HOLDER.md`, `docs/VERDICTS.md`, `docs/CUTS.md` | Direction | |
| `docs/taste/**`, with `things.md` and `banned.json` | Taste (`notes/**`: anybody) | |

Tests, experiments and benches inside a rules package may import `stubs` and `whole`. Its `src` may not. Tests of content lie beside it in `content/`, as `*.test.ts`. From outside, the game and the Lab use React and the two typefaces, Vollkorn and Alegreya Sans, and nothing else.

**There are no lists kept by hand.** Index files and registries are where parallel branches collide. An affair, a line, a motif, a custom, a post or a robot is one file in a folder. A script checks every content file and writes one module that Node and the browser both read. No package reads content files itself.

## 3.4 The contracts

Version 1 is written and compiles in strict mode: [`packages/contracts/src/index.ts`](packages/contracts/src/index.ts). Eleven usage files, one for each kind of work, compile against it. Eight choices in it do most of the work.

1. **An `AffairKind` has no field for what happens next.** The format has nowhere to put a branch.
2. **`Because` cannot be empty.** Every decision, reading and filled gap rests on at least one reason that somebody could say aloud, and the reason travels on the fact.
3. **A screen never receives `State`.** It gets a `View`, in which every number about the state of the world is a `Claim` with a name and a date. A screen cannot show something the leader has not been told.
4. **`Charge` is the bridge to SHS.** An army at the gate is force, a written list of who owes what is rule, a daughter called home is a bond cut. Land and War know nothing about types, and Mind knows nothing about grain.
5. **News is an event of its own.** A fact happens once. It reaches each person at a different minute, and only then do they read it, decide, or knock at your door.
6. **`Form` lists what can be done now.** Every system offers its own verbs with their price, or says why not. Screens draw the forms, robots and testers choose from them. Anything a robot can do a player can do, and the other way round.
7. **Dice are keyed, not a stream.** A roll is a hash of the seed and its own key. When one team adds a roll, nobody else's results move.
8. **Integers only,** and no `Math.pow`, `exp`, `sin` or language-dependent sorting in rules, so Node and every browser agree to the last digit.

No package imports another team's package, except as the table says. When Land needs to know how a headman takes a tie, it asks `ask.mind.hold(...)`, and `packages/whole` supplies either the real thing or its stub. In tests the kernel freezes every slice except the one a system owns, so writing into somebody else's slice throws, with the name of the system.

**Changing the contracts.** Each team's file in `packages/contracts/uses/` uses the contract the way the team means to. These files compile in the gate for ever, so a change that hurts a team turns that team's file red. If a team needs an optional field or a new fact kind, it sends Keel the exact line, and Keel lands it the same day. The gate refuses it from anybody else. Meanwhile a team may use `state.ext.<team>`, which expires after two releases. Breaking changes happen only in a **contract pause** between stages: everybody pushes and pauses, and Keel alone changes the contract and every caller in one go.

## 3.5 The walking skeleton, and what everybody can fake

**Already in the repository when the first worker starts:** the workspace with every folder above, the contracts, the usage files, one canned view of the first night, `npm run check`, `test`, `gate`, `land` and `dev`, `OWNERS.json`, `docs/taste/things.md` and `banned.json`. Rules packages export `make` as null until the real one exists.

**Keel lands in this order,** each step a pull request of its own:

1. The other canned views that [screens.md](docs/plan/screens.md), section 17, names, in `packages/contracts/canned/`. No kernel is needed, and Screens, Cloth, Faces and Voice wait for nothing else.
2. The kernel, with `packages/stubs` and `packages/whole`.
3. The plain page in `apps/game/src/plain/`, a bare list of `View` and `Form`, now on the kernel. It always opens at `?plain`, whatever else Screens draws, because the browser test plays there. It goes to Screens when the skeleton is done. A robot in `packages/whole` that plays anything legal, as the script `campaigns`, and that browser test.

The skeleton is done when all of this is true on main:

- `npm run dev` shows six places, five people and one neighbour. You can go, see, ask, order, promise and wait, and you get a refusal that says why.
- It reaches day 400, saves, loads and gives the same hash in Node and in Chromium.
- One robot plays 100 campaigns without a screen, and a browser test plays the first ten minutes.
- Every system in 3.3 has a stub that runs: everybody is the same mild person, the harvest is constant, the neighbour raids every ninety days, battles are a comparison of numbers, and lines print their key. Faces have no stub there: Screens draws grey shapes with initials in `apps/game/src/grey/`.

**The stubs stay for ever, because they are also the experiment.** `--stub=mind` replaces every psyche by the mild person. If results hardly change, the character system is decoration, and we know it that night. A system whose stub makes no difference is repaired or cut.

---

# 4. The teams

*A phase of work is a* stage. *One AI at work, in a thread of its own in this project, is a* worker. *In rules, content and names, wave, thread and wall always mean things in the game.*

Nineteen teams. Each card says what the team is for, what it needs, what it gives, and how we know it is done. **Acceptance tests are written by Proving or Robots, never by the team being tested.** Until Robots exists, Land's proof is checked by Tempo ([land-and-rivals.md](docs/plan/land-and-rivals.md), section 17), Tempo's by Land ([time-and-trouble.md](docs/plan/time-and-trouble.md), section 13) and Mind's by Proving ([people.md](docs/plan/people.md), sections 21 and 22). The checker writes the test from the card and that section before seeing the result, and reaches the package through `part` in `packages/whole`. Until the team says that it is finished, the test stands on main as `it.skip`, because one red test refuses everybody's work. Then the checker runs it, sends the team whatever is red, and takes the skip away once it is green. Everybody may look at any work for inspiration, may build small models and throw them away, and may search the web within the limits in section 6.

## Thirteen teams that start straight away

### 1. Direction (one worker, to the end)
**For:** one game, and not nineteen. Holds the design, decides disputes, cuts things, and says when a stage is over.
**Needs:** this plan. **Gives:** `docs/GAME.md` (the living design, at most twelve pages), `docs/HOLDER.md` (the other chair of the paper game), numbered decisions in `VERDICTS.md`, `CUTS.md`.
**First:** 1. `GAME.md`, written so that a newcomer could play the first year with pencil and paper. 2. One year of the game worked through by hand with six people, before the code exists, to find rules that do not fit together. 3. The eight situations of section 7 described from the player's chair.
**Done when** three fresh readers describe the same game after reading `GAME.md`.

### 2. Taste (one worker, to the end)
**For:** design taste research, and the eye that says "not good enough". Owns no game code and makes nothing it judges.
**Needs:** the web more than any other team (section 6). **Gives:** `docs/taste/`: what the best-loved strategy and people games feel like and why, picture notes on textiles of the period, what exists in this world (`things.md`), a banned list for looks and words, and a verdict on each release.
**First:** 1. Read `things.md` and `banned.json` critically and correct them on the first day, because five teams write and draw from them. A new entry that something on main still breaks begins as `look`, and becomes `fail` when its owner has repaired it, because the gate refuses Taste for everybody's files. 2. Boards and rules for look, words and sound. 3. The look test with Cloth, Faces and Screens. 4. The *comparison sheet*: the same twelve screens and one page of dialogue for every release, compared blind and in pairs with the last one.
**Done when** testers prefer the newer sheet three times running, and strangers shown one picture ask what it is.
**Power:** may refuse anything a player sees, hears or reads. Direction decides *what the game is*, Taste decides *whether it is good enough*.

### 3. Keel (one worker, to the end)
**For:** contracts, kernel, stubs, skeleton. One worker for its whole life.
**Needs:** the contracts in this repository, and [time-and-trouble.md](docs/plan/time-and-trouble.md), section 2. **Gives:** the ground everybody stands on.
**First:** the three steps of 3.5, in that order. Then speed, saves, replay and forgetting.
**Done when** 3.5 is true, a 20-year campaign with 300 people runs in ten seconds on one core, its state stays under 15 MB, and twenty bug files replay to the same moment.

### 4. Harbour (one worker, to the end)
**For:** main is always green and always playable, and no worker disappears unnoticed.
**Needs:** `tools/gate.mjs` and `tools/land.mjs`, which are already there in a first version. **Gives:** the gate, releases, pictures for the comparison sheet, a status page of who waits for whom.
**First:** 1. The gate in under four minutes, tried with one deliberately broken change for each rule. 2. The watch on main (section 6). 3. Releases with one command: a numbered copy in the shared folder and a private page for playing in the browser. 4. The hourly look for workers that have stopped (section 6).
**Done when** every deliberately broken change is refused, main has never been red for more than half an hour, and a release takes one command.

### 5. Mind (one worker, then two)
**For:** a code and a life give a believable person.
**Needs:** `/mnt/project-files/build/shs/`: `SPEC.md`, `tables/numbers.json` (whole numbers and ids), `port/rules.mjs` (the rules over that table) and `golden/numbers.json` (calls with their results). They are there. The theory wins over our numbers. On what a call of the study means and returns, `SPEC.md` wins over `people.md`. What the game does with it stands in `people.md`, and section 20 there lists where the two differ on purpose. Everything else in that folder is private: `source/` is read only when the specification is unclear, and never quoted. **Gives:** `MindApi`, and the 18 posts in `content/posts/`.
**First:** 1. Commit the table and the golden calls, translate the rules line by line into TypeScript, and check them against those calls. The table becomes an import, and `**` a small integer function, because the gate refuses `node:fs` and `**` in rules. The one function that stands as text at the head of the golden calls goes into the test. **The full engine, its data and the specification are never committed,** because they carry long texts about the theory. 2. `read`, `decide` and `fill` with the four venues and nearness. 3. Contact between people, rooms, posts, load, silence. 4. What people do unasked, and what a captain does near breaking.
**Done when** (a) a judge who sees only behaviour names the first letter in 60 per cent of cases and the type in 40 (chance: 25 and 6); (b) swapping any one layer of a code, or one companion, changes at least a quarter of reactions where that layer or company should show; (c) the best rule that ignores the person predicts at most 60 per cent of answers; (d) good and bad surprises are about equally common; (e) no text names a trait.

### 6. Land (one worker)
**For:** honest ground to fight over, and ties that hold or fail for reasons.
**Needs:** `MindApi.hold` (stub: every tie weighs the same). **Gives:** regions, travel, stocks, ties, the wave.
**First:** 1. Region maker with 48 places, roads that change with the season, and a list of seeds that passed the checks. 2. **Ties and waves without any screen, with robots that pay for everything, before anything else is built on them:** is there a mixture that is always safe, and are realms neither glass nor stone? 3. Seasons, grain, silver, hands, hunger. 4. Works that take years, and the seat that grows.
**Done when** 1,000 regions have no unreachable place and no start that is lost before year two, no single mixture of ties is best in more than a fifth of them, and between a tenth and a third of large realms lose half their places to a wave within ten years.

### 7. Tempo (one worker)
**For:** time to think and high pressure at once.
**Needs:** `MindApi.own` and `wake` (stubs). **Gives:** affairs, undertakings, knots, the door, the strip, interruptions.
**First:** 1. **Affairs without any screen, first:** do honest collisions of 40 kinds of affair give a good rhythm, or dull years and impossible weeks? 2. The door with its four protections and its switch. 3. The 40 kinds of affair, with signs. 4. Undertakings: an `Affair` whose `of` is the leader. 5. The fifteen demands of the first night.
**Done when** in at most one campaign in twenty there are more than two dull stretches running, a year has two to three knots with four to seven real demands each, half of all demands are about something somebody has already done and not only a request, at least two undertakings can be started in the first season and one of them would bring a second place, and every held matter keeps the four protections.

### 8. Cloth (one worker)
**For:** the stitcher and the map. One hand drew it.
**Needs:** canned views (the first is there). **Gives:** `sew(outline)`, a map that updates only what changed, about 200 motifs.
**First:** 1. The stitcher with its stitches. 2. One finished picture at full size: a town, a river, a road, two armies, loose and tight thread. 3. Unpicking along a road, the wave made visible. 4. Motifs, on one shared contact sheet.
**Done when** the look test is won, a full map draws in under two seconds and a change in under a tenth of one, and nothing outside this package draws a line.

### 9. Faces (one worker)
**For:** people you recognise and like looking at.
**Needs:** the stitcher (until then: plain outlines). **Gives:** a face from a seed and an age, nine public bearings, six private ones, clothes that remember.
**First:** 1. Fourteen heads designed one by one, never an average. 2. Seven people at a table, looking at each other. 3. Ageing, scars, a cloak you gave them.
**Done when** after one evening nine of twelve faces are matched to their names, and a stranger can tell who looks at whom at 170 pixels. **If sewn faces cannot carry expression at that size,** they become flat dyed shapes with sewn outlines. Decide this in the first stage.

### 10. Voice (one worker as editor, joined by two writers)
**For:** people you would quote.
**Needs:** `MindApi.manner` (stub), World's names (until then those in the companion file). **Gives:** the text engine, about 6,000 finished lines, 1,500 of them short true "because" lines.
**First:** 1. The rules of a line, and one event told by eight people with the names covered. 2. The engine: a fact, a person, a venue and a reason become a line. 3. One refusal in sixteen types and four letters, naming no trait. 4. Then volume, three written for every one kept.
**Done when** readers who cannot see names match lines to speakers in two of three cases (chance: one in three), no line appears twice in a reign, and Taste finds none of the habits of machine prose. **The editor may delete anything, and writes nothing once the writers are there.**

### 11. Screens (one worker, then two, then three)
**For:** the table, the map, the sentence, the meeting, the field, the end. Everything the player touches.
**Needs:** canned views first, then `whole`. **Gives:** the game as people see it.
**First:** 1. The first night from canned views, clickable from beginning to end, with grey shapes. 2. The sentence builder, which draws itself from `Form`. 3. The meeting, hall and table plainly different. 4. The strip, the door, letting time run. 5. The field, the muster, the end.
**Done when** the first-night test of 2.12 is passed, everything works at 1280 by 720 and by keyboard, and the rules of [screens.md](docs/plan/screens.md) for blind testers hold.

### 12. World (one worker, closes when its content is finished)
**For:** a country no history contains.
**Needs:** `docs/taste/things.md`, and the hooks for customs in Land, War, Court, Mind and Rivals. **Gives:** `content/world/`, and in `content/lines/world/` the words that its files only name by key: the months, by-names, what is rude or funny, why a place has its name, how a custom is told. Voice's editor says which of them must go.
**First:** 1. Five peoples, two that stay and three that move (it began with six, see `docs/CUTS.md`): names, manners, clothes, what they find rude or funny. Names first, because Voice waits for them, and names for the twelve months. 2. Forty customs, each with a real effect. 3. 300 place names with a reason, at most one in eight of them funny. 4. Fifteen loose stones (a mine giving out, a river about to move, a hidden claimant) set loose by conditions and never by dates.
**Done when** names are checked against real ones, a reader can tell the peoples apart by their talk, and three readers asked which real people each one reminds them of, and how strongly from 0 to 3, do not agree on any answer at 2 or more, and none says 3.

### 13. Proving (one worker)
**For:** strangers' eyes, from the first day.
**Needs:** the plain page and canned views, then Screens. **Gives:** `tools/play`, `replay`, the Lab, `accept/seen/`, and all fresh readers and judges the other teams ask for (section 6).
**First:** 1. `tools/play`: a command-line browser for testers that opens a built copy, takes a picture, clicks, types, reads the page, and writes notes and reports. 2. `replay`, which turns a bug report into the same moment on our side. 3. The **Lab**: type a code such as SEE-CNHD, and watch that person meet twelve situations in four places. When its first twelve situations can be read, Harbour publishes it as a private page, the coordinator sends the owner the link, and Direction writes what the owner answers into `VERDICTS.md` for Mind. 4. The ten strangers of section 9.
**Done when** a stranger's report can be replayed without asking them anything.

## Six teams that start later

### 14. Court (one worker)
**For:** people with careers. Births, kin, posts, hiring, news, vows, ageing, marriage, heirs.
**Needs:** Mind, Keel. **First:** 1. News that travels, with a record of who told whom and how it changed. Riders. 2. Hiring from three strangers by audience, letter, supper, road and witness. 3. The ledger of what was said, and the pay of everybody who holds a post. 4. A private life: marriage, children, fostering, friends. 5. Teaching a successor.
**Done when** nobody ever mentions something they could not know, and over 1,000 campaigns the same post goes to different sorts of people.

### 15. War (one worker)
**For:** war from where a leader stands.
**Needs:** Mind (`fill`, for captains), Land (roads, food). **First:** 1. Battle by breaths without a screen, first one place and a reserve, then three. 2. The call, from both ends, and the muster. 3. Marches, hunger, going home for harvest. 4. The hour after. 5. Sieges.
**Done when**, with 1.05 to 1.6 men against one, the smaller side wins 20 to 33 per cent of decided battles for reasons that can be named, no standing plan wins across worlds, and testers can say why they lost their last battle.

### 16. Rivals (two workers: planning, and leagues with succession)
**For:** leaders who want something particular and can sometimes be satisfied.
**Needs:** Land, War, Mind. **First:** 1. A ruler's beliefs, wants and plans, tried forward on beliefs and not on the truth. 2. Councils that must be won over. 3. Leagues with a convener, an aim and an end. 4. Death, custom of succession, what a beaten rival does next.
**Done when** they use only `View` and `Act`, no power swallows the map by year eight in more than 15 per cent of worlds, leagues form and break for reasons on record, and players can describe one rival as a person.

### 17. Chronicle (one worker)
**For:** the story the game leaves behind.
**Needs:** facts, Cloth's motifs, Voice. **First:** 1. Which deeds get sewn, about 60 compositions. 2. By-names. 3. The back of a picture: why. 4. The end: last caption, they come, thirty years after. 5. Saving the finished cloth as a picture. 6. A rival's cloth of the same years.
**Done when** testers, unasked, retell one event as a story, and the reasons on the back match the facts in every case sampled.

### 18. Sound (one worker, closes when situation 8 is finished)
**For:** things you hear, and seven-part music made by code from a string, a reed, a drum and a drone.
**Needs:** `View`. **First:** the arrival sound of each person at the table, thread through cloth, one piece of music that thins out as people leave.
**Done when** Taste passes it, and the game is complete with sound off.

### 19. Robots (one worker, joined by Balance in stage 3)
**For:** finding the recipe before a player does.
**Needs:** `whole`. **First:** the monkey, the fixed players, twin runs, `accept/rules/`, the nightly table of section 8. Later the breeder and the chatbot.
**Done when** the table of section 8 is produced every night and each number has an owner.

---

# 5. Order of work

**The table of conditions decides who starts when.** Stages only say what counts as finished, and a stage ends on evidence, never on a date. Within a stage everybody works at the same time.

| Stage | Workers | Ends when |
|---|---|---|
| **1. The first night** | 13: teams 1 to 13 | The skeleton is on main (3.5). The look is chosen. Ties, affairs and one refusal in many voices have been proven without a screen. The first night can be clicked through |
| **2. The first year** | about 22: teams 14 to 19 join (Rivals with two), and Mind and Screens get a second worker | One whole year plays from start to finish with no stub in it. The owner has the Lab. Then a contract pause |
| **3. The whole reign** | about 24: World and the second Rivals worker close, then two writers, Balance and a third worker for Screens join | A full reign plays to the end. The eight situations are finished. The nightly targets hold |
| **4. Strangers** | Play: ten testers, with only Proving, Harbour, Keel and Direction working, 14. Repair: testers closed, every team with an open bug works, at most 22. Check: five new strangers on the repaired build, repair, then five more | The exit in section 9 |
| **5. Twice as good** | about 14 | The three things testers talked about most are made twice as good, and everything nobody mentioned is questioned |

About 28 threads can run at once in the project, and this never goes above 25, so there is room for the coordinator and for replacements. Nobody merges into the build that testers are playing. Both writers, the third Screens worker and the second Mind worker close at the end of stage 3. A closed team's bugs go to the worker that Direction names in `VERDICTS.md`, and Harbour enters that worker in `OWNERS.json`, because the gate reads nothing else.

**What exactly each team waits for:**

| Team | Can start when | Until the real thing exists, it uses |
|---|---|---|
| All thirteen teams of the first stage | as soon as this plan and everything 3.5 lists as already there are on main | what is in the repository, and for Mind the SHS folder |
| Court, War, Chronicle, Robots, Rivals | `packages/whole` runs with stubs on main (Keel, step 2) | the stubs. Rivals begins with beliefs and councils until Land's ties are proven |
| Sound | the look is chosen | canned views |
| Second Mind worker | `read` and `decide` are merged | |
| Second Screens worker | the first night can be clicked through | |
| Writers | the voice engine is merged and Taste has passed 60 lines | |
| Balance | the nightly table exists | |

**What must not wait.** Three questions could change the design, so they are answered in the first stage, without art: Is there a mixture of ties that is always safe (Land)? Do honest collisions give a rhythm (Tempo)? Do two codes sound and act like two people (Mind and Voice)? Each team reports yes or no to Direction in a page. A no changes `GAME.md` before the second stage builds on it.

**Companion file for each team:** Taste, Cloth, Faces, Voice, Chronicle, World and Sound read look-sound-words. Keel and Tempo read time-and-trouble. Mind and Court read people, and Voice reads its section 17. Land and Rivals read land-and-rivals. War reads war. Screens and Proving read screens. Harbour and Robots need sections 6 to 9 of this file. Direction has no fixed one.

**The brief for every worker.** The coordinator fills the brackets, pastes this, and attaches the owner's request and the owner's permission to merge checked work:

> Title: [Team] what this worker does, in at most six words
>
> You are the [Team] team of the game What Holds, alone in your own container. The repository is this project's, and it is public. Your name for the gate is `[team, or team-2 for a second worker]`.
> Read in this order: docs/PLAIN.md, PLAN.md sections 2, 3, 5 and 6, the beginning of section 4 and card [n] in it, [companion file], packages/contracts/src/index.ts, docs/VERDICTS.md if it exists, and /mnt/project-files/build/board/[team].md if it exists. That is enough to begin.
> Start with item 1 under "First" on your card. If packages/contracts/uses/ holds a file of your team, read it before you write code, and correct it in your first pull request if you mean to use the contract in another way. If it holds none and you call the contract, add one.
> You may start because: [condition]. You replace: [nobody, or the old thread and its branch].
> When your context has been compacted, read section 6 again. Land small. Push every hour and before every pause. Never end a turn with work open without an alarm for yourself of 60 minutes or less. When something others wait for has landed, write to them.
> Work only in your own container. Never use a tool that reaches the owner's computer. Never commit anything from /mnt/project-files/research, and from /mnt/project-files/build/shs only the three files that card 5 names.
> Finished means "Done when" on your card, shown by a test you did not write. Then send Direction one page and stay available until Direction closes you.

Blind testers get the other brief, in section 9.

---

# 6. House rules for every team

**Before you start,** read what the brief names. Do not read everybody's files.

**Stay in your folders.** `OWNERS.json` maps paths to teams, pull request titles begin with `[team]`, and the gate refuses files you do not own. If you need something changed elsewhere, write it under *need* on your board and message that team.

**Your board** is `/mnt/project-files/build/board/<team>.md` (second workers: `mind-2.md`), at most 40 lines: *now, need, give, broken*. One writer for each file. It is not in the repository, so everybody sees it at once. Workers get replaced, and somebody must be able to take over from your board, your card and your code.

**How news travels.** A merge wakes nobody. A message does.

- Thread titles begin with the team in brackets: `[Land] ...`, second workers `[Mind 2] ...`. Find a team in the list of threads and write to it there.
- Under *need*, write one line for each thing: `need: <thing> from <team>, until then I use <stand-in>`.
- **Whoever lands a thing tells those who wait for it.** After a merge, look through the boards for `need:` lines that name you and send each team: `LANDED <thing> at <commit>. Use it like this: <file>.`
- Never idle. If you wait, take the next item on your card with a stand-in. Never end a turn with work open without an alarm for yourself of 60 minutes or less.
- Push your branch every hour and before every pause. What is only in your container is lost with it.

| Event | Who decides | What is sent |
|---|---|---|
| A condition in the table of section 5 has become true | the team that made it true, confirmed by Harbour on main | to the coordinator: `START <team>. Condition: <line>. Commit: <sha>.` |
| A stage is over | Direction, after writing one line of evidence for each condition into `VERDICTS.md` | to the coordinator: `STAGE <n> ENDED. Start: ... Close: ...` |
| Contract pause | Direction | to every worker: `PAUSE. Push, do not merge, until Keel writes OPEN.` Keel writes OPEN to everybody |
| A worker has stopped | Harbour, which looks every hour for workers that failed, or that have neither pushed nor changed their board for three hours, and writes to them first | to the coordinator: `REPLACE <team>. Old thread: <title>. Branch: <name>.` |
| A question for the owner | Direction, and only if it changes the owner's goal | to the coordinator: the question, with the answer we use until there is a reply |

A replacement merges the old worker's branch into its own first, closes the old pull request with a link to the new one, and reads the board.

**Landing work.** Each worker has one branch of its own and one open pull request at a time.

1. Merge the latest main into your branch and run `npm run gate -- --team=<team>`. It prints one line: `gate ok <team> <your commit> on main <commit>`, with a note if something was left out. Play what you changed in a browser.
2. Open a pull request with `gh api` (`gh pr` does not work here). The title is `[<team>] ...`. The text holds the gate line and, if a player would see the change, the path of a picture in the shared folder.
3. *Own-folder merge:* if the change touches only your own paths, run `npm run land -- <number> --go`. If main has moved, it merges main, runs the quick checks and repeats until main stands still. Then it merges, always with a merge commit and never squashed or rebased, so that your branch goes on without a forced push. The owner has agreed to this. Merge in no other way: GitHub's own button and merge call write the account's private address into the public history.
4. *Shared merge:* changes to contracts (without `uses/`), kernel, stubs, whole and `tuning/` also run `npm run gate -- --heavy` in your own container, which adds 200 campaigns. Until Robots has landed them, 20 campaigns of the skeleton's one robot take their place. Harbour alone lands root files, the lockfile and `OWNERS.json`.
5. A change in somebody else's paths is theirs to make. The two exceptions are a contract pause and undoing.
6. **Harbour watches main.** Whenever main has moved, and at least every 20 minutes, it runs the full gate on main. If main is red, Harbour finds the merge, undoes it from a branch that holds nothing else, and writes to the author. Undo first, discuss afterwards. With the next merge of main an undone change also disappears from the author's branch. So the author first merges main, then runs `git revert` on the commit that undid the change, and repairs it there.
7. Keep pull requests under about 600 lines, content excepted. Work that is not on main does not exist.

**Two or three workers in one team.** The first worker is the lead. Before a second one starts, the lead splits the folder and has Harbour write the split into `OWNERS.json`, each name under `src/` and again under `test/`, because otherwise the gate refuses the second worker's tests. Rivals begins with two workers, so its split stands there already. Mind: `src/person` (reading, deciding, filling) and `src/between` (contact, rooms, load, silence). Rivals: `src/plan` and `src/league`. Screens: `src/table` (map, meeting, sentence), `src/field` (muster, eve, battle, after) and `src/ends` (first night, midwinter, the end). Voice: the engine and the last word belong to the editor, and each writer has `content/lines/<writer>/`. Only the lead edits `src/index.ts` and answers other teams.

**The gate refuses:** type errors, failing tests, files outside your paths, imports that 3.3 does not allow, a runtime library nobody agreed to, `Math.random`, `Date`, decimals or language-dependent sorting in rules, a decision without a reason, a line of prose inside rules, an affair that describes its own outcome, a trait word ("determined", "chaotic") in rules, data or lines, a colour outside the palette file, any string from the forbidden list, any run of eight words that also stands in the private files, and long texts under `packages/mind`. The private lists are kept in the shared folder. If they cannot be read, the gate fails.

**The repository is public.** Never commit the SHS source file, the SHS engine or its data, quotations from any of them, the research files, the owner's private details, or the names of private people. Tables and rules in our own words are fine.

**Work only in your own container.** Use no tool that reaches anybody's own computer, its folders, its screen or its browser, for any reason, and ask nobody to install anything.

**The shared folder** `/mnt/project-files` is a network drive that every worker sees. Use it for finished files only, one writer for each file, never for source, `node_modules`, locks or a build you are running. Copy first, then run. `build/board/` holds the boards, `build/sheet/<release>/` the comparison sheets, `build/forbidden/` the lists for the gate, `build/shs/` is for Mind alone, `play/<build>/` holds frozen builds, `play/reports/` and `play/bugs/` belong to section 9. The plan is only in the repository.

**Web searches share one hourly allowance** for the whole project. Taste may use it freely, up to about half. Every other team plans its questions, asks at most a few an hour, and writes what it found in `docs/taste/notes/` so that nobody searches twice. Never put a person's name, the project or anything private in a search.

**Look, do not copy.** Take ideas from anything. Take no text, picture, music, name or code that is not ours or openly licensed, and write down the licence of what you use (fonts, for example).

**Fresh eyes.** Where this plan says fresh reader, judge or stranger before section 9, it means a helper that Proving starts inside its own thread, with nothing but the pictures or text to be judged and the question. A maker never writes the question or starts the judge: send both to Proving. Each helper is used once. Only the testers of section 9 are project threads, and the coordinator starts them.

**When you are unsure,** choose, write the choice on your board, and carry on. Ask Direction if it changes what the player experiences, Keel if it changes a contract, Taste if it changes how something looks or reads.

---

# 7. How it becomes one game

**Main is playable from the first merge.** Every team begins by replacing a stupid part that already works. So there is never a moment when twenty parts are put together for the first time.

**Releases.** Harbour numbers a release whenever something a player would notice has landed, writes it down in `build/releases.json` in the shared folder, puts a built copy in the shared folder, and makes the comparison sheet. Taste compares it with the last one, blind. Direction and Taste answer with at most five verdicts between them, each with one owner.

**In the third stage the work turns.** Teams keep their folders, but their missions become eight *situations*, each held by two or three workers from different teams and finished from beginning to end:

| | Situation | Led by, with |
|---|---|---|
| 1 | The first night | Screens, with Tempo and Voice |
| 2 | Hiring among strangers, and who sits beside whom | Court, with Mind and Faces |
| 3 | The hungry winter, and the news nobody brings you | Tempo, with Land and Voice |
| 4 | The battle where they thought you were running | War, with Screens and Cloth |
| 5 | The morning after victory, when everyone wants land | War, with Court and Chronicle |
| 6 | The second town, held by somebody who is not you | Land, with Mind and Voice |
| 7 | The wave, yours and theirs | Land, with Rivals and Cloth |
| 8 | The end, and thirty years without you | Chronicle, with Sound and Faces |

A situation is finished when a stranger can play it from a prepared save, *and* robots run into it without help in at least three campaigns out of ten. If every team only finishes its own part, no scene in the game gets finished.

**The late game is tested from the start.** Every test that begins on the first night is matched by one that begins from a robot's save in years 3, 8 and 15. Otherwise nobody ever sees year 15.

**Two pages.** Harbour's release page changes with every release and is for our own use. **The owner's page is a second one,** published once the exit of section 9 is reached and sent by the coordinator. It gets a new build only after the owner has been told, and only if saves from years 3, 8 and 15 still load in it. A private page can lose what the browser stores, so the reign is also kept in the page's own database, as seed and acts, after every midwinter and whenever the page is hidden. On opening, the newer copy wins. If neither works, the page says so and offers the copy as text. A test runs the release inside a frame without downloads or dialogs and with storage that fails, plays the first night, closes, reopens and continues. Two of the ten testers play in that frame.

**The language-model extra** is not part of this plan's five stages. If the owner wants it later, it is one small adapter between Voice and the screen: rules decide, the model may only rephrase or read a typed letter, and the game must be complete without it.

---

# 8. Robots and balance

Robots play through the same `View` and `Act` as a person. At ten seconds a campaign, four cores give about 1,400 campaigns an hour in one container.

- **Monkey** plays anything legal. Sixty short campaigns in every gate. Finds crashes, dead ends, dead people giving orders.
- **Fixed players:** always sends the best person, always goes in person, waits until asked, briefs everybody in full, attacks whoever looks weakest, buys everybody one kindness early, keeps every promise, keeps one costly promise and then only orders, burns one town as a warning, holds everything by garrison, spreads its ties evenly, hoards grain, follows the majority of faces at the table, asks everybody alone each month, writes the same letter to everybody, rides a round without stopping, tells every rival whatever would stop them, starts nothing of its own, uses every free act every day, invites everybody at once and never one alone, always goes to the demand that closes first, swears to the holder and the voice of every neighbour, and in the field digs in, waits until the enemy's reserve is spent and then sends its own round the side.
- **Copycat** replays a winner's acts in a new world by role: my steward, the nearest town that is not mine.
- **Breeder** evolves rule lists all night, looking for a recipe.
- **Attentive** uses what the screen reveals about these particular people.
- **Rewinder** may take every serious act three times, so that Balance knows how much an old copy is worth.
- **Chatbot** sees only the screen and is told to win. It is the serious one, and runs on every release.

| Question | Target, a first guess for Balance to defend |
|---|---|
| Is there a recipe? | Attentive beats the best fixed player in at least 65 per cent of worlds |
| Does the Breeder find one? | Its best list, in 200 worlds it never saw, beats Attentive in at most 35 per cent |
| Is any habit free? | Give Attentive one fixed habit at a time. Each helps in at most 65 per cent of worlds and hurts in at least 20 |
| Does busywork pay? | Attentive with every evening filled and any number of letters beats itself with half of them by at most a tenth |
| Can the map be won? | The best robots hold half the places at some time in at least one campaign in five, 40 of the 48 in at least one in fifty, and all 48 at least once |
| Does conquest pay? | In one world in three, a robot that takes a town by force in its first three years holds more at year ten than the same robot kept from attacking |
| Is plain force ever right? | In about one world in five, attacking the weaker neighbour simply works |
| Is one way of rising always best? | None of the nine is best in more than 30 per cent of worlds, and each is best in at least 5 |
| Does memorising help? | Copycat does no better than doing nothing, plus a tenth |
| Do people matter? | With everyone replaced by the mild person, Attentive loses at least a third of its lead |
| Do relations matter? | With every relation set to none, somebody with a name leaves, breaks down or is reconciled differently within five years in half of all campaigns |
| Do choices matter? | Same world, one act changed: in 70 per cent of pairs something the player could see differs within 90 days |
| Does knowing history help? | A robot told "treat this as Rome" does no better than one that is not |

A robot does better than another in a world if more households still answer to its house thirty years after. How many people would come with it again stands beside that and is never added. If a habit wins on the first and loses on the second, Direction hears of it. The player never sees either as a figure.

**Balance alone** changes `tuning/` from the third stage, always with the table before and after. If no number can fix a problem, the rule is wrong, and Direction decides.

---

# 9. Ten strangers, and the repair

The initial version does not go to the owner first. Ten fresh threads play it, with no understanding of the design.

**How they get it.** Harbour puts a frozen build in `/mnt/project-files/play/<build>/`: the game, the prepared saves, and `play` as one file that serves the game on a local port and uses the browser already in the container. The build does not change while anybody plays it.

**Their brief.** The coordinator pastes this and attaches nothing, not even the owner's request, because that describes the design:

> Title: Play a game, [n]
>
> This is a game. Play it as often as you can, and write down everything that breaks, confuses or bores you.
> First run: `mkdir -p ~/play && cp -r /mnt/project-files/play/[build]/. ~/play && cd ~/play && chmod +x play && ./play help`
> Work only in ~/play. Everything you may know about the game is on its screen. Do not open the repository folder your session starts in, any other shared folder, the project chat, other threads or the web, and do not read the game's own files. If you see something by accident, say so in your notes. It is not held against you.
> You are [temper]. Always open the game with `./play open --as tester-[n] --size [size]`[, and add `--frame`]. Your second campaign: [new, or the same command with `--save saves/file`]. Play at least three campaigns, one of them to its end if you can, and more if there is time.
> After 5, 15 and 45 minutes of play and after every setback: `./play note "..."` with what you think is going on, whom you remember and what worries you. After a setback, add the word cheated or wiser, and why.
> When something breaks: `./play report "what happened, what you expected"`.
> End with `./play done`, and say here only: finished.

**They differ in temper,** so that they do not all find the same things: an optimiser, a role-player, an impatient one, a cruel one, an over-cautious one, one who clicks everything, one who uses only the keyboard, one with a small window, one who keeps leaving and coming back, and one who dislikes strategy games. Half of them continue a prepared save from year 3, 8 or 15 for their second campaign. The game also has a **Report** button on every screen that saves the seed, the acts and the last 200 clicks.

**Where reports go.** `play` writes every report, note, picture and transcript to `/mnt/project-files/play/reports/<build>/<tester>/`. Proving alone turns them into `/mnt/project-files/play/bugs/B-<number>.md`: what happened, the save, how to replay it, the owner of the folder, and whether it is open, fixed in a commit, or checked. Proving sends each team one message with its numbers, and only Proving sets *checked*, after replaying the bug on main. At the end Proving asks each tester which files outside ~/play they opened. Whoever read the plan is not counted as a stranger, though their bugs still are.

**The repair.** Proving removes duplicates and sorts: stuck or crashed, wrong or contradictory, confusing, slow, ugly, wish. The owner of the folder fixes it, and the replay becomes a permanent test. Direction decides about "confusing" and "wish". No new features during this stage. Then **five new strangers** play, and five more, because nobody who has seen the game is a stranger.

**The exit:**

- No crash or dead end in 40 campaigns.
- Nine of ten give an order, hire somebody, and take or lose a place without help.
- Most can say in one sentence why their worst setback happened, and *wiser* outnumbers *cheated*.
- After the first crowded stretch of days, seven of ten name, without being asked, something they had to give up. At least six say they wanted more time in the world, and at most two say they wanted more time to read.
- The next day, seven of ten can name four people from the game and retell one event. Asked what they would tell a friend, at least five name a person they sent or trusted and what that person did.

Then the owner gets it.

---

# 10. What could sink it, and what goes first

| | Danger | What we do about it |
|---|---|---|
| 1 | **Twenty parts, no game.** Everything passes alone and nothing plays | Stubs in main from the start. The third stage is cut by situation |
| 2 | **Correct and dull.** Workers satisfy tests and nobody plays | Play before you land. Blind pairs. Taste may refuse |
| 3 | **SHS as a label.** Codes exist and everybody behaves alike | The mild-person comparison, blind identification, a test for every layer, the Lab for the owner |
| 4 | **Too much for one player.** Sixteen systems and a headache | Six rules, the table of what enters when, and the first-night test. A system enters only when one of the eight situations needs it |
| 5 | **A safe mixture of ties exists,** and the whole land game is one recipe | Tested without art in the first stage, with robots that pay for everything. In a trial, free letters alone raised the share of places held after 15 years from 42 to 89 per cent. Hence riders, paid posts and promises that matter |
| 6 | **Calm.** Thinking is free, so nothing feels urgent | What testers say worries them is compared for every release. If most name nothing, Tempo raises the number of matters that cannot be done later. It never adds a clock |
| 7 | **Realms of glass or of stone.** Waves are hard to tune | The same early test, and numbers in one file |
| 8 | **A manager's game.** Everybody asks the player for something and nobody conquers | Undertakings, the conqueror's way of rising, and two numbers in section 8 that must hold |
| 9 | **The doorkeeper feels like cheating** | Four protections, and one switch to the milder rule |
| 10 | **Machine prose:** smooth, wise, repeated | An editor who only deletes, a banned list, a repetition counter |
| 11 | **The late game nobody saw** | Saves from years 3, 8 and 15 in every test |
| 12 | **Contracts swell** until nobody understands them | One owner, usage files, expiry, contract pauses |
| 13 | **Forgetting.** A replaced worker rebuilds something that was rejected | Numbered verdicts, 40-line boards, short reading lists |
| 14 | **AI judges flatter AI work** | Pairs and never marks, never judged by the maker. The owner is the first real judge |

**Cut in this order if we must:** a rival's cloth, omens as contests, sieges as their own scene, the wandering peoples, the child's margin, works other than wall, bridge and granary, places from 48 to 36.

**Never cut:** thinking is free and acting costs time, one body, sentences with gaps, the four places where people meet, relations and load, ties and the wave, the muster, reasons you can hear, and the end.

**After this plan.** Before anything is sold: a check of the name, a check of every licence, a store version and a price, all of which the owner decides. Then: starting the next campaign forty years later in the same country, as warden of a small town under whatever became of your realm. Other periods and other seats, as the owner suggested. Generated voices.

---

# 11. Companion files

| File | Holds | For |
|---|---|---|
| [`packages/contracts`](packages/contracts/src/index.ts) | Types, version 1, compiles in strict mode | everybody who writes code |
| [`time-and-trouble.md`](docs/plan/time-and-trouble.md) | The kernel loop, costs in time, gears, affairs, undertakings, knots, the door, the first night | Tempo, Keel, Screens |
| [`people.md`](docs/plan/people.md) | From code to person, reading, deciding, filling gaps, load, relations, hiring, silence | Mind, Court, Voice |
| [`land-and-rivals.md`](docs/plan/land-and-rivals.md) | Region, ties, waves, stocks, works, deputies, how rulers think, leagues, succession | Land, Rivals |
| [`war.md`](docs/plan/war.md) | The call, marches, battle by breaths, the hour after, sieges | War, Screens |
| [`look-sound-words.md`](docs/plan/look-sound-words.md) | Cloth, thread, colour, faces, hem, by-names, music, rules of a line, peoples and customs | Cloth, Faces, Voice, Chronicle, Sound, World, Taste |
| [`screens.md`](docs/plan/screens.md) | Every screen, the sentence builder, the first night step by step, rules for keyboard and blind testers | Screens, Proving |
| [`things.md`](docs/taste/things.md), [`banned.json`](docs/taste/banned.json) | What exists in this world, and what no text or picture may contain | everybody who writes or draws |
