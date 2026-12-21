import { read, success, type State } from "./game.ts";

export function invitation(hash: string) {
  const match = /^#port=(\d{2,3})-(\d)$/.exec(hash);
  if (
    !match ||
    +match[1] < 60 ||
    +match[1] > 120 ||
    +match[2] < 2 ||
    +match[2] > 7
  )
    return "";
  return `好友战报 · ${+match[1]} 箱 / ${+match[2]} 家店`;
}

// Capture synchronously after painting, before the browser clears the WebGL buffer.
export function report(scene: HTMLCanvasElement, s: State, target: number) {
  const r = read(s);
  const card = document.createElement("canvas");
  card.width = 1080;
  card.height = 1440;
  const ctx = card.getContext("2d")!;
  const scale = Math.max(1080 / scene.width, 980 / scene.height);
  const w = scene.width * scale,
    h = scene.height * scale;
  ctx.drawImage(scene, (1080 - w) / 2, (980 - h) / 2, w, h);
  const shade = ctx.createLinearGradient(0, 0, 0, 415);
  shade.addColorStop(0, "#082f40f5");
  shade.addColorStop(1, "#092e3a00");
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, 1080, 415);
  function line(
    t: string,
    x: number,
    y: number,
    size: number,
    color = "#103e4d",
  ) {
    ctx.font = `bold ${size}px "PingFang SC",sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(t, x, y, 970);
  }
  line("潮汐  /  临湾港的六周", 56, 88, 42, "#ffd384");
  line(r.lost ? "码头交给了 AI" : "我留下了夜班", 52, 211, 99, "#fffaf0");
  ctx.fillStyle = "#fff9eb";
  ctx.fillRect(0, 974, 1080, 466);
  line(success(s, target) ? "委托达成" : "委托未达成", 56, 1060, 46, "#11736c");
  line(`${s.total} 箱货   ·   ${r.stores} 家早餐铺`, 50, 1194, 85);
  ctx.fillStyle = "#dfcca5";
  ctx.fillRect(56, 1250, 968, 3);
  line(`六周运满 ${target} 箱，留住至少三家店。`, 56, 1322, 42);
  line("换你来管这座港口，会撤掉夜班吗？", 56, 1391, 45, "#a94b23");
  return card.toDataURL();
}
