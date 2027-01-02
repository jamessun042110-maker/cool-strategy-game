# Look, sound and words

> **Since 2 January 2027** the cloth shows the real steppe. The stitcher, colour, type, portraits as such, the hem, the end, because lines, sound and the look test hold. **New:** the map (section 5) has one thick seam for each ruler and three kinds of land inside it ([conquest.md](conquest.md), section 3), drawn on real rivers and ranges. Dress, hair and rank come from sources. How people speak (section 9) is read in the light of [PLAIN.md](../PLAIN.md), which wins. The world kit (section 11) gives way to World's customs of 1190 with their sources. The only foreign word in the game is *khan*.

*For Taste, Cloth, Faces, Voice, Chronicle, World and Sound. Where this file differs from [PLAN.md](../../PLAN.md) on what the player experiences, PLAN.md wins. What exists in this world and what does not stands in [things.md](../taste/things.md), and every picture, line and name obeys it. Every word the player reads follows [PLAIN.md](../PLAIN.md), also where an older sentence on this page sounds otherwise.*

*Numbers are first guesses for `tuning/<team>.json` unless marked computed, or measured in a throwaway drawing in headless Chromium. Codes appear for builders only. Names are placeholders until World has checked them.*

## 1. What to build first

| | Cheapest proof first | Teams | Failed if |
|---|---|---|---|
| 1 | Eight people tell one event as text (section 9), names covered | Voice, Mind | readers match fewer than half |
| 2 | One sewn page: river, road, four patches, one face | Cloth | nobody asks what it is |
| 3 | Seven heads at 152 px looking at one another | Faces | strangers cannot say who looks at whom |
| 4 | The look test (section 14) | Taste | the cloth fails twice |
| 5 | Three towns unpicked along a road | Cloth | watchers cannot give the order |
| 6 | One hem picture with its caption | Chronicle | the caption explains the picture |
| 7 | The line engine with 60 lines | Voice | a line could be anybody's |
| 8 | Seven parts, removed one by one | Sound | any remaining set sounds broken |

Cloth, Faces and Sound show their work on `packages/<name>/bench/index.html`. Readers, strangers and judges in this file are the fresh eyes of PLAN.md, section 6: Proving starts them, and each is used once.

## 2. The stitcher

**Input** is a `Motif`. `path` is an SVG path in whole numbers in a box of 1000 by 1000, closed for rows and satin. `thread` is a palette name or a role filled in when sewn: `owner`, `mark`, `skin`, `hair`, `cloth-a`, `cloth-b`. `angle` is 0 to 179 degrees clockwise from level; −1 follows the path, −2 takes the angle handed in. `anchors` name where cast and objects attach. A motif has at most 40 strokes and must read at 64, 104 and 420 px.

`sew(motif, placement, roles, key)` returns a numbered list of stitches. `draw(stitches, from, to)` paints part of it, so unpicking is the same list read backwards.

| Stitch | Measures in px at zoom 1 | Used for |
|---|---|---|
| **Stem** | strokes 7 long, 2.2 wide, one every 4.2, slanted 18° | outlines, roads, rivers, letters |
| **Rows** | lines of stem side by side, alternate rows offset, no ties. Map: strokes 12 long, one every 8, slanted 9°, 3.2 wide, a row every 4.2. Motifs: strokes as in stem, 2.4 wide, a row every 2.6 | filled areas |
| **Chain** | loops 8 by 5, one every 7, line 1.4 | edge of a proven place |
| **Basting** | dashes 11 long, 1.8 wide, gaps 9, wandering 1.5 | anything only claimed |
| **Satin** | 1.4 wide every 1.5, along the form, 22 long at most, no ties | faces, hair |

Each stitch is a dark stroke under a base stroke shifted 13 per cent of its width towards the upper left. Unevenness comes from a hash, so a thing is always sewn the same way.

**Measured.** On a 40 px patch, rows every 2.6 px hide their direction. Rows every 4.2 px show it, and strokes of 12 show it better than strokes of 7. A map of 38,698 stitches took 0.19 to 0.39 seconds, one patch about 3 milliseconds.

**Caching.** Tiles of 512 px at `min(4, zoom × device ratio)`, 64 at most, which is 67 MB (computed). Clip whole outlines to the tile, so no seam shows. Land and holdings are cached apart. Bands and unpicking are live.

**Unpicking** plays when `whose` changes in the View, which is when the leader hears. The edge comes loose on the side the news came from, then the filling, row by row. A town takes 0.9 seconds and the next starts 0.6 later, in the order the news arrived. A wave takes 5.5 seconds at most: beyond eight towns the gaps shorten. Any key or click finishes it. Holes 1.1 px wide stay for the reign, under whatever is sewn there later. With reduced motion the thread is simply gone. Sewing the result of an act takes at most 4 seconds and runs beside the unpicking. The words are on the page from the first frame, and nobody waits for the needle.

## 3. Colour

All colours live in `packages/cloth/palette.json`. Contrast uses the WCAG formula (computed).

| Thread | Hex | Ox-red `#4E1F1C` | Woad `#1F3B4D` | Alder `#2E3426` | Plum `#3C2338` | Oak table `#1C1715` | Job |
|---|---|---|---|---|---|---|---|
| Bone | `#EADFC6` | 10.33 | 8.86 | 9.70 | 10.65 | 13.42 | **text**, roads |
| Sky | `#8DB9C9` | 6.45 | 5.54 | 6.06 | 6.66 | 8.38 | **text**, rivers |
| Saffron | `#E0A62E` | 6.29 | 5.40 | 5.91 | 6.49 | 8.17 | **text**, you |
| Shell | `#F0C4AE` | 8.60 | 7.38 | 8.08 | 8.87 | 11.17 | ruler |
| Willow | `#B5B37F` | 6.32 | 5.43 | 5.94 | 6.52 | 8.22 | ruler |
| Mallow | `#A78DB0` | 4.61 | 3.95 | 4.33 | 4.75 | 5.99 | ruler |
| Verdigris | `#549788` | 4.01 | 3.44 | 3.77 | 4.13 | 5.21 | ruler |
| Clay | `#A98268` | 3.96 | 3.39 | 3.72 | 4.08 | 5.14 | ruler |
| Leaf | `#8B9664` | 4.32 | 3.71 | 4.06 | 4.46 | 5.62 | fields, woods |
| Rose | `#D9795D` | 4.45 | 3.82 | 4.18 | 4.59 | 5.79 | roofs, blood |
| Deep woad | `#2C5872` | 1.79 | 1.53 | 1.68 | 1.84 | 2.32 | filling for sea |

- The seed deals the ground, and a first campaign is ox-red. Mustard is rejected: bone reaches only 2.36 on it.
- **Text on cloth or oak is bone, sky or saffron.** Shell and willow pass but belong to rulers. The other six fail 4.5 on at least one ground.
- **A name lies on bare cloth,** or in bone on the sea (5.78). Bone on saffron is only 1.64. Anything sewn on a patch is outlined in ink (7.89 on saffron).
- **Reading matter** is birch `#D8D5CC` with ink `#211A17` (11.68), ox-red (9.31), deep woad (5.21) or grey `#5E5650` (4.90).
- The ruler threads and saffron stay at least 13.7 apart in normal, red-blind and green-blind sight (CIE 1976, computed). Leaf and rose fall to 4.4, and sky and mallow to 9.1, so roofs, fields, rivers and a mallow holding must differ in shape as well.
- **Colour never works alone.** Every ruler has a house mark in bone at the edge of each holding: bar, ring, fork, two dots, ladder, hook, cross-stitch, comb, arrowhead, split ring.
- Skin: `#F0CDB4 #DDAE8C #C98F66 #B47A52 #A0694A #8C5A40 #7D4E38`. The darkest reaches 2.55 on oak, so faces are outlined in their own light shade (4.97 for the darkest). Hair: `#2A211E #5A3A28 #9A4F2C #CFA765 #A9A59B #E4DED2`, dark hair rimmed with `#756860` (3.30).
- Two functions may compute a colour. `shade()` mixes in 35 per cent soot `#120E0D` for a dark stroke or 30 per cent cream `#FFF6E2` for a light one. `fade()` mixes in the ground.

## 4. Type

| Use | Face | Size |
|---|---|---|
| Speech, letters | Vollkorn (SIL Open Font Licence) | 18 px, never below 17 |
| Names, dates, figures, buttons | Alegreya Sans (SIL Open Font Licence) | 16 px, never below 14, lining figures |
| On the cloth | our own stitched capitals: A to Z, 0 to 9 and `. , ' - ? &` | 22 px high, in the opened picture |

Fonts ship with the game beside their licences. Stitched words also exist as real text.

## 5. The map

A place is a side view of a few buildings on a patch of 40 px radius, plus 6 for each doubling of households above 120. Neighbouring patches stop halfway, and there are no border lines. Your town starts as five roofs, two ovens and a weir, and gains only what somebody caused. The seat of a power grows with its realm and is drawn larger at 600, 900 and 1,300 households.

**Thread direction means one thing.** Level thread means a garrison stands there. Slanted thread (45°, 90° or 135°, fixed for each place by a hash) is the place's own.

| What the View says | How it is sewn |
|---|---|
| ruled, `proven`, no garrison | rows at **the place's own angle**, chain edge: *this place has truly come over* |
| ruled, `proven`, `garrisoned` | rows **level**, chain edge, small standard |
| ruled, `garrisoned`, not proven | rows level, no edge |
| ruled, neither | basted outline, four loose rows at its own angle |
| ruled by nobody | bone outline |
| only heard of | basted bone outline |

Other rulers' places follow the same table. A garrisoned town is level even if it would stay anyway, which nobody knows until the soldiers leave.

**Fading** follows the age of `whose.asOf`: 25 per cent ground from 30 days, 60 from 180. Saffron on ox-red then stands at 4.21 and 2.19 (computed). Outline, name and house mark never fade. Pointing at a place gives one line: *Yours, says Kolmet. Nineteen days ago.*

**A burned place** has no households left (its claim says 0). Its patch is unpicked, the holes stay, and the walls stand in bone without roofs.

## 6. Portraits

170 px wide at the table, 152 in a small window, 420 in private. Faces are dealt from `Face.seed` and mean nothing. Every people has all heads and all skins.

| | Fourteen heads: the strong fact | | |
|---|---|---|---|
| 1 | a long upper lip above a small chin | 8 | cheekbones that throw a shadow |
| 2 | ears that stand out like jug handles | 9 | one eyelid lower than the other |
| 3 | a nose broken to the left | 10 | a very small mouth in a round face |
| 4 | no eyebrows | 11 | a nose that leaves the brow without a dip |
| 5 | a neck wider than the jaw | 12 | lips never quite shut over a gap in the teeth |
| 6 | eyes set very far apart | 13 | two deep lines from nose to jaw |
| 7 | a lower jaw that arrives before the rest | 14 | a double chin under a sharp little nose |

Vary skin, hair, weight and spacing. Left and right differ by at least 3 per cent. A script rejects a face too close to one in the household.

**Ageing.** Grey enters thread by thread from an age between 32 and 50, fixed by the seed, over 15 years. Lids drop and ears grow from 50. Children have their adult head with a smaller jaw. Scars stay.

**Public bearings,** exactly the poses of `Bearing`:

| Pose | At 170 px | Pose | At 170 px |
|---|---|---|---|
| `still` | eyes on the speaker | `jaw-set` | mouth a seventh shorter, jaw 3 px wider |
| `leaning-in` | head a twelfth larger, 10 px lower | `nodding-fast` | 4 px, three times a second, eyes fixed on you |
| `eyes-shut` | lids down 3 seconds, brows unmoved | `looking-down` | lids over the pupils, head 5° down |
| `looking-at` | pupils 4 px, head 6° towards `at` | `looking-at-door` | head 14° right, pupils at the edge |
| `amused` | one mouth corner up 3 px | | |

**Three glances and no more.** Strangers saw a glance at themselves in 28 of 28 cases, at a neighbour in 63 of 64, and past a neighbour in 16 of 76. So a row shows a glance at the leader, one at a neighbour, or one that most of them share, with the one who does not join in. Any other that matters is said in words under the face, "looks at Ulpet", and the sewn line only stands beside such words.

**Six private ones,** for the table and the road: `slumped`, `laughing`, `face-in-hands`, `turned-away`, `moved-closer`, `hands-busy`. [people.md](people.md), section 17, says when each pose is chosen. `looking-at-door` has one meaning, that one breath of patience is left. Each step of `tired` lowers lids 1 px and shoulders 3.

**How a code becomes a body.** Mind chooses through `bearing` and `manner`. Faces draws.

| Letter | First, in the hall | Second, at the table |
|---|---|---|
| **D** | square to the cloth, both forearms on it | takes the good seat, pours for others |
| **C** | sideways, a new angle each time | feet up, holding something off your shelf |
| **N** | upright, fastened, eyes on whoever may speak | cloak off, sleeves pushed up |
| **H** | a little back from the edge, head tilted | stool moved nearer, cup in both hands |

**When all seven sit round the map it is council, and the venue is `hall`.** `table` means supper, or a talk with one or two. The right-hand column is for people who are near each other (people.md, section 3). Anybody else begins a private talk as in the hall and turns at the second breath or the first straight answer, through `moved-closer` or `turned-away`.

On the road `state` and `tired` outweigh both letters. In state `bare` neither holds: pin undone, public posture gone. Accentuation shows in the hands everywhere: F closes on things, S feels the cloth, E paints the air, R finds a neighbour's sleeve, I turns objects over, T goes still while the eyes find the window, P taps out sums, L lines up crumbs. Draw at least four gestures for each, so none becomes a label.

**Clothes remember** (`Face.wears`): a cloak you gave, the keys of a post, a mourning thread. Yellow cuffs mean a post from your own hand, because that is what you know. They go with the post, and never tell who is loyal. One day they come without your cloak, and nothing points it out. You are never shown at the table. In the hem you wear saffron and are seen from behind.

## 7. The hem

**Which facts get a picture.** Talk score = outsiders who heard within 60 days (at most 12), plus 4 for a vow kept or broken, 3 for the first of its kind, 2 for somebody from the table. Twelve or more is sewn, at most six a year. If nothing qualifies by midwinter, the highest score is. Whoever sews the hem knows only her own `Heard` list, and sews hearsay in basting.

| Kind | Sixty compositions |
|---|---|
| Giving | gift, refused gift, short measure, loan, return |
| Asking | kneeling, petition, letter, waiting, at the door |
| Word | oath, marriage, fostering, treaty, broken oath |
| Gate | opened, shut, handing over keys, entering, left outside |
| Road | setting out, crossing, meeting on a bridge, turning back, arriving late |
| Work | building, mending, digging, counting, harvest |
| Table | supper, moved seat, empty stool, council, quarrel |
| Judging | judgement, pardon, dismissal, appointment, sharing out |
| War | muster, line, standard leaving, rout, the dead |
| Loss | a burning town, flood, starving, burial, a town leaving |
| Body | birth, sickbed, fall, recovery, old age |
| Year | omen, snow, drought, feast, nothing |

**Scraps.** A composition is a `Motif` file of Chronicle's in `content/motifs/hem/`, with an anchor for each figure. Each deed is sewn on a scrap of its own, cut from whatever cloth belongs to it (a sack, a sail, a cloak). The scraps are sewn to the hem at uneven heights, with at least a quarter of a picture of bare cloth between them. A picture in the hem is 104 px wide, 80 in a small window. An old copy of the reign that was opened leaves an unpicked seam in the hem at its date, down the bare cloth between two scraps.

**Not the Bayeux embroidery.** Everybody will think of it, so its features are banned: a caption that begins with HERE, filling tied down with cross threads, pictures joined in one strip, animals in a margin, a border above, odd-coloured horse legs, knotted trees. Our models are textiles of the right age and lend structure only: the mantles of Paracas (borders filled with rows of stem stitch, which is how we fill, and a figure repeated in changing colours), the felt hangings from Pazyryk, about 250 BC (shapes of felt sewn on and edged with cord), the woven portraits found along the Tarim desert (large eyes, banded shading, for faces only).

**Captions** are written by Chronicle and sewn at the foot of the opened picture (420 px). In the hem the picture stands alone, and pointing or focus gives the words. At most four lines of 24 characters, 90 in all. A word is never cut, but a line may end on a hyphen. Capitals. **A caption says what happened: who did it, to whom, and how much or why if it is short.** The player is YOU. Somebody who reads only the captions of three years can tell the story of those years. No adjective about a person. A second sentence may look at something small beside the deed, and never stands alone.

```text
TESKE KEPT TWELVE SACKS BACK AND ASKED NOBODY.
THE MEN OF FENMOOR DID NOT COME TO THE BATTLE.
BROLD GAVE BACK MOST OF THE GRAIN HE HAD TAKEN.
YOU RODE TO THE LEFT. THE MEN IN THE MIDDLE RAN.
THE BRIDGE AT GALDER IS FINISHED. THREE MEN DIED BUILDING IT.
YOU LEFT SIXTY PEOPLE OUTSIDE THE GATE IN THE FROST.
PETTOC MARRIED THE BOATMASTER. NOTHING ELSE HAPPENED THIS YEAR.
TIBBROC BURNED THE GRANARY AT LARKACRE.
TWO FAMILIES IN VARROW STARVED IN THE WINTER.
THE KING'S ENVOY WAITED ALL AFTERNOON AND WAS NOT RECEIVED.
```

**The old woman's bias.** She has a code and a `Stance` like anyone. Each caption has a fond, a flat and a sour wording, and her stance picks one. All three tell the same event, and each can be understood without the other two. Fond makes you a tenth larger, sour a fifth smaller. She leaves out whoever she cannot stand. **She never sews what she knows to be untrue.**

**The child,** her apprentice, begins at nine. In the margin she sews the kitchen's gossip, right about three times in four, without words. Everyone in the household is an object (a spoon, a boot, a bent nail), dealt by dice and never by code, and never an animal. After a battle she asks how many dead to sew. You give a number, true or not, and nothing counts it. Her drawing improves at 14 and at 20. When the old woman dies she takes over, with her own code.

**The back** can be turned from the first midwinter after the deed, for all pictures alike. It shows up to three true links from `behind`, each with the reason on that fact (`Fact.because`), who knew it and when. A link somebody still hides is absent, and so is a lie you were told. The rule is in screens.md, section 9. Without it the back would be a free lie detector.

**By-names** come, for each people, from the deed they retell most. It needs eight hearers and two retellings, and gives way only to a deed told half as much again. World writes the pool in `content/lines/world/`: Short Loaf, Wrote First, Goat Thief, Left by Water, Shut the Gate, Burned Galder, Took Nine, Came at Night. Others earn them too.

## 8. The end, as staged pictures

| `stage` | What is drawn |
|---|---|
| `last-words` | The cloth unrolled whole for the first time. You write a caption of at most 54 characters, all of them in the stitched alphabet. Whoever sews the hem sews it, or her own beside it |
| `they-come` | Six to nine people, singly. Each decision is a gesture: `sewed` a stitch, `mended` a hole, `cut` out a town, `unpicked` a caption, or `stood` a while and left. A refusal is an empty stool |
| `years-after` | Thirty years in six to eight pictures by the apprentice, while the map changes above |
| `the-back` | The cloth turned over, nothing hidden, each person's code sewn as a maker's mark |

## 9. How people speak

**First comes [PLAIN.md](../PLAIN.md): a line is understood at one reading.** Only then does this section begin.

**Rules for a line.** The first sentence says what has happened, what the answer is, or what the speaker wants. Somebody who comes with something new has two to four sentences and up to 50 words. An answer has one or two. A sentence rarely has more than 18 words. It names who and what. The reason stands in common words. Feelings may be said ("I am afraid of him"). No weekdays and no month of our own calendar: people say *the ninth* or *after the hay*, and name the month (`month.1` to `month.12`, written by World) only for a day more than 30 days off. What the letters do to length and order is in people.md, section 17. If a line would suit another person just as well, look for the reason or the request only this one would have. Never make it different by making it harder.

- At least a third of what people say concerns something that can kill, ruin or shame them, and those lines are not funny.
- **Nobody says the same sentence twice in one talk.** Asked about the same thing again, they say once, shorter, what they said before (`again.<letter>`): "As I said, I do not know who opened the gate." After that the question is not offered in this talk.
- **Whoever will not answer is seen not to answer.** At rung 3 somebody says "I do not want to talk about that", or talks about something else. In both cases the page adds: "He has not answered your question." Whoever does not know says so and names somebody who might, with who that is: "I do not know. Ask Ulpet, the barns belong to her."
- **A lie is a plain sentence that is not true.**
- **A real question to the leader has a yes and a no,** written with it ([people.md](people.md), section 6). The family `ask.<key>` comes in threes: `ask`, `yes`, `no`.

**From fact to text**

1. Take speaker, venue, the fact **as the speaker heard it**, the first `Reason` in its `because`, and `manner`. Voice hears every fact last, so it speaks about what the others have settled.
2. `Reason.line` names a **family**, such as `because.owed.R4` or `answer.refuses.hold`. Voice picks the member, and Mind never picks a sentence.
3. Take the **core:** `core.<does>.<reason>` says yes, no, not yet, only if, or "I did it another way", with the matter named in it and the reason in common words. Every core exists for each of the four letters and for somebody without one. The core alone has to be enough.
4. In at most one answer of three a **colour** is added, one sentence of at most fifteen words by this person. Drop members whose `when` conflicts, whose slots the speaker cannot fill, that were used this reign, or that open like one of the last three lines.
5. Score what matches: reason 8, function and position 5, state 4, letter 3, venue 2, people 1. Keyed dice settle a tie.
6. With no member left there is no colour. Nothing is missing then.

Slots are `{you} {who} {whom} {place} {thing} {n} {when} {kin}`, filled from `Heard.as`, so somebody told a wrong number says the wrong number. The choice is made once and recorded. A core ships with at least four wordings for each letter. What was written for the sixteen types before January 2027 is colour. Whatever in it cannot be understood by itself goes out, and nobody rewrites it line by line.

**Two more families.** What comes back from an order is `done.<aim>` or `bent.<aim>`, for the facts `order.done` and `order.bent`, in the words of whoever carried it. The first time a room is heated, closed or deaf (people.md, section 10), somebody present says so: `room.<heat, closure or hearing>.<high or low>`, such as "You ask for their opinion, and nobody dares to say no. Ask them one by one."

**Worked example: the twelve sacks.** You swore on bread to send Brenska forty sacks before the ice. Teske held twelve back as seed and told the doorkeeper. Twenty-eight arrived.

| Who | Code | Line | What the code did |
|---|---|---|---|
| Teske, keeps the stores | LSI-NC-T | "I kept twelve of the forty sacks here, because they are seed. If Brenska eats the seed now, nobody there has a harvest next year. I told your doorkeeper so on the ninth." | the count, the rule, and that it was reported |
| Tibbroc, captain | SLE-DH | "The carts got through to Brenska. But there are armed men on that road, and next time they will take the grain. I am riding out tonight to drive them off." | F, and what is next |
| Luzeme, trader | SEE-CN | "All the neighbours stood and watched when the carts came in. Brenska had told everybody that forty sacks were coming, and then there were twenty-eight. They feel shamed, and they blame you for it." | shame before others |
| Pettoc, builder | ILE-CD | "Give me what twelve sacks are worth and I build you a second cart. With two carts you can send the rest before the snow." | a possibility, then its use |
| Ilvane, healer | EII-HN | "The children in Brenska do not get enough to eat. I counted nineteen children and eleven bowls. Could we send the missing sacks before the snow closes the road?" | R first, then the right moment |
| Ossimer, advocate | LII-NH | "You swore to send forty sacks, and twenty-eight arrived. So you still owe Brenska twelve. As long as you have not sent them, the oath is broken." | what was sworn, and what follows |
| Hesk, carter | SLI-HN | "Two of the sacks got wet when we crossed the river. I am drying the grain by my fire, and it can still be eaten. Do you want to count those two as delivered?" | the grain itself, then the count |
| Bannet, priestess | EIE-DC | "They sang when the carts came in. Then they counted the sacks, and the singing stopped. Send me to Brenska now, before they turn against you." | a crowd and its mood, and what is next |

**The same event through the rest of this file.** Fourteen outsiders hear, and a vow is broken: 12 and 4 make 16, so *short measure* is sewn. Fond, the old woman writes YOU SENT BRENSKA TWENTY-EIGHT SACKS THROUGH THE SNOW. Flat, YOU SWORE BRENSKA FORTY SACKS AND SENT TWENTY-EIGHT. Sour, YOU BROKE YOUR OATH TO BRENSKA. TWELVE SACKS NEVER CAME. In the margin a ladle, which the whole kitchen knows is Teske, lies across a small sack. In the river towns you become Short Loaf, in the hills Owes Twelve. Should Brenska decide to leave, its patch is unpicked when the rider reaches you. After midwinter the corner turns, and the back reads: *You swore forty, over supper. Teske had twenty-eight, and told Hessa on the ninth. Hessa meant to tell you when you had slept.*

## 10. Because lines

A because line gives the answer and the reason. One function in two positions must sound like two people, by what counts for them and not by how hard they are to follow.

| Fn | Position, mode | Reason | Letter | Line |
|---|---|---|---|---|
| F | 5 own ground, pressed | line | D | "No. You can look at everything in my yard, but nobody touches those barrels. Whoever tries has to fight me." |
| F | 8 eye, pressed | injury | H | "Why did you send six men with spears to ask me about a fence? My mother was frightened. I am not going to help you today." |
| S | 3 mask, asked | habit | N | "Sit down, there is bread for every guest. Now tell me what you came for." |
| E | 6 hunger, gave | sentence-good | N | "Yes, gladly. You praised me in front of everybody, and nobody has done that before." |
| E | 7 brake, pressed | load | C | "I left the yard when they began to shout for his head. I cannot bear shouting. I stood with the horses until it was over, and I do not know what was decided." |
| R | 1 lead, shown | hurts-loved | N | "I am against this. He carried my brother home across the ice, and I will not help you to shame him." |
| R | 4 starter, gave | owed | D | "Yes. You kept a place by the fire for me, so tomorrow I look at your bridge." |
| I | 2 tool, asked | want | C | "I will help you to build the bridge. When it stands, nobody needs the ferryman any more, and then he will sell me his landing cheaply." |
| I | 7 brake, pressed | fear | H | "Please do not let me choose the road on the day itself. Four hundred men will be waiting for my word. What if I choose the wrong one?" |
| T | 1 lead, asked | season | N | "Not before the ice has melted. If we cross earlier, men will drown." |
| T | 8 eye, asked | order | H | "Yes, I will be there at the new moon. How many days is that from today?" |
| P | 4 starter, gave | want | D | "Let me build the wall at Short Ford. I have sat at home since the harvest, and I want work." |
| P | 8 eye, asked | cannot | H | "I promised you the silver, and I do not have it. I do not know how to get it. What could I sell?" |
| L | 1 lead, shown | line | N | "Put that sack back on the scales. Every sack is weighed before it leaves the store, also when you are the one who takes it." |
| L | 3 mask, asked | habit | N | "The rule is one loaf for each person, and I read it out. I gave the girl two, because one is for her brother." |
| L | 7 brake, pressed | load | C | "You asked me for a list of every house and what it owes. I tried for three days and I cannot do it. Please give the work to somebody else." |

The letter is the one the line was written for. By the ear in people.md, section 3, all sixteen are noticed in the hall at size 2 (computed).

## 11. The world kit

**Five peoples,** one `PeopleKind` file each. Every campaign has the two settled ones and deals two of the three that move. Manners belong to a people. Character never does. Three readers are asked which real people each one reminds them of, and how strongly, from 0 to 3 (3: that people under another name). If two give the same answer at 2 or more, or one says 3, the people is rewritten. At 1 the detail they name goes, if that costs nothing. A people that falls a third time is cut.

The Sail Roofs (id `n:salt`) and Immery are settled. Walkers, Low Boats and Twice-Housed move. How each lives, dresses, talks and is named, what they find funny or rude, and what they argue about stands in one place only, [PEOPLES.md](../../content/world/PEOPLES.md), which World keeps and has tried on fresh readers. The rules know only which of them move, and how.

**Customs** are `Usage` files. `Usage.rule` names a function in the `usages/` folder of the package that owns the hook: `tie` and `burden` are Land's, `call` War's, `vow` Court's, `decide` and `silence` Mind's. The first fifteen of forty follow, and [customs.md](../../content/world/customs.md) has them all. The five that also stand in [land-and-rivals.md](land-and-rivals.md), section 16, follow the effect given there. A people has at most one of the first three, and each party judges a vow by its own.

| `rule` | Hook | How somebody tells you | Effect |
|---|---|---|---|
| `bread-oath` | `vow` | "You swore it standing up, and nobody had eaten." | Word binds only if both ate in the same watch |
| `running-water` | `tie` | "Say it on the bridge or don't say it." | an oath sworn elsewhere is thin; a letter is nothing |
| `cord` | `vow` | "I heard you say it, but nobody tied anything." | a vow exists once a cord is tied, and can be shown to others |
| `open-gate` | `burden` | "We opened to you, and that is why the wall is still ours." | a garrison in a town that yielded weighs double |
| `first-hay` | `call` | "After the first cut." | a call before then gets an excuse, and nobody is injured |
| `notice` | `burden` | "His letter says the eleventh, so have the children inside by the tenth." | a raid without notice is a burden in every place of that people |
| `guest-stool` | `silence` | "Whoever sits there tonight can say what they did and walk out again." | one night a year its guest is on rung 1 for all they know |
| `eaten-here` | `silence` | "He ate here, so he'll send word before he sends the horses." | whoever had an evening at your table this year keeps a plan against you at rung 2 at worst. The others at that table owe you nothing |
| `seven-names` | `decide` | "The silver went with my old name, but my brother is still dead." | every seventh year debts end; injuries stay |
| `widows-year` | `tie` | "It's her post till the year is out." | Office outlives a dead post-holder by 360 days |
| `dead-in-court` | `decide` | "They read the charge at his grave, and his son answered it." | once a year a judgement on you or on a dead person can mend an injury |
| `menders-toll` | `tie` | "Pay the man who mended it, he's the one we'd be drowned without." | whoever last repaired a work carries its Need |
| `count-smokes` | `burden` | "Count the smokes if you must. The last man who counted heads came back with soldiers." | counting people is a burden for the voice; counting smokes gives a guess |
| `third-no` | `decide` | "That was only the first no." | two refusals are manners; the third is meant |
| `carried-fire` | `tie` | "A new house needs somebody's fire." | a new settlement owes Word to the town whose fire it took |

**Place names** are `PlaceName` files, at most 16 characters, each with a reason. At most one in eight may be funny. The others say what was grown, built, buried, sworn or feared there. A stranger who reads the map aloud should not smile twice.

> Two Ovens, Brenska, Galder, Widow's Ford, Horse Burial, Oath Stone, Varrow, Nine Graves, Burned Granary, Wolf Gate, Drowned Field, Kestrand, Salt Pans, High Cut, Ashmouth, Broken Dam, Black Reeds, Larkacre, Fenmoor, Short Ford, Lower Argument, Upper Argument, Short Wall, Seven Smokes, Salt Stair, Sister's Share, Cartbreak, Turnback, Wet Shrine, Quiet Bell, Tallow End, Oxwait, Nine Steps, Lost Anchor, Two Fathers, Mudgate, Empty Saddle, Sour Apple, Winter Door, Counting Stone.

Upper Argument lies lower than Lower Argument, because that is what the argument was about. The pair is the one joke of a map. Captions use the name a place's own people use.

**Omens.** One or two a year: a two-headed calf, a ring round the moon. An omen is a fact without a charge. Two people present read it in opposite ways, and anyone may use `name` on it, once. Only what people then do has effects. A leader who names one as a reason to go, and fails in it within 90 days, has a year in which naming an omen does nothing. Otherwise it would always be right to say go. The sixteen stand in [omens.md](../../content/world/omens.md).

**The nuisance.** One is dealt per campaign: a man who says he is the real Warden and has one honest witness, a collector for a king who is dead, a widow who stands at your gate every market day. It has a card, one true piece of knowledge, and six to nine appearances. Nothing schedules when it matters. The six stand in [nuisances.md](../../content/world/nuisances.md).

**Loose stones** are `Stone` files, rare events set loose by conditions and never by dates: a mine giving out, a river about to move, a hidden claimant. World writes fifteen, and Tempo tries them once a month.

## 12. Sound

**Arrivals.** Everyone at the table has one sound under 1.2 seconds, dealt by dice and never by code: keys, a cough before the latch, wet boots, a whistle that stops at the door, a dog's claws. Thread through cloth is sewing, and backwards it is unpicking. The screen shows whatever a sound tells.

**The music** has one pulse, 66 a minute, and one scale per campaign, as ratios of a root between 110 and 147 Hz: 1, 9/8, 4/3, 3/2, 16/9; or 1, 6/5, 4/3, 3/2, 9/5; or 1, 9/8, 4/3, 3/2, 5/3. A drone holds root and fifth and belongs to nobody.

| Seat | 1 | 2 | 3 | 4 | 5 | 6 | 7 |
|---|---|---|---|---|---|---|---|
| Instrument | low string | frame drum | low reed | middle string | high reed | drum rim | high string |
| Repeats every | 8 | 7 | 17 | 13 | 23 | 5 | 45 |

The lengths share almost no divisor, so the whole does not come round again in a campaign. (With 8, 6, 16, 12, 24, 4 and 48 everything repeated every 43.6 seconds.) The seat gives instrument and rhythm. The person brings five notes dealt at birth, which move with them. A part stops at the close of its repeat. A year after a death, those notes return once on another instrument.

| State, read only from the View | Change |
|---|---|
| breath | drum, drone and the parts of those present |
| run | drone and one part, half volume |
| winter | parts rest every second repeat |
| muster | one drum stroke per standard, a silent beat for a missing one |
| they come | each visitor's part returns |

Music never knows more than the View. If a captain falls unseen, his part goes on. Things peak at −12 dBFS and music at −24, on two sliders. No recordings and no fanfare.

## 13. Banned, as checks

Taste keeps the lists in [`docs/taste/banned.json`](../taste/banned.json), and Harbour's script reads them. Every entry says where it looks, what happens (`fail`, or `look` for the editor) and why. Its `looks` are plain descriptions for the eye: whoever judges a picture reads them first. Captions live in `content/lines/captions/`, motifs for the margin in `content/motifs/margin/` and place names in `content/world/places/`, because their checks differ.

The file is the list. It is not repeated here, because a copy goes stale.

## 14. The look test

The owner saw the embroidered map on 27 December and chose it, so there are no rivals any more. What strangers still have to show is that it can be read. Twelve fresh judges see one picture without explanation: six places (one truly come over, one garrisoned, one only claimed, one lost), a river, a road, two armies, seven people of whom three look at a fourth, one hem picture. They answer in this order: What does this picture remind you of? What would you ask about it? Which town would you trust least? Who looks at whom?

It has passed if nine find the claimed town and ten the gaze, and if fewer than three name the Bayeux embroidery. If only the gaze fails, faces become flat dyed shapes with sewn outlines. Otherwise Cloth gets one repair and twelve new judges. [look-test.md](../taste/look-test.md) is Taste's and says how it is done.

## 15. Contracts, and cases to decide once

Cloth reads `View.places`, `roads`, `bands` and `hem`, and Screens hands it the dates of opened copies (`Save.opened`). Faces reads `Face`. Voice turns `Reason`, `manner` and `Heard` into a `Line`, fills `View.meanwhile`, and gives Screens `phrase(v, part, value)`, the one function that puts a goal, a thing or a part of a sentence into words. Chronicle fills `hem`, `myByNames` and the scene `end`. In `Picture`, `shows` is the composition, `cast[0]` the main figure, `margin` a motif, `behind` the back.

- **A town left and you have not heard:** it stays sewn.
- **More rulers than threads:** the two largest and your neighbours get their own. Others share, never side by side.
- **Somebody leaves the table:** the stool stands empty, with their cup, until it is filled.
- **Somebody waits at the door:** a dark outline, and a name only if you have met.
- **The game's own voice** gives a place and a date. All else is said or sewn by somebody, mistakes included.

**Do not build:** walking figures, lip movement, weather effects, a portrait editor, a colour for danger, a mark for unread things.

**What may go first,** within PLAN.md's order: the child's margin, tails, two of the grounds, the anniversary notes, the nuisance, six heads, 24 compositions. Keep the thread directions, the gaze and the empty stool.
