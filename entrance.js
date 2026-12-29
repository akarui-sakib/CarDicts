// All rectangles are in the supplied artwork's native coordinates.
const Entrance = (() => {
  const pictures = {};
  for (const id of ["play", "select"]) {
    const image = new Image();
    image.src = "/ink/" + id + ".webp";
    pictures[id] = image;
  }
  const sword = new Audio("/audio/slash-sword.mp3");
  sword.preload = "auto";
  const sounds = [sword, sword.cloneNode(), sword.cloneNode()];
  let channel = 0;
  document.addEventListener(
    "click",
    (e) => {
      const button = e.target.closest(
        ".inkScene button:enabled, .inkRound button:enabled, body:has(.inkRound) header button:enabled",
      );
      if (!button || muted) return;
      const sound = sounds[channel++ % sounds.length];
      sound.volume = 0.68;
      sound.currentTime = 0;
      sound.play().catch(() => {});
      button.animate(
        [
          { filter: "brightness(.72) drop-shadow(0 2px 4px #1c0000)" },
          { filter: "brightness(1.18)" },
          { filter: "none" },
        ],
        { duration: 290 },
      );
    },
    true,
  );

  function title(container, next) {
    container.innerHTML =
      '<section aria-label="Cardicts, Callbridge 23 point game" class="inkScene titleInk"><canvas aria-hidden="true" width="1000" height="563"></canvas><button type="button" id="play" aria-label="Play"></button></section>';
    const canvas = container.querySelector("canvas");
    const play = container.querySelector("#play");
    play.onclick = next;
    const image = pictures.play;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    image
      .decode()
      .then(() => {
        const ctx = canvas.getContext("2d");
        const birds = [
          [75, 126, 6],
          [98, 143, 8],
          [134, 165, 13],
          [153, 120, 8],
          [199, 130, 13],
          [217, 167, 19],
        ];
        // Restore paper from adjacent blank sky behind each original silhouette.
        for (const [x, y, w] of birds) {
          ctx.drawImage(
            image,
            x - w - 3,
            y - 65,
            w * 2 + 6,
            21,
            x - w - 3,
            y - 11,
            w * 2 + 6,
            21,
          );
        }
        const sky = document.createElement("canvas");
        sky.width = canvas.width;
        sky.height = canvas.height;
        sky.getContext("2d").drawImage(canvas, 0, 0);
        const start = performance.now();
        function fly(now) {
          if (!canvas.isConnected) return;
          const t = (now - start) / 1000;
          ctx.clearRect(0, 0, 1000, 563);
          ctx.drawImage(sky, 0, 0);
          birds.forEach(([x, y, w], i) => {
            const travel = (x + 19 * t + i * 1.2 * t) % 1140;
            const u = travel > 1070 ? travel - 1140 : travel;
            const phase = t * (4.8 + i * 0.32) + i * 2;
            const flap = Math.sin(phase);
            const height =
              y -
              123 * Math.min(1, Math.max(0, (u - 214) / 105)) +
              6 * Math.sin(t * 0.9 + i) +
              flap * 1.4;
            ctx.save();
            ctx.translate(u, height);
            ctx.rotate(0.14 * Math.sin(0.9 * t + i));
            ctx.scale(w, w);
            ctx.globalAlpha =
              Math.min(0.96, w / 16 + 0.14) *
              Math.min(1, Math.max(0, (u + 42) / 65));
            ctx.fillStyle = "#161515";
            // Separate tapered wing strokes bend from the shoulder to the tip.
            for (const sign of [-1, 1]) {
              ctx.save();
              ctx.scale(sign, 1);
              const tip = -0.24 - 0.42 * flap,
                bend = -0.23 - 0.25 * Math.sin(phase + 0.6);
              ctx.beginPath();
              ctx.moveTo(-0.05, 0.04);
              ctx.quadraticCurveTo(0.37, bend - 0.16, 1, tip);
              ctx.quadraticCurveTo(0.49, bend + 0.05, 0.09, 0.12);
              ctx.lineTo(-0.05, 0.04);
              ctx.fill();
              ctx.restore();
            }
            ctx.beginPath();
            ctx.ellipse(0.025, 0.025, 0.18, 0.082, -0.23, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          });
          requestAnimationFrame(fly);
        }
        requestAnimationFrame(fly);
      })
      .catch(() => {});
  }
  const boxes = {
    create: [756, 205, 255, 56],
    join: [1014, 205, 250, 56],
    gojo: [758, 365, 129, 136],
    sukuna: [888, 365, 123, 136],
    akaza: [1014, 365, 123, 136],
    uzui: [1141, 365, 123, 136],
    submit: [759, 501, 511, 48],
    practice: [760, 573, 505, 47],
  };
  function paint(panel) {
    const image = pictures.select;
    image.decode().then(() => {
      if (!panel.isConnected) return;
      for (const [id, [x, y, w, h]] of Object.entries(boxes)) {
        const button = panel.querySelector(
          "#" + id + ', [data-key="' + id + '"]',
        );
        if (!button) continue;
        const tile = document.createElement("canvas");
        tile.width = w;
        tile.height = h;
        tile.setAttribute("aria-hidden", "true");
        const c = tile.getContext("2d");
        c.drawImage(image, x, y, w, h, 0, 0, w, h);
        // Neutral paper version of the two initially red controls.
        if (
          id === "create" ||
          (id === "gojo" &&
            (!panel.classList.contains("waitInk") ||
              button.getAttribute("aria-pressed") !== "true"))
        ) {
          const pixels = c.getImageData(0, 0, w, h),
            d = pixels.data;
          for (let k = 0; k < d.length; k += 4) {
            if (d[k] - d[k + 1] < 22) continue;
            const v = d[k] * 0.8 + d[k + 1] * 0.2;
            d[k] = v + 6;
            d[k + 1] = v;
            d[k + 2] = v * 0.92;
          }
          c.putImageData(pixels, 0, 0);
          if (id === "gojo")
            c.drawImage(image, 972, 456, 16, 16, 97, 90, 16, 16);
        }
        button.prepend(tile);
      }
    });
  }
  function menu(roster) {
    const control = (id, label, attr = "") => {
      const [x, y, w, h] = boxes[id];
      return (
        '<button aria-label="' +
        label +
        '" ' +
        attr +
        ' style="left:' +
        x / 13.44 +
        "%;top:" +
        y / 7.56 +
        "%;width:" +
        w / 13.44 +
        "%;height:" +
        h / 7.56 +
        '%"></button>'
      );
    };
    return (
      '<section class="inkScene selectInk" aria-label="Cardicts player select, pick your fighter">' +
      control("create", "Create room", 'type="button" id="create"') +
      control("join", "Join room", 'type="button" id="join"') +
      '<form id="entry"><input id="name" aria-label="Display name" maxlength="18" autocomplete="nickname" placeholder="Player 1"><label hidden id="codeLabel"><input aria-label="Room code" id="code" maxlength="8" placeholder="Room code" autocomplete="off" spellcheck="false"></label>' +
      '<div id="picker" role="group" aria-label="Select character">' +
      roster
        .map((k) =>
          control(
            k,
            k[0].toUpperCase() + k.slice(1),
            'type="button" data-key="' + k + '"',
          ),
        )
        .join("") +
      "</div>" +
      control("submit", "Start match", 'type="submit" id="submit"') +
      "</form>" +
      control("practice", "Practice with bots", 'type="button" id="practice"') +
      "</section>"
    );
  }
  return { title, menu, paint };
})();
