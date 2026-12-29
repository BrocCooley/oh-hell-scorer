# Oh Hell scorer

A phone score sheet for Oh Hell, also called Up and Down the River.

Open it: https://broccooley.github.io/oh-hell-scorer/

- Up to 10 players in seating order, with the deal passing automatically
- The one number the dealer can't bid, shown large and blocked
- Made: 10 + bid (5 for a zero). Missed: 0
- Hands go 1 up to the top, then the top back down to 1
- A group name and password share one game log and player stats across phones
- Keeps scoring without a signal, then syncs

Plain HTML, CSS and JavaScript with no build step. Rules are in `game.js`; run `node --test` to check them.
Fonts: DM Serif Display and Figtree, SIL Open Font License.
