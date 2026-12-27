# Text on dark cloth, and a page that is no app

*Taste, 26 December 2026. Measured in headless Chromium at one device pixel. Another system draws letters a little differently. The rules stand in [look.md](../look.md).*

**The typefaces.** Vollkorn and Alegreya Sans, both under the SIL Open Font Licence. The x of both is 0.46 of the size. Vollkorn has no cut lighter than 400, so the answer to its darkness is bone and never white. Both write old figures unless told otherwise, Vollkorn's old 1 looks like a capital I, and the CSS shorthand `font:` resets the setting without a word. The makers of Sunless Skies moved to Vollkorn for a dark game full of text ([their account](https://gamedeveloper.com/design/reading-by-gaslight-a-look-inside-sunless-skies-ui-redesign)).

**Size.** Print is read at full speed when the x is 0.2 degrees high or more ([Legge and Bigelow, 2011](https://doi.org/10.1167/11.5.8)). Vollkorn at 18 px gives 0.18 to 0.22 on common screens, so it stands on the edge. 20 is safe. Players of Sunless Sea complained of small text until the studio added [scaling](https://www.failbettergames.com/news/interface-update-coming-to-sunless-sea).

**Lines.** 55 characters were understood best, 100 were read faster ([Dyson, 2004](https://gwern.net/doc/design/typography/2004-dyson.pdf)). The makers of 80 Days give text in pieces of a hundred words or fewer ([article](https://www.gamedeveloper.com/design/how-to-remove-the-frustration-of-reading-in-games)). Dark letters on light are read a little faster, most of all small ones ([2019](https://doi.org/10.7717/peerj.8220)).

**What moves.** Marks that travel are the most distracting, slow small swaying the least ([Bartram and others, 2003](https://www.interruptions.net/literature/Bartram-IJHCS03.pdf)). Seven faces that blink every three to seven seconds make one blink every 0.7 seconds. The needle travels.

**What breaks today** with the numbers of screens.md: at 1280 by 720 the leaf needs 414 px for 48 spoken words, a heading and four verbs, and has 356. *Meanwhile* needs 136 px for three lines of the allowed length and has 84. A leaf holds 75 words and four verbs at 1440 by 900, and 45 at 1280 by 720.

**App or object.** We drew the same words twice. With borders, round corners, a shadow, spaced capitals and four filled buttons it was an account page at once. With an edge cut by hand, the name and day in one line and underlined verbs it was a sheet that somebody had put down.

**Wall of text.** 24 of 3,199 reviews use the words, and 18 of those recommend the game. That is 75 per cent where the whole sample has 83, and 24 are too few to prove anything. It becomes a complaint when the reader has read it before, when the words change nothing, or when the panel is small and the screen empty.

**Hands.** 32 of 400 reviews of Pentiment name its lettering and 30 of them recommend it. One reader's eyes were tired after twenty minutes and was glad of the plain setting. So the writer shows in words, edge and ink, and not in a second typeface.

**Screens.** 1920 by 1080 has 49.9 per cent of players, 2560 by 1440 22.3, 1440 by 900 0.7 and 1280 by 720 0.2 ([Steam, November 2026](https://store.steampowered.com/hwsurvey)). The two sizes in our plan are the smallest that must work, and hardly anybody's.

**Not found:** a study that lasts longer than minutes, and how our letters look on Windows and on a Mac. Somebody should look before the first public build.
