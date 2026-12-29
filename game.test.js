const test = require("node:test"),
  assert = require("node:assert/strict");
const { once } = require("node:events");
const connect = require("socket.io-client").io;
const {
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
} = require("./server");
function round(number = 2) {
  const r = {
    round: number - 1,
    seats: Array.from({ length: 4 }, (_, i) => ({
      name: "Seat " + i,
      points: 0,
    })),
    queue: [],
    serial: 0,
  };
  begin(r);
  deal(r);
  return r;
}
test("52 unique cards, sorted private hands, no first bid, rotating dealer", () => {
  assert.equal(new Set(deck()).size, 52);
  const r = round(1);
  assert.equal(r.phase, "PLAYING");
  assert.equal(r.turn, 1);
  for (let i = 1; i <= 5; i++) {
    assert.equal(r.dealer, (i - 1) % 4);
    assert.equal(new Set(r.seats.flatMap((p) => p.hand)).size, 52);
    assert.ok(r.seats.every((p) => p.hand.length === 13));
    begin(r);
    deal(r);
    assert.equal(r.phase, "BID_AND_CHALLENGE");
  }
});
test("follow, beat, trump, discard and highest spade", () => {
  const table = [{ card: "HQ" }];
  assert.deepEqual(legal(["H2", "HK", "SA"], table), ["HK"]);
  assert.deepEqual(legal(["C4", "S3"], table), ["S3"]);
  assert.deepEqual(legal(["C4", "DA"], table), ["C4", "DA"]);
  table.push({ card: "S2" });
  assert.deepEqual(legal(["H2", "HK", "SA"], table), ["H2", "HK"]);
  assert.equal(best([...table, { card: "HA" }, { card: "ST" }]).card, "ST");
  assert.deepEqual(legal(["S2", "SK", "D3"], [{ card: "SJ" }]), ["SK"]);
});
test("first round and both boundaries of double penalty", () => {
  assert.equal(score(1, 0, 6), 6);
  assert.deepEqual(
    [1, 2, 3, 4, 5].map((n) => score(2, 2, n)),
    [-2, 2, 2, -2, -2],
  );
  assert.equal(score(4, 4, 7), 4);
});
test("lock threshold, call limits, final locks and play transition", () => {
  const r = round();
  assert.ok(!bid(r, 0, "lock"));
  assert.ok(!bid(r, 0, "adjust", -1));
  for (let j = 0; j < 5; j++) assert.ok(bid(r, 0, "adjust", 1));
  assert.ok(!bid(r, 0, "challenge", { b: 1, n: 3 }));
  assert.ok(bid(r, 0, "lock"));
  assert.ok(!bid(r, 0, "adjust", -1));
  assert.ok(!bid(r, 1, "challenge", { b: 0, n: 8 }));
  for (let i = 1; i < 4; i++) assert.ok(bid(r, i, "lock"));
  assert.equal(r.phase, "PLAYING");
  assert.equal(r.turn, 2);
});
test("6 challenged by 2 to 7 swaps hands and calls, with no manual reductions", () => {
  const r = round();
  const [a, b] = r.seats;
  const first = a.hand,
    second = b.hand;
  for (let i = 0; i < 4; i++) assert.ok(bid(r, 0, "adjust", 1));
  assert.ok(!bid(r, 0, "adjust", -1));
  assert.ok(!bid(r, 1, "challenge", { b: 0, n: 6 }));
  assert.ok(bid(r, 1, "challenge", { b: 0, n: 7 }));
  promote(r);
  assert.ok(bid(r, 0, "answer", { id: r.active.id, swap: true }));
  assert.equal(a.hand, second);
  assert.equal(b.hand, first);
  assert.deepEqual([a.call, b.call], [2, 7]);
  assert.ok(!bid(r, 1, "adjust", -1));
  assert.ok(!bid(r, 1, "adjust", -5));
  assert.ok(bid(r, 0, "challenge", { b: 1, n: 8 }));
  promote(r);
  assert.ok(bid(r, 1, "answer", { id: r.active.id, swap: false }));
  assert.deepEqual([a.call, b.call], [2, 8]);
  assert.equal(b.hand, first);
});
test("FCFS same target, freeze both parties, swap and accept", () => {
  const r = round(),
    hands = r.seats.map((p) => p.hand);
  assert.ok(bid(r, 0, "challenge", { b: 1, n: 3 }));
  assert.ok(bid(r, 2, "challenge", { b: 1, n: 4 }));
  promote(r);
  assert.equal(r.active.a, 0);
  assert.ok(!bid(r, 3, "challenge", { b: 0, n: 4 }));
  assert.ok(!bid(r, 1, "adjust", 1));
  assert.ok(!bid(r, 3, "answer", { id: 1, swap: true }));
  assert.ok(bid(r, 1, "answer", { id: 1, swap: true }));
  assert.equal(r.seats[0].hand, hands[1]);
  assert.equal(r.seats[1].hand, hands[0]);
  assert.equal(r.seats[0].call, 3);
  assert.equal(r.seats[1].call, 2);
  assert.equal(r.active.a, 2);
  assert.ok(bid(r, 1, "answer", { id: 2, swap: false }));
  assert.equal(r.seats[1].call, 4);
  assert.equal(r.active, null);
});
test("chained simultaneous challenges and stale queue entries", () => {
  const r = round();
  bid(r, 1, "challenge", { b: 2, n: 3 });
  bid(r, 3, "challenge", { b: 1, n: 3 });
  promote(r);
  assert.equal(r.active.a, 1);
  bid(r, 2, "answer", { id: 1, swap: true });
  assert.equal(r.active, null);
  assert.equal(r.seats[1].call, 3);
  assert.equal(r.queue.length, 0);
});
test("bots finish thirteen tricks and match ends at 23", () => {
  const r = round(1);
  r.seats.forEach((p) => {
    p.bot = true;
    p.points = 22;
  });
  for (let i = 0; i < 52; i++) {
    assert.ok(bot(r));
    if (r.table.length === 4) collect(r);
  }
  assert.equal(r.phase, "GAME_OVER");
  assert.equal(
    r.seats.reduce((a, p) => a + p.won, 0),
    13,
  );
});
test(
  "Socket.IO rooms, host start, four private clients, disconnect takeover and resume",
  { timeout: 10000 },
  async (t) => {
    const clients = [];
    t.after(() => {
      clients.forEach((c) => c.close());
      io.close();
      rooms.clear();
    });
    server.listen(0, "127.0.0.1");
    await once(server, "listening");
    async function enter(data) {
      const s = connect("http://127.0.0.1:" + server.address().port, {
        forceNew: true,
        transports: ["websocket"],
      });
      clients.push(s);
      s.on("session", (x) => (s.session = x));
      s.on("state", (x) => (s.state = x));
      s.emit("enter", data);
      await once(s, "state");
      return s;
    }
    async function act(s, type, v) {
      const pending = once(s, "state");
      s.emit("action", { type, v, round: s.state.round });
      return (await pending)[0];
    }
    const lone = await enter({}),
      a = await enter({ avatar: "uzui" }),
      { id } = a.session;
    const other = rooms.get(lone.session.id);
    assert.equal(other.end, 0);
    tick(other, other.start + 3600000);
    assert.equal(other.phase, "LOBBY");
    const guest = await enter({ id: other.id });
    for (const [s, v] of [
      [guest, 2],
      [lone, 3],
    ]) {
      const denied = once(s, "warn");
      s.emit("action", { type: "start", v, round: 0 });
      await denied;
      assert.equal(other.phase, "LOBBY");
    }
    while (!lone.state.seats[1]) await once(lone, "state");
    assert.equal(
      (await act(lone, "start", 2)).seats.filter((p) => p.bot).length,
      2,
    );
    assert.equal(new Set(other.seats.map((p) => p.avatar)).size, 4);
    const rejected = connect("http://127.0.0.1:" + server.address().port, {
      forceNew: true,
      transports: ["websocket"],
    });
    clients.push(rejected);
    const warning = once(rejected, "warn");
    rejected.emit("enter", { id, avatar: "uzui" });
    assert.match((await warning)[0], /taken/);
    assert.equal(rooms.get(id).seats.filter(Boolean).length, 1);
    const b = await enter({ id, avatar: "akaza" }),
      c = await enter({ id }),
      d = await enter({ id });
    const r = rooms.get(id);
    assert.equal(r.phase, "LOBBY");
    while (!a.state.seats[3]) await once(a, "state");
    assert.equal((await act(a, "start", 0)).phase, "SHUFFLE");
    assert.equal(r.phase, "SHUFFLE");
    assert.equal(new Set(r.seats.map((p) => p.avatar)).size, 4);
    assert.equal(r.seats[0].avatar, "uzui");
    while (a.state.phase !== "SHUFFLE") await once(a, "state");
    await act(a, "shuffle", "Bridge Shuffle");
    let wait = once(b, "state");
    tick(r, r.end);
    await wait;
    await act(b, "cut", 19);
    tick(r, r.end);
    tick(r, r.end);
    for (const s of [a, b, c, d])
      while (s.state.phase !== "PLAYING") await once(s, "state");
    assert.equal(new Set([a, b, c, d].flatMap((s) => s.state.hand)).size, 52);
    assert.ok(!a.state.seats.some((p) => "hand" in p || "token" in p));
    assert.ok(!("deck" in a.state));
    assert.ok(!put(r, 0, a.state.hand[0]));
    wait = once(a, "state");
    b.disconnect();
    await wait;
    assert.ok(a.state.seats[1].bot);
    tick(r, r.think + 1);
    assert.equal(r.seats[1].hand.length, 12);
    const resumed = await enter(b.session);
    assert.equal(resumed.state.me, 1);
    assert.equal(resumed.state.seats[1].avatar, "akaza");
    assert.equal(resumed.state.hand.length, 12);
    assert.equal(resumed.state.seats[1].bot, false);
  },
);
test("bot resolves pending challenge after a disconnect", () => {
  const r = round();
  bid(r, 0, "challenge", { b: 1, n: 12 });
  promote(r);
  const old = r.seats[1].hand;
  r.seats[1].bot = true;
  assert.ok(bot(r));
  assert.equal(r.active, null);
  assert.equal(r.seats[0].hand, old);
  assert.equal(r.seats[0].call, 12);
  assert.equal(r.seats[1].call, 2);
});
test("a full bid round accounts for all 13 tricks and all point changes", () => {
  const r = round();
  r.seats.forEach((p) => (p.bot = true));
  for (let i = 0; i < 24 && r.phase !== "PLAYING"; i++) bot(r);
  assert.equal(r.phase, "PLAYING");
  for (let i = 0; i < 52; i++) {
    assert.ok(bot(r));
    if (r.table.length === 4) collect(r);
  }
  assert.equal(r.phase, "ROUND_END");
  assert.equal(
    r.seats.reduce((n, p) => n + p.won, 0),
    13,
  );
  for (const p of r.seats) assert.equal(p.points, score(2, p.call, p.won));
});
test("no overtrick bonus across every valid call", () => {
  for (let c = 2; c <= 13; c++)
    for (let n = 0; n <= 13; n++)
      assert.equal(score(2, c, n), n >= c && n < 2 * c ? c : -c);
});
test("spades only break on a legal trump or a forced lead and reset next round", () => {
  const r = round(1);
  r.seats[1].hand = ["SA", "H2"];
  r.seats[2].hand = ["S3", "H4"];
  r.seats[3].hand = ["ST", "DK"];
  assert.deepEqual(legal(r.seats[1].hand, [], false), ["H2"]);
  assert.equal(put(r, 1, "SA"), false);
  assert.equal(put(r, 1, "H2"), true);
  assert.equal(put(r, 2, "S3"), false);
  assert.equal(put(r, 2, "H4"), true);
  assert.equal(r.spadesBroken, false);
  assert.equal(put(r, 3, "ST"), true);
  assert.equal(r.spadesBroken, true);
  assert.deepEqual(legal(["SA", "H2"], [], r.spadesBroken), ["SA", "H2"]);
  begin(r);
  assert.equal(r.spadesBroken, false);
  const forced = round(1);
  forced.seats[1].hand = ["S4", "S6"];
  assert.equal(put(forced, 1, "S6"), true);
  assert.equal(forced.spadesBroken, true);
});
test("bot leads obey spades restriction", () => {
  for (const broken of [false, true]) {
    const r = round(1);
    r.spadesBroken = broken;
    r.seats[1].hand = ["SA", "H2"];
    r.seats[1].bot = true;
    assert.ok(bot(r));
    assert.equal(r.table[0].card, broken ? "SA" : "H2");
  }
});
test("round leaders use this round's points, including ties", () => {
  const r = round(2);
  r.seats.forEach((p, i) =>
    Object.assign(p, {
      hand: [],
      call: [3, 4, 4, 2][i],
      won: [2, 4, 4, 3][i],
      points: i ? 0 : 20,
    }),
  );
  collect(r);
  assert.deepEqual(r.leaders, [1, 2]);
  assert.equal(r.phase, "ROUND_END");
});
