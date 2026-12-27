# The comparison sheet

*Taste keeps this page. Harbour makes the sheet with every release. It answers one question: is this release better to look at and to read than the last one? Whoever made something never judges it.*

## What is on it

**Twelve screens, always the same twelve,** opened from the canned views in `packages/contracts/canned/` ([screens.md](../plan/screens.md), section 17):

| | Canned view | What it is there to show |
|---|---|---|
| 1 | `night-door` | the first thing anybody sees |
| 2 | `night-map` | an almost empty map that is still beautiful |
| 3 | `cellar-hall` | somebody in public, with their people behind them |
| 4 | `cellar-close` | the same person alone, and plainly different |
| 5 | `dawn` | a crowd, and few of them yours |
| 6 | `woken` | a long text that somebody wants to read |
| 7 | `supper` | seven people who look at each other |
| 8 | `late-winter-no-grain` | want, without a word that says so |
| 9 | `muster` | a gap in a row |
| 10 | `battle-breath-four` | one third of a field |
| 11 | `wave` | towns that have just been unpicked |
| 12 | `they-come` | an old map, full of holes |

A view that does not exist yet, or a page that fails, gives an empty sheet with its name. It counts as lost in the comparison, so nobody hides it.

**One page of dialogue,** as plain text without names. The same facts and the same people every time, so that only the writing changes:

1. The twelve sacks, told by the eight people of look-sound-words.md, section 9.
2. The same request, *hold the ford until the new moon*, refused by four people and accepted by two.
3. Four people coming back from an order they bent.
4. Two talks of four lines each, one in the hall and one alone, with the same person.
5. Six captions, three signs somebody could have noticed, and one letter.

Voice keeps the input for this page as a file beside its tests and changes it only together with Taste. Until the engine runs, Voice sends the page by hand.

## How it is made

For release `<n>`, in `build/sheet/<n>/` in the shared folder:

- `01-night-door.png` to `12-they-come.png` at 1440 by 900, and `small/` with the same twelve at 1280 by 720. Device ratio 1, taken when the page says it is settled, with reduced motion, so that a picture never depends on the second it was taken.
- `dialogue.txt`
- `sheet.html`, which shows this release on the left and the last one on the right, for us and not for judges.

Nothing in a picture may tell the judges which release it is from. The build number at the foot is covered.

## How it is judged

1. Taste writes nothing before the judges have answered.
2. Proving starts **three fresh helpers for each release.** Each gets all twelve pairs and the two pages of dialogue, new and old in an order drawn for each pair, named A and B.
3. For every pair the helper answers: *Which would you rather have in front of you for an evening? What is wrong with the other one?* For the two pages: *Which of these people would you like to meet again? Which line would you cross out first, on either page?*
4. A pair goes to whichever release at least two of the three chose. **The release has won** if it takes the dialogue or loses it by no more than one voice, and takes more than half of the pairs that changed. A pair whose two pictures are the same to the last pixel is not shown.
5. Taste then looks at every picture at full size, reads the page aloud, and writes its verdicts.

**Finished** means that the newer sheet has won three times running, and that a stranger who is shown one picture without a word asks what it is.

## Verdicts

Direction and Taste give at most five verdicts between them for each release. One verdict is one thing, one owner, and one sentence that says how to tell that it is repaired. They go to the owner's thread, and stay here until they are done.

The first two releases showed the plain page, so 0.1.3 is the first sheet, and there is nothing yet to compare it with.

| | What | Not good enough because | Owner | Repaired when |
|---|---|---|---|---|
| 0.1.3, 1 | `night-door` | the first thing anybody sees is a slogan centred on black. It could be any game | Screens, with Cloth | somebody who sees it for two seconds says that it is dark and somebody stands behind a door |
| 0.1.3, 2 | the table on every screen, most of all `supper` | heads float above their names like a list of contacts, and nobody eats | Screens | somebody says, without the text, that these people sit together at one table |
| 0.1.3, 3 | notes and news on the map | they cover the town they are about, and half of the cloth | Screens | no note or list lies on a town, a river, a name or a thread, in any of the twelve |
| 0.1.3, 4 | the crowd at `dawn` and in the cellar | forty people are one grey cloud | Screens, with Faces | somebody says roughly how many stand on each side, and that they are people |
| 0.1.3, 5 | the men in `muster` and `battle-breath-four` | yellow boxes and rows of squares | War, with Cloth | in a silent picture somebody says which part gives way, and that one lord has not come |

A refusal is different: it is about something that must not land or must come out. Taste refuses rarely, says which line of [words.md](words.md) or [things.md](things.md) it rests on, and names what would pass.
