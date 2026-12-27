# Sixteen omens

For Court, which makes the fact `omen`, and for War, where one may be named on the eve. One or two a year, each at most once in a reign. The table at the end says where one can be seen and in which months. What people say stands in [`content/lines/world/omens.json`](../lines/world/omens.json).

**An omen changes nothing except what people do about it.** Nothing in the rules looks at it again. It never comes true, and nobody ever says that it did because it had to.

**What it is good for.** Two people who are present read the same thing in opposite ways, and each reads into it what they want. So an omen is the one moment in which somebody tells you unasked what they hope or fear from what you are about to do. Whoever plays should learn to look at the two people and not at the calf.

| Key | Who says it | When |
|---|---|---|
| `omen.<id>.seen` | whoever saw it, or the lamp-bearer | on the day. A fact without a charge |
| `omen.<id>.go` | the person present to whom the undertaking you began last brings the most | in the same meeting, one after the other, the bolder first |
| `omen.<id>.stay` | the person present to whom it brings the least | |
| `omen.<id>.name.go`, `.stay`, `.plain` | whoever uses `name` on it. Anybody may, once. For the leader these are the three things that can be picked | before everybody who is there |

If nothing has been begun, or everybody present wants the same, nobody reads it, and only `.seen` is said. That tells something too.

**What `name` does** is in people.md, section 5, and before a field in war.md, section 6. Two things to add:

- If the leader says nothing by the evening, both readings go about as talk, each among those who like it.
- If the leader has named one as `go`, and what they went for has failed within 90 days, their word on omens is worth nothing for a year: `name` gives nobody anything, and before a field the bands of that people start 1 lower as if nobody had spoken. After `stay` and after `plain` nothing can fail.

`where`: `place` in any place of the leader's, `seat` in the leader's own hall, `road` and `river` where the leader is on one, `sky` everywhere at once, so the enemy has seen it as well and has two people arguing about it too.

## The rows

The contracts have no `Omen` yet, so the rows stand here. Once Keel has given them a type and a folder in `tools/content.mjs`, this block becomes `omens/omens.json` as it is.

```json
[
  {"id": "calf", "where": "place", "months": [1, 2, 3]},
  {"id": "moon-ring", "where": "sky", "months": null},
  {"id": "bees", "where": "seat", "months": [4, 5, 6]},
  {"id": "hen", "where": "place", "months": null},
  {"id": "red-rain", "where": "sky", "months": [1, 2, 3, 4]},
  {"id": "three-suns", "where": "sky", "months": [10, 11, 12]},
  {"id": "frogs", "where": "road", "months": [1, 2, 3]},
  {"id": "late-blossom", "where": "place", "months": [8, 9, 10]},
  {"id": "wolf-at-noon", "where": "place", "months": null},
  {"id": "falling-stars", "where": "sky", "months": [5, 6, 7, 8, 9]},
  {"id": "dark-noon", "where": "sky", "months": null},
  {"id": "warm-well", "where": "place", "months": null},
  {"id": "owl", "where": "seat", "months": null},
  {"id": "pike", "where": "river", "months": [1, 2, 3, 4, 5, 6, 7, 8, 9]},
  {"id": "geese", "where": "sky", "months": [8, 9, 10]},
  {"id": "white-crow", "where": "place", "months": null}
]
```
