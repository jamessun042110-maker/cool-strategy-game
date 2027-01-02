# What Holds: the plan

*Working title: it means the ties that hold a realm together, and the stitches that hold the cloth it is drawn on. Written 26 December 2026. This file is the whole plan. Six companion files in [`docs/plan/`](docs/plan/) hold the numbers and tables that single teams need, and [`packages/contracts`](packages/contracts/src/index.ts) holds the agreed types. Where they differ from this file on what the player experiences, this file wins. On a number or a type, the companion file or the contract wins.*

**Contents:** [1 In short](#1-the-plan-in-short) · [2 The game](#2-the-game) · [3 The code](#3-how-the-code-is-put-together) · [4 The teams](#4-the-teams) · [5 Order of work](#5-order-of-work) · [6 House rules](#6-house-rules-for-every-team) · [7 Coming together](#7-how-it-becomes-one-game) · [8 Robots and balance](#8-robots-and-balance) · [9 Ten strangers](#9-ten-strangers-and-the-repair) · [10 Risks and cuts](#10-what-could-sink-it-and-what-goes-first) · [11 Companion files](#11-companion-files)

---

# 1. The plan in short

*On 2 January 2027 the owner gave the game a new main line: conquest, a real place, clear borders, a king who can become an emperor, armies and technology true to their time, a town that runs by itself, and a saved history of every decision. The owner chose Mongolia in 1190. This plan has been rewritten for that. Version 0.1.5 is the last of the old river town, and nothing of this goes into it.*

## The game

**What a player would tell a friend:** I gave up nine horses and kept a poor man alive, and in the autumn three thousand riders came because of it. I lost. By the next spring the people who had beaten me were coming over to me, tent by tent, and I could name the reason for every one of them.

It is April 1190. The clans of the Mongols on the Kherlen and the Onon have just lifted you on a white felt. You are their khan, which means their king. You have a great camp with workshops, a few thousand riders if everybody comes, and neighbours who are all stronger: the Keraits in the west, your sworn brother Jamuka with the other half of your people, the Tatars, the Merkits, the Naimans, and behind the desert the empire of the Jin. Win them one after the other, by riding, by marriage, by a bargain or by fear. If the peoples of the steppe raise you to Great Khan, which is emperor, the walled countries of the south and the west lie open.

**The world moves only when you do.** You can think for an hour with a rider waiting outside your tent, and it costs nothing. But seeing someone, going somewhere, or sitting down to explain an order properly takes part of a day, and three other people wanted that part of the day. The pressure is meant to come from there, and never from a ticking clock.

**You conquer through other people.** You have one body. You can lead one army or sit in one camp, and somebody else does the rest in their own way. You give an order as one sentence, and they fill in whatever you left out. So it matters most to know whom you are sending.

**Every stretch of land belongs to somebody, and you can see to whom.** The map is the real one, and each ruler has one clear border on it. A border moves on the day somebody accepts it. What you decide about the people you have beaten matters more than the battle: leave them whole under their own chief, put a captain of yours over them, divide them among your own riders, or drive them out. The next ones have heard of it before you come.

**Your camp is a town that runs by itself.** Smiths, bow makers, felt makers, herders, traders and the widows of dead riders do their work every month without an order from you. You can walk into every workshop and every circle of tents, learn how it works, support it and develop it. What the people can settle, they settle. To you comes what is above their level or too hard for them, and four times a year they see whether you kept your word. Your arrows, your armour and your engines come out of these workshops, and a new skill comes with a person who knows it.

**People stay for a reason.** Your riders are near, they need your grass or your protection, they swore to you or married into your family, they hold an office from you, or they believe in you. When the reason ends, they look for another khan, and people on horseback can leave in one night.

**The other rulers are people too.** They play by your rules, with news as late and as wrong as yours, and with a council they must win over. They plan against you, marry, form leagues and remember what you did.

**One book keeps everything you decided** and what came of it, from the first night to the end of the reign and afterwards.

**When you die, the map goes on.** The same world runs for thirty years without you, and you watch which parts hold.

## What was asked for

| Asked for | What the plan does |
|---|---|
| **More of a conquest game,** drawing on Genghis Khan, Alexander, Caesar | Conquest is the main line, with eighteen rules taken from what the conquerors did ([conquest.md](docs/plan/conquest.md)). The first neighbour can be won within the first two hours |
| **A real place** with a geography one can learn | Mongolia, 1190, drawn from real rivers, lakes and ranges, the same in every reign ([steppe.md](docs/plan/steppe.md)) |
| **Clear borders** | every land has one owner, every ruler one drawn border, and three kinds of land inside it: yours, sworn to you, held by force |
| **A king, later an emperor** | khan, and Great Khan once the peoples of the steppe raise you |
| **A detailed army, realistic for its time, and technology that develops** | riders with real bows, arrows, spare horses and armour from your own workshops. About forty skills that come with people, grow by use and can be lost ([war.md](docs/plan/war.md), [city.md](docs/plan/city.md)) |
| **A town that sustains itself,** with complex industries and small communities you can walk into, support and develop, and a leader who is its public figure and decides what is above others | your great camp on the Kherlen, from the first day ([city.md](docs/plan/city.md)) |
| **A saved history of the leadership** | one book ([record.md](docs/plan/record.md)) |
| **To know what you run before you start,** and words one understands | the page *Your people* before the first decision ([opening.md](docs/plan/opening.md)), and the rule for every word ([PLAIN.md](docs/PLAIN.md)) |
| **To decide as a leader, and not as a player who repeats a routine** (the first request) | The same order works with one person and fails with the next, so you have to know your people, and knowing them has to be what wins. Robots with fixed habits play thousands of campaigns, and a robot that pays attention to its people must beat the best of them in at least 65 worlds of 100 (section 8) |
| **Easy to start, no complex tutorial** | six plain rules, which the first night and the first weeks let happen (2.12) |
| **Thrilling, high pressure, with time to think** | Thinking is free and acting costs time. Every few months several things fall due in the same few days, and you cannot be at all of them (2.2, 2.6) |
| **No predetermined decision tree** | Writers describe what kinds of things people want and how they talk, and events come out of who is there. History before 1190 is fixed, and nothing after it is (2.10, 8) |
| **Randomness** | Chance comes from people and events, and never from a roll at the moment you decide: who has which character, weather and winters, illness, and two people's plans meeting on the same road (2.10) |
| **SHS inside every character** | Each of about 300 people has a complete code such as SEE-CNHD, real rulers included, and it is dealt anew for every reign. The four communicative distances are four places in the game: before others, in your tent, by letter and on the road (2.4) |
| **People, relationships, staffing and hiring** | finding, placing, seating, marrying, promoting and losing people is the main skill |
| **Knowledge from later times** | It goes into how people behave and never into objects. Orders that give the purpose and leave room, staff who hide bad news, leagues, and deputies who outgrow their master come from the study of 36 leaders |
| **Commercially viable, and really loved by a few** | Every picture, line and note is ours or openly licensed. The game is one folder that needs no server |

## Choices the owner may want to change

Each can be changed later at a cost. None has to be answered now.

1. **You take the place that Temüjin had, under your own name.** He and his companions do not appear. Anybody who wants to can call themselves Temüjin.
2. **Real rulers, dealt characters.** Togrul, Jamuka and the others have the lives history gives them, and a new character in every reign. So reading about them helps, and it never solves the game.
3. **The camp stays at one place.** Genghis Khan had workshops in his winter camp, and they have been dug up. In the game they stand in your camp at Blue Lake all year, while the herds move. So there is a town from the first day, and it can grow into a walled capital, or remain a camp if you want it so.
4. **No code is visible while you play.** At the end of a reign every code is shown.
5. **There is no score and no victory screen.** At the end you see what became of what you wanted, who would follow you again, and how you led.
6. **There is one running save.** You live with what you decided. You can open an old copy, and the cloth shows the seam.
7. **Your reign ends by itself** when you are killed, fall ill or grow old, and you are not told when.
8. **Your own character has no code.** People form a picture of you from what you do, and react to that.
9. **The code never decides skill, honesty or courage,** and no people has a type.
10. **Somebody at your tent decides what to wake you for.** So you can miss something because of whom you put at the door. A milder version is ready (2.6).
11. **The game is drawn as one piece of embroidery,** with your people around it (2.13).
12. **No language model runs in the game.** Rules decide what people do, and the lines are written beforehand.
13. **The time was cruel, and the game says so.** What is done to beaten people can be decided, harsh things included. It is never rewarded with a bonus, never shown as a scene, and nobody is ever a number in a store.

## How it gets built

The owner gets a playable version as often as possible, and what the owner says about it decides the next one. Section 5 has the order. Every team owns its own folders, main stays playable all the time, and a new part replaces an old one when it works.

Robots play thousands of campaigns to look for a recipe that always wins. If they find one, the design has failed there and we change it (section 8). Ten AI testers that know nothing about the design play through the screen once the steppe is complete, and their findings are repaired (section 9).

**What the plan cannot promise.** AI testers find faults and confusion. They cannot tell us whether the game is fun. The owner is the first person who can.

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
| **Breath** (a word of ours, never on a page) | one thing said in a talk, or an hour of battle | somebody stands before you, or you are in the field | 40 seconds of play |
| **Watch** | a quarter of the waking day | things are dense | 50 seconds |
| **Run** | until something you name, or until somebody interrupts | nobody has just come, and no two dates that others have set crowd the next three days | a month in 5 seconds |

The player never picks a gear. The clock drops into watches on the first day, when two dates that others have set fall within the next three days, when an enemy is in sight, when someone arrives, when you march, or when a place has just left you. A single known date lets time run until the last morning from which you can still be there in time.

- **Free:** thinking, reading what you have been given, turning the map, searching what was said and promised, drafting an order.
- **Costs time:** seeing someone, going to look, travelling, explaining, leaving a watch open for whoever may come.
- **Going to somebody costs the watch.** The talk itself runs in breaths, and when it ends the rest of the watch is gone.
- **One evening a week is your own,** in quiet times and in crowded ones. An evening is a supper, a visit or a lesson. It belongs to one person, and only an evening brings anybody nearer to you. Everybody else at the table is company. In quiet weeks the daily work of your post fills the other days, and a visit uses up the week. So a calm year holds about fifty chosen evenings, and the fifteen or so people who want one every two months could fill ninety. Going where you are needed and keeping a promise somebody asked you for cost a watch and never the week, but a visit that was all you promised is still a visit.
- **Clarity costs time.** A one-line order to somebody in the room is free. A proper briefing (what it is for, one thing they must not do, one thing to do if matters change) takes a watch with them.
- **Someone standing before you will not wait for ever.** They have patience for two to five breaths, and it shows in how they stand. If three stand before you, every breath costs each of them one, whoever you speak to. Turning to ask your steward costs them two, and it is seen.
- **A letter needs a rider,** and you have four. One rider carries any number of letters to one place and is away for the way there and back. An order is recalled only by a faster horse: an army covers one marching day in a day, a rider three, a cart half.
- **Four watches and a night.** Work until dawn and you lose the next morning. Work two nights running and you fall asleep, and your doorkeeper decides what happens meanwhile.

Under the map runs a **strip** of the days ahead with known dates pegged to it, and every peg names whoever told you. Some people are bad with time, and you will learn who.

The first year should take about an hour and a half to play, and an ordinary one about half an hour if you let the quiet weeks run. Every evening you fill adds about two minutes. That is what we aim at, and Tempo measures it as soon as the first year of the new game plays through. A reign lasts about 20 to 35 years unless you are killed in the field, and you are not told how long. So a life is twelve to twenty hours. White Month, the new year in February, is a natural place to stop. There is one running save.

*Detail: [time-and-trouble.md](docs/plan/time-and-trouble.md).*

## 2.3 The land, its borders, and what holds it

**The first map** reaches from the Altai to the Khingan and from the forests south of Lake Baikal to the Gobi and the border ditch of the Jin. It has about sixty *lands*, each with a name, a main place, real edges and an owner. South and west follow as two further maps. What a border is, how it looks and what moves it stands in [conquest.md](docs/plan/conquest.md), section 3, and every land, route and ruler in [steppe.md](docs/plan/steppe.md).

**Every land has two people who matter.** The *holder* runs it. The *voice* is the one others would follow if it turned, and may be a grandmother, a shaman or the best wrestler. The holder is easy to meet. The voice has to be found out.

**Five kinds of tie hold a land to a ruler.** Each has a person who carries it and an event that breaks it.

| Tie | True when | What breaks it |
|---|---|---|
| **Force** | riders who would act for you are within a few days | they ride away, lose, or stop obeying their captain |
| **Need** | something they live on stops without you: safety, grass for the winter, the way to market, shares of what is won | the need ends, or somebody else meets it |
| **Word** | an oath, sworn brotherhood, marriage, fostering or a kept promise between two living people | either dies or breaks it |
| **Office** | local people hold a post that you gave them in person: captain, judge, a son in your guard | it is taken away without judgement, or given to strangers. Takes years to grow |
| **Name** | they feel part of something you stand for: a people, a cause, a run of victories, fair shares | a defeat, a broken rule of your own, somebody carries the name better |

Ties are worked out from facts whenever somebody has to decide. No loyalty number is stored. Holder and voice each weigh their ties against their *burdens* (what you take beyond custom, injuries never repaired, an old lord still alive), **and their SHS code decides which tie weighs most with them.** When neither of the two still holds, the land leaves, if there is a door: another ruler who would take it, or enough neighbours to stand together. People with herds need no gate for that. They pack their tents.

**The wave.** When a tie breaks, everyone who hangs on the same carrier decides again as the news reaches them, and each looks at the two or three others they watch. A collapse is a front moving along the routes, and it can be outridden. The same thing works for you.

**The call.** You do not own an army. You keep a guard and *call* the rest, saying what for and for how long. It is the only cheap, true measurement of your realm.

**What a people lives on:** sheep, cattle, horses and camels, grass and water, and what they get by trade or by force: iron, grain, cloth and silver. Riders are herders, so a rider at war is missing at lambing time. Horses are thin in spring and strong in autumn. Once in some years a winter kills half the herds, and then people move, beg, raid or come over.

**Your camp grows with your realm** ([city.md](docs/plan/city.md)).

**You can hold only as many lands as you have people to leave there.** Past about seven you will rarely be there when it matters. Then you need deputies, and the ties attach to *them*.

*Detail: [land-and-rivals.md](docs/plan/land-and-rivals.md) for ties, the wave and how rulers think, [steppe.md](docs/plan/steppe.md) for the country.*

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

Everything is a sentence spoken to somebody. The player builds it from parts by clicking. It is whole from the first part on, and whatever the player has not said stands below it as *left to Mungke*:

> *Mungke*, **hold** the ford. **Do not** cross the river. **If** my standard moves left, stay where you are, I am coming back. **Tell me** when it changes.

One "do not", one "if", never two. A limit someone did not need is heard as distrust. A gap is filled by who they are. How long it takes and whether it works depends on what you asked, on their skill and on who stands in the way, and it comes back as a fact with a reason.

The verbs: go, wait, see, ask, tell, show a plan to the table, order, offer, promise, swear, threaten, refuse, appoint, dismiss, seat, judge, share out, name (say what an omen means, what a deed was for), call the muster, yield. War, taxes, building, marriage and treaties are all made of these. There is no menu of policies. You may say things that are not true. News from somebody who gains by it is believed only when a second voice says the same, and if it proves false, you have broken your word.

**Showing a plan to the table** is an act: it takes a breath, the seven react with their faces, and from then on they know. People who are afraid of you nod. Seven nods can therefore mean that seven people are keeping something back, and the game does not point this out.

**You start things too.** An *undertaking* is something you want that nobody asked for: a well, a peace, a people that is not yours yet. You say it before somebody and name who is in charge. From then on it is an affair like any other, with you as its owner. It moves at most one step a season, and only while somebody carries it and somebody gives for it. Whoever it hurts may start an affair of their own because of it. You can have three at once.

## 2.6 Trouble

**Affairs.** Every person of weight, friend or rival, is trying to bring something about: a wish, the next thing they would try, what it needs, and the earliest it could happen. Writers write about 40 *kinds* of affair. Nobody writes which ones meet, or how they end. They collide because people wait until you are busy, because lambs, traders, marriages and wars each have their months, and because your own plans hang dates on the wall. A campaign begins in the middle: about 45 affairs are already under way when you are made khan.

**The knot** is a dense stretch of two to four days. Four to seven things need you, your own plans come on top, a day has four watches, and two of the things cannot be done later. A good knot threatens a place, a person and a promise, and you can save two. Nobody can say how many sheep a broken promise is worth, so there is no sum to solve.

One small piece of code may shift a step by up to ten days to shape the rhythm. It may never invent a step, or move anything already on your strip.

**What you left alone** is kept as carefully as what you did: who waited, how long, and whether you told them why. A word with a reason softens it. Silence twice in a year is an injury. A demand from somebody who only asks stays open for one to six days, by letter for longer. A deed that somebody has begun is over a few hours after you could have been there.

**The door.** When time runs, your doorkeeper decides for each arrival whether to stop the clock. Five things settle it: how much it seems to matter to *them*, their code, up to three standing words from you, how you behaved the last two times they woke you, and whether the last doorkeeper lost the post for holding something back. The door is never empty: if you name nobody, whoever has been longest under your roof keeps it. Four protections keep it fair:

1. An enemy or a fire in sight, a death in your household, a move against your office and the signs of a siege you are part of always stop the clock.
2. Anything held back reaches you within thirty days, with the name of whoever decided and one true reason.
3. A held matter leaves two signs you could have noticed, and both stay readable for thirty days.
4. You can change the standing words, keep an open watch, or change the doorkeeper.

*Fallback, a single switch:* the clock always stops, and the doorkeeper only decides the order. We use it if more than three of ten testers say that the game cheated them. If they say that the doorkeeper let them down, the rule works.

## 2.7 War

Most men stop fighting because they think the men beside them are about to run. So battle runs on the same machinery as everything else: who sees what, what they make of it, and whether they believe the rest will hold. Around it stands what the steppe really fought with.

- **Before the war** you say aloud whom it is against and what would end it. That decides who answers the call, who else takes fright, and where you can stop without looking beaten.
- **A band is real people with real things:** a captain, where the riders come from, how many spare horses, how many arrows, who has armour, how tired the horses are, how long they have ridden together. All of it can be looked at, and there is no single number for strength. Bows, arrows and armour come out of your workshops and are used up.
- **Grass, water and the season** decide how far and how fast. An army has more horses than riders, and it can go only where they can graze.
- **The eve** is four parts of a day: look at the ground, sit with a captain, question a prisoner, be seen sleeping.
- **The plan** gives each part of the line a named captain and one task in one sentence: hold, shoot, draw them on, wait, or strike. And you say what holds for the spoils: each keeps what he grabs, or nobody takes until all is won.
- **The day** is usually five to ten hours. Each hour you see a third of the field, you hear one rider, whose news is an hour old, and you do *one* thing. Then everybody moves at once. When a captain's part is close to breaking, they stop following your sentence and become themselves.
- **Where you stand is seen.** In front the riders near you gain heart, and you can speak only to them. On the hill you see most. If you leave the middle without having told them why, the middle thinks you are running.
- **The evening after** has time for three things, and there are six: the chase, their tents, the khan who will yield only to you, your wounded, the prisoners, the captain claiming the credit. Then the beaten and the shares ([conquest.md](docs/plan/conquest.md), section 5).
- **Walls** are another kind of war. A siege is a race between four things: their food, your food, how long until somebody comes to help them, and how far your works are. At first you can only wait or trick them. Later you have people who build stone throwers.
- **A fight that is already decided** can be given to somebody in one sentence, and comes back as a report.

No one dies by a dice roll at the moment you choose, you included. Most wars should end without a battle, and most sieges end when somebody inside opens something for a reason you could have learned.

*Detail: [war.md](docs/plan/war.md).*

## 2.8 Rivals

**The rulers of 1190 are real, with the lives history gives them, and their characters are dealt** ([steppe.md](docs/plan/steppe.md)). Every one of them plays by your rules: one body, ties, calls, deputies, news that arrives late and wrong. They can do nothing you cannot. A few times a year each looks at what they *believe* about the map and asks how to get the particular thing they want, which comes from their own life. They work out which tie of which neighbour they could cut, replace or wait out, and play the best few plans through in their head. Then they have to win over the people who must carry the plan out. So the second-best plan often wins. Then they commit, and that leaves signs: envoys on roads, horses bought, a daughter called home.

Their code gives them a style, a handle and a weak spot, and their council covers the weak spot, so the loss of one adviser can matter more than a battle. Leagues need somebody who wants one, a stated aim, a commander and an end date, and you can see them forming and split them. A beaten rival stays in the world with memories, skills and children. When a ruler dies, every tie of Word they carried snaps, and three armies may come to the funeral.

Harder difficulty means better councils and faster news for them. It never means free soldiers. The choice is offered when a second reign begins, not before the first.

## 2.9 Many ways to conquer

None of these is named in the game. Players fall into one by solving what is in front of them: beating a neighbour in the field and dividing his people, taking in those who run away from harder lords, helping a stronger khan until he needs you more than you need him, marrying into a people, protecting the traders' road, judging between quarrelling clans, waiting for an old man to die, or taking the emperor's silver to fight his enemies. **Each one ends by succeeding.** The victories stop, and so does the fear. The strong friend begins to see a rival. The high skill is changing what your realm stands on before the old reason runs out.

## 2.10 Chance, and no tree

**Nothing is rolled at the moment you choose.** By then whatever decides the matter is already true somewhere, and most of it you could have found out. Chance enters earlier, in four places:

1. **The deal:** people, codes, wants, secrets, who is angry with whom and why, new in every reign. The land is the same in every reign, because it is real.
2. **The sky:** rain, snow and ice, fixed a season ahead, with signs, the same for everyone. A grass fire belongs here too.
3. **The body:** illness, births, a fall from a horse.
4. **The road:** two plans meeting. Your envoy and the king's hunting party were on the same bridge because each had a reason to be. Nobody could have predicted it, and everybody can explain it.

Every result can be traced back to named causes, or to the sky and the body. Going back to an old copy buys the same rain, and the cloth shows the seam.

**Three guards against the decision tree.** Writers have no field for a consequence, so a branch cannot be written. Every act by anybody goes through the same verbs, so the player can do things no writer thought of. And a nightly test runs the same world twice with one act changed: in most pairs, something the player could see must differ within three months, and nobody may have planned how.

## 2.11 How the job changes, and how it ends

| Years | You are | Scarce | Who can ruin you |
|---|---|---|---|
| 1190 to about 1194 | khan of a few clans who are not sure of you | your own attention | your own chiefs, one stronger neighbour |
| about 1193 to 1200 | khan of two or three peoples | captains, horses after a hard winter | one defeat, two neighbours talking |
| about 1198 to 1208 | the strongest on the steppe, perhaps Great Khan | people you can send | your deputies, your sons, old friends |
| after that | ruler over walled countries as well | the truth, an heir | your generals, your own success |

Nothing of this is announced. When you are plainly strongest, rulers who see no other door come to terms by themselves, so there is no mopping up. Losing your camp is not the end either. Forty tents at a stranger's fire were a strong second beginning for Temüjin himself.

Unless a battle kills you first, you die or step down some time between year 20 and year 35. Then:

1. The cloth is rolled out, and you are asked for the last caption.
2. **They come.** Six to nine people, some of whom you had forgotten, each deciding from what they really hold for or against you. One sews a stitch. One cuts a town out of the cloth. One stands for a while and leaves.
3. **Thirty years run without you,** in the same simulation, on the map. Word goes first. Force goes to whoever commands it. Need and Office mostly stand.
4. The cloth can be turned over. Everything is there: who lied, who covered for you, who tried twice to tell you, what code each of them had.

There is no score. There are two questions, never added together: what became of what you said you came for, and who would come with you again.

## 2.12 The first hour

There is no tutorial. **One page comes before the first decision:** what you are, how many people are yours and what they live from, who decides what, what has happened and how you came to be khan, who is stronger than you and where, and what you can do. It stays within reach for the whole reign as *Your people*. Every later page says in plain words what is going on and what you can do ([PLAIN.md](docs/PLAIN.md)).

Then you are woken at ten in the night, and there are two parts of a night until dawn. Yesterday one of your herders shot a horse thief, and the dead man was the brother of Jamuka, who has more riders than you. Three things need you, and you can be at one of them. At dawn a captain of Jamuka's comes across the ford, and who stands behind you is what the night produced. The next morning you hand out the offices, in the first week you walk through your camp, and before the summer is over you can have won your first neighbour, or lost one of your own clans. *Words, people and the first year: [opening.md](docs/plan/opening.md).*

**Test:** of ten newcomers, eight can say afterwards what uses up time and what happens to things they do not go to, and who is their strongest neighbour and why he is angry. After the first year, six can say why one people follows them.

**What enters when.** Nothing appears before something in the world needs it.

| Entered by | What is new |
|---|---|
| The first night | go, send, leave; the days ahead; one person in two places; the sentence with gaps |
| The first weeks | the offices, the camp and its workshops, the door, letting time run |
| The first season | the count, herds and grass; your table; a stronger khan's request; a first supper; something you begin yourself; a land changes its ruler, and somebody who was there says why |
| The first year | the call; the first war or the first refusal to fight; the shares; the beaten; the reckoning in White Month |
| Years 2 to 5 | a second people and somebody to lead it; a ruler with a council; new skills; people who wear out |
| Later | waves, leagues, the army in thousands, the great assembly, walls and stone throwers, heirs, two more maps |

## 2.13 What it looks, sounds and reads like

**The whole game is one embroidered cloth, and your people stand round it.** You look across a dark table. On the far side sit up to seven people, head and shoulders, close enough to see where they look. Between you lies the map, sewn on dyed cloth. Below it runs the *hem*, where every deed people talk about becomes a small sewn picture on its own scrap of cloth, with a flat caption: NOBODY ASKED THE SMITH. At the right is the door, with the shapes of whoever is waiting. A lamp shows how much of the day is left.

- **Tight stitches mean somebody reliable saw it. Loose stitches mean somebody says so.** When a town leaves you, the thread is pulled out along the road, and the holes stay.
- **The back of the cloth is the truth:** from the first midwinter after a deed you can lift a corner of its picture and see why it happened, as far as it has come out. What somebody still hides is simply missing. At the end nothing is.
- **One program, the stitcher, draws everything** from plain outlines. So the work of many workers looks as if one person had sewn it.
- **The models are textiles from this part of the world:** the embroidered felt carpets of Noin-Ula, found in the mountains north of today's Ulaanbaatar, the felt hangings from Pazyryk in the Altai, the woven portraits found along the Tarim desert. **Everybody will think of the Bayeux embroidery, so these are banned:** a caption that begins with HERE, filling tied down with cross threads, pictures joined in one strip, animals in a margin.
- **Faces are drawn at random and mean nothing.** Posture and gaze mean something.
- **The map is right.** Rivers, lakes and ranges lie where they really lie, and the border of each ruler is the widest seam on the cloth.
- **You will be called something,** and you cannot choose it. By-names come from the deed most retold, separately for each people. In one valley you are the Lawgiver, in the next you are Shut the Gate.
- **The hem is sewn by an old woman with opinions,** and its margin by a child who is nine when you begin and sews the kitchen's gossip as spoons, boots and bent nails. Later the child takes over.
- **Voice:** everybody is understood at the first reading. People say what has happened, what they want and why, in common words, and they differ in what counts for them. Sometimes they are funny, never when somebody is about to lose something. The game's own voice says who somebody is, what is at stake and what happens if you do nothing. It gives no advice and no adjective of character. *The rule for every word: [PLAIN.md](docs/PLAIN.md).*
- **Music:** one piece in seven parts, one part for each place at your table. When you send someone away, their part stops.

The owner has chosen this look. Strangers are asked whether they can read it, and what it reminds them of. *Detail: [look-sound-words.md](docs/plan/look-sound-words.md) and [screens.md](docs/plan/screens.md).*

## 2.14 A real country, and lines we do not cross

**Mongolia in 1190 is somebody's country and somebody's history.** What stands on a page as a fact is true as far as it is known, and what is made up says so. The land, the peoples, the rulers outside your camp, the customs, the tools and the dress are those of the time. Your own people are invented, with names of the time. The bar is [Taste's](docs/taste/): would somebody from Mongolia wince?

**Words.** *Khan* is the one foreign word, explained once as king. Everything else has an English word: tent, great assembly, sworn brother, mare's milk, captain. Never two names on one page that begin alike, and a river says that it is a river.

**The stakes are real.** Camps were burned, people starved, and some of the dead have names. In 1190 people were taken and kept after a war, and the game says so in plain words, through somebody it happened to. You can forbid it, limit it or let it happen. Nobody is ever a price, a store or a button that gives something, no cruelty is shown as a scene, and no screen offers deaths for a gain. Those who pay for a decision have names before it is taken and can do something afterwards. No bonus is named after a killer.

**No people, sex, class or family has a type,** and none is the cruel one or the stupid one. No person who is alive and nobody from the last three hundred years appears. No child is in a romantic or sexual situation, marriages of minors do not exist in this game, and nothing sexual is shown or hinted at.

## 2.15 What it must not slide into

| Easily mistaken for | We share | On our screen this must be different |
|---|---|---|
| Civilization | borders in colours, a capital that grows | nothing is queued or researched with points. A skill comes with a person, and a border moves when somebody accepts it |
| Crusader Kings | marriages, heirs, vassals who leave, real rulers | no trait and no opinion number. You can ask the person who left |
| Total War | a map and battles | you move no unit. You gave each captain one sentence the night before, and the arrows came from your own smiths |
| Age of Empires, Mongol campaign | the same story | nobody tells you what happened next, because it has not |
| King of Dragon Pass | a few people round you, herds, omens | they never advise on a written scene, and there is no list of answers. They carry out your sentence in their own way |
| Anno, The Settlers | chains of goods | you never place a building or balance a chain. You meet whoever holds it up |
| Pentiment | a game drawn as an object of its time | the cloth is evidence, and somebody with opinions sewed it |

## 2.16 The book

**Everything you decide is kept in one book:** what was asked, what you knew, what you said, what you left open, and what came of it, also years later. The pictures on the cloth, the list of decisions and everything between you and one person are three ways into the same book. When the reign ends it is filled in with what was hidden from you, and one page says how you led, counted from your own decisions. Every book stays on a shelf, and two reigns can be laid side by side. *Detail: [record.md](docs/plan/record.md).*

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
| `packages/land` (lands, routes, seasons, herds, works, ties, the wave) | Land | contracts |
| `packages/city` (trades, quarters, skills, the count, what rises to the leader) | Land | contracts |
| `content/city/**` (trades, quarters, skills) | Land, with World's and War's facts | |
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
| `accept/rules/**`, `accept/seen/**` (acceptance tests) | Robots, Proving. `accept/rules/land` is Tempo's, `affairs` Land's and `mind` Proving's, because nobody tests their own work | contracts, whole and the Lab, and robots for the rules |
| `content/lines/**` | Voice (`world/**`, with the names of the months: World. `captions/**`: Chronicle) | |
| `content/world/**` (peoples, customs, place names, and *loose stones*: rare events set loose by conditions, run by Tempo once a month) | World | |
| `content/affairs/**`, with `first-night/**` | Tempo | |
| `content/posts/**` | Mind | |
| `content/motifs/**`, `content/heads/**` | Cloth (`hem/**`, the compositions: Chronicle), Faces | |
| `tuning/<team>.json` | that team, and Balance alone once Direction says so | |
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

*Since 2 January 2027 the tasks of each team are those of section 5. The cards below say what a team is for, what it may decide and when its work is good. Their lists headed "First" are done or replaced.*

*What the owner can play is a* version. *One AI at work, in a thread of its own in this project, is a* worker. *In rules, content and names, wave, thread and wall always mean things in the game.*

Nineteen teams. Each card says what the team is for, what it needs, what it gives, and how we know it is done. **Acceptance tests are written by Proving or Robots, never by the team being tested.** Until Robots exists, Land's proof is checked by Tempo ([land-and-rivals.md](docs/plan/land-and-rivals.md), section 17), Tempo's by Land ([time-and-trouble.md](docs/plan/time-and-trouble.md), section 13) and Mind's by Proving ([people.md](docs/plan/people.md), sections 21 and 22). The checker writes the test from the card and that section before seeing the result, and reaches the package through `part` in `packages/whole`. Until the team says that it is finished, the test stands on main as `it.skip`, because one red test refuses everybody's work. Then the checker runs it, sends the team whatever is red, and takes the skip away once it is green. Everybody may look at any work for inspiration, may build small models and throw them away, and may search the web within the limits in section 6.

## Thirteen teams that start straight away

### 1. Direction (one worker, to the end)
**For:** one game, and not nineteen. Holds the design, decides disputes, cuts things, and says when a version is over.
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
**For:** honest ground to fight over, ties that hold or fail for reasons, and a camp that lives by itself.
**Needs:** `MindApi.hold`, World's 62 lands. **Gives:** travel, seasons, grass, herds, ties, the wave (`packages/land`), and the trades, quarters, matters and skills of the camp (`packages/city`).
**Done so far:** ties and waves, proven without a screen: no mixture is always safe.
**Now:** 1. Ties, routes and the month on the real lands. 2. Herds, grass and hunger by quarter. 3. Six trades with the count. 4. Quarters. 5. Signs and walking in. 6. Matters ([city.md](docs/plan/city.md)).
**Done when** a camp left alone for three peaceful years still stands and has changed in five ways that can be named with a person each, "why?" ends in at most five links at a person, the weather or the player, and the proof of the ties still holds on the new map.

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
**Done when** the first-night test of 2.12 is passed, everything works at 1280 by 640 and by keyboard, and the rules of [screens.md](docs/plan/screens.md) for blind testers hold.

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
**For:** war from where a leader stands, with what the steppe really fought with.
**Needs:** Mind (`fill`, for captains), Land (herds, arrows, roads). **Done so far:** the battle without a screen, the call, the muster, marches, prisoners.
**Now:** 1. The fields of a band, all counted. 2. Five tasks, arrows and horses. 3. The night ride on a small neighbour. 4. The chase, with the rule for the spoils. 5. Months together, training, the great hunt, men of a divided people. 6. Grass, water, ice. Then walls ([war.md](docs/plan/war.md)).
**Done when**, with 1.05 to 1.6 men against one, the smaller side wins 20 to 33 per cent of decided battles for reasons that can be named, no standing plan wins across worlds, a year of good work in the camp can be felt in the field, and testers can say why they lost their last battle.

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

### 19. Robots (one worker, later joined by Balance)
**For:** finding the recipe before a player does.
**Needs:** `whole`. **First:** the monkey, the fixed players, twin runs, `accept/rules/`, the nightly table of section 8. Later the breeder and the chatbot.
**Done when** the table of section 8 is produced every night and each number has an owner.

---

# 5. Order of work

*Rewritten on 2 January 2027. Until then the plan built every part at once and showed the whole only at the end. The owner understood one line in twenty of what came out of that. From now on every version is something the owner plays, and the next one answers what they said.*

## The versions

| Version | The owner can | Ends when |
|---|---|---|
| **0.1.5** | play the last of the old river town, in plain words | it is published. Nothing of the new game is in it |
| **0.1.6 Khan** | read who they are and what they rule, see the real map with every border, live through the first night as khan, give out the offices, walk through the camp and its workshops, win the first neighbour, and read back every decision | eight of ten strangers pass the tests of [opening.md](docs/plan/opening.md), section 5, points 1 to 3, and the three border questions of [conquest.md](docs/plan/conquest.md), section 10 |
| **0.1.7 The first year** | fight the war with Jamuka with bands that are equipped from their own workshops, divide the shares, decide about the beaten, hold the great hunt, answer for their promises in White Month, and see new skills grow | one whole year plays from start to finish without a stand-in, and the camp passes [city.md](docs/plan/city.md), section 13 |
| **0.1.8 The steppe** | conquer all of the first map, be raised to Great Khan, take a fort of the Jin, die, and see thirty years after | a full reign plays to the end. The nightly targets of section 8 hold. Then the ten strangers of section 9 |
| **0.2 The south** | take walled towns with their quarters and trades, and a capital | as 0.1.8, with the second map |
| **0.3 The west** | go as far as Samarkand | as 0.1.8, with the third |

**A version is cut and not delayed.** Each has a list, the list is worked off from the top, and what is not finished moves to the next one. Direction says where the line is.

## 0.1.6, from the top of the list

| | What | Who | Needs |
|---|---|---|---|
| 1 | The first map as data: about sixty lands with real edges, routes, peoples, rulers | World (lands, peoples, rulers), Land (routes, seasons) | the facts on 1190, which are checked |
| 2 | Shared types for lands, borders, titles, calendar. Then goods, camp, visits | Keel | [types page](#the-types) |
| 3 | The map with borders, clear at every size | Cloth, then Screens | 1 |
| 4 | *Your people*, the name, the first night about one shot, the offices on the next morning | World and Voice (words), Tempo (rules), Screens (pages), Court (people) | 1, and the frame of the old first night, which stays |
| 5 | The camp: the month for six trades and five communities, walking in, the count, twelve matters | Land (rules in `packages/city`), Tempo (matters), Voice and World (words), Screens, Cloth and Faces (pictures) | 2 |
| 6 | The book, first version | Chronicle, Screens | 2 |
| 7 | The first neighbour, the Suldus, can be won in four ways: letter, marriage, night ride, battle. Jamuka decides for himself whether he comes, and can be held off in at least three ways. The border moves. What becomes of them | War, Land, Rivals, Court | 1, 2 |
| 8 | The page of skills, to read | War (list), City, Screens | 5 |
| 9 | Strangers read and play it, and what they do not understand is written again | Proving, Taste | all |

## What becomes of the finished work

| Stands as it is | Stands and gets new content or numbers | Goes |
|---|---|---|
| the kernel, acts and facts, replay, saves, the gate, landing and releases | **Land:** ties, doors, waves and the monthly round stay. Herds, grass and winter in place of fields and the harvest. Real lands in place of made ones | the region maker and its list of seeds |
| **Mind:** SHS, reading, deciding, filling gaps, load, silence | **War:** breaths, captains, nerve, the call, ransom and the hour after stay. New: equipment, shooting, drawing on, spare horses, spoils, the beaten, later stone throwers | the river country with its 338 names, five peoples and invented months |
| **Court:** news, posts, hiring, vows, kin | **Tempo:** affairs, door, knots, undertakings and the frame of the first night stay. New: the gate of matters from the camp, demands of 1190 | the warden, the two families, Oxwait |
| **Rivals:** beliefs, councils, plans, leagues, succession | **Screens:** the page with a choice, the sentence, the meeting, the field. New: the map with borders, the camp, the visit, the count, the book | all lines in the old, clever manner |
| **Cloth's** stitcher and **Faces'** people, hands, glances, ageing | **Cloth and Faces:** new map, new dress, riders, workshops | the boats, mills and harbours among the motifs |
| **Robots** and **Proving's** tools, the Lab, **Sound** | **Chronicle:** pictures, backs and by-names stay, the book is new. **Voice:** the engine and the cores of answers stay | |
| [PLAIN.md](docs/PLAIN.md) and *Your town*, which is *Your people* now | **World:** everything new, from real sources | |

**Finished branches land first,** as soon as 0.1.5 is published, because rules that wait on a branch rot: War 150, Mind 137 and Mind 2's 132, Cloth 140, Rivals 2's 139, Chronicle 143 without the captions, Taste 141, Direction 131, then Court and Tempo's rules. **Two do not land:** World's 130 (the old peoples) and Voice's 144 (the old manner; its engine and its good cores are taken out). Land brings its package with the real map and not before.

## The types

What the shared types have to be able to say, and in which order they come, is in the shared folder (`build/direction/plan/types.md`) until Keel has written it into `packages/contracts`. Three steps: lands, borders, titles and the calendar. Then goods, the camp and the visit. Then equipment and the book. Each step lands in one piece in a short contract pause.

## Who works when

About 28 threads can run at once in the project. We stay below that, and nobody is woken without a task that can be finished now.

- **First:** Direction, Keel, World, Land, War, Cloth, Faces, Chronicle, Taste.
- **When 0.1.5 is published:** Screens, Voice, Tempo, Court. Everybody with a finished branch lands it.
- **When the first neighbour can be won:** Rivals, Mind, Proving, Robots.
- **Not now:** Sound (its music of string, reed, drum and drone fits the steppe as it is), Rivals 2, Mind 2, and Harbour between releases.

**What did not wait.** Three questions could have changed the design, so they were answered first, and all three with yes on 2 January (verdict 78): does the camp run for three years without a word from the player and still change in ways one can name (Land)? Does a battle of 400 riders against 600 with arrows, spare horses and a pretended flight have reasons that can be told (War)? Do sixty real lands give a map on which a newcomer sees at once what is whose (Cloth)?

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
| A version is ready | Direction, after writing one line of evidence for each condition into `VERDICTS.md` | to the coordinator: `VERSION <n> READY. Missing: ... Next: ...` |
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

**Once the first year plays, the work turns.** Teams keep their folders, but their missions become nine *situations*, each held by two or three workers from different teams and finished from beginning to end:

| | Situation | Led by, with |
|---|---|---|
| 1 | The first night | Screens, with Tempo and Voice |
| 2 | Hiring among strangers, and who sits beside whom | Court, with Mind and Faces |
| 3 | The hungry winter, and the news nobody brings you | Tempo, with Land and Voice |
| 4 | The battle where they thought you were running | War, with Screens and Cloth |
| 5 | The morning after victory, when everyone wants land | War, with Court and Chronicle |
| 6 | The second people, led by somebody who is not you | Land, with Mind and Voice |
| 7 | The wave, yours and theirs | Land, with Rivals and Cloth |
| 8 | The end, and thirty years without you | Chronicle, with Sound and Faces |
| 9 | A walk through the camp, and the matter you find there | Land, with Tempo, Voice and Cloth |

A situation is finished when a stranger can play it from a prepared save, *and* robots run into it without help in at least three campaigns out of ten. If every team only finishes its own part, no scene in the game gets finished.

**The late game is tested from the start.** Every test that begins on the first night is matched by one that begins from a robot's save in years 3, 8 and 15. Otherwise nobody ever sees year 15.

**Two pages.** Harbour's release page changes with every release and is for our own use. **The owner's page is a second one,** and it gets one build for each version of section 5, sent by the coordinator. A version that cannot load the last one's saves says so before anything else. A private page can lose what the browser stores, so the reign is also kept in the page's own database, as seed and acts, after every midwinter and whenever the page is hidden. On opening, the newer copy wins. If neither works, the page says so and offers the copy as text. A test runs the release inside a frame without downloads or dialogs and with storage that fails, plays the first night, closes, reopens and continues. Two of the ten testers play in that frame.

**The language-model extra** is not part of this plan. If the owner wants it later, it is one small adapter between Voice and the screen: rules decide, the model may only rephrase or read a typed letter, and the game must be complete without it.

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

**Balance alone** changes `tuning/` once the first year plays, always with the table before and after. If no number can fix a problem, the rule is wrong, and Direction decides.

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
| 1 | **Twenty parts, no game.** Everything passes alone and nothing plays | Something playable in main all the time. Every version is a list worked off from the top |
| 2 | **Correct and dull.** Workers satisfy tests and nobody plays | Play before you land. Blind pairs. Taste may refuse |
| 3 | **SHS as a label.** Codes exist and everybody behaves alike | The mild-person comparison, blind identification, a test for every layer, the Lab for the owner |
| 4 | **Too much for one player.** Sixteen systems and a headache | Six rules, the table of what enters when, and the first-night test. A system enters only when one of the eight situations needs it |
| 5 | **A safe mixture of ties exists,** and the whole land game is one recipe | Tested without art, with robots that pay for everything. In a trial, free letters alone raised the share of places held after 15 years from 42 to 89 per cent. Hence riders, paid posts and promises that matter |
| 6 | **Calm.** Thinking is free, so nothing feels urgent | What testers say worries them is compared for every release. If most name nothing, Tempo raises the number of matters that cannot be done later. It never adds a clock |
| 7 | **Realms of glass or of stone.** Waves are hard to tune | The same early test, and numbers in one file |
| 8 | **A manager's game.** Everybody asks the player for something and nobody conquers | Undertakings, the conqueror's way of rising, and two numbers in section 8 that must hold |
| 9 | **The doorkeeper feels like cheating** | Four protections, and one switch to the milder rule |
| 10 | **Machine prose:** smooth, wise, repeated | An editor who only deletes, a banned list, a repetition counter |
| 11 | **The late game nobody saw** | Saves from years 3, 8 and 15 in every test |
| 12 | **Contracts swell** until nobody understands them | One owner, usage files, expiry, contract pauses |
| 13 | **Forgetting.** A replaced worker rebuilds something that was rejected | Numbered verdicts, 40-line boards, short reading lists |
| 14 | **AI judges flatter AI work** | Pairs and never marks, never judged by the maker. The owner is the first real judge |

**Cut in this order if we must:** a rival's cloth, omens as contests, the child's margin, long works other than well, granary and wall, communities from twelve to eight, trades from seventeen to ten, the third map, the second.

**Never cut:** thinking is free and acting costs time, one body, sentences with gaps, the four places where people meet, relations and load, ties and the wave, the muster, reasons you can hear, and the end.

**After this plan.** Before anything is sold: a check of the name, a check of every licence, a store version and a price, all of which the owner decides. Then: starting the next reign forty years later in the same country, as a captain or an heir under whatever became of your realm. Other real places and times: Macedon, Gaul. Generated voices.

---

# 11. Companion files

| File | Holds | For |
|---|---|---|
| [`conquest.md`](docs/plan/conquest.md) | **The main line:** who you are, titles, borders, a year of conquest, the beaten, eighteen rules, three maps | everybody, first |
| [`steppe.md`](docs/plan/steppe.md) | The map, days and seasons, why every neighbour is a different problem, and sixteen true things that make a decision harder | World, Land, Rivals, Cloth |
| [`opening.md`](docs/plan/opening.md) | *Your people*, the first night, the first weeks, the first people | World, Voice, Tempo, Court, Screens |
| [`city.md`](docs/plan/city.md) | The camp: the month, trades, quarters, walking in, what reaches the khan, skills, from camp to capital | Land, Tempo, Court, World, Screens, Cloth |
| [`record.md`](docs/plan/record.md) | The book of every decision, *How you led*, past reigns | Chronicle, Screens |
| [`packages/contracts`](packages/contracts/src/index.ts) | Types, version 1, compiles in strict mode | everybody who writes code |
| [`time-and-trouble.md`](docs/plan/time-and-trouble.md) | The kernel loop, costs in time, gears, affairs, undertakings, knots, the door, the first night | Tempo, Keel, Screens |
| [`people.md`](docs/plan/people.md) | From code to person, reading, deciding, filling gaps, load, relations, hiring, silence | Mind, Court, Voice |
| [`land-and-rivals.md`](docs/plan/land-and-rivals.md) | Ties, waves, deputies, how rulers think, leagues, succession | Land, Rivals |
| [`war.md`](docs/plan/war.md) | The call, marches, the battle hour by hour, the evening after | War, Screens |
| [`look-sound-words.md`](docs/plan/look-sound-words.md) | Cloth, thread, colour, faces, hem, by-names, music, rules of a line, peoples and customs | Cloth, Faces, Voice, Chronicle, Sound, World, Taste |
| [`screens.md`](docs/plan/screens.md) | Every screen, the sentence builder, the first night step by step, rules for keyboard and blind testers | Screens, Proving |
| [`things.md`](docs/taste/things.md), [`banned.json`](docs/taste/banned.json) | What exists in this world, and what no text or picture may contain | everybody who writes or draws |
