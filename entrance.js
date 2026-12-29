// All rectangles are in the supplied artwork's native coordinates.
const Entrance = (() => {
  const pictures = {};
  for (const id of ["select"]) {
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
        "dialog button:enabled, #screenToggle, .inkScene button:enabled, .inkRound button:enabled, body:has(.inkRound) header button:enabled",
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

  const full = document.createElement("button");
  if (document.fullscreenEnabled) {
    full.id = "screenToggle";
    full.innerHTML =
      '<svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4" fill="none"><path/></svg>';
    function sync() {
      const open = !!document.fullscreenElement;
      full.title = open ? "Exit fullscreen" : "Enter fullscreen";
      full.setAttribute("aria-label", full.title);
      full
        .querySelector("path")
        .setAttribute(
          "d",
          open
            ? "M9 2v7H2m13-7v7h7M9 22v-7H2m13 7v-7h7"
            : "M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6",
        );
    }
    full.onclick = async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        full.hidden = true;
      }
    };
    sync();
    document.addEventListener("fullscreenchange", sync);
    document.body.append(full);
  }
  function title(container, next) {
    const spread = (codes) =>
      codes
        .split(" ")
        .map(
          (code, i, list) =>
            '<div style="--n:' +
            (i - (list.length - 1) / 2) +
            ";--delay:" +
            i * 65 +
            'ms">' +
            card(code)
              .replace("<button", "<span")
              .replace("</button>", "</span>") +
            "</div>",
        )
        .join("");
    const flock = Array.from(
      { length: 7 },
      (_, i) =>
        `<svg viewBox="0 0 60 25" style="--y:${[22, 19, 24, 16, 18, 25, 21][i]}%;--speed:${32 + (i % 3) * 3}s;--start:-${(i + 3) * 0.9 + (i > 4 ? 18 : 0)}s;--size:${1.2 + (i % 4) * 0.6}vw;--beat:${480 + i * 50}ms"><path d="M30 20Q12 4 0 7Q14 10 29 24L32 23Q45 9 60 6Q45 3 30 20"/></svg>`,
    ).join("");
    container.innerHTML = `<section class="inkScene titleInk" aria-label="Cardicts, Callbridge 23 point game">
      <div class="flock" aria-hidden="true">${flock}</div>
      <div class="showDeck">
      <img class="brushLogo" alt="CarDicts — Callbridge 23 point game" src="/ink/wordmark.svg">
      <div class="royals" aria-hidden="true">${spread("SK SA SQ")}</div>
      <button type="button" id="play"><span>Play</span></button>
      </div>
      <div class="showDeck bottomFan" aria-hidden="true">${spread("S7 HT DJ CK HA CQ DK H3 DA")}</div>
    </section>`;
    container.querySelector("#play").onclick = next;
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
