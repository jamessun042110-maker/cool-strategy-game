# The forty customs, exactly

For the teams that own a hook. Each campaign deals ten of these. A custom belongs to one people, unless the last column says otherwise. `rule` is the id, and names a function in the `usages/` folder of the package that owns the hook. Numbers here are first guesses and belong in `tuning/<team>.json`.

*Changed on 27 December, after every row had been read against the plan and the contracts. Nobody had built one yet. What needs something that does not exist stands at the end.*

**What every custom must do.**

- It can be used as well as broken. The column *used* says what somebody gains who knows it, and it has a price. What costs nothing is done by everybody every time, and is no custom but a chore.
- Nobody explains it before it matters. Whoever plays learns it from a line, from a neighbour, or by breaking it.
- The first time in a campaign that somebody unknowing is about to break one, a person in the room who knows it may say the `told` line, if they are at rung 1 or 2 with the leader. No box and no warning sign.
- A broken custom is a fact with the kind of its harm, and its reason carries a `.broken` line. The usual injury has size 1. Where a row says *serious*, 2. A burden lasts a year where nothing else stands.
- Both sides judge by their own people's customs. A captain of the Sail Roofs who swore without a cord believes they are free, and the Immery judge who heard it believes they are bound. That is worth more than either custom alone.
- Nobody is their own judge. Where the leader speaks for the place, the eldest person present says whether a custom was broken. For everybody but the leader that word is enough to mend it. The leader has to pay or do something.
- People act on what they have heard. *Every place of this people* always means every place that has heard of it.

**Three keys each,** in [`content/lines/world/customs.json`](../lines/world/customs.json). `Usage.told` and `Usage.broken` name the first and the last. The middle one follows the same pattern, because it must never come from the people themselves:

| Key | Who says it | When |
|---|---|---|
| `custom.<id>.told` | one of the people themselves, twice as often as the next | it comes up. They take it for granted, so they do not explain |
| `custom.<id>.plain` | somebody of another people, or the lamp-bearer | the leader asks what was meant, or `ask` with the aim `find-out` |
| `custom.<id>.broken` | whoever was wronged | it was broken. It stands in `Reason.line` |

## Court: `vow`

A vow here is an oath or a promise. Threats, treaties, forecasts and the promise in a call stand as they are. **A function of this hook gets a vow and a person, and says whether for that person it is open, kept, broken or nothing.** `Vow.state` keeps what the words say.

`set: oath` stands on `bread-oath`, `cord` and `running-water`. No people has two of them.

| Rule | Exactly | Used | Broken when |
|---|---|---|---|
| `bread-oath` | a vow made with one of them binds only if it was made at the table, in the same watch as a meal (`see`) that both had there. Otherwise they do not hold it as given, and it neither ties nor can be broken | offer food first, which costs the watch. Or see that nobody has eaten, and be free | the leader calls in, or complains of, an oath sworn hungry |
| `cord` | a vow exists for them once whoever swore has tied a cord for it: a `show` with `about` the vow, to the one it was made to, in the same meeting, one breath. Whoever got it can `show` it again, and then everybody who sees it holds the vow as known (`guessed` becomes `counted`) | show one person's cord to another as proof | a vow with a cord is broken: serious, and everybody who saw the cord is a witness |
| `until-when` | a vow without `until` ends for them 360 days after it was made, and for them no word is broken. One with `until` holds to its day | name the day. Or do not, and let it die | the leader holds them to one that has ended |
| `young-witness` | a vow heard by somebody under 20 outlives a death on either side: it passes to `Power.heir`, or for anybody else to the eldest living child. Without such a witness, or without an heir, it ends | have the child in the room, or send them out | an heir is held to a vow that nobody young heard |

## Court: `delay`

`set: news` stands on `market-news` and `smoke-line`.

| Rule | Exactly | Used | Broken when |
|---|---|---|---|
| `market-news` | talk of anything that harms the place rests there until the next market day, 5 days at most, and then everybody in it knows it at once. Letters, whoever saw it, and the four kinds that always stop the clock do not wait. A death follows `death-walks`, if they have that too. Market day is every seventh day, counted from the first day of the campaign | be there on market day. Or act in the days between | the leader tells bad news aloud to more than two people before market day |
| `death-walks` | news that a holder, a ruler or one of their house has died travels on foot, without the day of rest at each stop, by one of the family. Riders who know it do not say it, only that somebody is on the way. The leader hears of their own kin and household at once | you have the days until they arrive, and so has everybody who can guess | the leader, or somebody sent by them, tells it first |
| `smoke-line` | a raid, a fire or a host within one marching day of one of their places is known the same day in all their places within 2 days' ride, as `guessed`, without who, how many or why. The rest comes at the usual pace. If a guard from elsewhere keeps the wall, the smoke goes only if its captain was told `send-word` | from a place of theirs you see trouble early, and as little of it | a place of theirs has a guard of yours and was raided, and its captain had no such order |

## War: `call`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `first-hay` | a call that asks for a march before month 4, the first hay, is answered `excuse`, whatever the margins say, and nobody is injured. The defence of one's own place is no march | march early with the paid guard and hired men, while nobody in the country can call anybody, your own town included | never. Nobody thinks the worse of who asked | `all` |
| `asked-in-person` | a call by rider or letter gets `short` at best. If the leader was face to face with their holder in the 90 days before, the answer is the one it would be without this custom, and for every six men who come there is a seventh | a round in spring is worth a seventh of an army, and costs the days | never. They only send fewer | |
| `shares-first` | a call without a named `share` in `Act.give` is answered `excuse`. With one, the answer is the one it would be without this custom. It is spoils only once it has been handed over. If they are more than half of the men, a share under half is answered as if none had been named | name it early, while nobody knows yet what there will be to share, and small | they were called without shares and hear afterwards that others were promised some | |
| `no-two-quarrels` | whoever has heard that somebody is called too from whom they have an open injury answers `excuse`, and the reason names that person. If the quarrel is mended before the day, the answer is given again | mend it and gain two bands. Or call the one and be rid of the other for the summer | they were not told, and find out on the way or at the muster. Their band goes home that day | |

## Rivals: `heir`

These change who may follow. They apply to the leader's house too if the seat stands among this people.

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `walks-bounds` | a new ruler must have been in each place of this people within 360 days of being named (`came`). A place not visited may choose again as at the funeral: anybody custom could have named may claim it, and holder and voice answer to the claimant with the best margin | be the one who came. Or keep a rival busy for a year | the day passes. No injury, they are simply free | `settled` |
| `at-the-bier` | whoever is not at the seat on day 10 cannot be named, and their claim starts one lower everywhere among this people. The poles go to the four nearest in kin among those who are there, then to heads of powers, the one with the longest way first. `ruler.named` has them in `who`. A head of a power who carried one and came at least five days for it counts one deed for Name with them | ride. Or be the reason somebody comes a day late | somebody is named who was not there | |
| `year-of-two` | for 360 days after `ruler.named` the dead ruler's living partner, or else the eldest adult who lived under that roof, counts as ruling beside the heir. `Power.head` is the heir. Oaths to the dead, and theirs to others, last that long, also where nobody young heard them. Whoever is called by the heir answers `excuse`, unless the other one stands in `before` and the call is against somebody who attacked them (War asks this rule) | they cannot attack you in that year. But an attack on them is a burden for a year for whoever ordered it, in every place of this people (Land asks this rule) | one of the two is sent away before the year is out: serious | |

## Land: `tie`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `running-water` | (`set: oath`) an oath sworn on a bridge, a ford, a boat or a bank counts as it would. One sworn elsewhere is thin and stays thin. One by letter is nothing | crossings are where peoples are won | the leader calls in an oath sworn indoors or by letter | |
| `widows-year` | Office outlives a dead post-holder by 360 days, if an adult of the household carries on. They have the post with their own skill, it is paid as before, and the years of the dead count as theirs | leave the post and keep the tie. Or use the year to find somebody | the post is given away within the year | |
| `menders-toll` | whoever's hands last worked on a work carries its Need, whoever's land it stands on, and half its toll goes with it (Land's month step asks this rule). A finished work that is three years old can be mended by anybody with the aim `build`, for a quarter of its hand-months and no silver. That makes `work.done` and sets `since` and `inCharge` anew | send hands to mend a rival's bridge | the toll is taken by somebody who did not mend it | `settled` |
| `carried-fire` | a new settlement takes its fire from the place its first households came from (the first `moved-house` to empty land). It owes thin Word to whatever power that place answers to, for 10 years, and firm Word while its holder or voice is kin of that place's holder. Land keeps the id of that `moved-house` | settle from the place you hold best, although it is the one that will miss the hands | settlers from several places are sent at once, and nobody's fire came first | |
| `wintered-men` | a garrison that was there from month 10 to 12 is no burden from then on, also where `open-gate` or `iron-outside` would make it one (`burdens` asks this rule first). One in four of its men has married or taken work there. It counts as men of the place: under its holder, and at Force for the leader only half | a garrison that costs no good will, and is half yours | they are marched off within the year: injury for the place, and one man in ten stays behind | |

## Land: `burden`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `open-gate` | in a town that opened its gate within three years, strangers quartered for a year count as two burdens, and its holder and wall stay as they were | a town of this people that has heard of it counts it as `kept-word` when your standing offer is put to it | a garrison over one man in ten households is put on that wall | `settled` |
| `notice` | a raid, a levy or a collection announced at least 5 days before is the ordinary injury at most. Without notice it is a burden for a year in every place of this people | send the letter and nobody is hurt. One time in three (dice, keyed to the raid) they do not believe the day, and everything is there. Otherwise the people are gone with the larders, and a raid takes only half of what is in the store (War asks this rule) | it was done without notice | |
| `count-smokes` | a `count` or an `ask` with `about` `s:hands` is a burden for the voice, for a year. A `count` with `about` the place itself counts its smokes: `households` comes back `guessed`, within a fifth, for a watch | a guess is enough for bread. Whoever wants the exact number pays for it | heads are counted | |
| `forty-days` | a place whose holder died is left alone for 40 days: no attack, no collection, no post given or taken. The 30 days in which its ruler has to name the next holder begin on day 40, and until then the voice reckons alone. Whoever does it anyway injures the holder and voice of every place that watches it | nobody else may touch it either. Go yourself and sit with them for ten days, that counts as a deed for Name | it is done: serious | |
| `asked-water` | a band that stops at one of their camps, when its holder was not asked before it arrived (`ask`, by rider or face to face), is a burden at all their camps for a year. Asked for, it is none | a rider sent ahead, one of your four, saves you a burden in every camp. It also tells them that you are coming | it is not asked for | `moving` |
| `iron-outside` | whoever enters one of their places while a band of theirs is in it has no `presence` there and adds a burden for a season. The ten companions are no band. For whoever comes without one, `presence` lasts 30 days beyond the stay instead of 10 | go in without your guard. It is also the easiest day to seize you | armed men sleep inside the wall or the ring | |

## Land: `door`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `salt-passes` | whoever's holder had an evening at a ruler's table within 360 days has that ruler as a door, at any distance, and also if that ruler has never taken a place in. An open treaty or an unrepaired injury still shuts it. An evening belongs to one person (time-and-trouble.md, section 3). Whoever else is at the table is company, and it opens no door for them | give one of your evenings to the holder of somebody else's place | the guest comes and is refused | |
| `owing-shuts` | a power to which holder or voice owes a debt of size 2 or more is no door for them, however near and however kind, and also if the holder has had an evening at its table | see that your neighbour's kindness is not paid back. Or give your own people what they need to return it: a `share` of size 2 or more from you to the creditor, with the debt as its `why`, spends it | a creditor presses them to come over: the debt is counted as paid, and their door is shut for a year | |

## Land: `draw`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `field-tenth` | the ruler's share of the tenth can be drawn only on the last day of month 7, out of what the month step has just brought in, by somebody of the ruler's who is in the place that day. Afterwards it is theirs | have your collectors on the road before the cut | it is fetched later: more than custom, whatever the amount | `settled` |
| `own-scales` | a draw by a carrier of another people brings 8 of 10, and the other two stay in the place's store. If the carrier is one of theirs it brings all of it | give the weighing to one of them. It is also Office | a second draw by a stranger's hand fetches what was missing from the first | |
| `seed-jar` | the last sack a household in the store is the jar. `Stock` shows it with the rest, and `share`, `feed`, `spend` and `collect` stop above it, unless the sentence names it (`about` the spot `/jar`) | do not reckon with it. Once a `store.short` has been made there, the holder may open it themselves, and then everybody knows how bad it is | anybody but the holder touches it: serious, for holder and voice | |

## Mind: `silence`

| Rule | Exactly | Used | Broken when |
|---|---|---|---|
| `guest-stool` | on the first night of month 11, if the leader is at home and a seat is empty, one of this people comes unasked and takes it: whoever within a day's way keeps the most from the leader. They are on rung 1 for everything they know and did. It may not be answered with a judgement, a dismissal or a withdrawn post | be at home on that night, and leave the stool empty | anything said there is acted on against them within 60 days: serious, and nobody sits there for three years |
| `eaten-here` | whoever had an evening at the leader's table within 360 days is at rung 2 at worst about a plan against them. Asked alone, they say it. They still carry it out. It binds only the one whose evening it was, not the company at the table | an evening before the season, and a question alone afterwards | they are asked in front of others, and have to deny it |
| `wash-stones` | asked before noon at the spot `/stones`, about anything that is not their own doing, they are one rung better. The leader may send somebody of their people to listen instead | somebody at the stones every morning is an eye in the place, and is not doing anything else | within 30 days the leader says who said it, or gives that fact as the `why` of an act while they are the only one the leader has it from |
| `bearers-bowl` | a bearer of bad news who is given a watch at the table (`see`) before they speak says all of it, and the next one person who has something bad to tell in that place, within 90 days, starts one rung better | it costs a watch in which you do not yet know what has happened | the news is taken standing: the bearer keeps back the worst part, and says so later |

## Mind: `decide`

`set: answer` stands on `third-no` and `night-between`. No people has both. **`read` asks the same function what a fact leaves behind in somebody:** a debt, an injury, a mending.

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `seven-names` | every seventh year from birth they take a new by-name, on the first day of month 1, and no debt of theirs from before is owed any more, in either direction. Injuries, vows and ties stay | lend in the first year of a name. Mend what no silver can mend before the seventh | an old debt is called in | |
| `dead-in-court` | on the last day of month 9 anybody may bring one charge against anybody, dead, in office, or the leader, and nobody answers more than one a year. The voice of the place where it is heard judges. Whoever comes, answers and carries out the verdict has that one injury mended for all who were there | bring your own worst deed yourself, if you can bear what they ask for it | the leader was charged and stayed away. The injury counts one more | |
| `third-no` | the first two answers to an offer or a request about one thing within 90 days are a polite no, whatever they mean. Nothing follows from them, and the price does not rise. The third is what `decide` says. Calls, orders and offers under siege are answered at once | ask again, a watch later. And do not ride home after one no | the third was a no, and they are asked a fourth time | |
| `night-between` | an ask of size 2 or more is answered the next morning. Asked that day, they say so. Pressed, they refuse, and the ask costs one more from then on | ask a day early. What weighed on them in the evening has been slept over: the step of the asking does not count in the morning | they are pressed on the same day | |
| `even-hands` | whatever the creditor asks for within 90 days gets at least `own-way`, and the debt is spent. After 90 days it is gone, because they have returned it in some other shape. While one is open, a second gift is refused, and it is an injury | give when you can use something of theirs. Ask for it before they have thought of something | a second gift | |
| `day-in-the-door` | a leader who keeps a watch open (`see` with nobody named) at the spot `/door` of somebody they injured, from first light, with no band in the place, says nothing to anybody and stays until dark, has one injury of any size mended with that person. Once for each person, and it is seen by all who pass | it costs a day, and everybody who passes knows why you stand there | they leave before dusk | |

## What a deal of ten should look like

At least one `vow` or `tie`, one `call` or `heir`, one `silence` or `delay`, and one `decide`. At most three of one hook. No people more than four, and none without two. Of `set` and `of` see the contract.

## What does not exist yet

Whoever builds the row writes to Keel first. Until then the row is left out of the deal.

| For | Is missing |
|---|---|
| all four `vow` rows | Court's own `CourtApi.binds(vow, who, s)`. The contract has it, and until Court does, `vow.by === who` |
| `year-of-two`, `notice`, `menders-toll`, `wintered-men` | one package asks a rule that belongs to another. A `Usage` has one hook, so the rule answers there, and the others ask through that package's service |
| `at-the-bier` | who carried, in `who` of `ruler.named` |
| `seed-jar`, `wash-stones`, `day-in-the-door` | the spots `/jar`, `/stones` and `/door`. The contract allows them, so whoever builds the custom asks Land for its spot |
