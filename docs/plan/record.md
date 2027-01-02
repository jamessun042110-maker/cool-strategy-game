# The book: the whole history of your leadership

*For Chronicle, who keep it, and for Keel, Screens, Voice and Cloth. The main line is [conquest.md](conquest.md).*

## 1. What the owner asked for

A saved log of decisions that stands above the single moments and holds the whole history of the leadership. So the game keeps **one book.** It is readable at any time, it covers the whole reign, and it stays when the reign is over.

It has a model. The oldest book in the Mongolian tongue, the *Secret History*, tells the life of Genghis Khan from inside his own family, with his mistakes in it. In the game somebody in your household begins to keep such a book from the first day, first by heart, in verse, and with notches on a stick, later in writing. On the screen it is simply called **The book.**

**There is one history, and not three.** The pictures on the cloth, *What was said* and the list of decisions are three ways into the same book:

| You look at it | You see | It was |
|---|---|---|
| **by time** | every decision in order, with filters: war, camp, people, promises, judgements, left alone | new |
| **as pictures** | the decisions that people talk about, sewn on the cloth. Press a picture, and its page opens | the hem |
| **by person, land or matter** | everything between you and Togrul, everything about the winter pasture. Open promises stand on top, with their dates | *What was said* |

## 2. One entry

An entry is written in the moment in which you decide something, and then it goes on growing.

> **14 April 1190. At the ford, before sunrise.**
> **What was asked.** Jamuka's cousin Bolad came with forty riders and wanted the herder who shot Jamuka's brother.
> **What you knew.** The brother had been stealing your herder's horses. Your captain said that Jamuka has three times as many riders as you.
> **What you said.** "I will not give you the herder. I offer you nine horses for the dead man."
> **What you left open.** You didn't say what happens if Jamuka wants more.
> **What came of it.**
> *The same morning:* Bolad took the nine horses and said that Jamuka would decide.
> *Nine days later:* two families came over to you, because you had stood by a poor man.
> *In September:* Jamuka came with 3,000 riders. His reason was this morning.
> *Two years later:* the herder saved your brother at the Khalkha.

| Part | Where it comes from |
|---|---|
| when, where, who was there | the act |
| what was asked, by whom | the question, demand or matter that the act answers. Empty if you began something yourself |
| what you knew | up to three things you had been told about it, each with its teller. If one of them later proves wrong, the entry says so |
| what you said | your own sentence, word for word |
| what you left open, who carried it out and how they filled it | the gaps and their reasons |
| what came of it | every fact that follows from this decision, up to five links away, as far as you have learned of it. The chain runs through causes and through the reasons people had. It ends at a quarrel, an illness or a thing that broke, unless the entry is about that person |

**What you left alone is an entry too:** "You did not answer. Mungke decided in your place."

**Not everything is a decision.** Small steps (a question in a talk, a walk, a rider sent with a greeting) are kept with the entry they belong to. A year should have between 30 and 60 entries that can be read one after the other like a story.

**Written in plain words** ([PLAIN.md](../PLAIN.md)): who did what to whom, and why, understood at one reading.

## 3. While you play

- The book is one press away, from every page. It opens at today. A person's page, a land and a promise lead into it at the right place.
- It holds what you know **now**. If you learn later who really burned the hay, the old entry gets a new line with its date, and the first one stays as it was.
- You can write a line of your own beside an entry, and mark it. That is the only thing you can add. Nothing can be taken out or changed.
- People quote from it. Whoever reminds you of a promise, a judgement or an insult means an entry, and you can open it while they stand before you.
- When you have been away from the game for a while, it offers *What happened so far*: the last ten entries that matter, in ten lines.

## 4. After the reign

When the reign ends, the book is filled in: what was hidden from you is added in another colour, with who knew it and why nobody told you.

Then follows one page, **How you led.** It is counted from your own decisions and from nothing else, and every line leads to the entries behind it:

- promises given, kept, broken, and the one that cost you most
- whom you asked before you decided, and how often you decided alone
- what happened to people who brought you bad news
- what you did with beaten peoples and their rulers, and what had become of each ten years later
- what you left to others, to whom, and how often you took it back
- how often you went to see for yourself
- the five decisions that changed most, each with what came of it
- who followed you to the end, and who left, and after what

Your own acts may be counted. What people feel is never a number, here either, and nothing is added up to a score.

**Beside the five decisions stands what others did** in the same position: Temüjin with his own uncle, who took spoils before the sharing. Alexander, when his army would not go farther. Caesar and the enemies he had pardoned. Two or three sentences in our own words from what is publicly known, with the year, and with how it ended for them. This is not a judgement on you. It is written last, and only for cases that really fit.

## 5. Past reigns

**A shelf on the first page** holds the book of every reign that has ended: your name, the years, how far your border reached, and one line that somebody said about you at the end. Each can be opened and read in full, with the map at its widest and the finished cloth. Two reigns can be laid side by side, page *How you led* against page *How you led*.

**Kept where you play,** in the browser, and since browsers forget, each book can be saved as a file and opened again, or printed as a page to read. Nothing is sent anywhere.

## 6. For the builders

- The kernel forgets facts after three years. So Chronicle writes its entries when things happen, short, with everything an entry needs inside. Measured on saved reigns: 9 to 76 entries a year, and between 0.1 and 1.2 MB in thirty years.
- Chronicle follows causes and reasons itself and keeps an index of the last three years. Without the reasons half of what came of a decision stays invisible, because people mostly answer what you did and not what it caused.
- An entry stores keys and slots and not finished sentences, so that better words also reach old books.
- `View.book` is read in pages of thirty. Screens builds the three ways in, Cloth the jump from picture to page, Voice and Chronicle the sentences.
- The shelf lies beside the saves, under a name of its own, and survives a new version of the game. A version that cannot read an old book says so and keeps it.

## 7. Order of building

**First version (0.1.6):** entries with what was asked, what you said and what came of it. The list by time with filters, by person, the jump from a picture. Saving as a file. **Next:** what you knew, left alone, notes of your own, *What happened so far*. **With the end of a reign:** filled in, *How you led*, the shelf, what others did.

## 8. What is tested

1. After two hours of play a stranger finds, within a minute, what they promised to whom in the second week, and what came of it.
2. In a hundred decisions taken from saved reigns, "what came of it" names nothing that did not come of it, and a second reader finds at most five things that are missing.
3. Somebody who has not seen the reign reads thirty entries in a row and can tell the story of that year.
4. An old book opens in every later version.
