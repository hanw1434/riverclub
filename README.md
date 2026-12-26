# Riverclub

[Play Riverclub online](https://riverclub.hatchable.site/)

Create a table, choose a game, and send friends the invite link or four-digit code. The host starts the deal.

Original play-chip card room with a Hangzhou West Lake backdrop. No payments, accounts, outside card services or npm runtime packages. Use Node 22.13+ with node:sqlite, or Node 24+.

## Play now

- Offline practice opens after **npm run build** in a browser from outputs/Practice.html. Enter a name, choose the game, add practice players, then deal. This file runs a separate, ephemeral simulation and cannot connect to online rooms.
- For a temporary Internet table on macOS, open Play-Online.command or run **npm run share** from this directory. This starts the server on loopback, installs cloudflared with Homebrew if missing, and opens a temporary public Cloudflare Quick Tunnel URL. If macOS blocks a downloaded shortcut, run the npm command in Terminal. On Windows or Linux, install cloudflared first. Wait for the public page, create your table THERE and click Invite players. Do not share a localhost link. Keep the computer awake and Terminal open. Ctrl+C ends access. A new tunnel uses a new origin, so browser seats do not transfer across tunnel restarts. Quick Tunnels are for temporary sessions. https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
- Local multiplayer testing uses **npm start** at http://127.0.0.1:3789. Use separate browsers or browser profiles for different players. Tabs in the same profile usually resume the same seat.
- **npm run rename -- "West Lake Club"** changes the displayed brand and rebuilds practice. Refresh local pages. Redeploy a hosted copy to update it. This changes neither the domain nor the folder name.
- **npm test** rebuilds and runs all automated tests. **npm run build** creates the standalone Worker and the offline practice page.

## Hosting

Use the Dockerfile with a single instance. Set PORT to your provider's HTTP port, route HTTPS to it, and mount a persistent, node-writable volume at /data. Alternatively run npm start with HOST=0.0.0.0 and ROOM_DB pointing to a persistent writable SQLite file behind an HTTPS proxy. Keep SQLite and all source files outside the public web root. Only the application endpoints should be reachable. For the included Worker build, bind D1 as DB and apply drizzle/0000_rooms.sql before serving dist/server/index.js. Never publish the folder through a static file server. For Hatchable, run **npm run build:hatchable** and deploy the contents of `outputs/hatchable/` as the project root. This build uses PostgreSQL, table-specific event notifications and anonymous guest seats. The live site is deployed separately from GitHub.

Only share the invite link or four-digit code with intended players. Four-digit codes are easy to guess. Anyone with a code can join an empty seat. Older eight-character table codes remain usable until expiry. There is no public listing. Browser-local random seat tokens resume a seat on the same origin. The server owns the deck, authorizes moves and masks private cards. Database storage includes private state, names and chat. Protect the file and trust the host. Rooms expire after 24 hours without a database update and are purged on subsequent table creation. Always use HTTPS on the internet. Apply request throttling, quotas and monitoring at the public edge before a large rollout. This is for friendly play, with no real-money features or anti-collusion guarantee.

## At the table

The host deals each hand manually, can switch poker variants between hands, and can remove missing players or add simple practice players. Turn limits are 60 seconds, processed by the next request. Poker checks or folds on timeout, discards the first card if required and sits the player out next hand. Landlord passes or leads an available combination. The Table menu includes sit-in, straddle opt-in, hand history and host recovery after 90 seconds without a host heartbeat. Stacks are whole chips. Rebuys reset empty stacks. Leaving clears the seat balance. A new arrival waits for the following deal.

- Hold’em and Face-up Pineapple use no-limit betting. Pineapple starts with three cards. After the river is visible but before betting, each live player discards one face up clockwise from the small blind, including all-in players. If the small blind folded, start at the next live seat.
- A live 2 BB straddle requires three or more players, host permission and the first player after the big blind opting in before the deal. Bomb pots use an ante instead. The optional 7–2 offsuit bounty applies to an outright Hold’em win or the retained Pineapple pair after discarding, including fold wins. Each dealt opponent pays up to 3 BB from chips left. The winner shows the hand.
- PLO uses four cards and exactly two hole cards with three community cards. Double-board PLO bomb pots start with an ante and two flops, with one betting round per street across both boards. Each contested pot splits independently. Odd chips favor the top board, then the first tied player clockwise past the button. The virtual deck skips burns to support ten Omaha seats and two boards.
- Fight the Landlord uses one 54-card deck for three players (17 each plus 3 reserved) or two for four (25 each plus 8 reserved). First bidder rotates counterclockwise each deal. Pass or raise to 1, 2 or 3 points. A bid of 3 ends the auction. Otherwise all other players must pass consecutively. If everyone passes the host redeals. Reveal the reserve and give it to the landlord. The landlord leads against the other players as a team.
- The first player out wins for their side. Each farmer exchanges the final stake with the landlord. Bombs and rockets double the stake, except four-player bombs require at least six cards to double. A spring or anti-spring doubles once more. Four players need all four jokers for a rocket. Pair wings only and no quad attachments in four-player games. No regional instant-win declarations, wild cards or farmer bomb caps. See How to play in the lobby for patterns and examples.

Rules references: [Wikipedia, Dou dizhu](https://en.wikipedia.org/wiki/Dou_dizhu) and [Pagat, Fight the Landlord](https://www.pagat.com/climbing/doudizhu.html). The opening bidder rotates by request. Pagat supplies the four-player scoring and attachment rules.

## Double Take

Play with 3–10 people. Everyone except the rotating judge pairs one of two prompts with an answer from their private hand. Entries are shuffled and anonymous until the judge awards a point. First to five wins. Practice players and expired timers make random choices. The host starts the next round or a rematch.

The original house deck includes 60 prompts and 120 answers. For a custom game, select Double Take and expand **Use a custom deck** before creating a table. Choose one UTF-8 JSON file up to 128 KB containing two arrays of plain strings named `prompts` and `answers`. Use 2–500 distinct prompts and 14–1,200 distinct answers, each at most 240 characters. Each prompt takes one answer. The hand size is up to seven, reduced for small packs. Only use material you are authorized to share. The pack is stored with the room on the server.
