import {blocks} from "./society";
import {
  tiles,
  home,
  port,
  power,
  shops,
  near,
  read,
  type State,
} from "./game.ts";
export function paint(
  canvas: HTMLCanvasElement,
  s: State,
  selected: number,
  kind: number,
  t: number,
  rise = 1,
) {
  const c = canvas.getContext("2d")!;
  const w = canvas.width,
    h = canvas.height;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  const scale = Math.min(w / 430, h / 385);
  c.setTransform(scale, 0, 0, scale, w / 2 - 215 * scale, h / 2 - 192 * scale);
  function path(color: string, p: number[], line = 0) {
    c.beginPath();
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
    if (line) {
      c.strokeStyle = color;
      c.lineWidth = line;
      c.stroke();
    } else {
      c.fillStyle = color;
      c.fill();
    }
  }
  function oval(x: number, y: number, r: number, b: number, color: string) {
    c.beginPath();
    c.ellipse(x, y, r, b, 0, 0, 7);
    c.fillStyle = color;
    c.fill();
  }
  const white = "#fffbe6",
    ink = "#204761",
    teal = "#248e97",
    red = "#ef6744",
    gold = "#ffbe48";
  function box(
    x: number,
    y: number,
    a: number,
    b: number,
    z: number,
    top: string,
    left: string,
    right: string,
  ) {
    const l = x - a,
      r = x + b,
      u = y - z;
    path(left, [
      l,
      u - a * 0.6,
      x - a + b,
      u + (b - a) * 0.6,
      x - a + b,
      y + (b - a) * 0.6,
      l,
      y - a * 0.6,
    ]);
    path(right, [
      x - a + b,
      u + (b - a) * 0.6,
      r,
      u - b * 0.6,
      r,
      y - b * 0.6,
      x - a + b,
      y + (b - a) * 0.6,
    ]);
    path(top, [
      x,
      u - (a + b) * 0.6,
      r,
      u - b * 0.6,
      x - a + b,
      u + (b - a) * 0.6,
      l,
      u - a * 0.6,
    ]);
  }
  function tree(x: number, y: number, size = 1) {
    oval(x - 2, y, 6 * size, 2.6 * size, "#32585640");
    path("#875935", [x, y, x, y - 9 * size], 2);
    oval(x, y - 10 * size, 5 * size, 8 * size, "#227963");
    oval(x - 1, y - 12 * size, 4.4 * size, 6 * size, "#51b96b");
    oval(x - 2, y - 15 * size, 2.7 * size, 3 * size, "#a9db73");
  }
  function building(x: number, y: number, a: number, z: number, roof: string) {
    box(x, y, a, a, z, white, "#ffe4ad", "#cb9671");
    for (let j = 5; j < z - 1; j += 6)
      for (let i = 2; i < a - 1; i += 4) {
        path(
          ink,
          [x - i, y - j - i * 0.6, x - i - 2.5, y - j - i * 0.6 - 1.5],
          3,
        );
        path(
          j % 3 ? "#457484" : gold,
          [x + i, y - j - i * 0.6, x + i + 2.5, y - j - i * 0.6 - 1.5],
          3,
        );
      }
    box(x, y - z, a + 1, a + 1, 3, roof, "#bb5943", "#923f37");
    box(x + 1, y - z - 6, 4, 4, 3, white, "#c2c9bb", "#879fad");
  }
  function crane(x: number, y: number) {
    for (const dx of [-9, 9]) {
      path(ink, [x + dx, y, x, y - 27], 5);
      path(gold, [x + dx, y - 2, x, y - 27], 3);
    }
    path(ink, [x, y - 25, x, y - 58], 5);
    path(gold, [x - 1, y - 25, x - 1, y - 58], 3);
    path(ink, [x - 15, y - 36, x, y - 58, x + 30, y - 55], 1);
    path(gold, [x - 15, y - 35, x + 31, y - 55], 5);
    path(ink, [x + 25, y - 52, x + 25, y - 30], 1);
    box(x + 25, y - 27, 4, 4, 5, white, red, "#b44938");
    box(x, y - 29, 6, 6, 8, white, teal, ink);
  }
  function ship(x: number, y: number, f: number) {
    c.save();
    c.translate(x, y);
    c.scale(f, f);
    for (let i = 0; i < 6; i++)
      oval(-30 - i * 8, 3 + Math.sin(i + t * 4) * 4, 9, 1, "#ffffff95");
    oval(0, 3, 40, 7, "#19809977");
    path(red, [-37, -4, 37, -4, 26, 7, -27, 7]);
    path(ink, [-38, -7, 39, -7, 30, 3, -31, 3]);
    path(white, [-38, -7, -28, -12, 28, -12, 39, -7]);
    for (let i = 0; i < 4; i++)
      box(
        -7 + i * 10,
        -8,
        6,
        5,
        7 + (i % 2) * 4,
        white,
        [red, teal, gold, red][i],
        ink,
      );
    box(-22, -8, 8, 8, 13, white, white, "#a8ccd0");
    path(ink, [-28, -20, -22, -17, -16, -20], 3);
    path(ink, [-24, -23, -24, -32], 2);
    path(red, [-24, -32, -15, -30, -24, -28]);
    c.restore();
  }
  let seed = 43;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 240; i++) {
    const x = rand() * 680 - 125,
      y = rand() * 590 - 100;
    oval(
      x + 4 * Math.sin(t + i),
      y,
      1 + rand() * 8,
      0.5 + rand() * 0.8,
      i % 3 ? "#ecfffb85" : "#039ba43a",
    );
  }
  for (const [x, y] of [
    [30, 87],
    [383, 302],
    [352, 46],
    [56, 302],
  ]) {
    oval(x, y, 24, 10, "#effff590");
    oval(x, y, 21, 9, "#ffdf98");
    tree(x - 8, y, 0.7);
    tree(x, y + 3);
    tree(x + 9, y, 0.5);
  }
  ship(90 + ((t * 8) % 580), 354, 0.82);
  ship(315 + ((t * 4) % 550), 95, 0.53);
  for (let i = 0; i < 3; i++) {
    let x = 63 + i * 18,
      y = 44 - (i % 2) * 11 + Math.sin(t + i) * 2;
    path(white, [x - 6, y - 2, x, y + 1, x + 5, y - 3], 2);
  }
  // Reclaimed waterfront and road network
  const rim = [190, 90, 390, 210, 240, 300, 40, 180];
  for (const [dy, color, line] of [
    [12, "#c8fff1", 13],
    [9, "#327888", 6],
    [5, "#afb6a0", 5],
    [0, "#fff2c6", 4],
    [0, "#748e91", 0],
  ] as const) {
    const p = rim.map((v, i) => (i % 2 ? v + dy : v));
    path(color, [...p, ...p.slice(0, 2)], line);
  }
  c.setLineDash([4, 5]);
  for (let i = 1; i < 4; i++)
    path(white, [190 + 50 * i, 90 + 30 * i, 40 + 50 * i, 180 + 30 * i], 1);
  for (let i = 1; i < 3; i++)
    path(white, [190 - 50 * i, 90 + 30 * i, 390 - 50 * i, 210 + 30 * i], 1);
  c.setLineDash([]);
  for (const [x, y] of [
    [113, 136],
    [208, 193],
    [314, 197],
    [166, 228],
    [282, 273],
  ]) {
    box(x, y, 5, 3, 3, white, red, ink);
  }

  const r = read(s);
  for (const { x, y, i } of tiles
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => a.y - b.y)) {
    const active = selected === i,
      link = near(selected, i) && (i === home || i === port);
    let k = s.city?.grid[i] ?? s.sites.indexOf(i);
    const empty = k < 0 && ![home, shops, port, power].includes(i);
    const green = empty || i === home;
    box(
      x,
      y + 27,
      44,
      44,
      3,
      green ? "#aed87b" : "#f1d6ae",
      "#f8e6b8",
      "#c5b794",
    );
    if (green) box(x, y + 24, 40, 40, 1, "#bfdf86", "#9fc878", "#9ab67a");
    if (empty) {
      path(
        "#effab0",
        [x - 32, y - 3, x, y - 22, x + 32, y - 3, x, y + 16, x - 32, y - 3],
        1,
      );
    }
    if (active || link) {
      const p = [
        x - 44,
        y - 3,
        x,
        y - 29,
        x + 44,
        y - 3,
        x,
        y + 23,
        x - 44,
        y - 3,
      ];
      path(active ? "#fff48395" : "#ffe98a66", p);
      path(active ? white : gold, p, 4);
    }
    if (empty) {
      tree(x - 24, y - 5, 0.63);
      tree(x - 16, y - 11, 0.45);
      for (let j = 0; j < 13; j++)
        oval(
          x + rand() * 31 - 15,
          y + rand() * 14 - 6,
          1.5,
          0.8,
          j % 3 ? "#8db960" : white,
        );
      if (active && kind < 2) {
        k = kind;
        c.globalAlpha = 0.72;
      } else {
        oval(x, y, 12, 12, "#537d6350");
        oval(x, y - 2, 11, 11, "#ffffffec");
        path(teal, [x - 5, y - 2, x + 5, y - 2], 2.5);
        path(teal, [x, y - 7, x, y + 3], 2.5);
      }
    }
    c.save();
    if (s.action >= 0 && s.sites[s.action] === i && rise < 1) {
      c.translate(x, y);
      c.scale(1, 0.2 + 0.8 * rise);
      c.translate(-x, -y);
    }
    if (i === home) {
      building(x - 11, y, 14, 32, red);
      building(x + 12, y + 6, 12, 24, gold);
      tree(x - 23, y + 6);
      tree(x - 6, y + 13, 0.75);
    }
    if (i === shops || k === 1) {
      for (let j = 0; j < 4; j++) {
        const a = x + ((j % 2) - Math.floor(j / 2)) * 18,
          b = y - 6 + ((j % 2) + Math.floor(j / 2)) * 10;
        building(
          a,
          b,
          10,
          k === 1 ? 7 : 14,
          i === shops && j >= r.stores ? "#828889" : j % 2 ? red : gold,
        );
        for (let n = 0; n < 4; n++)
          path(
            n % 2 ? white : red,
            [
              a - 10 + n * 2.5,
              b - 10 + n * 1.5,
              a - 13 + n * 2.5,
              b - 6 + n * 1.5,
            ],
            2.6,
          );
      }
      tree(x + 25, y + 3, 0.75);
    }
    if (i === power) {
      for (const dx of [-9, 7]) {
        box(x + dx, y, 10, 10, k === 3 ? 39 : 28, white, "#fff2d0", "#86aab2");
        oval(x + dx, y - (k === 3 ? 45 : 34), 7, 3, ink);
        for (let j = 0; j < 3; j++) {
          let v = (j * 7 + t * 6) % 21;
          oval(
            x + dx + v * 0.34,
            y - (k === 3 ? 49 : 38) - v,
            3 + v / 5,
            3 + v / 6,
            "#ffffff92",
          );
        }
      }
      box(x, y + 11, 14, 12, 11, "#427fa1", teal, ink);
      path(gold, [
        x,
        y - 6,
        x - 5,
        y + 2,
        x,
        y + 1,
        x - 1,
        y + 7,
        x + 5,
        y - 2,
        x,
        y - 1,
      ]);
    }
    if (i === port) {
      crane(x - 8, y + 2);
      for (let j = 0; j < 4; j++)
        box(
          x - 16 + j * 9,
          y + 11 - Math.abs(j - 2) * 4,
          8,
          6,
          7,
          white,
          [red, gold, teal, red][j],
          ink,
        );
      if (k === 2) crane(x + 12, y + 9);
    }
    if (k === 0) {
      for (const a of [-12, 3, 18]) {
        box(
          x + a,
          y + 5 - Math.abs(a) * 0.4,
          12,
          12,
          24,
          "#d3ffff",
          "#416987",
          ink,
        );
        for (let j = 0; j < 3; j++)
          path(
            s.off[0] ? "#98a4a9" : "#65fff5",
            [
              x + a - 11,
              y - j * 6 - 5 - Math.abs(a) * 0.4,
              x + a,
              y + 1 - j * 6 - Math.abs(a) * 0.4,
            ],
            2,
          );
      }
    }
    c.restore();
    c.globalAlpha = 1;
    if (k >= 0 && k < 3 && s.off[k]) {
      oval(x, y - 8, 10, 10, red);
      c.fillStyle = white;
      c.fillText("Ⅱ", x - 5, y - 5);
    }
  }
  for (const [i, label] of [
    [home, "住宅"],
    [port, "港口"],
    [power, "电站"],
    [shops, "早餐街"],
  ] as const) {
    const { x, y } = tiles[i];
    c.fillStyle = ink;
    c.beginPath();
    c.roundRect(x - 21, y + 9, 42, 17, 8);
    c.fill();
    c.font = "bold 11px sans-serif";
    c.textAlign = "center";
    c.fillStyle = "white";
    c.fillText(label, x, y + 21);
  }
  if (s.city)
    s.city.grid.forEach((k, i) => {
      if (k < 0 && !s.city!.marks[i]) return;
      const { x, y } = tiles[i];
      c.fillStyle = ink;
      c.fillRect(x - 24, y - 18, 48, 16);
      c.fillStyle = white;
      c.fillText(
        s.city!.marks[i] || (s.city!.paused[i] ? "Ⅱ" : "") + blocks[k],
        x,
        y - 6,
      );
    });
  if (s.pinHints) {
    const toneBg = {
      good: "#0d6b6e",
      warm: "#9f5516",
      dual: "#274c5b",
      cost: "#8a361d",
    } as const;
    Object.entries(s.pinHints).forEach(([idxStr, hint]) => {
      const i = Number(idxStr);
      if (!tiles[i] || !hint?.badge) return;
      const occupied = s.city ? s.city.grid[i] >= 0 : s.sites.includes(i);
      if (occupied || [home, port, power, shops].includes(i)) return;
      const { x, y } = tiles[i];
      c.font = "bold 9px sans-serif";
      const tw = Math.max(30, c.measureText(hint.badge).width + 10);
      c.fillStyle = toneBg[hint.tone];
      c.beginPath();
      c.roundRect(x - tw / 2, y - 22, tw, 15, 7);
      c.fill();
      c.textAlign = "center";
      c.fillStyle = "#fff9ec";
      c.fillText(hint.badge, x, y - 11);
    });
  }
}
