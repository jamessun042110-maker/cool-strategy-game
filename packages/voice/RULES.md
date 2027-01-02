# How to write a line

*For Voice and everybody who writes words for the game. People who played version 0.1.4 did not understand what the characters were saying. This page replaces everything that stood here before.*

## 1. The one rule

**Somebody who reads a line once, quickly, and knows nothing about our world can say who is meant, what has happened, what this person wants, and what they themselves can do now.** If a line is beautiful and fails this, it goes.

- **Say it outright, and first.** What happened, then what they want. Yes sounds like yes and no like no.
- **Name things.** No *they*, *it* or *that* without its noun nearby. A person is a name and a job ("Chagan, the chief of your proudest clan") until the player has spoken with them. Not more than three new names on a page.
- **Words that everybody uses.** One thing has one word, always the same. A rare word is explained where it stands, or it is not used.
- **Short, whole sentences**, rarely over eighteen words. Two to four of them, fifty words at most.
- **No riddles.** No sayings, no comparisons, no half sentences, no hints. Somebody who has a secret says that they can't talk about it, or says it to you alone.
- **Buttons are sentences that you say,** or say plainly what you do. Small type beside them says what comes of it, and it is never left out. It gives no advice.
- **If nothing is done,** the page says what happens then.

## 2. Nothing but the truth

You never know where a line will be used, only its key and its conditions. So a line contains only what its **key** guarantees (section 4), what its **conditions** guarantee (`did=judged`: the thing behind it was a judgement), and what its **slots** say, because the rules fill them with what the speaker has heard.

Everything else is a lie waiting to be caught. No number, name, relation, place, death, date or promise unless a slot brings it. No offer that the rules do not know: "bring me ten horses and I'll do it" makes the player go and fetch ten horses. A `because` line gives the reason and never the answer, because the same reason can stand behind a yes and a no.

## 3. What is left of a character when everybody speaks plainly

Not how they talk. What they **look at, ask for and hold on to**. The letters decide how long they speak, and the type decides this:

| Type | Sees first | Asks for | Holds on to |
|---|---|---|---|
| LSI | whether it is as it was agreed | a clear order, and who is responsible | what was agreed |
| LII | the mistake in the plan | a reason that makes sense | what is right, whoever says it |
| ILE | another way to do it | to try it | the new idea |
| IEE | who would be good at it | a good word, and somebody to go with | not shutting anybody out |
| SEI | who is cold, hungry or left out | rest, and no quarrel | that nobody gets hurt |
| SLI | how it is made, and whether it holds | to be left alone with the work | the simple way |
| ESE | who has not been asked | that everybody is there | that nobody is forgotten |
| EIE | how people will tell it | to be seen and heard | what people will remember |
| SLE | who is strong, and who is weak | men, and a free hand | what they have taken |
| SEE | whom one has to know | a favour in return | their good name |
| IEI | how it will end | time, and somebody to lean on | the right moment |
| ILI | what went wrong the last time | proof, and a way out | being careful |
| LIE | what it costs and brings in | leave to start at once | what pays off |
| LSE | where the work is stuck | tools, and no talk | that it is done properly |
| ESI | who did what to whose people | protection for their own | their own people |
| EII | whether it was honest | an honest answer | their conscience |

One line of this kind for each type is enough in a family, with `type=`. Everybody can say all the others.

## 4. Keys, and what is true under each

Slots are finished words. `{who}` is always a third person with a name, `{he} {him} {his}` theirs, `{kin}` "my sister" if they are the speaker's. `{deed}` is a whole clause in the past: "you judged Teske". `{word}` is what was promised: "Cold Kitchen would get forty sacks". `{do}` is what is asked now: "open the gate", `{thing}` what it is about. `{place}` a town, `{at}` "at Cold Kitchen", `{when}` "on the 9th", `{n}` a number in words, `{amount}` "twenty-eight sacks", `{short}` how many are missing. `{ask}` what the speaker wants instead: "I get forty sacks". `{hope} {fear} {line}` clauses from the speaker's own life, each only under the reason of that name.

In news and reasons `{doer}` is who did it, as a subject, and `{other}` whom it was done to: "you" or a name. Only a verb in the past that is the same for everybody may follow: "{doer} said", never "{doer} was". Of a promise `{amount}` is what was said ("forty sacks"), `{got}` what came of it ("twenty-eight"), and `{place}` whom it was for.

"They say", "I've heard" and the like need `did=told`: whoever was there does not say so of what they did themselves.

A line with a slot is passed over when the slot cannot be filled. In every family at least one line has no slot and no condition, so that nobody falls silent. The engine takes the line that tells the most of what is known, so the others are only heard when nothing is known.

| Family | What is true |
|---|---|
| `answer.refuses` | They were asked for something and will not do it. With `reason=...` the line holds that reason too, and nothing is added |
| `answer.as-you-would` | They will do it as you said. The same line is used by people who will hardly do it |
| `answer.own-way` | They will do it, but in another way than you said. How is not known |
| `answer.usual` | They will do it as it is always done, without interest |
| `answer.asks-for` | They will do it if `{ask}` |
| `answer.stalls` | Neither yes nor no. They say that they need time |
| `answer.leaves` | They refuse and are leaving your service now |
| `because.want` | What you ask brings `{hope}` nearer |
| `because.fear` | It brings `{fear}` nearer |
| `because.owed` | They owe you something. `{deed}` is what you did for them |
| `because.injury` | You harmed them and have not made it good. `{deed}` |
| `because.kept-word` | They saw you keep your word when it hurt you |
| `because.broken-word` | You broke your word to them, or told them something false |
| `because.trusted-agrees` | Somebody they trust has agreed. `{who}` |
| `because.hurts-loved` | It hurts somebody they care for. `{who}`, sometimes `{kin}` |
| `because.others-will` | They believe that people they watch will go along |
| `because.others-punished` | They saw somebody punished for the same. `{who}` |
| `because.sentence-good`, `because.sentence-bad` | What they think of you, resting on `{deed}` |
| `because.line` | It is something they never do. `{line}` |
| `because.cannot` | They are not able to |
| `because.manner` | How you asked decided it. What was loud in your asking is the function in the key: F pressure, S bodily ease or want, E a show, R closeness or coldness, I openness or vagueness, T haste or waiting, P gain or cost, L rule or order |
| `because.habit` | It has always been done so. Of a town that stays, for example. In an answer to you this reason is `because.theirs` |
| `because.theirs` | It is their work anyway, because of what they are over or whom they lead. It must fit after a yes, a delay and a no |
| `because.asked` | You asked, and nothing weighs for it or against it. Nobody adds this to an answer. It is only said after *Why?* |
| `because.out-of-reach` | What you did or ask for puts what they want further away. `{hope}` |
| `because.load` | They are worn out, and say so |
| `because.tie` | They answer to somebody else, and it holds |
| `because.burden` | You have drawn more from them than custom allows, or put something on them |
| `because.others-gone` | Others have left already |
| `because.presence` | Two sides face each other, and one has far more hands |
| `because.door` | Somebody else would take them in |
| `because.order` | It followed from what the order said, or did not say. In an answer to you this reason is `because.asked` |
| `why.bent.<reason>` | Why they did it otherwise than you said: `order` (you left something out, and they filled it), `habit` (one part the way they always do it), `manner` (as they believe you would have done it), `want` (it also serves them), `load` (the least that would do). Without a line of its own it goes by the `because` of that reason, last to `why.bent`, which is true of every change |
| `because.season` | The time of year or the weather decided it |
| `quiet.<reason>` | They kept something back from you and now say why: fear, kindness, protecting, self (their own mistake), purpose (it served them), ordered |
| `sentence.<Fn><place>.<good or bad>` | What they say about you to others. "You" are `{you}` or *the warden* here, never *you* |
| `done.<aim>`, `bent.<aim>` | They carried out an order of yours, or did it otherwise |
| `tell.<fact>` | They bring you this news. `{deed}` |
| `tell.small` | Any news of every day: somebody came, set out, asked, was told. It never makes much of it. `tell.any` is for what somebody would stand outside your door with |
| `bent.part.<aim, who, where, what, means, day, do-not>` | One part of your order came otherwise. `{was}` is what you said, `{is}` what they did instead |
| `done.gap.<aim, who, where, what, means, do-not>` | You had left that part open. `{is}` is what they decided |
| `say.<verb>` | They come to you with this on their own account |
| `thing.<fact>` | What a fact is called when one asks about it: "the answer Hesk gave". One without a slot for each kind |
| `end.visit.<cut, unpicked, mended, sewed, stood>` | At the end of the game somebody stands before the cloth and does this to it. You are dead or gone. `{deed}` is what they hold for or against you |
| `end.again.<yes, no, unsure>` | The last page: would they come along again? They speak to you, and it is the last thing anybody says to the player |
| `ask.<quiet, in-your-name, woken, bargain>` | A real question to you: may it stay between us, was I right to promise that `{give}` in your name, should I have knocked, will you if `{ask}`. **Each comes with a `.yes` and a `.no`, which are your own words**, and the check fails without them. A line that asks you for something you cannot answer with a button does not belong in any other family either |
| `again` | You asked the same thing twice in one talk, and they have said it already |
| `unknown.ask`, `unknown.ask.who` | They really do not know. `{who}` might, who is over `{post}` |
| `custom.follows-<x>` | Who follows a ruler. `.plain` explains it to you, `.told` is their reason. No slots |
| `sign.*` | Something anybody could notice. Nobody says it, so it has no "I". It gives nothing away, and it could be innocent |

The function in `because.<kind>.<Fn><place>` is found by the rules: of the functions that go with a kind, the one that stands furthest to the front in the person. So one kind has one cell for each type, and two types share it. Give a line `type=` whenever only one of the two would say it.

## 5. How it goes into the game

Write plain text, one line each, `key | text` or `key | text | type=LSI`, and run it through `lab/lines.ts`:

`node packages/voice/lab/lines.ts check draft.txt` finds what a script can find: a slot that is never filled, a name or a relation you made up, a sentence that is too long. `add content/lines/<file>.json draft.txt` puts them into the game.

Then somebody who has not seen them reads them once and says what they mean. Nobody judges their own lines. Nine of ten have to be understood at one reading.

The opening stands in `content/lines/opening/`: who your people are, the first night, the jobs on the next morning. Its keys belong to the rules of Tempo, its sentences to Voice.
