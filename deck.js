const InkDeck = (() => {
  // Coordinates across the unprinted portion of a card, in percent.
  const pair = (y) => [
    [24, y],
    [76, y],
  ];
  const middle = (y) => [[50, y]];
  const corners = [...pair(9), ...pair(91)];
  const six = [...corners, ...pair(50)];
  const eight = [...corners, ...pair(36), ...pair(64)];
  const layouts = {
    A: middle(50),
    2: [
      [50, 11],
      [50, 89],
    ],
    3: [
      [50, 11],
      [50, 50],
      [50, 89],
    ],
    4: corners,
    5: [...corners, ...middle(50)],
    6: six,
    7: [...six, ...middle(29)],
    8: [...six, ...middle(29), ...middle(71)],
    9: [...eight, ...middle(50)],
    T: [...eight, ...middle(22), ...middle(78)],
  };
  function face(code, suit) {
    const rank = code[1],
      points = layouts[rank];
    if (!points)
      return (
        '<span aria-hidden="true" class="court rank' +
        rank +
        '"><i><img src="/ink/court.webp" alt="" draggable="false"></i><i><img src="/ink/court.webp" alt="" draggable="false"></i></span>'
      );
    return (
      '<span aria-hidden="true" class="pips rank' +
      rank +
      '">' +
      points
        .map(
          ([x, y]) =>
            `<i style="left:${x}%;top:${y}%;--turn:${y > 50 ? 180 : 0}deg">${suit}</i>`,
        )
        .join("") +
      "</span>"
    );
  }

  let ctx, phase, master;
  const loaded = {},
    sources = new Map();
  const clips = { shuffle: "shuffle", slide: "card-swap" };
  // Fetch early. Decode after the first gesture unlocks the existing context.
  const files = Object.entries(clips).map(async ([id, file]) => {
    try {
      return [id, await (await fetch("/audio/" + file + ".mp3")).arrayBuffer()];
    } catch {
      return null;
    }
  });
  function prepare(context) {
    if (ctx) return;
    ctx = context;
    master = ctx.createGain();
    master.connect(ctx.destination);
    ctx.addEventListener("statechange", sync);
    for (const promise of files)
      promise
        .then(async (item) => {
          if (!item) return;
          const [id, bytes] = item;
          loaded[id] = await ctx.decodeAudioData(bytes);
          sync();
        })
        .catch(() => {});
  }
  function stop() {
    for (const source of sources.values()) source?.stop();
    sources.clear();
    phase = null;
  }
  let serverClock, audioClock;
  function cue(id, clip, when, skip, duration, volume) {
    if (!loaded[clip] || sources.has(id)) return;
    const delay = (when - serverClock) / 1000;
    if (delay < -(duration || 0.11)) return;
    const start = audioClock + Math.max(0, delay);
    const late = Math.max(0, -delay);
    const source = ctx.createBufferSource(),
      gain = ctx.createGain();
    source.buffer = loaded[clip];
    source.connect(gain);
    gain.connect(master);
    gain.gain.value = volume;
    const length =
      Math.min(
        duration || source.buffer.duration - skip,
        source.buffer.duration - skip,
      ) - late;
    if (length <= 0) return;
    const end = start + length;
    gain.gain.setValueAtTime(
      volume,
      Math.max(start, end - (duration ? 0.12 : 0.009)),
    );
    gain.gain.linearRampToValueAtTime(0, end);
    source.start(start, skip + late, length);
    sources.set(id, source);
    source.onended = () => {
      if (sources.get(id) === source) sources.set(id, null);
      source.disconnect();
      gain.disconnect();
    };
  }
  function sync() {
    if (!ctx) return;
    const key = g && [g.id, g.round, g.phase, g.start].join("/");
    if (!g || phase !== key || ctx.state !== "running") stop();
    if (!g || ctx.state !== "running") return;
    phase = key;
    // Schedule the entire deal against one clock sample.
    serverClock = Date.now() + offset;
    audioClock = ctx.currentTime;
    master.gain.value = muted ? 0 : 1;
    if (g.phase === "SHUFFLE" && g.end)
      cue(
        "shuffle",
        "shuffle",
        g.start,
        0.19,
        (g.end - g.start - 1640) / 1000,
        0.95,
      );
    if (g.phase === "DEAL") {
      for (let n = 0; n < 52; n++)
        cue("serve" + n, "slide", g.start + 300 + 83 + n * 200, 0.122, 0, 0.5);
    }
    if (g.phase === "PLAYING")
      for (const move of g.table)
        cue(
          move.i + "-" + move.at,
          "slide",
          move.at + TableStage.windup,
          0.122,
          0,
          0.83,
        );
  }
  return { prepare, sync, stop, face };
})();
