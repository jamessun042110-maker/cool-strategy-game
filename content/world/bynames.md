# By-names

For Chronicle, and for Voice. The words stand in [`content/lines/world/bynames.json`](../lines/world/bynames.json), 179 of them.

- A key is `byname.<deed>`. Several lines share a key. Take one by `h` over seed, person and people, so that the same deed gives the same name again.
- `when.people` is **the people that uses the name**. A people takes a line of its own if there is one, two times in three.
- `{place}`, `{who}` and `{n}` come from the fact. `{n}` is a number in words up to twelve and *Forty* above thirty. If it is not known, take another line.
- They fit everybody, not only the leader: a steward can be Sits on Grain and a rival Came at Night. Nothing in them says whether somebody is a man or a woman.
- A by-name is a noun phrase or a half sentence. In a line it stands without an article: *Short Loaf wants to see you*. At most 22 letters, so it fits two lines of a caption.
- Two people of one campaign never carry the same one.

| Deed | When it is that deed |
|---|---|
| `burned` | `place.burned` by their order |
| `raid-warned`, `raid-unwarned` | `raid.done`, with or without word to the place at least 5 days before |
| `gate-opened-to`, `storm` | they got a place by `gate.opened`, or by climbing in |
| `gate-shut` | they refused entry to people who were cold, hunted or hungry |
| `shared-much`, `shared-little` | `shared` in a short month: at least two sacks a household, or under half a sack |
| `store-shut` | `store.short` while their own store held more than 2 sacks a household |
| `vow-kept`, `vow-broken` | a vow that cost at least 40 silver or ten days, kept or broken |
| `field-won`, `field-won-few`, `field-lost` | `field.won` and `field.lost`. *Few*: with fewer than two men against three |
| `fled` | they left their own band, or their place, before it was over |
| `field-refused` | `field.refused` |
| `quarter-given`, `quarter-refused` | what was offered in the pursuit |
| `dead-buried`, `dead-left` | the morning after |
| `judged-well`, `judged-hard`, `judged-self` | `judged`, by what the people there read in it. *Self*: against themselves or their own house |
| `kept-waiting` | `unattended` or `waited`, three times or more |
| `came-in-person`, `sent-another` | they met a demand face to face, two days off or more, or sent somebody |
| `post-to-stranger`, `post-taken`, `unpaid` | `post.given` to nobody from there, `post.taken`, `Post.unpaid` for two months |
| `tenth-heavy`, `tenth-light` | `tenth.paid` over custom, or left standing |
| `bridge`, `granary`, `wall`, `work-stopped` | `work.done` and `work.stopped` |
| `married`, `fostered-out`, `fostered-in` | `person.married`, `person.fostered` |
| `captive-sent-home`, `captive-kept` | after `person.taken`: free without a price, or held over a winter |
| `at-the-bier`, `sick-bed` | they came to a burial or sat with somebody ill, from at least a day off |
| `told-truth`, `told-lie` | `said`, against their own advantage, or found out |
| `call-answered`, `call-unanswered` | `mustered`, with more than four in five of those called, or fewer than one in three |
| `league` | they sat in a league or signed a treaty with a greater power |
| `let-go`, `took-us-in` | a place left without a hand being raised, or people from elsewhere were given houses |
| `shares-fair`, `shares-unfair`, `gift` | `shared` after a field, or something given without need |
| `custom-kept`, `custom-broken` | a custom of that people, see [customs.md](customs.md) |
| `arrived`, `fell-asleep` | the first season, if nothing else was retold. *Fell asleep*: the first night |
