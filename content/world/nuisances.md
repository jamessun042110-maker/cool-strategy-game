# Six nuisances

For Tempo, which lets one appear, and for Court, where the person lives. **One is dealt per campaign.** A nuisance is a person with a card like anybody else: a code, an age, a face. What they want is harmless, they take your time for it, and they are right about one thing. Nothing schedules when that matters, and nobody ever tells you that they were worth hearing.

The table at the end holds one row each. `shows` are the appearances in order. What they say stands in [`content/lines/world/nuisances.json`](../lines/world/nuisances.json).

**How one appears.** Each appearance waits for its occasion, below, and at least 40 days after the last one. If the occasion does not come, it is skipped after a year. An appearance costs a breath, never a stop of the clock. The leader may answer with any verb, or go on with what they were doing.

| Key | When |
|---|---|
| `nuisance.<id>.<n>` | that appearance |
| `nuisance.<id>.knows` | they tell the one thing: if somebody gives them an evening, or a bed for a month, or asks them (`find-out`) after the third appearance. Not before, and never of their own accord. It is a claim like any other. It is true on the day it is said |
| `nuisance.<id>.about` | what others say of them, twice at most |
| `nuisance.<id>.sent` | they are sent away. They come back, unless they were threatened or hurt, and everybody who watches sees how it was done |
| `nuisance.<id>.kept` | they are offered a bed or a post |
| `nuisance.<id>.gone` | how it ends, after the last appearance, told by somebody else |

| Who | The occasions, in order | What they know, and where it stands in the state |
|---|---|---|
| **`other-warden`** says he is the real Warden, lost for years. One honest witness swears to it. He never quarrels, he behaves like the owner. It is never settled whether it is true | the leader receives at home. Guests from elsewhere at the table (he speaks to the guests). The witness, alone. After a judgement. At a muster. After a loss or a short store. When the leader is ill, or an heir is talked about | `{who}`: the holder of the leader's whose tie is the weakest today. They have been keeping him ready |
| **`collector`** collects for a king who has been dead for a generation. Nobody has told her to stop | the leader receives at home. The next time. After the harvest. At somebody else's house, where the leader is a guest. In months 10 to 12. After that, any day at home. The last, in a year when the store was short | `{at}`, `{amount}`: the true store of the place that has told the leader the largest untruth about it |
| **`gate-widow`** stands at the gate of the leader's town on market days | the first two are told by whoever keeps the gate. Then the leader goes through it on a market day. The fourth is told again. The leader comes through it on horseback. The leader speaks to her. After a call, or before one | `{who}`: whoever in the leader's household has been in touch with another power and has not said so. If nobody has, she says nothing |
| **`horse-seller`** sells one mare, again and again. She always comes back to him | a market day at home. The next. On the road. Somebody has complained of him. At a muster. After horses were lost, or a band has gone. A year later | `{at}`, `{who}`: where the nearest band of a foreign power stands, as of three days ago |
| **`mill-builder`** wants to build a water mill, from what she can find, at every brook in the country | the leader receives at home. The next time. In the morning, at home, before anybody has eaten. After heavy rain. On the road along a river. At the hay or the harvest. The last at night | `{at}`: which work of the leader's stands worst, above all the dam of the stone `old-dam`. If all are sound, she says nothing |
| **`says-it-back`** is a boy who remembers what was said, word for word | after a promise made aloud. Then on any day at home. With guests at the table. Told to the leader by him, after a dispute. After somebody has left the room angry. `done` when a vow is kept, `broken` when one is broken, as often as twice each | `{who}`: somebody who heard the leader's last promise or plan without the leader knowing it (`Vow.heard`, less those who were seen in the room) |

**The mill can be built.** Whoever gives her 60 hands for a month at a place on a river has a mill there in the spring. One hand in twenty of that place is then free for other work. Land may leave this out, and then the wheel turns for one night and no more.

**What must not happen.** Nobody laughs at the widow, in any line. The boy is never beaten in a scene. The other Warden never turns out to be mad.

## The rows

The contracts have no `Nuisance` yet, so the rows stand here. Once Keel has given them a type and a folder in `tools/content.mjs`, this block becomes `nuisances/nuisances.json` as it is.

```json
[
  {"id": "other-warden", "they": "he", "age": [40, 60], "shows": ["1", "2", "witness", "3", "4", "5", "6"]},
  {"id": "collector", "they": "she", "age": [60, 75], "shows": ["1", "2", "3", "4", "5", "6", "7"]},
  {"id": "gate-widow", "they": "she", "age": [30, 60], "shows": ["1", "2", "3", "4", "5", "6", "7"]},
  {"id": "horse-seller", "they": "he", "age": [30, 60], "shows": ["1", "2", "3", "4", "5", "6", "7"]},
  {"id": "mill-builder", "they": "she", "age": [20, 40], "shows": ["1", "2", "3", "4", "5", "6", "7"]},
  {"id": "says-it-back", "they": "he", "age": [12, 15], "shows": ["1", "2", "3", "4", "5", "done", "broken"]}
]
```
