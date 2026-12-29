export interface MayorPosterPayload {
  headline: string;
  sub: string;
  day: number;
  cargo: number;
  stores: number;
  mood: number;
  rightLabel: string;
  rightValue: string;
  axes: [number, number, number, number];
  echo: string;
  pbCode: string;
}

export function renderMayorPoster(
  scene: HTMLCanvasElement,
  p: MayorPosterPayload,
): string {
  const card = document.createElement("canvas");
  card.width = 1080;
  card.height = 1440;
  const ctx = card.getContext("2d")!;
  ctx.fillStyle = "#0e2d39";
  ctx.fillRect(0, 0, 1080, 1440);

  const scale = Math.max(
    1080 / Math.max(1, scene.width),
    960 / Math.max(1, scene.height),
  );
  const w = scene.width * scale;
  const h = scene.height * scale;
  ctx.drawImage(scene, (1080 - w) / 2, (960 - h) / 2, w, h);

  const topShade = ctx.createLinearGradient(0, 0, 0, 320);
  topShade.addColorStop(0, "#082936f2");
  topShade.addColorStop(1, "#08293600");
  ctx.fillStyle = topShade;
  ctx.fillRect(0, 0, 1080, 320);

  ctx.fillStyle = "#ffe5ae";
  ctx.font = 'bold 28px "Noto Sans CJK SC", sans-serif';
  ctx.fillText("潮汐：临湾港  ·  市长治港答卷", 62, 74);
  ctx.fillStyle = "#ffffff";
  ctx.font = '900 64px "Noto Serif CJK SC", "Noto Sans CJK SC", serif';
  ctx.fillText(p.headline, 62, 152);
  ctx.fillStyle = "#d9eef0";
  ctx.font = 'bold 28px "Noto Sans CJK SC", sans-serif';
  ctx.fillText(p.sub, 62, 200);

  // Lower ivory dossier card
  ctx.fillStyle = "#f7f0e1";
  ctx.fillRect(0, 960, 1080, 480);
  ctx.fillStyle = "#17453c";
  ctx.fillRect(0, 960, 1080, 8);

  const kpis: [string, string][] = [
    ["累计装运", `${p.cargo} 箱`],
    ["老街留灯", `${p.stores} 家店`],
    ["市民民意", `${p.mood}%`],
    [p.rightLabel, p.rightValue],
  ];
  kpis.forEach(([lbl, val], i) => {
    const x = 62 + i * 246;
    ctx.fillStyle = "#fffaf0";
    ctx.strokeStyle = "#d8c9ab";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x, 998, 224, 114, 14);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#5c6d6c";
    ctx.font = 'bold 22px "Noto Sans CJK SC", sans-serif';
    ctx.fillText(lbl, x + 22, 1038);
    ctx.fillStyle = "#143c44";
    ctx.font = '900 40px "Noto Sans CJK SC", sans-serif';
    ctx.fillText(val, x + 22, 1088);
  });

  // 4-axis Social Compass diamond radar
  const cx = 216;
  const cy = 1272;
  const rad = 88;
  ctx.strokeStyle = "#cbbba0";
  ctx.lineWidth = 2;
  for (const frac of [0.5, 1]) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - rad * frac);
    ctx.lineTo(cx + rad * frac, cy);
    ctx.lineTo(cx, cy + rad * frac);
    ctx.lineTo(cx - rad * frac, cy);
    ctx.closePath();
    ctx.stroke();
  }
  ctx.fillStyle = "rgba(23, 105, 98, 0.28)";
  ctx.strokeStyle = "#176962";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(cx, cy - rad * Math.max(0.18, p.axes[0]));
  ctx.lineTo(cx + rad * Math.max(0.18, p.axes[1]), cy);
  ctx.lineTo(cx, cy + rad * Math.max(0.18, p.axes[2]));
  ctx.lineTo(cx - rad * Math.max(0.18, p.axes[3]), cy);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#365055";
  ctx.font = 'bold 20px "Noto Sans CJK SC", sans-serif';
  ctx.textAlign = "center";
  ctx.fillText("共享", cx, cy - rad - 12);
  ctx.fillText("自主", cx, cy + rad + 24);
  ctx.textAlign = "left";
  ctx.fillText("效率", cx + rad + 10, cy + 7);
  ctx.textAlign = "right";
  ctx.fillText("科研", cx - rad - 10, cy + 7);
  ctx.textAlign = "left";

  // Ah Tang Counter Echo & read-only share code
  ctx.fillStyle = "#264749";
  ctx.font = 'bold 26px "Noto Serif CJK SC", "Noto Sans CJK SC", serif';
  ctx.fillText("阿棠早点 · 取餐单回响", 392, 1188);
  ctx.fillStyle = "#52463a";
  ctx.font = '24px "Noto Sans CJK SC", sans-serif';
  ctx.fillText(p.echo.slice(0, 22), 392, 1236);
  ctx.fillText(p.echo.slice(22), 392, 1274);

  ctx.fillStyle = "#6c7a78";
  ctx.font = "20px monospace";
  ctx.fillText(
    `PB1 · ${p.pbCode.slice(0, 26)}… (${p.pbCode.length}B)`,
    392,
    1344,
  );
  ctx.fillStyle = "#944329";
  ctx.font = 'bold 20px "Noto Sans CJK SC", sans-serif';
  ctx.fillText("只读海湾快照，不含家庭账本，不覆写好友存档", 392, 1380);

  return card.toDataURL("image/png");
}
