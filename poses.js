// The five supplied drawings share a 1152 x 864 frame. Prepare the masks
// once at load time. Never sample an opponent's private cards.
const Poses = (() => {
  const poses = new Map();
  function surface(w = 1152, h = 760) {
    const el = document.createElement("canvas");
    el.width = w;
    el.height = h;
    return el.getContext("2d", { willReadFrequently: true });
  }
  function clip(ctx, pts) {
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 2) ctx.lineTo(pts[i], pts[i + 1]);
    ctx.closePath();
    ctx.clip();
  }
  async function load(key) {
    const img = new Image();
    img.src = "/poses/" + key + ".webp";
    await img.decode();
    const c = surface();
    c.drawImage(img, 0, 0);
    // Flood only the connected studio backdrop. The outlined light clothes
    // and hair stay opaque. Below the rail trace the elbows, excluding wood.
    const frame = c.getImageData(0, 0, 1152, 760),
      d = frame.data;
    const queue = new Int32Array(1152 * 760);
    let head = 0,
      tail = 0;
    function visit(i) {
      const k = i * 4;
      if (!d[k + 3]) return;
      const r = d[k],
        g = d[k + 1],
        b = d[k + 2];
      if (
        Math.min(r, g, b) < 178 ||
        Math.max(r, g, b) > 240 ||
        Math.max(r, g, b) - Math.min(r, g, b) > 24
      )
        return;
      d[k + 3] = 0;
      queue[tail++] = i;
    }
    visit(0);
    while (head < tail) {
      const i = queue[head++];
      visit(i - 1);
      visit(i + 1);
      visit(i - 1152);
      visit(i + 1152);
    }
    for (let y = 530; y < 760; y++)
      for (let x = 0; x < 1152; x++) {
        const dist = Math.abs(x - 576),
          i = (y * 1152 + x) * 4;
        const grey =
          Math.max(
            Math.abs(d[i] - 213),
            Math.abs(d[i + 1] - 213),
            Math.abs(d[i + 2] - 213),
          ) < 12;
        if ((grey && dist > 145 && dist < 290) || y >= 725) d[i + 3] = 0;
      }
    c.putImageData(frame, 0, 0);
    return c.canvas;
  }
  // The front-view artwork already grins. Keep the original for a win
  // and redraw only the mouth for regular play, keeping jaw markings intact.
  function focus(img) {
    const t = img.getContext("2d");
    const [r,g,b] = t.getImageData(558,292,1,1).data;
    t.save();
    t.fillStyle = "rgb("+[r,g,b].join(",")+")";
    t.beginPath();
    t.moveTo(533,290);
    t.lineTo(619,290);
    t.lineTo(619,300);
    t.lineTo(597,321);
    t.lineTo(555,321);
    t.lineTo(533,300);
    t.fill();
    t.lineWidth = 4;
    t.strokeStyle = "#623735";
    t.beginPath();
    t.moveTo(551,309);
    t.quadraticCurveTo(576,302,601,309);
    t.stroke();
    t.restore();
  }
  function build(k, img, flick) {
    const smile = compact(img);
    focus(img);
    const base = surface();
    // Retain the face, shoulder line and card-holding hand. Fill the area
    // under the moving forearm from the opposite side of the same costume.
    base.save();
    clip(
      base,
      [
        0, 0, 1152, 0, 1152, 760, 386, 760, 381, 548, 445, 451, 320, 456, 300,
        437, 0, 437,
      ],
    );
    base.drawImage(img, 0, 0);
    base.restore();
    base.save();
    clip(base, [394, 470, 576, 470, 576, 727, 395, 727, 382, 555]);
    base.translate(1152, 0);
    base.scale(-1, 1);
    base.drawImage(img, 576, 602, 210, 123, 576, 470, 210, 257);
    base.restore();
    base.save();
    clip(
      base,
      [
        454, 419, 511, 382, 572, 367, 581, 390, 581, 508, 533, 518, 517, 526,
        481, 505,
      ],
    );
    base.drawImage(flick, 0, 0);
    base.restore();
    const hand = surface(160, 240);
    hand.translate(-220, -180);
    clip(
      hand,
      [
        240, 396, 249, 280, 283, 253, 332, 194, 345, 191, 351, 205, 308, 267,
        323, 288, 349, 267, 370, 269, 359, 308, 335, 360, 310, 383, 306, 414,
        240, 410,
      ],
    );
    hand.drawImage(flick, 0, 0);
    function compact(src) {
      const t = surface(576, 380);
      t.imageSmoothingQuality = "high";
      t.drawImage(src, 0, 0, 576, 380);
      return t.canvas;
    }
    // Separate the fan and fingers from the straight-on face. The side
    // seats use the same grip on the original inward-facing body.
    function grip(src, serving) {
      const t = surface();
      const outer = [
        455, 422, 495, 394, 550, 373, 604, 365, 655, 375, 707, 420, 692, 447,
        722, 459, 747, 506, 755, 556, 748, 595, 726, 601, 684, 560, 642, 544,
        599, 519, 576, 504,
      ];
      const inner = serving
        ? [519, 527, 489, 491]
        : [
            547, 521, 471, 565, 430, 599, 401, 591, 396, 543, 410, 505, 437,
            470, 477, 456,
          ];
      clip(t, outer.concat(inner));
      t.drawImage(src, 0, 0);
      return compact(t.canvas);
    }
    poses.set(k, {
      smile, img: compact(img),
      doubleGrip: grip(img, false),
      singleGrip: grip(base.canvas, true),
      base: compact(base.canvas),
      hand: hand.canvas,
    });
  }
  // One uninterrupted silhouette from wrist to wrist, including the
  // interlaced fingers. Keep the original drawing intact for frontal Gojo.
  let rest, clasp;
  load("wait").then((img) => {
    focus(img);
    const reduced = surface(384, 254);
    reduced.imageSmoothingQuality = "high";
    reduced.drawImage(img, 0, 0, 384, 254);
    rest = reduced.canvas;
    const t = surface(310, 210);
    t.translate(-420, -385);
    clip(
      t,
      [
        424, 519, 458, 491, 498, 451, 491, 434, 510, 411, 552, 390, 572, 393,
        597, 389, 628, 402, 659, 439, 656, 456, 687, 486, 726, 517, 723, 552,
        708, 581, 676, 552, 642, 549, 596, 515, 573, 507, 546, 519, 512, 547,
        468, 556, 442, 586, 426, 553,
      ],
    );
    t.drawImage(img, 0, 0);
    clasp = t.canvas;
  });
  function folded(c, key, width = 44) {
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "low";
    c.drawImage(clasp, -width / 2, -24, width, 32);
    c.restore();
  }
  function waitingGojo(c) {
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "low";
    c.scale(109 / 730, 109 / 730);
    c.drawImage(rest, -576, -728, 1152, 760);
    c.restore();
  }
  // Two fingers pressing a packet, with the wrist as the pivot.
  const presses = new Map();
  const reference = new Image();
  reference.onload = () => {
    for (const key of ["gojo", "sukuna", "akaza", "uzui"]) {
      const t = surface(220, 168);
      t.translate(-367, -626);
      clip(
        t,
        [
          370, 690, 385, 655, 409, 639, 478, 647, 517, 669, 536, 690, 557, 698,
          577, 715, 572, 724, 555, 725, 570, 757, 568, 769, 558, 771, 550, 781,
          538, 780, 501, 731, 495, 751, 482, 760, 470, 757, 453, 761, 433, 740,
          393, 718, 371, 714,
        ],
      );
      t.drawImage(reference, 0, 0);
      // Keep the finger shading and match the glove to the seat.
      const patch = t.getImageData(0, 0, 220, 168),
        pix = patch.data;
      for (let i = 0; i < pix.length; i += 4) {
        const r = pix[i],
          g = pix[i + 1],
          b = pix[i + 2];
        if (b > r + 13 && key !== "akaza") {
          const shade = Math.min(1, b / 123);
          const col = key === "uzui" ? [60, 49, 92] : [239, 181, 151];
          for (let j = 0; j < 3; j++) pix[i + j] = col[j] * shade;
        }
      }
      t.putImageData(patch, 0, 0);
      const small = surface(88, 68);
      small.imageSmoothingQuality = "high";
      small.drawImage(t.canvas, 0, 0, 88, 68);
      presses.set(key, small.canvas);
    }
  };
  reference.src = "/poses/press.webp";
  function press(c, key, wrist, angle) {
    if (!presses.has(key)) return;
    c.save();
    c.translate(...wrist);
    c.rotate(angle - 0.48);
    c.imageSmoothingEnabled = true;
    c.drawImage(presses.get(key), -3, -8, 26, 20);
    c.restore();
  }
  const keys = ["gojo", "sukuna", "akaza", "uzui", "flick"];
  Promise.all(keys.map(load)).then((images) =>
    images.slice(0, 4).forEach((im, i) => build(keys[i], im, images[4])),
  );
  function paint(c, k, active, x, y, width, won) {
    const p = poses.get(k);
    if (!p) return;
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "low";
    const s = width / 730;
    c.translate(x, y);
    c.scale(s, s);
    c.drawImage(active ? p.base : won ? p.smile : p.img, -576, -728, 1152, 760);
    c.restore();
  }
  function grip(c, key, active) {
    const p = poses.get(key);
    c.save();
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "low";
    c.drawImage(active ? p.singleGrip : p.doubleGrip, -576, -728, 1152, 760);
    c.restore();
  }
  function finger(c, x, y, angle) {
    c.save();
    c.translate(x, y);
    c.rotate(angle);
    c.imageSmoothingEnabled = true;
    c.drawImage(poses.get("akaza").hand, -9, -28, 22, 32);
    c.restore();
  }
  return {
    press,
    folded,
    waitingGojo,
    canRest: () => !!clasp,
    paint,
    grip,
    finger,
    ready: (k) => poses.has(k),
  };
})();
