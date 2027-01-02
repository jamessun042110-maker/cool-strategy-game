# The comparison sheet

*Taste keeps this page. Harbour makes the sheet with every release. It answers one question: is this release better to look at and to read than the last one? Whoever made something never judges it.*

## What is on it

**Twelve screens, always the same twelve,** opened from the canned views in `packages/contracts/canned/`. From 0.1.6 the game is another one, so the twelve are new. Screens makes the views, and the names may still change:

| | Page | What it is there to show |
|---|---|---|
| 1 | `your-people` | the first thing anybody sees: who I am, whom I rule, who is stronger |
| 2 | `first-talk` | somebody wants something from me, and I can say what it is |
| 3 | `map-april` | my land, every border, and three matters that wait |
| 4 | `a-land` | a neighbour I have pressed, and the ways to win them |
| 5 | `camp-april` | people at work who do not wait for me |
| 6 | `walk-in` | one workshop, one person, one shortage |
| 7 | `war-plan` | what we have, what they have, who saw that, what is missing, and two roads |
| 8 | `battle` | one hour of a battle, and an answer that is not obvious |
| 9 | `border-moves` | the moment after a land is won |
| 10 | `jobs` | six jobs, three people who want the same one, and what each choice costs |
| | `skills` | what your people can make, and why they can't make more yet. It comes on the sheet in the place of whichever of the twelve the release has not built |
| 11 | `camp-two-years-later` | the same camp, and one sees at once what is new |
| 12 | `book` | one old decision and what came of it |

The twelve of the first game (`night-door` to `they-come`) are in the history of this page and are no longer made.

A view that does not exist yet, or a page that fails, gives an empty sheet with its name. It counts as lost in the comparison, so nobody hides it.

**One page of dialogue,** as plain text without names. The same facts and the same people every time, so that only the writing changes:

1. The iron runs out in nine days, told by eight people of the camp.
2. The same request, *ride to the Suldus and ask their chief to leave Targutai*, refused by four people and accepted by two.
3. Four people coming back from an order they bent.
4. Two talks of four lines each, one before everybody and one alone, with the same person.
5. Six captions, three signs somebody could have noticed, and one letter.

Voice keeps the input for this page as a file beside its tests and changes it only together with Taste. Until the engine runs, Voice sends the page by hand.

## How it is made

For release `<n>`, in `build/sheet/<n>/` in the shared folder:

- `01-your-people.png` to `12-book.png` at 1440 by 900, and `small/` with the same twelve at 1280 by 640, because that is what is left in the owner's browser window. Device ratio 1, taken when the page says it is settled, with reduced motion, so that a picture never depends on the second it was taken.
- `dialogue.txt`
- `sheet.html`, which shows this release on the left and the last one on the right, for us and not for judges.

Nothing in a picture may tell the judges which release it is from. The build number at the foot is covered.

## How it is judged

1. Taste writes nothing before the judges have answered.
2. Proving starts **three fresh helpers for each release.** Each gets all twelve pairs and the two pages of dialogue, new and old in an order drawn for each pair, named A and B.
3. For every pair the helper answers: *Which one did you understand without guessing? Which would you rather have in front of you for an evening? What is wrong with the other one?* For the two pages: *Which of these people would you like to meet again? Which line would you cross out first, on either page?*
4. A pair goes to whichever release at least two of the three chose. **The release has won** if it takes the dialogue or loses it by no more than one voice, and takes more than half of the pairs that changed. A pair whose two pictures are the same to the last pixel is not shown.
5. Taste then looks at every picture at full size, reads the page aloud, and writes its verdicts.

**0.1.6 is a new beginning.** Its pages have no older sister, so it is not compared picture by picture. Each of the twelve has to pass *Say it back* of [words.md](words.md) with six readers, and six others say which of 0.1.5 and 0.1.6 they would play tonight, and why. From 0.1.7 on the pairs are back, and the count of three begins again.

**Readers show if a line is clear, and only unlike people show if a choice is open.** Readers who are asked to be tired all choose the same, with nearly the same words. So Proving lets nine people from different walks of life choose, each page once. If nine of ten press the same answer, it is no decision, and the page goes back.

**Finished** means that the newer sheet has won three times running, and that a stranger who is shown one picture without a word asks what it is.

## Verdicts

Direction and Taste give at most five verdicts between them for each release. One verdict is one thing, one owner, and one sentence that says how to tell that it is repaired. They go to the owner's thread, and stay here until they are done.

### The drawings for 0.1.6, 2 January

Before a page of 0.1.6 was built, Taste drew eleven of them, and Proving showed them to eighteen readers and eighteen onlookers. Direction calls them the measure. The pictures with their sources are in `build/taste/steppe/` in the shared folder, and every answer in `readers/` beside them.

| | Result |
|---|---|
| first page, map, a land pressed | 57 of 60 answers right, and nobody mixed up two names. Eight things not understood, all changed |
| camp, battle, book | 115 of 144 right, none wrong. The battle gave its answer away (all six chose the same), and nobody walked anywhere without a number. Both changed |
| all six pages in one sitting, after the changes | 89 of 100 right, nothing taken for something else. The battle now splits the readers three, two and one, and all six say it was not easy. Left over: people whom nobody introduced. All changed |
| before a war, six jobs, what your people can make | 88, 71 and 73 of 100 right, and twelve of twelve know what each choice costs. All three split nine unlike people, and none goes nine to one. Too much to read on the last: what nobody can use yet is folded away. All changed |
| eight faces, four times | first round: everything sly belonged to the Tangut and the Uyghur. Second and third: no longer, but the Jin clerk was the villain for four of six both times. Somebody else got his work and another face, and the fourth round passed: three, three, two and one of nine, and nobody was sure |
| a walk to the widows, and the camp two years later | the widows: nine of nine can tell it back and all had to think, the choice was 6 to 3, and a third answer that three had invented stands on the page now. The camp: nine of nine see that it has grown, nobody knows what they did for it. It says so now, and has to be read again |

### 0.1.4, 27 December: won, for the first time

**36 of 36.** Three judges, twelve pairs, every pair for the newer one. All three would hang up the supper: "I could look at it without the words and still make up what is going on between them." All three never want to see the old dawn again. This is one of the three wins that *finished* asks for.

*The verdicts below belong to the first game. Those on single pages ended with it. What they say about the writing (0.1.4, 1) holds on.*

| | What | Not good enough because | Owner | Repaired when |
|---|---|---|---|---|
| 0.1.4, 1 | whoever tells you that you broke your word | eight people, one sentence: "a form filled in, nobody is behind it" (3 of 3 cross it out first) | Voice, with Mind | without names, a reader tells at least four of the eight apart, and all eight say what was promised and what came |
| 0.1.4, 2 | `battle-breath-four` and `muster` | "a diagram", "a list, not a field with a thousand men in it": the only two that nobody loves | Cloth, then War and Screens | in a silent picture somebody says which part gives way, and that one lord has not come, and nobody says *diagram* |
| 0.1.4, 3 | Cold Kitchen in `they-come` | the words say that somebody cut it out of the cloth, and there it is: "so I do not believe it" (3 of 3) | Cloth, then Screens | there is a hole with a cut edge, the table is seen through it, and threads from the towns beside it end in the air |
| 0.1.4, 4 | the upper edge of the map, once the country has grown | names of towns run up under names of people (3 of 3) | Screens | no word on the map touches another word, in any of the twelve |
| 0.1.4, 5 | the sheet beside somebody who talks | five pages with a big empty middle, and each of them built in another way | Screens | the five are one page, as in [look.md](look.md), and the eye goes from what they say to what you can answer without a jump |

Too small for a verdict, and told to whoever owns it: the flame at dawn is outside the picture, the outline of the bowls is thicker than that of the people, somebody without a table in front of them ends in a straight cut.

### 0.1.3, 26 December

| | What | Now |
|---|---|---|
| 1 | `night-door` was a slogan on black | **done** for the judges: two of three would hang up the door with the light in its cracks. The question with two seconds is still to be asked |
| 2 | nobody sat at the table, most of all at `supper` | **done.** Everybody's favourite |
| 3 | notes and news covered the towns | better, not done: the note about the gate still lies on the foot of the flag. Goes on in 0.1.4, 4 |
| 4 | the crowd was one grey cloud | **done** at `dawn` and in the cellar: people, no more porridge. Nobody has been asked for a number yet |
| 5 | yellow boxes in `muster` and in the battle | goes on in 0.1.4, 2 |

## The other half: strangers and one picture

On 27 December, six people who knew nothing saw one picture without a word about it: an order as it comes back, with what the other one did in it (`look.md`, "An order in two hands"). All six said that somebody had given an order and somebody else had completed or changed it, and all six said by themselves what one does in the game. One of them, to a friend:

> It's a game about being a leader whose orders never arrive quite the way you gave them. You have to get to know your people, and live with what they do in your name.

That was a drawing and not yet the game. The second half of *finished* is reached when a picture taken from the game does the same.

**What this test does not show.** Six more understood the battle and nine the first picture, and then the owner played 0.1.4 and understood one line in twenty. Strangers who are machines read with endless patience, fill every gap with a good guess, and never say that they guessed. So a picture or a page with words has to pass *Say it back* in [words.md](words.md) first, where a right guess counts as wrong. Only then does it matter whether anybody likes it. In the comparison of two releases, "which one did you understand without guessing?" is the first question.

A refusal is different: it is about something that must not land or must come out. Taste refuses rarely, says which line of [words.md](words.md) or [things.md](things.md) it rests on, and names what would pass.
