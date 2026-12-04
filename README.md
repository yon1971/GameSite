# Game Night

Party board and card games for one shared screen plus everyone's phones.

- Open the site on a TV or laptop and press **Create a room**. The board shows a 4-letter code and a QR code.
- Players scan the QR (or go to the site and type the code) on their phones. Each phone shows that player's private hand and controls; the big screen shows the shared table.
- The board, or the first player to join (the captain 👑), picks a game and starts it.
- Phones that lose connection rejoin automatically when reopened.

Run locally: `npm install && npm start`, then open http://localhost:3000. `npm test` plays thousands of random moves in every game to catch crashes.

Version: every page shows a small badge in the bottom-left corner like `v1.2.0 · 7fe0e17` (the version from `package.json` plus the short commit that's deployed). To bump it, change `"version"` in `package.json` (or run `npm version minor --no-git-tag-version`). `/api/version` returns the same info as JSON.

## Languages (English / עברית)

Every page has a language button (🌐 עברית / English). The choice is saved per device; without one, Hebrew browsers start in Hebrew. Hebrew pages switch to right-to-left.

- The big screen's language is the room's language. Phones that haven't picked a language follow it; a phone can switch on its own at any time.
- Word games use content in the room's language when the game starts: Blend In words (`games/word-lists-he.js`), Tall Tales questions (`games/trivia-questions-he.js`). Point Party prompts come in both languages (`games/point-party-prompts.js`), so each screen shows its own.
- Screen text is translated in the browser: keys are the English text, Hebrew is in `public/i18n/he.js`. Server messages are sent as `{ t: 'English {name}', p: {...} }` so each screen can translate them. `npm test` runs `test/i18n.js`, which fails if any on-screen English string is missing a Hebrew translation.

## Games

| Game | Players | Type | Inspired by |
| --- | --- | --- | --- |
| Crazy Eights | 2-7 | Traditional | — |
| Rummy | 2-6 | Traditional | — |
| Cribbage | 2-4 | Traditional (4 players = two teams) | — |
| Tide Pool | 2-4 | Original card game | — |
| Lantern Keepers | 2-5 | Original cooperative card game | Hanabi |
| Bluff Market | 3-6 | Original bluffing game | Sheriff of Nottingham |
| Rivers | 2 | Original hex tile game | Tsuro |
| Shifting Tower | 2 | Original four-in-a-row variant | Connect Four |
| Moth & Flame | 2 | Original grid game | — |
| The Killer | 4-16 | Social deduction with secret roles | Mafia |
| Blend In | 3-12 | Original secret-word imposter game | The Chameleon |
| Point Party | 3-16 | Original "who's most likely to" voting game | Most Likely To |
| Tall Tales | 3-12 | Original fake-answer trivia game | Fibbage |
| Dumpling Dare | 3-8 | Original stack-and-bluff dare game | Skull |
| Topsy Parade | 3-5 | Original fixed-hand card game with two-number cards | Scout |

Full rules are shown in the app (Rules button): a one-line goal, numbered steps, how our version differs from the game it is inspired by (shown in small brackets next to the name), and a link to a YouTube how-to-play video for the original. These live in each game module as `original`, `video`, `goal`, `rules` and `changes`. Rule choices made for the originals:

- **Tide Pool**: 40 cards (crab, octopus, fish, shrimp, 1-10). Draw 2 per turn. Sets are 2+ of a number or 3+ of one creature in a row (+3 bonus). Cards below the tide wash out at the end of your turn for -1 each. Tide rises by 1 each round; game ends after the tide-10 round.
- **Lantern Keepers**: four colours 1-10 (three 1s, two each of 2-9, one 10 per colour), 8 sparks for hints, 3 gusts lose. Hints name a colour or a number. Deck empty gives everyone one last turn.
- **Bluff Market**: 10 starting coins, 4-card hands, 5 rounds. Caught liars pay each caller the asking price; wrong callers pay the seller half. First buyer clockwise gets the card. Score = coins + true value of bought goods.
- **Rivers**: radius-4 hex map, 34 tiles (straight, gentle and sharp bends), hand of 3. A river reaching the edge scores 1 per tile; one that runs into another tile dries up for 0. New springs appear near the middle.
- **Shifting Tower**: 7×6. After each move the column under the arrow loses its bottom disc, and the arrow moves right. Mover is checked first; 80-move cap is a draw.
- **Moth & Flame**: 9×9, flame starts in the centre. Moths place 2 per turn and go first; flame spreads 1 square orthogonally. Flame wins at the edge, moths win by enclosing it. Roles swap each rematch.
- **The Killer**: settings before starting are number of killers (1-5, capped so killers start as a minority) and spy on/off. There is no timer: each round everyone talks and votes on their phone (killers vote too, to blend in), and votes can be changed until the round ends. After voting, each killer secretly picks a non-killer to kill; they see each other's picks, and the person picked by the most killers dies (an even split is broken at random). The spy investigates one player per round and learns if they are a killer. The round ends once every living player has voted, every killer has picked, and the spy has investigated. The big screen then shows who the village voted out (most votes; a tie means nobody) and who the killers killed, with roles revealed, and the next round begins. Villagers win when no killers remain; killers win when they equal or outnumber everyone else.
- **Blend In**: settings are number of imposters (1-3, capped so they're a minority), words to play (1-10), clues each per word (1-3), category (mixed or one of 12) and whether imposters see the category. Every phone shows the secret word except the imposters', who don't know each other. Players type one-word clues in a shuffled order (an imposter never goes first; clues containing the word are refused for players who know it). Then everyone votes, with no timer; the round ends when everyone has voted. Most votes is accused, a tie accuses nobody. A caught imposter types one guess at the word (case, accents and plurals ignored). Scoring: imposters who escape +2 each; caught but guessed right, imposters +1 each; otherwise everyone else +1; anyone who voted for an imposter +1 more. Any phone presses "Next word". Word lists are our own, in `games/word-lists.js`.
- **Point Party**: settings are questions to play (3-20, default 8), whether you can vote for yourself (default yes) and whether the reveal shows who voted for whom (default no, votes stay secret). Each question is "Who is most likely to...?" and everyone votes for a player on their phone, with no timer; votes can be changed until the last person votes. The big screen then shows the vote bars and crowns the player with the most votes (ties share the title). Voting for a crowned player scores 1 point. If nobody gets more than one vote it's a split room: no title, no points. Any phone presses "Next question". Most points wins, and the end screen lists every title. Prompts are our own, in `games/point-party-prompts.js`.
- **Tall Tales**: settings are questions to play (1-15, default 6) and category (mixed or one of 6). Each question is a weird true fact with a blank. Everyone types a fake answer (up to 40 characters); one that matches the real answer or an accepted spelling of it (case, punctuation and a leading a/an/the ignored) is refused with "that's the real answer". No timer: the vote starts when everyone has sent one, and fakes can be changed until then. Identical fakes are merged into one option and share credit. Everyone votes for the answer they think is true, never their own, and can change it until the last vote. Finding the truth +2; each player fooled by your fake +1. Any phone presses "Next question". Questions are our own, in `games/trivia-questions.js` (72, 12 per category).
- **Dumpling Dare**: setting is successful dares to win (1-3, default 2). Each player has 4 dumplings: 3 tasty, 1 fire pepper. Everyone puts one face down on their plate, then in turn players add one or start the dare (a number up to the dumplings on the table). Others raise or pass; passing is final for the round, and a dare equal to the table total ends bidding at once. The eater's own plate is eaten first automatically (top down), then they pick other plates from the top. Success scores a dare and the eater starts next round. Biting a pepper loses one of the eater's dumplings at random (only they see which kind); the pepper's owner starts next. No dumplings left = out; last player standing also wins.
- **Topsy Parade**: setting is rounds (one per player by default, or 1-3). Cards have two different numbers, one at each end (1-10, every pair once: 45 cards; 3 players drop the cards with a 10, 4 players drop the 9/10). Hands are 12/11/9 cards and can never be rearranged; before each round everyone may flip their whole hand once (reverses order, shows the other numbers). On your turn, lead with neighbouring cards that are a band (same number) or a march (up or down by one), which must beat the current group (more cards; then band over march; then higher number) and wins you its cards; or recruit a card from either end of the current group into any spot in your hand, turned over if you like, giving its leader a cheer. One ticket per round lets you recruit and then lead (undo allowed before you lead). If a recruit empties the group, the next player leads anything. The round ends when someone plays their last card, or when play comes back to the leader after everyone else recruited; that player's hand doesn't count against them. Score = cards won + cheers − cards in hand.
- **Crazy Eights**: draw one if you can't (or won't) play, and you may play that card. If the deck is empty and nobody can play, lowest penalty hand wins.
- **Cribbage**: setting is game length (121 or a short 61). 2 players get 6 cards and throw 2 to the crib; 3-4 players get 5 and throw 1 (3 players: one more crib card from the deck; 4 players: partners opposite share a score). The game picks the first dealer; the deal passes left. Go is automatic: when nobody can play, the last player pegs 1 (or 1 for the last card), never on top of 31. Pegging runs use the longest run at the end of the current count. The show is counted automatically in order (left of dealer first, dealer, then crib) with every 15, pair, run, flush and nobs listed; any phone presses Next. Crib flush only with 5 cards. Reaching the target wins at once. No muggins, no skunks.
- **Rummy**: aces low, sets of 3-4, runs of 3+, lay-offs allowed, can't discard the card just taken from the discard pile. Winner scores the other hands' card values.

Stack: Node, Express, Socket.io. No build step. Server code for each game is in `games/`, its screens in `public/games/`.
