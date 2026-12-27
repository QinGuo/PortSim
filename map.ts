import { blocks } from "./society";
import { DISTRICT_THEMES } from "./architecture";
import {
  tiles,
  home,
  port,
  power,
  shops,
  near,
  breakfastStreet,
  type State,
} from "./game.ts";
export function paint(
  canvas: HTMLCanvasElement,
  s: State,
  selected: number,
  kind: number,
  t: number,
  rise = 1,
  replaying = false,
) {
  const c = canvas.getContext("2d")!;
  const w = canvas.width,
    h = canvas.height;
  c.setTransform(1, 0, 0, 1, 0, 0);
  c.clearRect(0, 0, w, h);
  // Only the read-only fifth and sixth snapshots use a close shot. The live
  // map keeps its original transform and canvas hit areas.
  const closeup = replaying && !s.city && (s.day === 5 || s.day === 6);
  const scale = closeup ? Math.min(w / 126, h / 108) : Math.min(w / 430, h / 385);
  const cx = closeup ? tiles[shops].x : 215;
  const cy = closeup ? tiles[shops].y - 8 : 192;
  c.setTransform(scale, 0, 0, scale, w / 2 - cx * scale, h / 2 - cy * scale);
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
  const area = s.city ? s.city.area : -1;
  const theme = area >= 0 && area < DISTRICT_THEMES.length ? DISTRICT_THEMES[area] : null;
  const hex = (n: number) => "#" + n.toString(16).padStart(6, "0");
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
  const street = breakfastStreet(s);
  function breakfastBlock(x: number, y: number) {
    // Match the 3D block: two back counters, then Ah Tang and the wonton shop.
    // The red roof stays put when the shutter drops, even on the small map.
    const roofs = ["#426781", "#e8a43b", "#e74633", "#218984"];
    for (let j = 0; j < 4; j++) {
      const a = x + 2 + ((j % 2) - Math.floor(j / 2)) * 20;
      const b = y - 11 + ((j % 2) + Math.floor(j / 2)) * 12;
      const open = street.open[j];
      const roof = roofs[j];
      box(a, b, 10, 10, 12, white, "#ffdc9d", "#b4794e");
      for (const side of [-1, 1]) {
        c.save();
        c.transform(side, -0.6, 0, 1, a, b);
        c.fillStyle = ink;
        c.fillRect(0.6, -11, 8.9, 11);
        if (open) {
          c.fillStyle = side > 0 ? "#f9a334" : "#ffcf53";
          c.fillRect(1.5, -9, 7, 5.5);
          c.fillStyle = "#fff2a4";
          c.fillRect(2, -8.5, 2.2, 4.5);
          c.fillStyle = white;
          c.fillRect(0.5, -3.5, 9.5, 1.4);
          for (let stripe = 0; stripe < 5; stripe++) {
            c.fillStyle = stripe % 2 ? white : roof;
            c.fillRect(stripe * 2, -11, 2.1, 3.4);
          }
        } else {
          c.fillStyle = "#547184";
          c.fillRect(1.4, -10.5, 7.4, 9.5);
          for (let slat = 0; slat < 4; slat++) {
            c.fillStyle = "#98a9af";
            c.fillRect(1.4, -9.8 + 2.4 * slat, 7.4, 0.9);
          }
          if (side < 0) {
            c.fillStyle = "#ffe5bd";
            c.fillRect(2.7, -7.2, 5.2, 3.7);
            path("#a33831", [3.6, -6.5, 7, -4.4], 1);
          }
        }
        c.restore();
      }
      box(a, b - 12, 10.6, 10.6, 2.2, roof, "#713c39", ink);
      path("#ffffff69", [a - 9, b - 20.6, a, b - 26, a + 8, b - 21.2], 1);
      box(a + 2, b - 19, 2.1, 2.1, 2.8, ink, white, "#aebbc1");
      if (open) {
        for (let puff = 0; puff < 2; puff++) {
          const v = (t * 0.53 + j * 0.17 + puff * 0.5) % 1;
          const drift = 3.4 * v + Math.sin(v * 6 + j);
          c.save();
          c.globalAlpha *= 0.9 * (1 - v * v);
          oval(a + 2 + drift, b - 24 - v * 10, 1.75 + v * 2, 2 + v, white);
          c.restore();
        }
      }
    }
    if (!street.tangOpen || street.crowd === "quiet") return;
    const workers = street.crowd === "workers";
    const basket = street.crowd === "market";
    const group = street.crowd === "group";
    for (let n = 0; n < (workers ? 3 : 2); n++) {
      const a = x - 30 + n * 6.6, b = y + 6.5 + n * 4;
      const bob = 0.4 * Math.sin(t * 2.4 + n * 1.8);
      oval(a, b, 3.9, 1.6, "#523c3452");
      oval(a, b - 3.3 + bob, 2.4, 3.4, workers ? ink : group ? teal : "#b34943");
      oval(a, b - 6.8 + bob, 2.2, 2.2, "#ffc896");
      oval(a, b - 8.1 + bob, basket ? 3.6 : 2.7, 1.7, workers ? gold : basket ? "#ffe294" : ink);
      if (workers) path(gold, [a - 2, b - 3 + bob, a + 2, b - 3 + bob], 1);
      else if (basket) {
        oval(a - 2.6, b - 3.7 + bob, 2.1, 1.7, "#34855c");
        oval(a - 2.6, b - 2.4 + bob, 2.6, 1.5, "#f9b046");
      } else {
        c.fillStyle = group ? "#6ff3d8" : white;
        c.fillRect(a - 4.3, b - 4 + bob, 3.4, 3.5);
      }
    }
  }
  function crane(x: number, y: number) {
    const mast = theme ? hex(theme.craneMain) : gold;
    const boom = theme ? hex(theme.craneBoom) : gold;
    const trim = theme ? hex(theme.craneTrim) : ink;
    for (const dx of [-9, 9]) {
      path(trim, [x + dx, y, x, y - 27], 5);
      path(mast, [x + dx, y - 2, x, y - 27], 3);
    }
    path(trim, [x, y - 25, x, y - 58], 5);
    path(mast, [x - 1, y - 25, x - 1, y - 58], 3);
    path(trim, [x - 15, y - 36, x, y - 58, x + 30, y - 55], 1);
    path(boom, [x - 15, y - 35, x + 31, y - 55], 5);
    path(trim, [x + 25, y - 52, x + 25, y - 30], 1);
    box(x + 25, y - 27, 4, 4, 5, white, red, "#b44938");
    box(x, y - 29, 6, 6, 8, white, theme ? mast : teal, trim);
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
  const rippleColors: readonly [string, string][] = [
    ["#e0ecf580", "#3a698838"],
    ["#d9f7ee88", "#1d918038"],
    ["#e5fff790", "#1fa3ad38"],
    ["#d6eeff85", "#245d8c40"],
  ];
  const [rippleLight, rippleDeep] =
    area >= 0 && area < rippleColors.length
      ? rippleColors[area]
      : ["#ecfffb85", "#039ba43a"];
  for (let i = 0; i < 240; i++) {
    const x = rand() * 680 - 125,
      y = rand() * 590 - 100;
    oval(
      x + 4 * Math.sin(t + i),
      y,
      1 + rand() * 8,
      0.5 + rand() * 0.8,
      i % 3 ? rippleLight : rippleDeep,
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
  if (area === 0) {
    // 旧港：西侧山脊与红砖信号望塔
    path("#72887b", [-6, 134, 24, 62, 54, 96, 78, 72, 114, 114, -6, 134]);
    path("#8ea386", [24, 62, 54, 96, 40, 118, 8, 120]);
    box(30, 82, 6, 6, 26, "#f3ebdd", "#b7583d", "#843d2a");
    box(30, 56, 7, 7, 6, "#3c9189", "#2c6d67", "#1e4b47");
    oval(30, 51, 3.5, 3.5, "#ffd078");
  } else if (area === 1) {
    // 学园湾：入海清河与木拱桥
    path("#3ba6a099", [60, -10, 46, 56, 86, 110, 118, 146], 18);
    path("#8be0d899", [60, -10, 46, 56, 86, 110, 118, 146], 8);
    path("#a66e46", [52, 74, 84, 58], 7);
    path("#e8c89e", [52, 73, 84, 57], 3);
  } else if (area === 2) {
    // 南岸：东侧金色沙滩与遮阳伞
    oval(388, 296, 48, 22, "#e8fff899");
    oval(388, 295, 42, 18, "#f7e2a8");
    for (const [ux, uy, col] of [
      [372, 290, "#e88767"],
      [402, 292, "#71b7af"],
    ] as const) {
      path("#8d6342", [ux, uy, ux, uy - 10], 1.5);
      oval(ux, uy - 10, 9, 4, col);
    }
  } else if (area === 3) {
    // 东堤：东北红钢斜拉桥与海上风车
    path("#d75638", [318, 66, 376, 102], 4);
    path("#f3ebdd", [336, 76, 336, 44], 3.5);
    path("#f3ebdd", [358, 89, 358, 56], 3.5);
    path("#dff7f7cc", [320, 68, 336, 46, 352, 85], 1.2);
    path("#dff7f7cc", [342, 80, 358, 58, 375, 100], 1.2);
    for (const [wx, wy] of [
      [386, 134],
      [408, 152],
    ]) {
      path("#e9f2f5", [wx, wy, wx, wy - 28], 2.2);
      for (let b = 0; b < 3; b++) {
        const a = t * 1.4 + (b * Math.PI * 2) / 3;
        path("#ffffff", [wx, wy - 28, wx + Math.cos(a) * 11, wy - 28 + Math.sin(a) * 11], 1.6);
      }
    }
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
  if (area >= 0) {
    // Subtle crescent-bay minimap badge indicating the 4 non-collinear wards around the inner sea.
    c.save();
    c.fillStyle = "#19384acc";
    c.beginPath();
    c.roundRect(12, 12, 76, 56, 10);
    c.fill();
    path("#72d4c866", [26, 36, 44, 21, 60, 26, 74, 38], 2);
    path("#72d4c866", [26, 36, 42, 54], 2);
    const pts: [number, number][] = [
      [26, 36],
      [44, 21],
      [42, 54],
      [74, 38],
    ];
    pts.forEach(([px, py], wi) => {
      oval(px, py, wi === area ? 4.8 : 3.2, wi === area ? 4.8 : 3.2, wi === area ? "#ffbe48" : "#dceef2");
    });
    c.restore();
  }
  const rimLayers = theme
    ? ([
        [12, area === 2 ? "#e8fff8" : "#c8fff1", 13],
        [9, hex(theme.seawall), 6],
        [5, hex(theme.boardwalk), 5],
        [0, hex(theme.coping), 4],
        [0, hex(theme.road), 0],
      ] as const)
    : ([
        [12, "#c8fff1", 13],
        [9, "#327888", 6],
        [5, "#afb6a0", 5],
        [0, "#fff2c6", 4],
        [0, "#748e91", 0],
      ] as const);
  for (const [dy, color, line] of rimLayers) {
    const p = rim.map((v, i) => (i % 2 ? v + dy : v));
    path(color, [...p, ...p.slice(0, 2)], line);
  }
  c.setLineDash([4, 5]);
  const laneCol = theme ? hex(theme.laneAccent || theme.mark) : white;
  for (let i = 1; i < 4; i++)
    path(laneCol, [190 + 50 * i, 90 + 30 * i, 40 + 50 * i, 180 + 30 * i], 1);
  for (let i = 1; i < 3; i++)
    path(laneCol, [190 - 50 * i, 90 + 30 * i, 390 - 50 * i, 210 + 30 * i], 1);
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

  for (const { x, y, i } of tiles
    .map((p, i) => ({ ...p, i }))
    .sort((a, b) => a.y - b.y)) {
    const active = !replaying && selected === i,
      link = !replaying && near(selected, i) && (i === home || i === port);
    let k = s.city?.grid[i] ?? s.sites.indexOf(i);
    const empty = k < 0 && ![home, shops, port, power].includes(i);
    const green = empty || i === home;
    box(
      x,
      y + 27,
      44,
      44,
      3,
      green ? (theme ? hex(theme.turf) : "#aed87b") : theme ? hex(theme.lotPad) : "#f1d6ae",
      theme ? hex(theme.lotRim) : "#f8e6b8",
      theme ? hex(theme.seawall) : "#c5b794",
    );
    if (green)
      box(
        x,
        y + 24,
        40,
        40,
        1,
        theme ? hex(theme.turf) : "#bfdf86",
        theme ? hex(theme.coping) : "#9fc878",
        "#9ab67a",
      );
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
      } else if (!replaying) {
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
      // Extra trading licences are promenade stalls, never a fifth shop door.
      for (let j = 0; j < Math.min(3, street.stores - 4); j++) {
        const a = x - 27 + j * 8, b = y + 7 + j * 4.8;
        box(a, b, 4, 4, 5, white, "#b36d44", ink);
        for (const dx of [-3, 3]) path(ink, [a + dx, b - 6, a + dx, b - 11], 1);
        box(a, b - 9, 4.7, 4.7, 1.7, [red, gold, teal][j], white, ink);
      }
    }
    if (i === shops) {
      breakfastBlock(x, y);
    } else if (k === 1) {
      for (let j = 0; j < 4; j++) {
        const a = x + ((j % 2) - Math.floor(j / 2)) * 18,
          b = y - 6 + ((j % 2) + Math.floor(j / 2)) * 10;
        building(a, b, 10, 7, j % 2 ? red : gold);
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
      if (area === 0) {
        // 旧港：红砖双烟囱热电厂
        box(x, y + 6, 18, 14, 14, "#cbbba4", "#b7583d", "#843d2a");
        for (const dx of [-10, 6]) {
          box(x + dx, y - 2, 7, 7, k === 3 ? 38 : 29, "#efe0c4", "#b7583d", "#743425");
          oval(x + dx, y - (k === 3 ? 44 : 35), 5.5, 2.5, "#344e60");
          for (let j = 0; j < 3; j++) {
            const v = (j * 7 + t * 5) % 18;
            oval(x + dx + v * 0.35, y - (k === 3 ? 47 : 38) - v, 3 + v / 5, 2.5 + v / 6, "#e8dfd299");
          }
        }
      } else if (area === 1) {
        // 学园湾：铜顶微电网与光伏板
        box(x - 6, y + 4, 13, 12, 16, "#f0f2ea", "#d8dfd4", "#8fa49e");
        oval(x - 6, y - 14, 12, 8, "#3c9189");
        oval(x - 6, y - 17, 6, 3.5, "#71b7af");
        for (const py of [-4, 6]) {
          path("#416e7e", [x + 4, y + py, x + 22, y + py + 7, x + 18, y + py + 14, x, y + py + 7]);
          path("#74ceca", [x + 5, y + py + 1, x + 20, y + py + 7], 1.2);
        }
      } else if (area === 2) {
        // 南岸：双白红风光储电塔
        box(x, y + 10, 15, 11, 9, "#fbf2e1", "#e88767", "#b56044");
        for (const dx of [-10, 10]) {
          path("#e2eaee", [x + dx, y + 2, x + dx, y - 34], 3.5);
          oval(x + dx, y - 34, 3.5, 3.5, "#e88767");
          for (let b = 0; b < 3; b++) {
            const a = t * 1.5 + dx + (b * Math.PI * 2) / 3;
            path(white, [x + dx, y - 34, x + dx + Math.cos(a) * 14, y - 34 + Math.sin(a) * 14], 2.2);
          }
        }
      } else {
        // area === -1 default & area === 3 东堤双冷却塔
        const towerTop = area === 3 ? "#dff7f7" : white;
        const towerLeft = area === 3 ? "#cbd6dc" : "#fff2d0";
        const towerRight = area === 3 ? "#4c5b68" : "#86aab2";
        for (const dx of [-9, 7]) {
          box(x + dx, y, 10, 10, k === 3 ? 39 : 28, towerTop, towerLeft, towerRight);
          oval(x + dx, y - (k === 3 ? 45 : 34), 7, 3, ink);
          for (let j = 0; j < 3; j++) {
            const v = (j * 7 + t * 6) % 21;
            oval(
              x + dx + v * 0.34,
              y - (k === 3 ? 49 : 38) - v,
              3 + v / 5,
              3 + v / 6,
              "#ffffff92",
            );
          }
        }
        box(x, y + 11, 14, 12, 11, area === 3 ? "#344e60" : "#427fa1", area === 3 ? "#74ceca" : teal, ink);
      }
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
      const boxPalette = theme
        ? theme.containers.map(hex)
        : [red, gold, teal, red];
      for (let j = 0; j < 4; j++)
        box(
          x - 16 + j * 9,
          y + 11 - Math.abs(j - 2) * 4,
          8,
          6,
          7,
          white,
          boxPalette[j],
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
  if (closeup) {
    const { x, y } = tiles[shops];
    c.fillStyle = ink;
    c.beginPath();
    c.roundRect(x - 38, y - 41, 40, 11, 5);
    c.fill();
    path(ink, [x - 21, y - 31, x - 18, y - 27, x - 15, y - 31]);
    c.font = "bold 6px sans-serif";
    c.textAlign = "center";
    c.fillStyle = white;
    c.fillText(street.tangOpen ? "阿棠 · 开门" : "阿棠 · 落闸", x - 18, y - 33.4);
    return;
  }
  for (const [i, label] of [
    [home, "住宅"],
    [port, "港口"],
    [power, "电站"],
    [shops, "早餐街"],
  ] as const) {
    const offset = i === shops || (i === home && street.stores > 4);
    const x = tiles[i].x + (offset ? 10 : 0);
    const y = tiles[i].y + (offset ? 5 : 0);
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
