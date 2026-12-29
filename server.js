const http = require("node:http"),
  fs = require("node:fs"),
  path = require("node:path");
const { randomInt, randomBytes } = require("node:crypto");
const { Server } = require("socket.io");
const rooms = new Map();
const avatars = ["gojo", "sukuna", "akaza", "uzui"];
const assets = [
  "ink/landscape.webp", "ink/wordmark.svg", "ink/round.css",
  "ink/paper.css", "ink/deck.js", "ink/court.webp", "audio/shuffle.mp3", "audio/card-swap.mp3",
  "ink/entrance.js", "ink/entrance.css", "ink/play.webp", "ink/select.webp", "audio/slash-sword.mp3",
  "faces.js",
  "poses.js",
  "poses/flick.webp",
  "poses/wait.webp",
  "poses/press.webp",
  ...avatars.map((k) => "poses/" + k + ".webp"),
  "sprites/serious.webp", "sprites/happy.webp", "sprites/room.webp",
  "sprites/rig.png",
  "sprites/backs.png",
  "fonts/silkscreen.woff2",
  "fonts/chakra-petch.woff2",
  "fonts/bungee.woff2",
  ...avatars.flatMap((k) => [
    "characters/" + k + ".png",
    "stickers/" + k + ".gif",
    "audio/" + k + "_win.mp3",
  ]),
];
// Serve only the fixed list of client assets. Also support GitHub uploads
// where the browser placed every asset alongside server.js.
function assetPath(file) {
  const standard = path.join(__dirname, "public", file);
  if (fs.existsSync(standard)) return standard;
  const nested = path.join(__dirname, file);
  if (fs.existsSync(nested)) return nested;
  return path.join(__dirname, path.basename(file));
}
const installed = () => assets.filter(file => fs.existsSync(assetPath(file)));
const files = new Map();
for (const file of ["index.html", "app.js", "table.js", "style.css", ...assets])
  files.set("/" + file, assetPath(file));
const server = http.createServer((req, res) => {
  const url = req.url.split("?")[0];
  const file = files.get(url === "/" ? "/index.html" : url);
  if (!file) return res.writeHead(404).end();
  const type = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css",
    ".js": "text/javascript",
    ".gif": "image/gif",
    ".mp3": "audio/mpeg",
    ".png": "image/png",
    ".webp": "image/webp",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
  }[path.extname(file)];
  res.setHeader("Content-Type", type);
  res.setHeader("Cache-Control", "no-cache");
  fs.createReadStream(file)
    .on("error", () => {
      if (!res.headersSent) res.writeHead(404);
      res.end();
    })
    .pipe(res);
});
function available(r) {
  return avatars.filter((key) => !r.seats.some((p) => p?.avatar === key));
}
const io = new Server(server, {
  maxHttpBufferSize: 4096,
  pingInterval: 5000,
  pingTimeout: 6000,
});
const styles = [
  "Riffle Shuffle",
  "Overhand Shuffle",
  "Bridge Shuffle",
  "Standard Cut",
];
const ranks = "23456789TJQKA",
  rank = (c) => ranks.indexOf(c[1]);
function deck() {
  const d = [..."SHDC"].flatMap((s) => [...ranks].map((r) => s + r));
  for (let i = 51; i > 0; i--) {
    const j = randomInt(i + 1);
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
function best(table) {
  return table.reduce((a, b) =>
    b.card[0] === a.card[0]
      ? rank(b.card) > rank(a.card)
        ? b
        : a
      : b.card[0] === "S"
        ? b
        : a,
  );
}
function legal(hand, table, spadesBroken = false) {
  if (!table.length) {
    const plain = hand.filter((c) => c[0] !== "S");
    return !spadesBroken && plain.length ? plain : hand;
  }
  const suit = table[0].card[0],
    win = best(table).card;
  const same = hand.filter((c) => c[0] === suit);
  if (same.length) {
    const higher = same.filter((c) => win[0] === suit && rank(c) > rank(win));
    return higher.length ? higher : same;
  }
  const trump = hand.filter((c) => c[0] === "S");
  return trump.length ? trump : hand;
}
function score(round, call, won) {
  if (round === 1) return won;
  return won < call || won >= 2 * call ? -call : call;
}
const next = (i) => (i + 1) % 4;
const total = (r) => r.seats.reduce((s, p) => s + p.call, 0);
function seat(i, name, socket) {
  return {
    name:
      typeof name === "string" && name.trim()
        ? name.trim().slice(0, 18)
        : "Player " + (i + 1),
    socket,
    bot: !socket,
    token: randomBytes(24).toString("hex"),
    hand: [],
    points: 0,
    won: 0,
    call: 0,
    locked: false,
    delta: 0,
  };
}
function phase(r, name, ms = 0) {
  r.phase = name;
  r.start = Date.now();
  r.end = ms ? r.start + ms : 0;
  r.think = r.start + 850;
}
function publish(r) {
  r.seats.forEach((p, i) => {
    if (!p?.socket) return;
    p.socket.emit("state", {
      id: r.id,
      me: i,
      host: r.host,
      now: Date.now(),
      phase: r.phase,
      start: r.start,
      end: r.end,
      expired: r.expired,
      round: r.round,
      dealer: r.dealer,
      cutter: next(r.dealer),
      style: r.style,
      cut: r.cut,
      turn: r.turn,
      table: r.table,
      winner: r.winner,
      leaders: r.leaders,
      spadesBroken: r.spadesBroken,
      active: r.active,
      queue: r.queue,
      notice: r.notice,
      champions: r.champions,
      seats: r.seats.map(
        (q) =>
          q && {
            name: q.name,
            avatar: q.avatar,
            bot: q.bot,
            points: q.points,
            delta: q.delta,
            won: q.won,
            call: q.call,
            locked: q.locked,
            count: q.hand.length,
          },
      ),
      hand: p.hand,
      legal:
        r.phase === "PLAYING" && i === r.turn
          ? legal(p.hand, r.table, r.spadesBroken)
          : [],
    });
  });
}
function bind(s, r, i) {
  const p = r.seats[i];
  p.socket = s;
  p.bot = false;
  s.data.room = r;
  s.data.i = i;
  s.emit("session", { id: r.id, token: p.token });
}
function create(s, name, practice, avatar = avatars[0]) {
  let id;
  do {
    id = randomBytes(4).toString("hex").toUpperCase();
  } while (rooms.has(id));
  const r = {
    id,
    host: 0,
    seats: [seat(0, name, s), null, null, null],
    round: 0,
    dealer: 0,
    table: [],
    queue: [],
    serial: 0,
  };
  r.seats[0].avatar = avatar;
  rooms.set(id, r);
  bind(s, r, 0);
  phase(r, "LOBBY", 120000);
  if (practice) fill(r);
  publish(r);
}
function fill(r) {
  const keys = available(r);
  r.seats = r.seats.map((player, i) => {
    if (player) return player;
    const avatar = keys.shift();
    const bot = seat(i, avatar[0].toUpperCase() + avatar.slice(1));
    bot.avatar = avatar;
    return bot;
  });
  begin(r);
}
function begin(r) {
  r.round++;
  r.leaders = [];
  r.spadesBroken = false;
  r.dealer = (r.round - 1) % 4;
  r.deck = deck();
  r.table = [];
  r.notice = "";
  r.style = null;
  r.cut = null;
  r.turn = null;
  r.winner = null;
  for (const p of r.seats)
    Object.assign(p, {
      hand: [],
      won: 0,
      locked: false,
      call: r.round === 1 ? 0 : 2,
      planned: false,
    });
  phase(r, "SHUFFLE");
}
function leave(s, explicit = false) {
  const { room: r, i } = s.data;
  if (!r) return;
  s.data.room = null;
  const p = r.seats[i];
  if (p.socket !== s) return;
  if (r.phase === "LOBBY") r.seats[i] = null;
  else {
    p.socket = null;
    p.bot = true;
    if (explicit) p.token = null;
  }
  if (i === r.host) r.host = r.seats.findIndex((q) => q?.socket);
  if (r.host < 0) {
    r.empty = Date.now();
    if (r.phase === "LOBBY" || explicit) rooms.delete(r.id);
  } else publish(r);
}
function shuffle(r, style) {
  r.style = style;
  phase(r, "SHUFFLE", 4500);
}
function cut(r, n) {
  r.cut = n;
  r.deck = r.deck.slice(n).concat(r.deck.slice(0, n));
  phase(r, "CUT", 3200);
}
function deal(r) {
  r.deck.forEach((c, j) => r.seats[(r.dealer + j + 1) % 4].hand.push(c));
  for (const p of r.seats)
    p.hand.sort(
      (a, b) =>
        "SHDC".indexOf(a[0]) - "SHDC".indexOf(b[0]) || rank(b) - rank(a),
    );
  r.deck = [];
  r.round === 1 ? play(r) : phase(r, "BID_AND_CHALLENGE");
}
function play(r) {
  r.turn = next(r.dealer);
  phase(r, "PLAYING");
}
function put(r, i, card) {
  const p = r.seats[i];
  if (i !== r.turn || !legal(p.hand, r.table, r.spadesBroken).includes(card))
    return false;
  // After legality checks, the first spade is either a forced lead or a trump.
  if (card[0] === "S") r.spadesBroken = true;
  p.hand.splice(p.hand.indexOf(card), 1);
  r.table.push({ i, card, at: Date.now() });
  r.turn = next(i);
  r.think = Date.now() + 650;
  if (r.table.length === 4) {
    r.winner = best(r.table).i;
    r.seats[r.winner].won++;
    r.turn = null;
    r.end = Date.now() + 2700;
  }
  return true;
}
function collect(r) {
  r.turn = r.winner;
  r.winner = null;
  r.table = [];
  r.end = 0;
  r.think = Date.now() + 700;
  if (r.seats[0].hand.length) return;
  for (const p of r.seats) {
    p.delta = score(r.round, p.call, p.won);
    p.points += p.delta;
  }
  const top = Math.max(...r.seats.map((p) => p.delta));
  r.leaders = r.seats.flatMap((p, i) => (p.delta === top ? [i] : []));
  const high = Math.max(...r.seats.map((p) => p.points));
  if (high >= 23) {
    r.champions = r.seats.filter((p) => p.points === high).map((p) => p.name);
    phase(r, "GAME_OVER");
  } else phase(r, "ROUND_END", 12000);
}
const involves = (c, i) => c && (c.a === i || c.b === i);
function eligible(r, { a, b, n }) {
  const A = r.seats[a],
    B = r.seats[b];
  return (
    Number.isInteger(b) &&
    b >= 0 &&
    b < 4 &&
    a !== b &&
    !A.locked &&
    !B.locked &&
    A.call <= B.call &&
    Number.isInteger(n) &&
    n > B.call &&
    n <= 13
  );
}
function enqueue(r, a, b, n) {
  const c = { a, b, n, at: Date.now(), id: ++r.serial };
  if (
    !eligible(r, c) ||
    involves(r.active, a) ||
    involves(r.active, b) ||
    r.queue.some((x) => x.a === a)
  )
    return false;
  // A short collection window preserves simultaneous requests before locking seats.
  r.queue.push(c);
  r.queue.sort((x, y) => x.at - y.at || x.id - y.id);
  return true;
}
function promote(r) {
  while (!r.active && r.queue.length) {
    const c = r.queue.shift();
    if (eligible(r, c)) {
      r.active = c;
      r.think = Date.now() + 1600;
    } else
      r.seats[c.a].socket?.emit(
        "warn",
        "Queued challenge expired after calls changed.",
      );
  }
}
function answer(r, swap) {
  const { a, b, n } = r.active,
    A = r.seats[a],
    B = r.seats[b];
  if (swap) {
    [A.hand, B.hand] = [B.hand, A.hand];
    A.call = n;
  } else B.call = n;
  r.notice = swap
    ? A.name + " swapped hands with " + B.name + " and calls " + n
    : B.name + " accepted a call of " + n;
  r.active = null;
  promote(r);
}
function bid(r, i, type, v) {
  const p = r.seats[i];
  if (
    type === "answer" &&
    r.active?.b === i &&
    v?.id === r.active.id &&
    typeof v.swap === "boolean"
  ) {
    answer(r, v.swap);
    return true;
  }
  if (p.locked || involves(r.active, i)) return false;
  if (type === "challenge") return enqueue(r, i, v?.b, v?.n);
  if (r.queue.some((c) => involves(c, i))) return false;
  if (
    type === "adjust" &&
    [1, -1].includes(v) &&
    p.call + v >= 2 &&
    p.call + v <= 13
  )
    p.call += v;
  else if (type === "lock" && total(r) >= 13) {
    p.locked = true;
    if (r.seats.every((q) => q.locked)) play(r);
  } else return false;
  return true;
}
function estimate(hand) {
  return Math.max(
    2,
    Math.min(
      8,
      Math.round(
        hand.reduce(
          (a, c) =>
            a +
            (rank(c) === 12
              ? 1
              : rank(c) === 11
                ? 0.62
                : rank(c) === 10
                  ? 0.3
                  : 0) +
            (c[0] === "S" ? 0.42 : 0),
          0,
        ),
      ),
    ),
  );
}
function bot(r) {
  const P = r.seats;
  r.think = Date.now() + 800;
  if (r.phase === "SHUFFLE" && P[r.dealer].bot)
    shuffle(r, styles[randomInt(4)]);
  else if (r.phase === "CUT" && P[next(r.dealer)].bot) cut(r, randomInt(1, 52));
  else if (r.phase === "BID_AND_CHALLENGE") {
    if (r.active) {
      const p = P[r.active.b];
      if (!p.bot) return false;
      p.planned = true;
      answer(r, estimate(p.hand) < r.active.n);
    } else {
      const bots = P.filter((p) => p.bot && !p.locked);
      if (!bots.length) return false;
      const fresh = bots.find((p) => !p.planned);
      if (fresh) {
        fresh.call = Math.max(fresh.call, estimate(fresh.hand));
        fresh.planned = true;
      } else if (total(r) < 13) bots.sort((a, b) => a.call - b.call)[0].call++;
      else if (
        Date.now() - r.start < 12000 &&
        P.some((p) => !p.bot && !p.locked)
      )
        return false;
      else return bid(r, P.indexOf(bots[0]), "lock");
    }
  } else if (r.phase === "PLAYING" && P[r.turn].bot) {
    const p = P[r.turn],
      cards = legal(p.hand, r.table, r.spadesBroken)
        .slice()
        .sort((a, b) => rank(a) - rank(b));
    const win = cards.filter(
      (card) => best([...r.table, { card, i: r.turn }]).i === r.turn,
    );
    const need = r.round === 1 || p.won < p.call;
    const choice = need
      ? r.table.length
        ? win[0]
        : cards.at(-1)
      : cards.find((c) => !win.includes(c));
    return put(r, r.turn, choice || cards[0]);
  } else return false;
  return true;
}
function tick(r, now) {
  if (r.host < 0) {
    if (now - r.empty > 120000) rooms.delete(r.id);
    return;
  }
  if (r.end) {
    if (now < r.end) return;
    switch (r.phase) {
      case "LOBBY":
        r.expired = true;
        r.end = 0;
        break;
      case "SHUFFLE":
        phase(r, "CUT");
        break;
      case "CUT":
        phase(r, "DEAL", 11200); // 300 ms pickup + 51 × 200 ms + 650 ms final card + 50 ms margin
        break;
      case "DEAL":
        deal(r);
        break;
      case "PLAYING":
        collect(r);
        break;
      case "ROUND_END":
        begin(r);
        break;
    }
  } else if (!r.active && r.queue.length) {
    if (now - r.queue[0].at < 50) return;
    promote(r);
  } else if (now < r.think || !bot(r)) return;
  publish(r);
}
io.on("connection", (s) => {
  s.emit("assets", installed());
  s.on("options", (id) => {
    const r = rooms.get(id);
    s.emit("options", { id, keys: r ? available(r) : avatars });
  });
  const warn = (msg) => s.emit("warn", msg);
  s.on("enter", (data) => {
    if (s.data.room || !data) return;
    const { name, id, token, practice, avatar } = data;
    if (avatar !== undefined && !avatars.includes(avatar))
      return warn("Choose a valid character.");
    if (!id) return create(s, name, practice === true, avatar);
    const r = rooms.get(id);
    if (!r) return warn("Room unavailable. Check the code or create a table.");
    let i = r.seats.findIndex(
      (p) => p && p.token && p.token === token && !p.socket,
    );
    if (i < 0) {
      if (r.phase !== "LOBBY" || r.expired)
        return warn("This table has closed to new players.");
      i = r.seats.indexOf(null);
      if (i < 0) return warn("Table full.");
      const keys = available(r);
      if (avatar && !keys.includes(avatar)) {
        s.emit("options", { id, keys });
        return warn("That seat was just taken. Choose another character.");
      }
      r.seats[i] = seat(i, name, s);
      r.seats[i].avatar = avatar || keys[0];
    }
    bind(s, r, i);
    if (r.host < 0) r.host = i;
    if (r.phase === "LOBBY" && r.seats.every(Boolean)) begin(r);
    publish(r);
  });
  s.on("action", (data) => {
    const { room: r, i } = s.data;
    if (!r || !data) return;
    const { type, v, round } = data;
    if (type === "leave") {
      leave(s, true);
      s.emit("left");
      return;
    }
    if (round !== r.round) return;
    if (r.phase === "LOBBY" && type === "pick") {
      if (!available(r).includes(v)) return warn("Character already selected.");
      r.seats[i].avatar = v;
      return publish(r);
    }
    if (r.phase === "LOBBY" && r.expired && i === r.host) {
      if (type === "new") {
        const name = r.seats[i].name;
        rooms.delete(r.id);
        for (const p of r.seats)
          if (p) {
            p.socket.data.room = null;
            p.socket.emit("left");
          }
        return create(s, name, false, r.seats[i].avatar);
      }
      if (type === "fill") fill(r);
      else return;
    } else if (
      r.phase === "SHUFFLE" &&
      !r.end &&
      i === r.dealer &&
      type === "shuffle" &&
      styles.includes(v)
    )
      shuffle(r, v);
    else if (
      r.phase === "CUT" &&
      !r.end &&
      i === next(r.dealer) &&
      type === "cut" &&
      Number.isInteger(v) &&
      v > 0 &&
      v < 52
    )
      cut(r, v);
    else if (r.phase === "BID_AND_CHALLENGE" && bid(r, i, type, v)) {
    } else if (r.phase === "PLAYING" && type === "play" && put(r, i, v)) {
    } else return warn("That move is no longer available.");
    publish(r);
  });
  s.on("disconnect", () => leave(s));
});
if (require.main === module) {
  setInterval(() => {
    for (const r of rooms.values()) tick(r, Date.now());
  }, 40);
  server.listen(process.env.PORT || 3000, () =>
    console.log("Cardicts on port", server.address().port),
  );
}
module.exports = {
  server,
  io,
  rooms,
  tick,
  legal,
  score,
  best,
  deck,
  put,
  collect,
  deal,
  begin,
  bid,
  promote,
  bot,
};
