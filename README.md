<p align="center">
  <a href="https://cardicts.onrender.com/"><img src="media/cover.jpg" width="100%" alt="Cardicts — Four seats, first to 23"></a>
</p>

<p align="center">
  <a href="https://cardicts.onrender.com/"><img src="media/play.png" width="200" alt="Play Cardicts now"></a>
  &nbsp;
  <a href="https://akarui-sakib.github.io/cardicts/trailer.mp4"><img src="media/watch.png" width="200" alt="Watch the 20-second gameplay trailer"></a>
</p>

<h3 align="center">Would you bet seven tricks on someone else’s hand?</h3>

<p align="center">
  Your friend calls six. You challenge them to seven. They slide their cards across the table.<br>
  Now you have to win seven with the hand you just asked for.
</p>

<p align="center">
  <a href="https://akarui-sakib.github.io/cardicts/trailer.mp4"><img src="media/play.gif" width="640" alt="Four players play a trick on the emerald table and the winning seat collects the cards"></a><br>
  <a href="media/trailer.mp4">Trailer with sound · 0:20</a> &nbsp; / &nbsp; <a href="#how-to-play">How to play</a> &nbsp; / &nbsp; <a href="#inside-the-game">Inside the game</a>
</p>

## Take a seat

Cardicts is a four-player take on Callbridge. Open it on a phone or computer, share a private room link, or choose **Practice with bots** to play solo. No account or installation required.

| 01 · Pick your fighter | 02 · Deal the cards |
|:---|:---|
| ![The ink-wash character picker with Akaza selected](media/pick.jpg) | ![The dealer sends cards around the lantern-lit table](media/deal.jpg) |
| Pick Gojo, Sukuna, Akaza or Uzui. The host starts when ready, and bots fill the empty chairs. | Choose a shuffle. The next player cuts the deck and leads the first trick. Everyone gets 13 cards. |
| **03 · Win a trick** | **04 · Challenge a call** |
| ![A completed trick with the winning card highlighted in gold](media/trick0.jpg) | ![The Call and Challenge screen offers a choice between accepting and swapping](media/bid.jpg) |
| Tap a highlighted card. The highest spade wins, or the highest card of the opening suit if nobody plays a spade. | From round two, raise the stakes. The challenged player can accept the higher call or swap all 13 cards with the challenger. |

## How to play

1. **Create a room.** Choose a name and fighter, then select **Start Match**. Send friends the invite link. Only the host can start the deal, even with four players seated.
2. **Follow the lead.** Play the opening suit if you can. Beat the current winning card in that suit when possible. If you have none of that suit, play a spade if you have one. You can lead a spade once someone has played one, or when your hand contains only spades.
3. **Score the first round.** Each trick is worth one point. The winner of each trick leads the next one.
4. **Call from round two.** Start at two and raise up to 13. You can’t lower your own call. When the table total reaches 13, each player can lock in. Play starts once everyone locks.
5. **Reach 23 points.** The match ends when a player reaches 23 or more at the end of a round. The highest total wins. Tied leaders share the win.

### The swap

You can challenge an unlocked opponent whose call is at least as high as yours. The challenge must exceed their call. Suppose you called **2**, they called **6**, and you challenge them to **7**.

| Their choice | Your hand and call | Their hand and call |
|---|---|---|
| Accept | Keep your cards · **2** | Keep their cards · **7** |
| Swap | Take their cards · **7** | Take your cards · **2** |

### When an extra trick hurts

From round two, you earn your call if you make it without doubling it. Miss it or take at least twice as many tricks and you lose the value of your call.

| Your call | Tricks won | Score |
|:---:|:---:|:---:|
| 3 | 0–2 | −3 |
| 3 | 3–5 | +3 |
| 3 | 6–13 | −3 |

> If you called three and already have five tricks, winning the next one costs you six points in the standings.

## Inside the game

- **Node.js and Socket.IO** keep the deck on the server. Each browser gets the public table, its own hand and its legal moves. The server checks every play.
- **Challenge queue** orders requests by server timestamp and breaks ties by sequence number. After a swap, the server checks the next request against the new calls.
- **Seat recovery** lets a bot take over a disconnected player’s hand, call and score. A reconnect in the same tab can reclaim the seat. Choosing Leave Table gives it up permanently.
- **Canvas, SVG and Web Audio** bring the table to life. Canvas draws the seated characters and deck movements. Vector clubs and spades stay distinct at small sizes. Card sounds follow the timing of the shuffle, deal and play.

<details>
<summary><strong>Run locally and test</strong></summary>

Use Node.js 22 or 24 and npm.

```sh
git clone https://github.com/akarui-sakib/CarDicts.git
cd CarDicts
npm ci
npm test
npm start
```

Open [localhost on port 3000](http://localhost:3000). Use separate browser profiles to try multiple seats. For friends on other networks, share a room from the [hosted game](https://cardicts.onrender.com/).

The test suite covers legal moves, swaps, simultaneous challenges, scoring, reconnects and four separate Socket.IO clients.

</details>

<details>
<summary><strong>Source map and hosting</strong></summary>

| Files | What to look for |
|---|---|
| [server.js](server.js) · [game.test.js](game.test.js) | Rooms, rules, private state, bots and integration tests |
| [index.html](index.html) · [app.js](app.js) | Player controls, socket events and state updates |
| [table.js](table.js) · [poses.js](poses.js) · [faces.js](faces.js) | Table, character poses and winner expressions |
| [deck.js](deck.js) · [paper.css](paper.css) | Card faces, suit symbols and audio timing |
| [entrance.js](entrance.js) · [round.css](round.css) | Opening menu, bidding and results |

Run one Node.js instance with WebSocket support. Use `npm ci --omit=dev` to install production dependencies and `npm start` to launch. The server reads `PORT`. Rooms live in memory, so restarting clears active matches.

The server supports both the flat repository layout and a structured `public/` folder. Optional trick stickers and victory clips use names such as `public/stickers/gojo.gif` and `public/audio/gojo_win.mp3`. Substitute `sukuna`, `akaza` or `uzui` for the other fighters. Missing media uses the built-in badge and synthesized sound.

</details>

---

<p align="center">
  <strong>Cardicts</strong> · A fan project by <a href="https://github.com/akarui-sakib">Tanvir Hasan Sakib</a> · <a href="https://akarui-sakib.github.io/#cardicts">Portfolio</a><br>
  <sub>Unofficial fan game featuring characters from Jujutsu Kaisen and Demon Slayer. The characters belong to their respective rights holders.</sub>
</p>
