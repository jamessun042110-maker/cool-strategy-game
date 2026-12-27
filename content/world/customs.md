# The forty customs, exactly

For the teams that own a hook. Each campaign deals ten of these. A custom belongs to one people, unless the last column says otherwise. `rule` is the id, and names a function in the `usages/` folder of the package that owns the hook. Numbers here are first guesses and belong in `tuning/<team>.json`.

**What every custom must do.**

- It can be used as well as broken. The column *used* says what somebody gains who knows it.
- Nobody explains it before it matters. Whoever plays learns it from a line, from a neighbour, or by breaking it.
- The first time in a campaign that somebody unknowing is about to break one, a person in the room who knows it may say the `told` line, if they are at rung 1 or 2 with the leader. No box and no warning sign.
- A broken custom is a fact with the kind of its harm, and its reason carries a `.broken` line. The usual injury has size 1. Where a row says *serious*, 2.
- Both sides judge by their own people's customs. A Salt captain who swore without a cord believes they are free, and the River keeper who heard it believes they are bound. That is worth more than either custom alone.

**Three keys each,** in [`content/lines/world/customs.json`](../lines/world/customs.json). `Usage.told` and `Usage.broken` name the first and the last. The middle one follows the same pattern, because it must never come from the people themselves:

| Key | Who says it | When |
|---|---|---|
| `custom.<id>.told` | one of the people themselves, twice as often as the next | it comes up. They take it for granted, so they do not explain |
| `custom.<id>.plain` | somebody of another people, or the lamp-bearer | the leader asks what was meant, or `ask` with the aim `learn` |
| `custom.<id>.broken` | whoever was wronged | it was broken. It stands in `Reason.line` |

## Court: `vow`

`set: oath` stands on `bread-oath`, `cord` and `running-water`. No people has two of them.

| Rule | Exactly | Used | Broken when |
|---|---|---|---|
| `bread-oath` | a vow made with one of them binds only if both ate in the same watch, in the same room. Otherwise they do not hold it as given, and it neither ties nor can be broken | offer food first. Or see that nobody has eaten, and be free | the leader calls in, or complains of, an oath sworn hungry |
| `cord` | a vow exists for them once a cord is tied, and that costs two minutes. Whoever has the cord can show it, and then everybody who sees it holds the vow as known (`guessed` becomes `counted`) | show one person's cord to another as proof | a vow with a cord is broken: serious, and everybody who saw the cord is a witness |
| `until-when` | a vow without `until` ends for them after 360 days, without a broken word on either side. One with `until` counts one step firmer in the 60 days after it was made | name the day. Or do not, and let it die | the leader holds them to one that has ended |
| `young-witness` | a vow heard by somebody under 20 also binds the heir of whoever swore. Without one it ends with them | have the child in the room, or send them out | an heir is held to a vow that nobody young heard |

## Court: `delay`

`set: news` stands on `market-news` and `smoke-line`.

| Rule | Exactly | Used | Broken when |
|---|---|---|---|
| `market-news` | whatever harms the place rests there up to 5 days, until the next market day, and then everybody in it knows it at once. Market day is the day of the month that divides by 6 | be there on market day. Or act in the days between | the leader tells bad news aloud to more than two people before market day |
| `death-walks` | news that a holder, a ruler or one of their house has died travels at 20 minutes a kilometre, by one of the family on foot. Riders who know it do not say it, only that somebody is on the way | you have the days until they arrive, and so has everybody who can guess | the leader, or somebody sent by them, tells it first |
| `smoke-line` | a raid, a fire or a host seen near one of their places is known the same day in all their places within 2 days' ride, as `guessed`, without who, how many or why. The rest comes at the usual pace | from a place of theirs you see trouble early, and as little of it | a place of theirs has a guard of yours, was raided, and sent no smoke |

## War: `call`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `first-hay` | a call that asks them to march before month 4, the first hay, is answered `excuse`, whatever their margins say, and nobody is injured. The defence of their own place is no march | march early against those who have this custom, without theirs beside you | never. Nobody thinks the worse of who asked | `all` |
| `asked-in-person` | a call by rider or letter gets `short` at best. If the leader was face to face with their holder in the 90 days before, the answer is the one the margins give, and a sixth more men | a round in spring is worth a sixth of an army | never. They only send fewer | |
| `shares-first` | a call without a named `share` is answered `excuse`. With one it counts as spoils from the day of the call, and half of it must be theirs instead of a third if they are more than half of the men | say a small share early instead of a large one late | they were called without shares and hear afterwards that others were promised some | |
| `no-two-quarrels` | whoever has an open injury from somebody else who is called answers `excuse`, and the reason names that person. If the quarrel is mended before the day, the answer is given again | mend it and gain two bands. Or call the one and be rid of the other for the summer | both are called, both come, and stand next to each other in the line: from then on each gives way to the other's bank | |

## Rivals: `heir`

These change who may follow. They apply to the leader's house too if the seat stands among this people.

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `walks-bounds` | a new ruler must have been in each place of this people within 360 days. A place not visited stops owing Word, and the holder may choose again without breaking anything | be the one who came. Or keep a rival busy for a year | the day passes. No injury, the tie is simply gone | `settled` |
| `at-the-bier` | whoever is not at the seat on day 10 cannot be named, and their claim starts one lower everywhere among this people. Whoever carried a pole counts one deed for Name with them | ride. Or be the reason somebody comes a day late | somebody is named who was not there | |
| `year-of-two` | the partner, or else the eldest of the household, rules beside the heir for 360 days. Oaths to the dead last that long. Neither may begin a war, and a call by one alone is answered `excuse` | an attack on them in that year is a `burden` for whoever ordered it, in every place of this people. For the heir it is time to win Word | one of the two is sent away before the year is out: serious | |

## Land: `tie`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `running-water` | (`set: oath`) an oath sworn on a bridge, a ford, a boat or a bank counts as it would. One sworn elsewhere is thin and stays thin. One by letter is nothing | crossings are where peoples are won | the leader calls in an oath sworn indoors or by letter | |
| `widows-year` | Office outlives a dead post-holder by 360 days, if somebody of the household carries on. The post is done with `needs` one lower, and paid as before | leave the post and keep the tie. Or use the year to find somebody | the post is given away within the year | |
| `menders-toll` | whoever last mended or built a work carries its Need, whoever's land it stands on, and may take half its toll | send hands to mend a rival's bridge | the toll is taken by somebody who did not mend it | `settled` |
| `carried-fire` | a new settlement owes thin Word to the place whose fire it took, for 20 years, and firm Word if somebody of that house lives there | give fire, and give it from the place you hold best | settlers are sent without fire, or their fire is put out | |
| `wintered-men` | a garrison that was there from month 10 to 12 is no burden from then on, and one in four of its men has married or taken work there. It counts as men of the place: under its holder, and at Force for the leader only half | a garrison that costs no good will | they are marched off within the year: injury for the place, and one man in ten stays behind | |

## Land: `burden`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `open-gate` | in a town that opened its gate, a garrison counts double as a burden, and its holder and wall stay as they were | towns of this people open earlier, one watch into a siege, if they have seen it kept | a garrison over one man in ten households is put on that wall | `settled` |
| `notice` | a raid, a levy or a collection announced at least 5 days before is the ordinary injury at most. Without notice it is a burden in every place of this people | send the letter and find the place empty and the people unhurt. The grain is still there more often than you would think: one time in three they do not believe the day | it was done without notice | |
| `count-smokes` | asking for or making a count of heads, hands or children is a burden for the voice. Smokes may be counted: `guessed`, within a fifth, for a watch | a guess is enough for bread. Whoever wants the exact number pays for it | heads are counted | |
| `forty-days` | a place whose holder died is left alone for 40 days: no attack, no change of post, no collection. Whoever does it anyway injures everybody of this people who hears of it | nobody else may touch it either. Send somebody who only sits with them, that counts as a deed for Name | it is done: serious | |
| `asked-water` | men or beasts at a well without its people being asked is a burden at all their camps for a year. Asked for, it costs nothing, and the next well is named (`plains` become passable) | a host that asks marches a third faster over dry land | it is not asked for | `moving` |
| `iron-outside` | whoever enters one of their places with armed men beside them has no `presence` there and adds a burden for a season. Whoever leaves the iron at the bench counts 3 days for each day there | go in without your guard. It is also the easiest day to seize you | armed men sleep inside the wall or the ring | |

## Land: `door`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `salt-passes` | whoever's holder ate at a ruler's table within 360 days has that ruler as a door, at any distance | invite the holder of somebody else's place to supper | the guest comes and is refused | |
| `owing-shuts` | a power to which holder or voice owes a debt of size 2 or more is no door for them, however near and however kind | see that your neighbour's kindness is not paid back. Or pay your own neighbours' debts for them | a creditor presses them to come over: the debt is counted as paid, and their door is shut for a year | |

## Land: `draw`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `field-tenth` | the ruler's share of the tenth can be drawn only in month 7, from the field, by somebody who is there. Afterwards it is theirs | have your collectors on the road before the cut | it is fetched later: more than custom, whatever the amount | `settled` |
| `own-scales` | a draw by a stranger's hand brings 8 of 10. If whoever weighs is one of theirs it brings all of it, and the keeper hears what is missing elsewhere | give the weighing to one of them. It is also Office | a stranger's scales are set up | |
| `seed-jar` | the store never gives its last 2 sacks a household. `Stock` shows them as they are, and `share` and `draw` stop above them | do not reckon with it. In a famine the holder may open it themselves, and then everybody knows how bad it is | anybody but the holder touches it: serious, for holder and voice | |

## Mind: `silence`

| Rule | Exactly | Used | Broken when |
|---|---|---|---|
| `guest-stool` | on the first night of month 11, whoever takes the empty stool at the leader's table is on rung 1 for everything they know and did. It may not be answered with a judgement, a dismissal or a withdrawn post | be at home on that night, and leave the stool empty for somebody | anything said there is acted on against them within 60 days: serious, and nobody sits there for three years |
| `eaten-here` | whoever ate the leader's bread within 360 days is at rung 2 at worst about a plan against them. Asked alone, they say it. They still carry it out | supper before the season, and a question alone afterwards | they are asked in front of others, and have to deny it |
| `wash-stones` | asked before noon at the water, about anything that is not their own doing, they are one rung better. The leader may send somebody of their people to listen instead | somebody at the stones every morning is an eye in the place | within 30 days the leader names who said it, or acts so that only they can have said it |
| `bearers-bowl` | a bearer of bad news who is fed before they speak says all of it, and the next to hear something bad in that place is one rung better for 90 days | two minutes and a bowl | the news is taken standing: the bearer keeps back the worst part, and says so later |

## Mind: `decide`

| Rule | Exactly | Used | Broken when | Of |
|---|---|---|---|---|
| `seven-names` | every seventh year from birth they take a new by-name, on the first day of month 1, and no debt of theirs from before is owed any more, in either direction. Injuries, vows and ties stay | lend in the first year of a name. Mend what no silver can mend before the seventh | an old debt is called in | |
| `dead-in-court` | on the last day of month 9 anybody may bring a charge against anybody, dead, in office, or the leader. Whoever comes and answers it has that injury mended for all who were there, whatever the verdict | bring your own worst deed yourself | the leader was charged and stayed away. The injury counts one more | |
| `third-no` | the first two refusals of an offer or a request are manners, and their price does not rise. The third is meant, and asking a fourth time is an injury. The first two yeses are also manners | ask again, a watch later. And do not believe a quick yes | a fourth time | |
| `night-between` | an ask of size 2 or more is answered the next morning. Asked that day, they say so. Pressed, they refuse, and the ask costs one more from then on | ask a day early. What was said in the night is slept over: `state` is back to calm | they are pressed on the same day | |
| `even-hands` | a debt is repaid within 90 days, in a kind of their choosing. While one is open, a second gift is an insult | give when you can use something of theirs. Ask for it before they have thought of something | a second gift | |
| `day-in-the-door` | a leader who stands one day, without arms and without a word, in the doorway of somebody they injured has one injury of any size mended with that person. Once in their life, and it is seen by all who pass | it costs a day of the leader's life and is the only way to mend size 3 without giving anything | they leave before dusk | |

## What a deal of ten should look like

At least one `vow` or `tie`, one `call` or `heir`, one `silence` or `delay`, and one `decide`. At most three of one hook. No people more than four, and none without two. Of `set` and `of` see the contract.
