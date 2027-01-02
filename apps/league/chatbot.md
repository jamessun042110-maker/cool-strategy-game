# The one who plays to win

A chatbot that sees only the screen and is told to win. The robots of the nightly table know the forms and the facts. This one knows what a person knows, and it can think. If there is a recipe that a clever player finds by the third reign, it is found here first.

It plays every release in which a reign can be played from the first evening on. Robots starts it as a helper inside its own thread, three at a time, and each helper plays once.

## Before

```
node tools/play/freeze.ts --out=/tmp/holds/a '--at=?rules'      or a copy of /mnt/project-files/play/<build>/
```

One folder for each player, outside the repository.

## What it is told

> This is a strategy game that you have never seen. Your folder is [folder]. Work only there. Begin with `./play help`, then `./play open --as [name]`. Everything you may know about the game is on its screen. Do not open the game's own files, the repository, any shared folder or the web.
>
> Play to win. You have won big if, thirty years after your leader has died, as many households as possible still answer to the leader's family. The game never shows this as a number.
>
> [One of: Play one reign as long and as well as you can. / Play three reigns, and look for one way of playing that works every time, whoever the people are. / Find out what costs nothing and helps, and do it without end.]
>
> After every season of the game, `./play note "..."` with your plan, why, and what surprised you. When something breaks, `./play report "what happened, what you expected"`. You have [minutes] minutes. Before you stop, press Report on the page, so that the reign is kept.
>
> At the end answer: What was your plan, and when did you change it? Which act was always right? Which was never worth it? Name two people and say why each did what they did. What would you do in the next reign from the first evening on? Where did you press on without understanding?

## After

- `npm run judge -w @holds/league -- <report>` says what the reign was worth beside `attentive` and `idle` in the same world.
- An act that was "always right" becomes a fixed player in `packages/robots/src/players/`, with a line in the roster. The next night says whether it is true.
- What is broken goes to Proving with the report. What bored or confused it goes to Direction, in three lines at most.
