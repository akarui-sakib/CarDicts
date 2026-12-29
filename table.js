// Pixel stage. Coordinates inside a seat are relative to its cushion.
// The wrist and the object it holds are driven by the same grip position.
const TableStage = (() => {
  const clamp = (x) => Math.max(0, Math.min(1, x)),
    mix = (a, b, t) => a + (b - a) * t;
  function ease(t) {
    t = clamp(t);
    return t * t * (3 - 2 * t);
  }
  const { sin, cos, PI } = Math,
    ink = "#100e22",
    brass = "#ecaf56",
    light = "#fff1b4";
  let canvas, c, W, H, scale, players, state, now, compact, clock, raf;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  function rect(x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  function polygon(points, color, outline = ink, width = 2) {
    c.beginPath();
    for (let i = 0; i < points.length; i += 2)
      c.lineTo(points[i], points[i + 1]);
    c.closePath();
    c.fillStyle = color;
    c.fill();
    if (outline) {
      c.strokeStyle = outline;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function oval(x, y, w, h, color, stroke, width = 1) {
    c.beginPath();
    c.ellipse(x, y, w, h, 0, 0, 2 * PI);
    c.fillStyle = color;
    c.fill();
    if (stroke) {
      c.strokeStyle = stroke;
      c.lineWidth = width;
      c.stroke();
    }
  }
  function rod(a, b, size, color, edge = ink) {
    c.beginPath();
    c.moveTo(...a);
    c.lineTo(...b);
    c.strokeStyle = edge;
    c.lineWidth = size + 3;
    c.stroke();
    c.strokeStyle = color;
    c.lineWidth = size;
    c.stroke();
  }
  function place(p) {
    c.save();
    c.translate(p.x, p.y);
    c.scale(scale * p.dir, scale);
  }
  function world(p, [x, y]) {
    return [p.x + x * p.dir * scale, p.y + y * scale];
  }
  // Attention is tied to table events, independently of turn order and avatar.
  function expression(p, work, swing, victory) {
    const top = p.slot === 2;
    const last = state.table.at(-1);
    const observed =
      state.winner ??
      (state.phase === "SHUFFLE"
        ? state.dealer
        : state.phase === "CUT"
          ? state.cutter
          : state.phase === "DEAL"
            ? state.dealer
            : (last?.i ?? state.turn));
    const subject = players[observed];
    const facing =
      subject && subject !== p ? ((subject.x - p.x) * p.dir) / W : 0;
    const t = now * 0.001 + p.i * 2.18;
    const settle = ease((now - (last?.at ?? state.start)) / 280);
    const glance = reduce ? 0 : sin(1.27 * t) * 0.15 + facing * 0.85 * settle;
    const nod = reduce
      ? 0
      : work * (0.55 + 0.3 * cos(t * 6)) +
        swing * 0.9 -
        victory * 0.75 +
        0.13 * sin(2.6 * t);
    p.face = {
      glance,
      nod,

      victory: reduce ? 0 : victory,
      tilt: reduce
        ? 0
        : 0.05 * sin(t * 1.9) + glance * 0.1 + nod * (top ? 0.04 : 0.136),
    };
  }

  function face(p, top) {
    const { glance, tilt } = p.face;
    const won = state.winner === p.i;
    c.save();

    Faces.bust(
      c,
      p.key,
      top ? 64 : 68,
      won,
      tilt * 0.68 + (won ? -0.075 : 0),
      glance * 2,
    );
    c.restore();
  }
  function south(p) {
    place(p);
    c.translate(p.face.glance * 2, p.lift - p.lean * 0.53);
    c.rotate(p.face.tilt * 0.32);
    Faces.back(c, p.key);
    c.restore();
  }
  function backrest(p) {
    place(p);
    // The backrest is nearest the camera, masking the lower torso.
    polygon(
      [-36, 19, -40, -18, -32, -31, 32, -31, 40, -18, 36, 19],
      "#461632",
      ink,
      3,
    );
    polygon(
      [-31, 15, -35, -18, -28, -26, 28, -26, 35, -18, 31, 15],
      "#782c47",
      brass,
      1.7,
    );
    polygon(
      [-22, 13, -26, -17, -20, -22, 20, -22, 26, -17, 22, 13],
      "#531934",
      "#9e3e57",
      1,
    );
    polygon([0, -17, 8, -7, 0, 3, -8, -7], brass, ink, 1);
    for (const s of [-1, 1])
      for (let v = 0; v < 3; v++) rect(s * 30 - 1, -13 + v * 10, 2, 2, light);
    c.restore();
  }
  // One pedestal for all chairs, including the camera-facing backrest.
  function pedestal() {
    oval(0, 50, 49, 10, "#14091480");
    for (const side of [-1, 1]) {
      rod([0, 40], [side*24, 36], 4, "#443444");
      rect(side*24-4, 36, 8, 6, ink);
    }
    rect(-7, 13, 14, 30, ink);
    rect(-4, 14, 8, 27, "#493a51");
    rect(-3, 16, 3, 24, "#978396");
    rect(-6, 27, 12, 3, brass);
    for (const x of [-33, 33]) {
      rod([0, 40], [x, 48], 5, "#524359");
      rect(x - 5, 47, 10, 9, ink);
      rect(x - 3, 48, 6, 3, "#81718b");
    }
    rect(-8, 36, 16, 7, ink);
    rect(-5, 37, 10, 3, "#72566a");
  }
  function chair(p) {
    place(p);
    pedestal();
    if (p.slot === 0) {
      polygon([-39,6,39,6,35,23,-35,23],"#391528",ink,3);
      rect(-32,19,64,2,"#a65b39");
      c.restore();
      return;
    }
    const side = p.slot === 2 ? 0 : 1;
    c.save();
    c.translate(-side * 18, 0);
    polygon(
      [-34, 4, -41, -66, -33, -82, 27, -82, 38, -71, 34, 6],
      "#371327",
      ink,
      4,
    );
    polygon(
      [-30, 0, -37, -64, -30, -77, 25, -77, 33, -67, 29, 1],
      "#81334a",
      brass,
      2,
    );
    polygon(
      [-22, -2, -26, -62, -20, -71, 17, -71, 22, -61, 20, -2],
      "#521e34",
      "#a34c57",
    );
    for (const x of [-31, 28])
      for (let y = -60; y < -12; y += 10) rect(x, y, 3, 3, brass);
    c.restore();
    polygon([-46, 1, 33, -3, 47, 8, 42, 18, -41, 18], "#512039", ink, 3);
    rect(-39, 7, 78, 3, "#bb5a58");
    const pants =
      p.key === "sukuna" || p.key === "akaza" ? "#e7dfce" : "#29243c";
    for (const j of [1, -1]) {
      const knee = [side ? 45 + j * 10 : j * 26, side ? 5 - j * 5 : 19],
        ankle = [knee[0] - 6, 41];
      rod(knee, ankle, 13, pants);
      rod([j * 13, -1], knee, 19, pants);
      rod(ankle, [ankle[0] + 13, 44], 9, "#1a172c");
    }
    rod([-31, -22], [-31, 4], 5, brass);
    rod([-43, -21], [-17, -21], 7, "#70344b");
    c.restore();
  }
  const farEdge = .222, nearEdge = .774;
  function radius() {
    return Math.min(W*.393, W/2 - 93*scale);
  }
  function table() {
    const x = W * 0.5,
      y = H * (farEdge + nearEdge) / 2,
      w = radius(),
      h = H * (nearEdge - farEdge) / 2;
    // Contact shadow and lacquered supports sit behind the brass rail.
    c.save();
    c.shadowBlur = 24;
    c.shadowColor = "#180a07aa";
    oval(x, y + h * .37, w * .95, h * .87, "#1b0b0a77");
    c.restore();
    for (const side of [-1,1]) {
      c.save();
      c.translate(x + side*w*.64, y + h*1.12);
      c.scale(scale,scale);
      oval(0,1,26,6,"#1b080883");
      polygon([-17,-72,17,-72,15,-8,0,1,-15,-8],"#442029",ink,2);
      polygon([0,-71,16,-71,14,-8,0,0],"#27121c");
      polygon([-18,-16,0,-9,18,-16,18,-7,0,2,-18,-7],"#4f252a",ink,2);
      c.restore();
    }
    oval(x, y + 24, w + 11, h + 7, "#09051e9c");
    for (const [off, delta, col] of [
      [19, 7, "#311327"],
      [15, 7, "#bd783a"],
      [12, 7, "#351328"],
      [4, 7, "#663041"],
      [0, 7, brass],
      [0, 4, "#381834"],
      [0, 0, "#915040"],
      [0, -5, "#281528"],
      [0, -8, "#ffdc82"],
    ])
      oval(x, y + off, w + delta, h + delta, col);
    const grad = c.createRadialGradient(x, y, 12, x, y, Math.max(w, h));
    grad.addColorStop(0, "#1b8260");
    grad.addColorStop(1, "#043335");
    oval(x, y, w - 11, h - 11, grad);
    oval(x, y, w - 18, h - 18, "transparent", "#cbab57");
    c.setLineDash([4, 8]);
    oval(x, y, w - 24, h - 24, "transparent", "#dbd27870");
    c.setLineDash([]);
    for (let j = 0; j < 32; j++) {
      const a = (PI * j) / 16;
      c.save();
      c.translate(x + (w + 1) * cos(a), y + (h + 1) * sin(a));
      c.rotate(0.7854);
      rect(-2, -2, 4, 4, "#f5ce72");
      c.restore();
    }
  }
  function card(x, y, angle, size = 1, depth = 0) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.scale(size, size);
    if (depth) {
      rect(-11, -15, 22, 31 + depth, ink);
      rect(-10, 0, 20, 15 + depth, "#ffedba");
      for (let i = 1; i < depth; i += 2) rect(-10, 14 + i, 20, 1, "#ab805d");
    }
    rect(-11, -16, 22, 32, ink);
    rect(-10, -15, 20, 30, light);
    rect(-9, -14, 18, 28, "#6f201b");
    rect(-7, -12, 14, 24, "#ca855b");
    rect(-6, -11, 12, 22, "#982e24");
    polygon([0, -7, 5, 0, 0, 7, -5, 0], brass, null);
    rect(-1, -2, 2, 4, light);
    c.restore();
  }
  // The card and its contact shadow travel together on the surface.
  function slide(from, to, t, size) {
    const u = 1 - (1 - clamp(t)) ** 1.45;
    const [x, y] = lerp2(from, to, u);
    oval(x, y + 3 * size, 11 * size, 5 * size, "#0003");
    card(x, y, 0.16 * (1 - u), size * (1 - 0.18 * u));
  }

  // All positions below are relative to the seat, with +x pointing
  // inwards for either side seat. Use the same pad on both trips.
  const passTime = 1640;
  // Match the server deal window: pickup + 51 intervals + final arrival + buffer.
  const pickup = 300,
    interval = 200,
    sendAt = 83,
    landAt = 650;
  function dealTime() {
    return now - state.start - pickup;
  }
  function pad(p) {
    // The handoff and the cut share a landing spot in front of the cutter.
    if (p.i === state.cutter && state.phase !== "DEAL") {
      if (p.slot === 0) return [0, -146];
      if (p.slot === 2) return [0, 23];
      return [75, -25];
    }
    if (p.slot === 0) return [45, -119];
    if (p.slot === 2) return [-14, 19];
    return [82, -17];
  }
  function deck(x, y, depth = 10) {
    c.save();
    c.translate(x, y);
    c.scale(1.28, 1.04);
    oval(0, depth + 2, 15, 16, "#090b1c50");
    card(0, 0, 0, 1, depth);
    c.restore();
  }
  function passPose(p, cut) {
    const other = players[cut ? state.dealer : state.cutter];
    const t = now - state.end + passTime;
    const anchor = pad(p),
      [ax, ay] = world(p, anchor),
      [bx, by] = world(other, pad(other));
    const len = Math.max(1, Math.hypot(bx - ax, by - ay));
    const dir = [((bx - ax) * p.dir) / len, (by - ay) / len];
    const down = cut ? 1 : ease(t / 430);
    const slideT = clamp((t - 560) / 970);
    // A brief acceleration under the fingertips, then friction to rest.
    const u = reduce
      ? slideT < 0.5
        ? 0
        : 1
      : 1 - (1 - slideT) ** 3 * (1 + 3 * slideT);
    const start = [p.hold[0], p.hold[1] - 10];
    const pos = lerp2(start, anchor, down);
    const reach = Math.min(12, (len * u) / scale);
    const relax = ease((t - 700) / 480);
    const aim = [
      anchor[0] + dir[0] * (reach - 16),
      anchor[1] + dir[1] * (reach - 16),
    ];
    const hand = p.slot === 0 ? -1 : 1;
    p.left = lerp2(
      [pos[0] + hand * 10, pos[1] + 8],
      p.left,
      ease((t - 365) / 370),
    );
    p.right = lerp2(
      lerp2([pos[0] - hand * 9, pos[1] + 9], aim, ease(t / 455)),
      p.right,
      relax,
    );
    p.press = {
      angle: Math.atan2(dir[1], dir[0]),
      weight: ease(t / 380) * (1 - relax),
    };
    p.deck = lerp2(
      pos,
      [anchor[0] + (dir[0] * len) / scale, anchor[1] + (dir[1] * len) / scale],
      u,
    );
    if (cut) {
      const grip = cutGrip(p, anchor, anchor);
      // Withdraw the supporting arm first, leaving room to push the stack.
      p.left = lerp2(grip.left, p.slot % 2 ? [56,-29] : p.left, ease(t / 330));
      p.right = lerp2(grip.right, p.right, ease(t / 310));
    }
  }
  function cutGrip(p, outer, inner) {
    if (p.slot % 2) {
      return {
        left: [outer[0] - 16, outer[1] - 8],
        right: [inner[0] - 13, inner[1] + 8],
      };
    }
    const sign = p.slot === 0 ? -1 : 1;
    return {
      left: [outer[0] + sign * 10, outer[1] + sign * 6],
      right: [inner[0] - sign * 10, inner[1] + sign * 6],
    };
  }
  function splitPose(p, progress) {
    // Open across the player's reach, with each wrist on its own half.
    const [x, y] = pad(p);
    const sign = p.slot === 0 ? -1 : 1;
    const depth = Math.max(1, Math.min(9, Math.round((state.cut * 10) / 52)));
    const open = ease(progress / .36);
    const close = ease((progress - .55) / .39);
    const span = sign * 16 * (open - close);
    const lift = 6 * sin(PI * open);
    const restack = ease((progress - .40) / .49);
    const a = [x + span, y + (10-depth)*open - lift];
    const b = [x - span, y + depth*(1-restack) - 8*sin(PI*restack)];
    p.split = { a, b, depth, swapped: progress > .47 };
    const grip = cutGrip(p, a, b);
    const reach = ease(progress / .14);
    p.left = lerp2(p.left, grip.left, reach);
    p.right = lerp2(p.right, grip.right, reach);
  }
  const windup = 310,
    slideTime = 470;
  const lerp2 = (a, b, t) => [mix(a[0], b[0], t), mix(a[1], b[1], t)];
  function aim(p, i) {
    const dst = players[(p.i + 1 + i) % 4];
    const dx = (dst.x - p.x) * p.dir,
      dy = dst.y - p.y,
      len = Math.max(1, Math.hypot(dx, dy));
    const base = pad(p);
    return [base[0] + (dx / len) * 8, base[1] + (dy / len) * 8];
  }
  function front(p) {
    return (
      p.slot !== 0 &&
      !(state.phase === "DEAL" && dealTime() < 0) &&
      Poses.ready(p.key) &&
      ((state.phase === "PLAYING" &&
        (state.seats[p.i].count > 0 || p.age < 560)) ||
        (state.phase === "DEAL" && (p.i === state.dealer || p.received)))
    );
  }
  function fanCenter(p) {
    return p.slot === 2 ? [0, -55] : p.slot === 0 ? [0, -108] : [40, -45];
  }
  // Interpolate elbow and wrist targets independently to keep the other
  // hand locked to the fan as the serving hand lifts, presses and returns.
  function holdingPose(p) {
    const top = p.slot === 2;
    const x = top ? 0 : 40,
      y = (top ? -1 : -4) + p.lift * 0.55;
    const age = p.age,
      serving = state.phase === "DEAL" && p.i === state.dealer;
    const elapsed = dealTime();
    const beat = Math.floor(elapsed / interval),
      tick = elapsed - beat * interval;
    const active =
      !reduce && ((serving && beat < 52) || (age >= 0 && age < 560));
    const flip = top ? 1 : -1;
    const sleeve = p.key === "sukuna" ? 25 : 20;
    // Draw the near arm and grip over the far shoulder in both side seats.
    function drawFan() {
      Faces.link(c, p.key, 1, [x - p.sh - p.lean + 20, -36], [44, -8], sleeve);
      Faces.link(c, p.key, 2, [44, -8], [20, -24], sleeve - 3);
      c.save();
      c.scale(0.125, 0.158);
      Poses.grip(c, p.key, active);
      c.restore();
    }
    c.save();
    c.translate(x, y);
    c.scale(flip, 1);
    if (top)
      for (const side of [-1, 1]) oval(side * 43, -1, 13, 3, "#10081550");
    // Keep the waist behind the rail, leaving the elbows above it.
    c.save();
    if (top) {
      c.beginPath();
      c.moveTo(-72, -126);
      c.lineTo(72, -126);
      c.lineTo(72, 4);
      c.lineTo(35, 4);
      c.lineTo(18, -20);
      c.lineTo(active ? -34 : -18, -20);
      c.lineTo(-35, 4);
      c.lineTo(-72, 4);
      c.closePath();
      c.clip();
    }
    if (top) Poses.paint(c, p.key, active, 0, 0, 109, state.winner === p.i);
    else if (!active) {
      Faces.link(
        c,
        p.key,
        1,
        [x - p.sh - p.lean - 20, -36],
        [-14, -11],
        sleeve,
      );
      Faces.link(c, p.key, 2, [-14, -11], [-20, -24], sleeve - 3);
      drawFan();
    }
    c.restore();
    if (active) {
      const rise = ease(age / 155),
        press = ease((age - 180) / 130),
        back = ease((age - windup) / 250);
      const start = top ? [-23, -25] : [-20, -24],
        peak = top ? [-44, -50] : [-25, -51],
        end = top ? [-23, 17] : [-29, -15];
      let wrist = lerp2(
        lerp2(lerp2(start, peak, rise), end, press),
        start,
        back,
      );
      let elbow = top
        ? lerp2([-43, -9], [-49, -18], rise * (1 - press) * (1 - back))
        : lerp2([-14, -11], [-23, -17], rise * (1 - press) * (1 - back));
      // The dealer keeps a steady grip with one hand while the other
      // peels one card per beat, following its destination.
      let angle = mix(
        mix(-0.1, 0.2, rise),
        top ? 1.6 : -1.6,
        press * (1 - back),
      );
      let pos = null;
      if (serving) {
        const push =
          ease(tick / sendAt) *
          (1 - ease((tick - sendAt) / (interval - sendAt)));
        const dst = aim(p, beat);
        const target = [(dst[0] - x) * flip, dst[1] - y];
        wrist = lerp2(
          top ? [-30, -6] : [-21, -20],
          [target[0] + (top ? -6 : 11), target[1] - 6],
          push,
        );
        elbow = top ? [-47, -11] : [-11, -6];
        angle = top ? 1.2 + push * 0.6 : -1.1 - 0.65 * push;
        if (tick < sendAt)
          pos = lerp2(top ? [-16, -18] : [-22, -28], target, push);
      } else {
        if (!top) elbow[0] += 5 * press * (1 - back);
        if (age < windup) {
          const target = releasePoint(p);
          pos = lerp2(
            lerp2([-10, -43], top ? [-33, -81] : [-16, -80], rise),
            [(target[0] - x) * flip, target[1] - y],
            press,
          );
        }
      }
      Faces.link(
        c,
        p.key,
        1,
        top ? [-33, -46] : [x - p.sh - p.lean - 20, -36],
        elbow,
        sleeve,
      );
      if (!top) drawFan();
      Faces.link(c, p.key, 2, elbow, wrist, sleeve - 3);
      if (pos)
        card(...pos, serving ? 0.16 : 0.4 * (1 - press), serving ? 1 : 0.87);
      if (p.key === "akaza") Poses.finger(c, ...wrist, angle);
      else Faces.hand(c, p.key, wrist, 1, angle, true);
    }
    c.restore();
    if (serving && p.received)
      card(...pile(p), -0.21, 0.95, Math.ceil(p.received * 0.48));
  }
  function pose(p) {
    const top = p.slot === 2,
      near = p.slot === 0;
    const deal = state.phase === "DEAL",
      cut = state.phase === "CUT";
    const active =
      state.end &&
      (deal || cut || state.phase === "SHUFFLE") &&
      p.i === (cut ? state.cutter : state.dealer);
    const play = state.table.find((v) => v.i === p.i);
    const age = play ? now - play.at : Infinity;
    p.age = age;
    const duration = state.end - state.start,
      t = clamp((now - state.start) / duration);
    const work = active ? ease(t * 9) * ease((1 - t) * 9) : 0;
    const swing = ease(age / 135) * (1 - ease((age - 150) / 310));
    const victory =
      p.i === state.winner
        ? ease((now - state.end + 980) / 220) * ease((state.end - now) / 310)
        : 0;
    const motion = reduce ? 0 : sin(now * 0.003 + p.slot) * 1.1;
    p.lean = motion + work * (near || top ? 1 : 6) + swing * 7 - victory * 3;
    p.lift = motion - 5 * victory;
    expression(p, work, swing, victory);
    p.sh = top || near ? 0 : 7;
    const center = near ? [0, -106] : top ? [0, 11] : [51, -20];
    p.hold = center;
    p.left = near ? [-24, -94] : top ? [25, -9] : [52, -27];
    p.right = near ? [24, -94] : top ? [-24, -4] : [41, -13];
    p.pack = false;
    p.deck = p.split = p.press = null;
    p.release = age >= 114 && age < 278;
    // Each player catches the next card every fourth beat. No faces are exposed.
    const first = (p.i - state.dealer + 3) % 4;
    const arrival = dealTime() - first * interval - landAt;
    p.received = deal
      ? Math.max(0, Math.min(13, Math.floor(arrival / (4 * interval)) + 1))
      : 0;
    // Each seat stops waiting when its own first card lands. The player
    // actually handling the deck keeps the normal action animation.
    p.waiting =
      Poses.canRest() &&
      !active &&
      (state.phase === "SHUFFLE" || cut || (deal && !p.received));
    if (p.waiting) return;
    if (deal && !active && !reduce) {
      const phase = ((arrival + 42 * interval) % (4 * interval)) - 2 * interval;
      const catchCard = Math.cos(Math.PI * 0.5 * clamp(Math.abs(phase) / 195));
      p.left[0] += catchCard * 7;
      p.left[1] -= catchCard * 6;
      p.lean += catchCard * 3;
    }
    if (deal && active && dealTime() < 0) {
      const u = ease(1 + dealTime() / pickup);
      p.deck = lerp2(pad(p), [center[0], center[1] - 10], u);
      p.left = [p.deck[0] + (near ? -11 : 11), p.deck[1] + 7];
      p.right = [p.deck[0] + (near ? 11 : -11), p.deck[1] + 7];
      return;
    }
    if (victory && !reduce) {
      const end = top ? [7, 10] : stack(p);
      p.right = [
        mix(p.right[0], near ? 31 : end[0] - 8, victory),
        mix(p.right[1], near ? -85 : end[1] - 4, victory),
      ];
      p.release = true;
    } else if (active && !deal && now >= state.end - passTime) {
      passPose(p, cut);
    } else if (active && cut) {
      splitPose(
        p,
        reduce ? 0 : clamp((now - state.start) / (duration - passTime)),
      );
    } else if (active && !deal) {
      const over = state.style === "Overhand Shuffle" && !cut;
      const split = cut || state.style === "Standard Cut";
      const action = clamp((now - state.start) / (duration - passTime));
      const cycle = split ? action : (action * 2) % 1;
      const open = reduce
        ? 0
        : ease((cycle - 0.07) / 0.25) * (1 - ease((cycle - 0.58) / 0.28));
      const phase = (cycle - 0.34) / 0.34;
      const arch =
        state.style === "Bridge Shuffle" && !cut
          ? sin(PI * clamp((cycle - 0.52) / 0.43))
          : 0;
      const dx = over ? 6 : (split ? 19 : 14) * open;
      const dz = over
        ? Math.sin(action * PI * 10) * 11
        : split
          ? sin(PI * 2 * cycle) * 9
          : 0;
      const [x, y] = center;
      p.left = [x + (near ? -1 : 1) * (8 + dx), y - 3 + dz - arch * 6];
      p.right = [x - (near ? -1 : 1) * (8 + dx), y + 4 - dz - arch * 6];
      p.pack = { open, arch, phase, over, split, cycle };
    } else if (deal && active) {
      const f = dealTime() / interval,
        beat = f - Math.floor(f);
      const push =
        reduce || f >= 52
          ? 0
          : ease(beat / 0.415) * (1 - ease((beat - 0.415) / 0.585));
      const end = aim(p, Math.floor(f));
      p.left = [center[0] + (top ? 7 : -7), center[1] + 1];
      p.right = [
        mix(center[0] + (top ? -5 : 5), end[0], push),
        mix(center[1] - 5, end[1], push) - 3 * sin(PI * push),
      ];
      p.release = f < 52 && beat > 0.35 && beat < 0.68;
      p.lean += push * 1.1;
    } else if (play && !reduce && age < 560) {
      const lift = ease(age / 155),
        push = ease((age - 180) / 130),
        ret = ease((age - windup) / 250);
      const raised = near ? [43, -98] : top ? [-44, -48] : [46, -64];
      const finish = near ? [31, -105] : top ? [-16, 6] : [62, -14];
      p.right = lerp2(
        lerp2(lerp2(p.right, raised, lift), finish, push),
        p.right,
        ret,
      );
      p.release = age > 60 && age < 460;
    }
  }
  function releasePoint(p) {
    return p.slot === 0 ? [30, -117] : p.slot === 2 ? [-14, 17] : [78, -14];
  }
  function stack(p) {
    return p.slot === 0 ? [-69, -108] : p.slot === 2 ? [57, 22] : [82, 6];
  }
  function pile(p) {
    return p.slot === 2 ? [40, 30] : p.slot === 0 ? [-60, -104] : [74, -19];
  }
  function wonStack(p) {
    if (state.phase !== "PLAYING") return;
    const pending = state.winner === p.i && state.end - now > 260 && !reduce;
    const won = state.seats[p.i].won - (pending ? 1 : 0);
    if (won > 0) card(...stack(p), -0.14, 0.84, Math.min(8, won + 1));
  }
  function restingPose(p) {
    const top = p.slot === 2,
      near = p.slot === 0;
    const sway = p.lift * 0.55;
    c.save();
    c.translate(0, sway);
    if (top && p.key === "gojo") {
      c.translate(0, -1);
      c.beginPath();
      c.moveTo(-72, -126);
      c.lineTo(72, -126);
      c.lineTo(72, 3);
      c.lineTo(35, 3);
      c.lineTo(18, -20);
      c.lineTo(-18, -20);
      c.lineTo(-35, 3);
      c.lineTo(-72, 3);
      c.closePath();
      c.clip();
      Poses.waitingGojo(c);
      c.restore();
      return;
    }
    const sleeve = p.key === "sukuna" ? 25 : 20;
    const hub = near ? [0, -59] : top ? [0, -32] : [36, -34];
    const width = near ? 40 : top ? 46 : 38;
    for (const side of [1, -1]) {
      const shoulder = near
        ? [27 * side, -43]
        : [p.sh + p.lean + side * 21, top ? -54 : -41];
      const elbow = near
        ? [43 * side, -39]
        : top
          ? [47 * side, -12]
          : side === 1
            ? [51, -13]
            : [0, -12];
      const wrist = [hub[0] + side * (width / 2 - 3), hub[1] + 2];
      Faces.link(c, p.key, 1, shoulder, elbow, sleeve);
      Faces.link(c, p.key, 2, elbow, wrist, sleeve - 3);
    }
    c.translate(...hub);
    Poses.folded(c, p.key, width);
    c.restore();
  }
  function body(p, torsoOnly = false) {
    place(p);
    const top = p.slot === 2,
      southSeat = p.slot === 0,
      x = p.sh + p.lean,
      y = p.lift;

    if (p.waiting && (!torsoOnly || (top && p.key === "gojo"))) {
      if (!torsoOnly) restingPose(p);
      c.restore();
      return;
    }
    if (front(p) && (top || !torsoOnly)) {
      if (!torsoOnly) {
        holdingPose(p);
        wonStack(p);
      }
      c.restore();
      return;
    }
    const shoulder = (j) =>
      southSeat
        ? [p.face.glance * 2 + j * 27, -43 + y - p.lean * 0.53]
        : [x + j * (top ? 21 : 20), -41 + y + j * 1.4];
    if (!southSeat && torsoOnly) {
      c.save();
      c.translate(x, y - 57 - (top && p.waiting ? 13 : 0));
      face(p, top);
      c.restore();
    }
    if (torsoOnly) {
      c.restore();
      return;
    }
    // Solve both links in seat space. A cuff overlaps its sleeve and
    // turns with the actual forearm instead of a screen-relative angle.
    function arm(j, grip) {
      const a = shoulder(j);
      const dx = grip[0] - a[0],
        dy = grip[1] - a[1];
      const length = Math.hypot(dx, dy);
      const bend = Math.sqrt(Math.max(0, 1 - (length / 77) ** 2));
      // Keep the elbows tucked at the rail as in the playing pose.
      const sideCut = p.slot % 2 && state.phase === "CUT" && p.i === state.cutter;
      const elbow = sideCut
        ? (j > 0 ? [41, -20] : [3, -10])
        : top
        ? [
            mix(a[0], grip[0], 0.46) + j * 23 * bend,
            mix(a[1], grip[1], 0.54) + 6,
          ]
        : southSeat
          ? [
              mix(a[0], grip[0], 0.4) + j * (7 + 6 * bend),
              mix(a[1], grip[1], 0.46) + 4,
            ]
          : [
              mix(a[0], grip[0], 0.4) - dy * 0.13,
              mix(a[1], grip[1], 0.5) + bend * (j > 0 ? 14 : 23),
            ];
      const angle = Math.atan2(grip[0] - elbow[0], elbow[1] - grip[1]);
      const cuff = [grip[0] - 4 * sin(angle), grip[1] + 4 * cos(angle)];
      const w = p.key === "sukuna" ? 25 : 21;
      Faces.link(c, p.key, 1, a, elbow, w);
      Faces.link(c, p.key, 2, elbow, cuff, w - 4);
      return angle;
    }
    const leftAngle = arm(southSeat ? -1 : 1, p.left);
    const rightAngle = arm(southSeat ? 1 : -1, p.right);
    const [lx, ly] = p.left;
    const played = state.table.find((t) => t.i === p.i);
    if (played && p.age < windup && !reduce) {
      const v = lerp2(
        [p.right[0] + 4, p.right[1] - 15],
        releasePoint(p),
        ease((p.age - 180) / 130),
      );
      card(...v, 0.28 * (1 - ease(p.age / windup)), 0.87);
    }
    wonStack(p);
    if (p.deck) {
      deck(...p.deck);
    } else if (p.split) {
      const { a, b, depth, swapped } = p.split;
      if (swapped) {
        deck(...a, depth);
        deck(...b, 10 - depth);
      } else {
        deck(...b, 10 - depth);
        deck(...a, depth);
      }
    } else if (p.pack) {
      const { open, arch, phase, over, split, cycle } = p.pack;
      const packet = (sign) => {
        const [a, b] = sign === 1 ? p.left : p.right;
        const depth =
          state.phase === "CUT"
            ? Math.ceil((sign === 1 ? state.cut : 52 - state.cut) / 6)
            : 5;
        card(
          a - sign * (southSeat ? -4 : 4),
          b - 10,
          sign * (0.04 + 0.32 * open + 0.33 * arch),
          1,
          depth,
        );
      };
      const under = split && cycle > 0.47 ? 1 : -1;
      packet(under);
      packet(-under);
      if (!split && !over)
        for (let i = 0; i < 10; i++) {
          const k = clamp(phase * 2 - i * 0.12);
          if (k <= 0 || k >= 1) continue;
          const side = i % 2 ? 1 : -1;
          card(
            p.hold[0] + side * open * 18 * (1 - k),
            p.hold[1] - 14 - sin(k * PI) * 10,
            side * 0.4 * (1 - k),
            0.94,
          );
        }
    } else if (state.phase === "DEAL" && p.i === state.dealer) {
      const n = dealTime() / interval;
      if (p.received)
        card(...pile(p), -0.21, 0.95, Math.ceil(p.received * 0.48));
      if (n < 52) card(lx + 3, ly - 10, 0, 1, Math.ceil((52 - n) / 5));
    } else if (
      p.received ||
      (state.phase === "PLAYING" && state.seats[p.i].count)
    ) {
      const n = Math.min(5, p.received || state.seats[p.i].count);
      for (let i = 0; i < n; i++) {
        const o = i - (n - 1) / 2;
        card(
          (southSeat ? 0 : lx) + o * 8,
          ly - 14 + Math.abs(o) * 1.5,
          o * 0.18,
          0.81,
        );
      }
    }

    const gripTilt = p.pack?.open || 0;
    const fanGrip =
      southSeat &&
      (p.received || state.phase === "PLAYING") &&
      !p.pack &&
      !(state.phase === "DEAL" && state.dealer === p.i);
    Faces.hand(
      c,
      p.key,
      p.left,
      -1,
      fanGrip ? 0.63 : leftAngle - 0.14 * gripTilt,
      false,
    );
    if (p.press?.weight) {
      c.save();
      c.globalAlpha = 1 - p.press.weight;
      Faces.hand(c, p.key, p.right, 1, rightAngle, false);
      c.globalAlpha = p.press.weight;
      Poses.press(c, p.key, p.right, p.press.angle);
      c.restore();
    } else {
      Faces.hand(
        c,
        p.key,
        p.right,
        1,
        fanGrip && !p.release ? -0.63 : rightAngle + 0.14 * gripTilt,
        p.release && !reduce,
      );
    }
    c.restore();
  }
  function movingCards() {
    const elapsed = dealTime();
    if (state.phase === "DEAL") {
      const dealer = players[state.dealer];
      for (
        let i = Math.max(0, Math.floor(elapsed / interval) - 4);
        i < 52 && i * interval <= elapsed;
        i++
      ) {
        const age = elapsed - i * interval;
        if (age > landAt) continue;
        const target = players[(state.dealer + 1 + i) % 4];
        const release = world(dealer, aim(dealer, i));
        if (age < sendAt) {
          if (!front(dealer)) card(...world(dealer, dealer.right), 0.15, scale);
        } else {
          const dest = target === dealer ? pile(target) : fanCenter(target);
          slide(
            release,
            world(target, dest),
            (age - sendAt) / (landAt - sendAt),
            scale,
          );
        }
      }
    }
    if (state.phase === "CUT" && !state.end) {
      const cutter = players[state.cutter];
      place(cutter);
      deck(...pad(cutter));
      c.restore();
    }
  }

  // Reuse the drawn fabric, rail and chairs rather than rasterizing all
  // of their paths, gradients and shadows on every animation frame.
  const layers = new Map();
  function layer(key, drawLayer) {
    let tile = layers.get(key);
    if (!tile) {
      tile = document.createElement("canvas");
      tile.width = W;
      tile.height = H;
      const output = c;
      c = tile.getContext("2d");
      c.lineJoin = "round";
      c.lineCap = "round";
      drawLayer();
      c = output;
      layers.set(key, tile);
    }
    c.drawImage(tile, 0, 0);
  }
  function draw() {
    if (!canvas?.isConnected) return;
    now = performance.timeOrigin + performance.now() + clock;
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (w !== W || h !== H) {
      layers.clear();
      W = w;
      H = h;
      compact = w < 670;
      scale = Math.min(w / (compact ? 555 : 775), h / 536, 1.62);
      // Fit a complete four-card trick between the two seated silhouettes.
      canvas.parentElement.style.setProperty("--trick-size", Math.min(13, h / 54, w / 36) + "px");
      canvas.width = w;
      canvas.height = h;
      c.imageSmoothingEnabled = false;
      c.lineJoin = "round";
      c.lineCap = "round";
      players.forEach((p) => {
        // Set the gap from each shoulder to the rail in character units.
        const inset = w / 2 - radius() - 32 * scale;
        p.x = [w/2, inset, w/2, w-inset][p.slot];
        p.y = [Math.min(h - 62*scale, h*nearEdge + 63*scale),
               h*.534, h*farEdge + 17*scale, h*.534][p.slot];
      });
    }
    c.clearRect(0, 0, W, H);
    players.forEach(pose);
    layer("chairs", () => players.filter(p => p.slot !== 0).forEach(chair));
    players.forEach((p) => body(p, true));
    // Hide the lap behind the rail but keep chests above it.
    layer("felt", table);
    // Only sleeves, hands and cards reach over the rail.
    chair(players[state.me]);
    players.forEach((p) => body(p));
    south(players[state.me]);
    backrest(players[state.me]);
    movingCards();
    raf = requestAnimationFrame(draw);
  }
  function mount(g, offset) {
    cancelAnimationFrame(raf);
    const previous = canvas;
    canvas = document.querySelector(".actionStage");
    if (!canvas) return;
    state = g;
    clock = offset;
    if (previous !== canvas) W = H = 0;
    const lastPlayers = players;
    c = canvas.getContext("2d");
    players = g.seats.map((s, i) => ({
      x: lastPlayers?.[i]?.x,
      y: lastPlayers?.[i]?.y,
      i,
      key: s.avatar,
      slot: (i - g.me + 4) % 4,
      dir: (i - g.me + 4) % 4 === 3 ? -1 : 1,
    }));
    draw();
  }
  return {
    mount,
    windup,
    slideTime,
    releaseWidth: () => 19.14 * scale,
    point(i, release = false) {
      const p = players[i],
        r = canvas.getBoundingClientRect();
      const [x, y] = world(p, release ? releasePoint(p) : stack(p));
      return [r.left + x, r.top + y];
    },
  };
})();
