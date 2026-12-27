# Land checks Tempo

Written from card 7 and [time-and-trouble.md](../../../docs/plan/time-and-trouble.md) before any result was seen. `helper.ts` holds the meaning of the words, the four authors and a campaign that is played and watched. The tests that play are skipped until Tempo says that it is finished. Then Land sets `TEMPO_IS_DONE` in `helper.ts` to true. The measures themselves are tested now, on lists made by hand.

`npx vitest run accept/rules/affairs` plays two worlds for a year. `HOLDS_WORLDS=200 npx vitest run accept/rules/affairs` plays the experiment of section 11, twelve years a world, and adds what shows only after years. The verdict is the large run. If two worlds prove too few to land between pass and fail by more than luck, raise the number, never the limits.

## What the tests need from Tempo

1. A knob `shape.moves`, the moves a year (8). At 0 there is no shaping. And `door.decides`, as section 8 says.
2. A closed demand stays in `affairs.demands` until its `unattended` is made. Otherwise nobody can count it.
3. `notBefore` of a step that keeps its `next` changes only through `shape()`. We count every such change as a move.
4. A peg for a step of an affair has the id of the affair in `what`.
5. `wake` names in `cause` the fact it stops for, and the `set-out` of the rider in section 8 names it too.
6. A true sign names the `held` fact or the news in `cause`. An innocent one names another cause, never none, because the signs of the sky have none. It uses no line of a way in `content/affairs` or of a stone. `signs.md` there plans the same key for both, and then we cannot tell it from the sign of a step.
7. `tried` of an undertaking holds the fact of every step it took, and `order.done` names the `order.given` in `cause`.

From Keel: `came` names the traveller in `by`, and the stub of Chronicle shows the scene `end` after the leader's death.

## Questions to Tempo: how we read what is left open

1. **Knot.** A demand is in the window if you know of it before the window ends and it closes after the window began. "Two days without one" means that you hear of no new demand. The knot ends when they are over, so an ordinary one lasts six days at most, four and two, which is the number in the table. If open demands kept it alive, nearly every knot would be longer, because a demand is open for up to six days. Agreed?
2. **Your undertakings** are "on top": their demands do not make a knot and are in no row, except that they end a dull stretch.
3. **Done and not only asked.** Everything counts as done except `ask`, `offer`, `see`, `show` and `tell` said to the leader. An `ask` between two others that harms you is done. A call to arms is done.
4. **Card and table.** The card wants two to three knots a year with four to seven demands. The table would let one in five be of another size. We ask both.
5. **All eight ways of playing** count together in every row, and percentages are of all knots or demands, not an average of campaigns. The commonest kind is looked for among demands that come from an affair. Day 1 begins at minute 1,440, so the first night is in no row for the first 60 days.
6. **Stops in Run** are waits that end before their minute, and acts that a `wake` cut short. Midwinter is none. **Watches played** are watches in which the player had to choose something in watch gear.
7. **Lead** and **keep up** are measured in households of the places that answer to the leader, as the leader knows them at the end.
8. **On the stubs.** Forty-five affairs need more than the five people of the stub, so Land is real and all others are stubs. Is that what section 11 means?
9. **A second place** is a wish with `gets` or `holds`, the leader or the leader's power in `who`, and a place that does not answer to them in `what`.
10. **Under your roof** is what `CourtApi.under` says of the leader's home. `office` counts if the leader stands in `who`, `enemy-in-sight` if `where` is the leader's place or home.
11. **Protection 4.** A word to wake you must work in every world where the form offers it. For an open watch and another doorkeeper it is enough that some world changes. Does it, while Mind's stub makes everybody the same mild person? If not, this part has to wait for the real Mind. In the first reign of a browser the first letter is always held, so we use that. Being held by somebody else for the same time is no change.
12. **Who tells.** `by` of a telling may be whoever took over the door, and need not be who held it first.
13. **Four kinds.** Somebody who arrives with the news knows it beside you from that minute. If you come to a place that knows it, your coming was the stop.

Not tested, because no form can bring it about: two calls to one person, a death in a meeting, a bearer who dies, being taken.
