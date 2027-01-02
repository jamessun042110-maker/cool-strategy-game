# play

A browser for somebody who works with a command line. It opens the built game, takes a picture, clicks, types, reads the page aloud, and keeps notes and reports. The ten strangers of [PLAN.md](../../PLAN.md), section 9, play through it, and so can you.

```
node tools/play/freeze.ts --out=dist/play      builds the game of now and puts play beside it
dist/play/play open
dist/play/play read
dist/play/play click "the gate"
dist/play/play help
```

`--at='?canned=dawn' --dev` freezes one canned view. `--build=0.1.7` makes a numbered build, whose reports go to `/mnt/project-files/play/reports/`. `--size=1536x864@1.25` gives the folder a window of its own: width, height, and how many dots of the screen make one point. Fewer than one player in a hundred has 1280x720 with one dot a point, so try another now and then: `play open --size 1920x1080`, `play open --size 1440x900@2`. The folder can be copied anywhere and needs only Node and the browser of our containers.

## What it promises

- A tester reads what a person could see or scroll to. Hidden, covered and cut off words are left out, and so is a control that nobody can get to. One that is half covered, further down or not to be pressed says so. No id, attribute, source or error text is ever printed.
- What a canvas shows cannot be read. If only a drawing changed, the answer says so, and `look` shows it.
- A click is a real click in the middle of the control. If something lies over it, it does not go through.
- After every click it waits until the page says that it rests, and prints only what changed: new and gone lines, another order, another drawing. A control keeps its number when the page draws it anew. Where that is not certain, the new numbers are printed.
- No command waits longer than 45 seconds for a page that is stuck. A report is always kept, even if the page hangs, crashed or never opened. Then it holds the words, the steps and what was last on the screen.
- What breaks while a tester thinks is written down at once and told with the next answer.
- `--frame` keeps nothing at all: every store, cookies included, refuses, in the page and in its workers.
- It writes down by itself what a careful eye would find (`s01-faults.jsonl`): two controls with one name, words that are cut, covered or too small, a code, a raw key or `undefined` on the screen, errors, dead clicks, slow answers. The tester is not told.

## What the page must do for it

| | |
|---|---|
| Parts of the page | landmarks with a name: `<section aria-label="Map">`. A section without a label is called by its heading |
| `<html>` | `data-settled` is `true` or `false`, `data-state` the base, `data-leaf` the open leaf, `data-now` the minute of the View. Without `data-settled`, play waits until the page stands still for a quarter of a second |
| Controls | real buttons, links and fields, each with a name that nobody else on the page has |
| Report | a button *Report a problem* (or *Report*) opens one text field and *Make the report*. That gives a file and shows the same text in a field called *The report as text*. Escape closes it, and then the leaf that was open before should stand there again |
| A kept copy | *Open a saved copy* (or *Open a copy*) opens a file field, a text field, and *Open it* |

The page's own report is one JSON object: `{ report: 1, said, build, save, state, leaf, viewHash, clicks, size, browser, error, tried }`. `error` is the text of the last error, or null. `tried` is the act that was being done when the rules failed, or null: such an act stands in no list of acts, so without it the crash cannot be brought back. Where the page has no report yet, one of `play` still holds the picture, the words on the screen and the last 200 commands.

## The same moment again

```
node tools/play/replay.ts r-0007.json              with the rules of the build in which it happened
node tools/play/replay.ts r-0007.json --here       with the rules of this folder: is it repaired?
node tools/play/replay.ts r-0007.json --open       and opens the game at that moment, in the tester's size
node tools/play/replay.ts r-0007.json --keep=B-12  and keeps it in accept/seen/bugs, where a test plays it from now on
```

It takes a report of `play`, a report of the page or a bare Save, plays every act from the first day, and says in a few lines where the reign stands, what broke, and what the tester did last. The exit code is 0 for the same moment, 1 for another one, and 2 if nothing could be played.

## Somebody who presses everything

```
node tools/play/wander.ts --seed=3 --seconds=60    four tables at once, on four sizes of screen
```

It freezes the game as it stands in this folder, presses whatever is there, and lists the faults of the page, the worst first, with the number of times each was met. Two of the four tables hurry through the days. At the end every reign is played again by the rules alone. The exit code is 1 if the page broke or hung, or if page and rules do not agree. The same seed presses the same things as long as the page stays the same.

## Files

`src/survey.ts` runs inside the page and reads it. `src/keeper.ts` holds the browser between two commands, `src/print.ts` turns a page into text, `src/keep.ts` writes things down. `src/again.ts` plays a Save act by act, `replay.ts` is its command line. `test/page` holds three pages with every difficulty we could think of, and `e2e/play.spec.ts` plays on them.
