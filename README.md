# Cardicts

A private, four-seat multiplayer card table. A single Node.js process serves the browser client and runs the game. No accounts, API keys, or database are required.

## Run locally

Use Node.js 22 or 24 with npm. From the extracted folder containing package.json, run

```sh
npm ci
npm test
npm start
```

Visit [the local table](http://localhost:3000). Select **Practice with bots** for an immediate game. For four people, create a room and copy the invite link. Use separate browser profiles or independent tabs for a single-computer test. The room code also works in the Join room tab on the same server.

A localhost link works only on the computer running the server. On a trusted LAN, open the host computer's LAN address on port 3000 before creating your room. For remote friends, run the project on a public Node.js web service with HTTPS and WebSocket support. Configure the build command as `npm ci --omit=dev` and start with `npm start`. The server reads PORT and defaults to 3000. Use one always-on instance and open its public URL before copying an invite. Static GitHub Pages cannot run this server.

## Architecture

| File | Responsibility |
| --- | --- |
| server.js | Node HTTP, Socket.IO, room lifecycle, authoritative rules, private state projection, queue, scoring, bot actions |
| public/index.html | Entry point, help and confirmation dialogs |
| public/app.js | Socket events, table, live controls, private hand and animation timing |
| public/style.css | Responsive layouts, card art and character motion |
| public/table.js | Emerald table, chairs, animated arms, shuffle, cut, deal and trick stacks |
| game.test.js | Rule, scoring, queue, match and real Socket.IO integration tests |
| package-lock.json | Reproducible dependency versions |

The browser uses HTML buttons, JavaScript and CSS transforms. No frontend build step is needed. The Socket.IO client comes from the same server. Each connection sends an enter request, then action messages containing a type, value and round. The server derives the seat from the connection. Only the server edits game state. Separate state messages include the receiving seat's hand and legal moves plus public information. The deck, other hands and other session tokens stay on the server.

## State machine

```mermaid
stateDiagram-v2
    [*] --> LOBBY
    LOBBY --> LOBBY: Host creates a new room after timeout
    LOBBY --> SHUFFLE: Four people or host fills seats
    SHUFFLE --> CUT: Dealer chooses animation
    CUT --> DEAL: Next seat chooses split
    DEAL --> PLAYING: Round 1
    DEAL --> BID_AND_CHALLENGE: Round 2 onward
    BID_AND_CHALLENGE --> BID_AND_CHALLENGE: Adjust or resolve challenge
    BID_AND_CHALLENGE --> PLAYING: Total at least 13 and all locked
    PLAYING --> PLAYING: Trick winner leads
    PLAYING --> ROUND_END: 13 tricks and high score below 23
    ROUND_END --> SHUFFLE: Rotate after 12 seconds
    PLAYING --> GAME_OVER: Final round scored and high score at least 23
    GAME_OVER --> [*]
```

The final results screen includes the last round's scores. The server skips the inter-round countdown after a win.

## Rules and implementation choices

- The two-minute timer starts when the room is created. An expired lobby closes to new players. Its host can replace it with a fresh invite or fill vacancies with bots. If the host leaves, another connected player becomes host.
- Seat order is 1 → 2 → 3 → 4 → 1. The next seat cuts, receives the first card, leads the first trick and deals next round. The server uses Fisher–Yates with Node's randomInt. Shuffle styles are visual. The chosen split of 1–51 cards actually rotates the shuffled deck before the 52 individual deals.
- Everyone starts round two and later at 2. Calls range from 2 to 13. An unlocked seat may adjust even after others have locked. If the total drops below 13, existing locks remain final and further locks wait for the threshold.
- Challenge only unlocked opponents calling at least your call. Choose any higher target up to 13. Accept changes only the target's call. Swap exchanges both full hands, raises the challenger to the target number and preserves the recipient's call.
- A single server serializes requests for each room. Each challenge receives a server timestamp and increasing sequence number. A 50 ms collection window admits simultaneous clicks before activation. Pending participants cannot adjust or lock. One outgoing request per seat can wait. Active participants cannot enter new challenges. After each answer, the server revalidates the next queued request and skips stale ones. Responses must match both the active ID and the recipient.
- Spades start unbroken every round. Lead another suit until someone trumps a non-spade lead with a spade, or leads from an all-spade hand. Either event breaks spades for the rest of the round. Follow suit. If the led suit is winning, beat it when possible. When void, play a spade if available. When a non-spade was led, the rules allow any spade if void, including a lower trump. When spades themselves lead, the usual higher-card rule applies.
- Bots choose calls based on honors and spade count, respond to challenges and play legal cards. They aim to win until they meet their call, then try to avoid extra tricks. They do not initiate challenges. They give humans time to challenge before locking.
- On detected disconnect, a bot takes the existing seat, cards, call, lock and score. A same-tab reconnect can reclaim it using sessionStorage. Explicit leave revokes the token. An abrupt network loss may take a heartbeat timeout to detect. A room with no connected players pauses and is discarded after two minutes, or immediately when the last person explicitly leaves.
- A connected person can take unlimited time on a decision. This version is for friendly games. Rooms live in memory and disappear on server restart. Before operating a public service at scale, add admission limits, persistence and a single authoritative owner for each room.

## Scoring

Round one earns one point per trick. Subsequent rounds use the following rules, with whole points only.

| Tricks won for a call of 3 | Result | Points |
| --- | --- | --- |
| 0–2 | Miss | −3 |
| 3 | Exact | +3 |
| 4–5 | Success without a bonus | +3 |
| 6–13 | Double penalty | −3 |

All four scores post together. If multiple players cross 23 in the same round, the highest total wins. Exact ties at the top share victory.

## Arcade table and character art

The selector and waiting room share the illustrated figures from public/ink/select.webp. The lantern room is bundled in public/sprites/room.webp. The two face sheets serious.webp and happy.webp are keyed and cached once by faces.js. Seated players concentrate while waiting, dealing and playing. Only a confirmed trick winner smiles until the table clears. The front-facing card holder uses two matching expressions in poses.js. The winner badge shows the rear player's expression too. Round results celebrate the highest round score, and match results celebrate the highest total at 23 or above, including ties. The character nearest the camera faces the table. The shoulder and wrist positions follow the seated pose in public/table.js. The renderer in public/faces.js overlaps each joint and rotates the hands with the forearms.
 
Extract this edition into a new folder. All four uploaded portraits are included. To keep your existing media, copy your own GIFs and MP3s into public/stickers and public/audio in this project. The ZIP includes the sword, shuffle and card-swap effects. Winner GIFs and voice clips remain optional.

| Character | public/characters/ | public/stickers/ | public/audio/ |
| --- | --- | --- | --- |
| Gojo | gojo.png | gojo.gif | gojo_win.mp3 |
| Sukuna | sukuna.png | sukuna.gif | sukuna_win.mp3 |
| Akaza | akaza.png | akaza.gif | akaza_win.mp3 |
| Uzui | uzui.png | uzui.gif | uzui_win.mp3 |

Missing stickers use an animated character badge. Missing voice clips use a synthesized sound.

Select a portrait before creating or joining a room. Free slots remain selectable while waiting. The server reserves each selection and assigns remaining slots to bots. Each play uses a 310 ms draw and a 470 ms slide. The completed trick stays visible for about a second before collection and sticker playback. Round leaders are determined by points earned in that round. All tied leaders appear on the podium and the first tied seat supplies the voice so clips do not overlap.

Waiting players clasp their hands until their first card arrives. The active dealer and cutter keep their deck animations. The dealer sets the squared deck on the felt, slides it to the cutter, and receives the restacked deck along the same path. The dealer serves one card every 200 ms. The drawings in public/poses supply the two-handed grip and the raised serving hand. The rear seat uses the original back and sleeve art. During play one hand holds the fan while the other releases a single card at the edge of the felt. Each card slides into its trick position. Reduced motion skips the flourish and slide.

## Ink entrance
The opening screen and the fighter selector use the supplied artwork in public/ink. Play opens the selector. Invitation links skip the title to open Join Room directly. The sword effect is bundled at public/audio/slash-sword.mp3. The original table artwork, game sounds and multiplayer rules are unchanged.

## Ink deck and table audio
The lobby shows the room code, two-minute clock, seats and available fighters. Choose another free fighter before the room fills. The host can add bots or create a new room after the countdown.

Card ranks and suits are rendered in public/ink/deck.js and paper.css with mirrored portraits from court.webp. The sound control covers the new effects. The game plays shuffle.mp3 during the shuffle and card-swap.mp3 at each deal or play release. If the browser requires interaction after a reload, click the page to enable audio.
