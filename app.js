const $ = (s) => document.querySelector(s),
  app = $("#app"),
  socket = io();
// Use distinct, font-independent silhouettes even at trick size.
function blackSuit(shape) {
  return `<svg class="suitMark" aria-hidden="true" viewBox="0 0 32 32" fill="currentColor">${shape}</svg>`;
}
const symbols = {
    S: blackSuit('<path d="M16 0C13 5 1 12 1 19a7.5 7.5 0 0 0 13.5 4Q14 28 9 31h14q-5-3-5.5-8A7.5 7.5 0 0 0 31 19C31 12 19 5 16 0Z"/>'),
    H: "♥",
    D: "♦",
    C: blackSuit('<circle cx="16" cy="7.5" r="7.4"/><circle cx="7.5" cy="20" r="7.4"/><circle cx="24.5" cy="20" r="7.4"/><path d="M14 11h4v7h4v4h-4q0 6 4 10H10q4-4 4-10h-4v-4h4Z"/>'),
  },
  styles = [
    "Riffle Shuffle",
    "Overhand Shuffle",
    "Bridge Shuffle",
    "Standard Cut",
  ];
let g,
  offset = 0,
  timeout,
  selected = "",
  amount = 0;
const esc = (x) =>
  String(x)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
function toast(t) {
  $("#toast").textContent = t;
  clearTimeout(timeout);
  timeout = setTimeout(() => ($("#toast").textContent = ""), 3200);
}
function action(type, v) {
  if (socket.connected && g) socket.emit("action", { type, v, round: g.round });
}
function card(c, attrs = "") {
  const s = symbols[c[0]],
    v = c[1] === "T" ? "10" : c[1];
  return `<button aria-label="${v} of ${{ S: "spades", H: "hearts", C: "clubs", D: "diamonds" }[c[0]]}" class="card ${"HD".includes(c[0]) ? "red" : ""}" ${attrs}><b>${v}<br>${s}</b>${InkDeck.face(c, s)}<b>${v}<br>${s}</b></button>`;
}
const characters = {
  gojo: "Gojo",
  sukuna: "Sukuna",
  akaza: "Akaza",
  uzui: "Uzui",
};
const roster = Object.keys(characters);
let availableFiles = [],
  chosen = roster[0],
  allowed = roster;
function label(k) {
  return characters[k];
}
// Fit each supplied portrait independently in the shared selector and seat frame.
function portrait(k) {
  return `<span class="portrait"><img src="/characters/${k}.png" alt="${label(k)}" draggable="false"></span>`;
}
function choices(current, keys) {
  return roster
    .map(
      (k) =>
        `<button type="button" data-key="${k}" aria-pressed="${k === current}" ${!keys.includes(k) && k !== current ? "disabled" : ""}>${portrait(k)}<span class="fighterName">${label(k)}</span></button>`,
    )
    .join("");
}
function refreshChoices() {
  if (!$("#picker")) return;
  if (!allowed.includes(chosen)) chosen = allowed[0] || null;
  for (const b of document.querySelectorAll("#picker [data-key]")) {
    b.disabled = !allowed.includes(b.dataset.key);
    b.setAttribute("aria-pressed", String(chosen === b.dataset.key));
  }
  $("#submit").disabled = !chosen;
}
function queryChoices() {
  if (!$("#code")) return;
  const id = $("#code").value.trim().toUpperCase();
  if (!$("#codeLabel").hidden && id.length === 8) socket.emit("options", id);
  else {
    allowed = roster;
    refreshChoices();
  }
}
socket.on("options", ({ id, keys }) => {
  if (
    $("#code") &&
    !$("#codeLabel").hidden &&
    id === $("#code").value.trim().toUpperCase()
  ) {
    allowed = keys;
    refreshChoices();
  }
});
socket.on("assets", (files) => {
  availableFiles = files;
  refreshChoices();
  queryChoices();
  if (g) render();
});
function home() {
  resetEffects();

  InkDeck.stop();
  g = null;
  $("#exit").hidden = true;
  const invite = location.hash.slice(1).toUpperCase();
  app.innerHTML = Entrance.menu(roster);
  Entrance.paint(app.firstElementChild);
  $("#code").value = invite;
  $("#name").value = localStorage.nameCB || "";
  function mode(join) {
    $("#codeLabel").hidden = !join;
    $("#code").required = join;
    queryChoices();
    $("#join").classList.toggle("on", join);
    $("#create").classList.toggle("on", !join);
    $("#submit").setAttribute("aria-label", join ? "Join room" : "Start match");
    $("#join").setAttribute("aria-pressed", String(join));
    $("#create").setAttribute("aria-pressed", String(!join));
    app.firstElementChild.classList.toggle("joining", join);
    $("#name").placeholder = "Player 1";
  }
  $("#code").oninput = queryChoices;
  mode(!!invite);
  $("#join").onclick = () => mode(true);
  $("#create").onclick = () => mode(false);
  function enter(practice) {
    if (!socket.connected) return toast("Waiting for connection");
    const name = (localStorage.nameCB = $("#name").value);
    socket.emit("enter", {
      name,
      avatar: chosen || roster[0],
      id:
        practice || $("#codeLabel").hidden
          ? null
          : $("#code").value.trim().toUpperCase(),
      practice,
    });
  }
  $("#entry").onsubmit = (e) => {
    e.preventDefault();
    enter(false);
  };
  $("#practice").onclick = () => enter(true);
}
$("#rules").onclick = () => $("#help").showModal();
$("#exit").onclick = () => {
  $("#reason").textContent = g.round
    ? "A bot will permanently take your seat."
    : "Your seat will become available.";
  $("#confirm").showModal();
};
$("#quit").onclick = () => {
  $("#confirm").close();
  action("leave");
};
socket.on("connect", () => {
  $("#online").textContent = "Online";
  $("#online").className = "connected";
  const id = location.hash.slice(1),
    token = sessionStorage["cb" + id];
  if (token) socket.emit("enter", { id, token, name: localStorage.nameCB });
});
socket.on("disconnect", () => {
  $("#online").textContent = "Reconnecting";
  $("#online").className = "";
  toast("Connection lost. Trying to rejoin…");
});
socket.on("session", ({ id, token }) => {
  history.replaceState(null, "", "#" + id);
  sessionStorage["cb" + id] = token;
});
socket.on("left", () => {
  delete sessionStorage["cb" + location.hash.slice(1)];
  history.replaceState(null, "", location.pathname);
  home();
});
socket.on("warn", (t) => {
  if (g && /unavailable|closed/.test(t) && !t.startsWith("That")) home();
  toast(t);
});
socket.on("state", (state) => {
  g = state;
  offset = g.now - Date.now();
  render();
  effects();
  InkDeck.sync();
});
function timer() {
  const el = $("#clock");
  if (!el || !g) return;
  let sec = Math.max(0, Math.ceil((g.end - Date.now() - offset) / 1000));
  el.textContent =
    Math.floor(sec / 60) + ":" + String(sec % 60).padStart(2, "0");
}
setInterval(timer, 200);
const name = (i) => esc(g.seats[i].name);
const btn = (t, v, label, disabled = false, cls = "") =>
  `<button class="${cls}" data-t="${t}" data-v="${v}" ${disabled ? "disabled" : ""}>${label}</button>`;
function lobby() {
  const mine = g.seats[g.me].avatar,
    count = g.seats.filter(Boolean).length;
  const host = g.host === g.me;
  const fighters = roster
    .map((k) => {
      const owner = g.seats.findIndex((s) => s?.avatar === k);
      const taken = owner !== -1 && owner !== g.me;
      return `<button type="button" data-key="${k}" aria-label="${label(k)}" aria-pressed="${k === mine}" ${taken ? "disabled" : ""}></button>`;
    })
    .join("");
  const rows = g.seats
    .map(
      (p, i) => `<li class="${p ? "filled" : ""}">
     <i>${"♠♥♦♣"[i]}</i><span>${p ? name(i) : "Open seat"}</span>
     <b>${p ? label(p.avatar) : "—"}</b><small>${i === g.me ? "You · " : ""}${p ? (i === g.host ? "Host" : "Ready") : "Waiting"}</small>
    </li>`,
    )
    .join("");
  return `<section class="inkScene selectInk waitInk">
    <div class="lobby">
      <div class="roomHeading"><span>✦ Private room ✦</span></div>
      <h2>${count === 4 ? "Table full" : "Waiting for players"}</h2>
      <div class="roomCode"><span>Room <b>${esc(g.id)}</b></span><span>${count} / 4 seated</span></div>
      <ol>${rows}</ol>
      <div class="chooseLabel">Select character</div>
      <div class="roomPicks" role="group" aria-label="Select character">${fighters}</div>
      <div class="roomActions">
      ${host ? btn("start", 4 - count, count === 4 ? "Start game" : "Start + " + (4 - count) + (count === 3 ? " bot" : " bots")) : ""}
      ${btn("copy", "", "Copy invite link")}
      </div>
      <div class="roomTools">
       <button data-t="roomRules">How to play</button>
       <button data-t="roomSound">${muted ? "Sound off" : "Sound on"}</button>
       <button data-t="roomExit">Leave room</button>
      </div>
      <div class="roomNote">${host ? (count === 4 ? "Everyone is here. Start when ready." : "Start anytime. Bots fill the open seats.") : "Waiting for the host to start."}</div>
    </div>
  </section>`;
}
const pos = (i) => (i - g.me + 4) % 4;
const involved = (c, i) => c && (c.a === i || c.b === i);
function seats() {
  return g.seats
    .map((p, i) => {
      const moving =
        g.end &&
        ((g.phase === "SHUFFLE" && g.dealer === i) ||
          (g.phase === "CUT" && g.cutter === i));
      return `<div class="player p${pos(i)} ${i === g.turn || i === g.winner || moving ? "current" : ""} "><div class="hud"><div>${i === g.dealer ? "<em>D</em> " : ""}${label(p.avatar)} ${i === g.me ? "· You" : p.bot ? "· AI" : ""}</div>
 ${!p.bot && p.name !== label(p.avatar) ? `<div class="displayName">${name(i)}</div>` : ""}
 <small><b>${p.points} PT</b>　Call ${p.call || "–"}　Won ${p.won}</small></div></div>`;
    })
    .join("");
}
function bidding() {
  const i = g.me,
    p = g.seats[i],
    c = g.active,
    q = g.queue,
    sum = g.seats.reduce((a, b) => a + b.call, 0);
  const busy = involved(c, i) || q.some((x) => involved(x, i)),
    blocked = p.locked || busy;
  const can = (j) =>
    Number.isInteger(j) &&
    j !== i &&
    !blocked &&
    !g.seats[j].locked &&
    p.call <= g.seats[j].call &&
    g.seats[j].call < 13 &&
    !involved(c, j);
  if (!can(selected)) {
    selected = "";
    amount = 0;
  }
  const request = c
    ? `<div class="request">${name(c.a)} challenges ${name(c.b)} to <b>${c.n}</b>
 ${c.b === i ? '<div class="row">' + btn("accept", c.id, "Accept " + c.n, false, "gold") + btn("swap", c.id, "Swap · Call " + g.seats[c.a].call) + "</div>" : ""}</div>`
    : "";
  return `<div class="roundLayout"><div class="inkSheet bids"><section><div class="stamp">✦ Round ${g.round}　·　Spades trump ✦</div><h2>Call &amp; Challenge</h2>
 <div class="bidrow legend"><span>Player</span><span>Call</span><span>Status</span><span>Total ${sum} / 13</span></div>
 ${g.seats.map((s, j) => `<div class="bidrow ${j === i ? "self" : ""}"><span title="${name(j)}"><i aria-hidden="true">${"♠♥♦♣"[j]}</i> ${name(j)} ${j === i ? "(you)" : s.bot ? "· AI" : ""}</span><b>${s.call}</b><small>${s.locked ? "Locked" : involved(c, j) ? "Busy" : "Open"}</small>${btn("target", j, "Challenge", !can(j), selected === j ? "chosen" : "")}</div>`).join("")}
 </section><section><div class="callLine"><div class="controls"><span>Your call</span><strong>${p.call}</strong>${btn("adjust", 1, "+", blocked || p.call >= 13)}</div>
 ${btn("lock", "", p.locked ? "Locked in" : "Start Game", blocked || sum < 13, "gold wide")}</div>
 <small>${sum < 13 ? "Raise total by " + (13 - sum) + " to unlock." : "Locks your call permanently."}</small>
 ${
   selected !== ""
     ? `<div class="request">Challenge ${name(selected)} to <select id="amount" aria-label="Challenge call">${Array.from(
         { length: 13 - g.seats[selected].call },
         (_, k) => k + g.seats[selected].call + 1,
       )
         .map(
           (n) =>
             "<option " +
             (amount === n ? "selected" : "") +
             ">" +
             n +
             "</option>",
         )
         .join("")}</select> ${btn("send", "", "Send")}</div>`
     : ""
 }
 ${request}${q.length ? "<p>Queue · " + q.map((x) => name(x.a) + " → " + name(x.b)).join(", ") + "</p>" : ""}<p role="status">${esc(g.notice)}</p></section></div></div>`;
}
function center() {
  const { phase, end, me, dealer, cutter, style, table } = g;
  if (phase === "SHUFFLE" && !end)
    return me === dealer
      ? `<h2>Choose a shuffle</h2><div class="options">${styles.map((s, i) => btn("shuffle", i, s)).join("")}</div>`
      : '<div class="back"></div>' + name(dealer) + " is choosing a shuffle";
  if (phase === "CUT" && !end)
    return me === cutter
      ? `<h2>Cut the deck</h2><label class="stack"><input aria-label="Cut position" type="range" min="1" max="51" value="26" id="split"></label><small id="count">26 / 26</small><br>${btn("cut", "", "Cut here", false, "gold")}`
      : name(cutter) + " is cutting the deck";
  if (phase === "SHUFFLE" || phase === "CUT" || phase === "DEAL") {
    const caption =
      phase === "CUT"
        ? g.cut + " / " + (52 - g.cut) + " · Cut"
        : phase === "DEAL"
          ? "Dealing · 13 each"
          : style;
    return `<div class="actionLabel label${pos(phase === "CUT" ? cutter : dealer)}">${caption}</div>`;
  }
  return `<div class="trick">${table.map(({ i, card: c }, j) => card(c, `disabled data-win="${i === g.winner}" style="--pos:${pos(i)};z-index:${j}" data-pos="${pos(i)}"`)).join("")}</div>`;
}
function results() {
  const final = g.phase === "GAME_OVER";
  const leaders = winners();
  return `<div class="finale inkRound"><div class="roundLayout">
    <section class="results inkSheet">
    <div class="stamp">✦ Round ${g.round}　·　${final ? "Final standings" : "Results"} ✦</div>
    <h2>${final ? "Match victory" : "Round complete"}</h2>
    <div class="podium">
      <div class="winners">${leaders.map((i) => smile(g.seats[i].avatar)).join("")}</div>
      <div class="champion">${leaders.map(name).join(" &amp; ")} · ${final ? "Victory" : "Round win"}</div>
    </div>
    <table><thead><tr><th>Seat</th><th>Call</th><th>Won</th><th>Score</th><th>Total</th></tr></thead>
    <tbody>${g.seats
      .map(
        (p, i) => `<tr class="${leaders.includes(i) ? "leader" : ""}">
      <td><i aria-hidden="true">${"♠♥♦♣"[i]}</i> ${name(i)}${i === g.me ? " (you)" : ""}</td>
      <td>${p.call || "—"}</td><td>${p.won}</td>
      <td>${p.delta > 0 ? "+" : ""}${p.delta}${p.delta < 0 ? (p.won < p.call ? " · Miss" : " · Double") : ""}</td>
      <td>${p.points}</td></tr>`,
      )
      .join("")}</tbody></table>
    ${final ? btn("leave", "", "Back to lobby　→", false, "gold wide") : '<div class="nextDeal">Next deal in <span id="clock"></span></div>'}
    </section></div></div>`;
}
function winners() {
  if (g.phase !== "GAME_OVER") return g.leaders;
  const high = Math.max(...g.seats.map((s) => s.points));
  return g.seats.flatMap((s, i) => (s.points === high ? [i] : []));
}
function smile(k) {
  return (
    '<canvas class="laugh" width="176" height="182" data-face="' +
    k +
    '" role="img" aria-label="' +
    label(k) +
    ' celebrating"></canvas>'
  );
}
function render() {
  $("#exit").hidden = false;
  if (!g.round) {
    app.innerHTML = lobby();
    Entrance.paint(app.firstElementChild);
    return;
  }
  if (["ROUND_END", "GAME_OVER"].includes(g.phase)) {
    app.innerHTML = results();
    app
      .querySelectorAll(".laugh")
      .forEach((el) => Faces.celebrate(el, el.dataset.face));
    burst();
    timer();
    return;
  }
  const bid = g.phase === "BID_AND_CHALLENGE",
    playing = g.phase === "PLAYING";
  const message = playing
    ? g.winner != null
      ? `<span class="wonBadge">♠ ${name(g.winner)} won the trick</span>`
      : g.turn === g.me
        ? "Your turn · Play a highlighted card"
        : name(g.turn) + " to play"
    : bid
      ? "Review your hand"
      : "";
  const markup = `<div class="game${bid ? " inkRound" : ""}"><div class="bar"><span>Round ${g.round}</span><span>♠ ${playing ? (g.spadesBroken ? "Spades broken" : "Spades unbroken") : "Spades trump"}</span><span>${playing ? "Trick " + Math.min(13, 1 + g.seats.reduce((sum, s) => sum + s.won, 0) - (g.winner != null ? 1 : 0)) : "First to 23"}</span></div>
 ${bid ? bidding() : `<section class="felt"><canvas class="actionStage" aria-hidden="true"></canvas>${seats()}<div class="center">${center()}</div></section>`}
 <div class="message" role="status">${message}</div><div class="hand" style="--n:${g.hand.length}">${g.hand.map((c) => card(c, `data-t="play" data-v="${c}" ${g.legal.includes(c) ? "" : "disabled"}`)).join("")}</div></div>`;
  const existing = $(".game .felt");
  if (existing && !bid) {
    // Preserve the live canvas and any in-flight trick animations.
    const next = document.createElement("template");
    next.innerHTML = markup;
    const find = (q) => next.content.querySelector(q);
    for (const q of [".bar", ".message", ".hand"]) {
      const node = $(q),
        replacement = find(q);
      if (!node.isEqualNode(replacement)) node.replaceWith(replacement);
    }
    const incomingPlayers = next.content.querySelectorAll(".player");
    existing.querySelectorAll(".player").forEach((el, i) => {
      const nextPlayer = incomingPlayers[i];
      if (!el.isEqualNode(nextPlayer)) el.replaceWith(nextPlayer);
    });
    const trick = existing.querySelector(".trick");
    if (playing && trick) {
      const cards = find(".trick");
      const old = [...trick.children];
      for (const el of [...cards.children]) {
        const match = old.find(
          (n) =>
            n.dataset.pos === el.dataset.pos &&
            n.ariaLabel === el.ariaLabel &&
            n.innerHTML === el.innerHTML,
        );
        if (match) {
          match.dataset.win = el.dataset.win;
          old.splice(old.indexOf(match), 1);
        } else trick.append(el);
      }
      old.forEach((el) => el.remove());
    } else existing.querySelector(".center").replaceWith(find(".center"));
  } else app.innerHTML = markup;
  const caption = $(".actionLabel");
  if (caption) {
    const bar = $(".game .bar");
    bar.classList.add("stageTitle");
    bar.textContent =
      "Cardicts / " + (g.phase === "DEAL" ? "Dealing" : caption.textContent);
  }
  TableStage.mount(g, offset);
  if (playing) throwCards();
  if (playing && g.winner != null) collectTrick();
  if ($("#split"))
    $("#split").oninput = (e) =>
      ($("#count").textContent =
        e.target.value + " / " + (52 - e.target.value));
  if ($("#amount")) $("#amount").onchange = (e) => (amount = +e.target.value);
}
app.onclick = async (e) => {
  const pick = e.target.closest("[data-key]");
  if (pick) {
    if (g) {
      if (g.seats[g.me].avatar !== pick.dataset.key)
        action("pick", pick.dataset.key);
    } else {
      if (pick.disabled) return;
      chosen = pick.dataset.key;
      refreshChoices();
    }
    return;
  }

  const b = e.target.closest("[data-t]");
  if (!b) return;
  const { t, v } = b.dataset;
  if (t === "roomRules") return $("#rules").click();
  if (t === "roomExit") return $("#exit").click();
  if (t === "roomSound") {
    $("#sound").click();
    b.textContent = $("#sound").textContent;
    return;
  }
  if (t === "copy") {
    try {
      await navigator.clipboard.writeText(location.href);
      toast("Invite link copied");
    } catch {
      prompt("Copy this invite link", location.href);
    }
    return;
  }
  if (t === "target") {
    selected = +v;
    amount = g.seats[selected].call + 1;
    return render();
  }
  if (t === "send") {
    action("challenge", { b: selected, n: +$("#amount").value });
    selected = "";
    return;
  }
  if (["accept", "swap"].includes(t))
    return action("answer", { id: +v, swap: t === "swap" });
  action(
    t,
    t === "shuffle"
      ? styles[v]
      : t === "cut"
        ? +$("#split").value
        : t === "adjust" || t === "start"
          ? +v
          : v,
  );
};

// Aim at the actual seat center for this viewer, including mobile layouts.
function throwCards() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const now = Date.now() + offset;
  document.querySelectorAll(".trick .card").forEach((el, j) => {
    const { i, at } = g.table[j],
      age = Math.max(0, now - at);
    if (
      el.dataset.thrown === String(at) ||
      age >= TableStage.windup + TableStage.slideTime
    )
      return;
    el.dataset.thrown = at;
    const [sx, sy] = TableStage.point(i, true),
      to = el.getBoundingClientRect();
    const x = sx - to.left - to.width / 2,
      y = sy - to.top - to.height / 2;
    // One planar glide, with friction slowing the card into its trick slot.
    const start = Math.min(0.88, TableStage.releaseWidth() / to.width);
    const slot = "translate(var(--x,0px),var(--y,0px))";
    el.animate(
      [
        {
          transform: `${slot} translate(${x}px,${y}px) scale(${start})`,
          opacity: 0,
          offset: 0,
        },
        {
          transform: `${slot} translate(${x}px,${y}px) scale(${start})`,
          opacity: 1,
          offset: 0.001,
          easing: "cubic-bezier(.21,.42,.38,1)",
        },
        { transform: `${slot} translate(0px,0px) scale(1)`, opacity: 1 },
      ],
      {
        duration: TableStage.slideTime,
        delay: TableStage.windup - age,
        fill: "backwards",
      },
    );
  });
}
function burst() {
  const host = $(".podium");
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  for (let i = 0; i < 64; i++) {
    const spark = document.createElement("i");
    spark.className = "spark";
    host.append(spark);
    const angle = i * 2.4,
      d = 72 + Math.random() * 178,
      x = d * Math.cos(angle),
      y = d * Math.sin(angle);
    spark.animate(
      [
        { transform: "scale(.2)" },
        {
          transform: "translate(" + x + "px," + y + "px) rotate(240deg)",
          opacity: 1,
          offset: 0.5,
        },
        {
          transform:
            "translate(" + x * 1.15 + "px," + (y + 140) + "px) rotate(480deg)",
          opacity: 0,
        },
      ],
      {
        delay: i * 6,
        duration: 1250 + i * 13,
        fill: "both",
        easing: "ease-out",
      },
    );
  }
}
function collectTrick() {
  const [sx, sy] = TableStage.point(g.winner);
  const origin = $(".trick").getBoundingClientRect();
  const x = sx - origin.left - origin.width / 2,
    y = sy - origin.top - origin.height / 2;
  const remaining = g.end - (Date.now() + offset);
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  // Gather the trick before sweeping it to the winner.
  document.querySelectorAll(".trick .card").forEach((el, i) => {
    const frames = [
      {
        transform: "translate(var(--x,0px),var(--y,0px))",
        opacity: 1,
        offset: 0,
        easing: "ease-out",
      },
    ];
    for (let j = 0; j <= 32; j++) {
      const t = j / 32,
        u = t * t * (3 - 2 * t);
      frames.push({
        offset: 0.3 + 0.7 * t,
        transform: `translate(${x * u}px,${y * u}px) scale(${0.92 - 0.62 * u}) rotate(${(i - 1.5) * 5 * (1 - u)}deg)`,
        opacity: Math.min(1, (1 - t) * 6),
      });
    }
    el.animate(frames, {
      duration: 720,
      delay: remaining - 980,
      fill: "forwards",
    });
  });
}
let audioCtx,
  muted = false,
  voice,
  fxKey = "",
  fxTimer,
  sticker;
function unlock() {
  try {
    audioCtx ??= new AudioContext();
    InkDeck.prepare(audioCtx);
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } catch {}
}
for (const ev of ["pointerdown", "keydown"])
  document.addEventListener(ev, unlock, { passive: true });
$("#sound").onclick = () => {
  muted = !muted;
  $("#sound").textContent = muted ? "Sound off" : "Sound on";
  InkDeck.sync();
  if (muted) voice?.pause();
};
function effect(win) {
  if (muted || !audioCtx) return;
  const ctx = audioCtx,
    now = ctx.currentTime,
    env = ctx.createGain();
  env.connect(ctx.destination);
  env.gain.setValueAtTime(0.001, now);
  env.gain.exponentialRampToValueAtTime(win ? 0.13 : 0.055, now + 0.015);
  env.gain.exponentialRampToValueAtTime(0.0001, now + (win ? 0.82 : 0.18));
  if (win) {
    const src = ctx.createOscillator();
    src.type = "sine";
    src.frequency.setValueAtTime(360, now);
    src.frequency.exponentialRampToValueAtTime(890, now + 0.16);
    src.connect(env);
    src.start();
    src.stop(now + 0.85);
  } else {
    const buf = ctx.createBuffer(
      1,
      Math.floor(ctx.sampleRate * 0.2),
      ctx.sampleRate,
    );
    const v = buf.getChannelData(0);
    for (let i = 0; i < v.length; i++) v[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.connect(env);
    src.start();
  }
}
function resetEffects() {
  clearTimeout(fxTimer);
  fxKey = "";
  sticker?.remove();
  voice?.pause();
  voice = null;
}
function effects() {
  const final = g.phase === "ROUND_END" || g.phase === "GAME_OVER";
  const id =
    g.id +
    ":" +
    g.round +
    ":" +
    (final ? "results" : g.winner != null ? g.end : "normal");
  if (id === fxKey) return;
  resetEffects();
  fxKey = id;
  if (final) {
    const k = g.seats[winners()[0]].avatar,
      file = "audio/" + k + "_win.mp3";
    if (muted || g.now - g.start > 4000) return;
    if (!availableFiles.includes(file)) return effect(true);
    voice = new Audio("/" + file);
    voice.volume = 0.78;
    voice.play().catch(() => {
      if (id === fxKey) effect(true);
    });
  } else if (g.winner != null) {
    const k = g.seats[g.winner].avatar,
      file = "stickers/" + k + ".gif";
    fxTimer = setTimeout(
      () => {
        if (fxKey !== id) return;
        effect(false);
        sticker = document.createElement("div");
        sticker.className = "sticker seat" + pos(g.winner);
        sticker.innerHTML =
          "<b>✦ " + label(k) + " ✦</b><strong>+1 TRICK</strong>";
        if (availableFiles.includes(file)) {
          const img = new Image();
          img.alt = "";
          img.onerror = () => img.remove();
          img.src = "/" + file;
          sticker.prepend(img);
        }
        if (!availableFiles.includes(file)) {
          sticker.insertAdjacentHTML("afterbegin", smile(k));
          Faces.celebrate(sticker.querySelector(".laugh"), k);
        }
        $(".felt")?.append(sticker);
      },
      Math.max(0, g.end - g.now - 980),
    );
  }
}
// Preserve direct room invites and reconnects.
if (location.hash.slice(1)) home();
else Entrance.title(app, home);
