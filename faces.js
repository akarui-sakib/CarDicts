// Aligned source rows for the two supplied expressions. Prepare each tile once.
const Faces = (() => {
  const keys = ["gojo", "sukuna", "akaza", "uzui"];
  const expressions = ["serious", "happy"].map(async (file, happy) => {
    const image = new Image();
    image.src = "/sprites/" + file + ".webp";
    await image.decode();
    const c = document.createElement("canvas");
    c.width = image.width;
    c.height = image.height;
    const ctx = c.getContext("2d");
    ctx.drawImage(image, 0, 0);
    const pixels = ctx.getImageData(0, 0, c.width, c.height);
    const d = pixels.data;
    // Key only the near-black matte. Preserve the dark blindfold and outlines.
    for (let i = 0; i < d.length; i += 4)
      d[i+3] = (Math.max(d[i], d[i+1], d[i+2]) - 5) * 23;
    ctx.putImageData(pixels, 0, 0);
    const bounds = [65, 330, 598, 868, 1128];
    for (let i = 0; i < keys.length; i++) {
      const box = [happy ? 15 : 2, bounds[i] + happy * 52, 256, bounds[i+1] - bounds[i]];
      const key = "head" + keys[i] + happy;
      sprite(key, c, box, 176);
    }
  });
  function head(c, key, won, width) {
    const tile = tiles.get("head" + key + Number(won));
    if (tile) c.drawImage(tile, -width / 2, -width, width, width * 1.02);
  }
  function celebrate(canvas, key) {
    expressions[1].then(() => {
      const ctx = canvas.getContext("2d");
      ctx.translate(88,176);
      head(ctx,key,true,176);
    });
  }
  const rig = new Image(),
    backs = new Image();
  rig.src = "/sprites/rig.png";
  backs.src = "/sprites/backs.png";
  // Source rectangles for torso, shoulder, sleeve, cupped palm and follow-through.
  const cuts = [
    [
      [57, 11, 239, 299],
      [380, 35, 132, 256],
      [607, 62, 116, 229],
      [814, 83, 169, 215],
      [1058, 36, 146, 262],
    ],
    [
      [54, 316, 248, 301],
      [350, 340, 170, 274],
      [571, 358, 155, 255],
      [808, 390, 175, 223],
      [1060, 349, 146, 264],
    ],
    [
      [47, 629, 260, 298],
      [366, 648, 153, 267],
      [594, 674, 129, 243],
      [807, 704, 176, 204],
      [1058, 660, 147, 249],
    ],
    [
      [49, 942, 255, 301],
      [355, 965, 164, 275],
      [588, 987, 127, 251],
      [806, 1010, 175, 230],
      [1055, 970, 150, 268],
    ],
  ];
  // Scale atlas regions once. Repeated arm rotations only sample a small texture.
  const tiles = new Map();
  function sprite(id, img, box, size) {
    if (!tiles.has(id)) {
      const t = document.createElement("canvas");
      t.width = size;
      t.height = Math.round((size * box[3]) / box[2]);
      const ctx = t.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, ...box, 0, 0, t.width, t.height);
      tiles.set(id, t);
    }
    return tiles.get(id);
  }
  function part(c, k, index, x, y, w, h) {
    if (!rig.naturalWidth) return;
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "low";
    c.drawImage(
      sprite(
        k + index,
        rig,
        cuts[keys.indexOf(k)][index],
        index === 0 ? 144 : 64,
      ),
      x,
      y,
      w,
      h,
    );
  }
  // The collar is the fixed origin. The face overlaps it at every tilt.
  function bust(c, k, width, frame, tilt, shift = 0) {
    c.save();
    const i = keys.indexOf(k);
    c.scale(width / 100, width / 100);
    // A solid overlap beneath the jaw keeps the neck inside the collar during turns.
    c.fillStyle = ["#242039", "#352638", "#f6dbb9", "#dab39b"][i];
    c.fillRect(-12, -17, 24, 27);
    part(c, k, 0, -49, -9, 98, 117);
    c.translate([-3, -4, -2, -6][i] + shift * 0.55, [15, 14, 14, 15][i]);
    c.rotate(tilt);
    head(c, k, frame, 100);
    c.restore();
  }
  function link(c, k, index, a, b, w) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy);
    c.save();
    c.translate(...a);
    c.rotate(Math.atan2(-dx, dy));
    const start = index === 1 ? w * 0.51 : w * 0.37;
    part(
      c,
      k,
      index,
      -w / 2,
      -start,
      w,
      l + start + (index === 1 ? w * 0.31 : 3),
    );
    c.restore();
  }
  function hand(c, k, at, side, angle, flick) {
    c.save();
    c.translate(...at);
    c.rotate(angle);
    c.scale(side, 1);
    if (flick) part(c, k, 4, -7, -18, 14, 24);
    else part(c, k, 3, -7, -13, 17, 19);
    c.restore();
  }
  function back(c, k) {
    if (!backs.naturalWidth) return;
    const i = keys.indexOf(k);
    c.imageSmoothingEnabled = true;
    c.imageSmoothingQuality = "low";
    c.beginPath();
    // Keep the original hair, collar and back. The baked-in sleeves end
    // inside the animated shoulder caps, so no second elbow can appear.
    c.moveTo(-60, -118);
    c.lineTo(60, -118);
    c.lineTo(60, -60);
    c.lineTo(31, -56);
    c.lineTo(25, -43);
    c.lineTo(22, -12);
    c.lineTo(-22, -12);
    c.lineTo(-25, -43);
    c.lineTo(-31, -56);
    c.lineTo(-60, -60);
    c.closePath();
    c.clip();
    c.drawImage(
      sprite(
        "back" + k,
        backs,
        [(i % 2) * 627, Math.floor(i / 2) * 627, 627, 619],
        220,
      ),
      -60,
      -113,
      120,
      124,
    );
  }
  return { celebrate, bust, link, hand, back };
})();
