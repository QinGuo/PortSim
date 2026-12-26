import { walkPose, type Walk } from "./walks.ts";
import { clockLabel } from "./daylight";
export function followControls(
  parent: HTMLElement,
  refresh: () => void,
  onPhaseChange?: (walk: Walk, phase: number) => void,
) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const ui = document.createElement("div");
  ui.className = "walk-ui";
  ui.innerHTML = `<div class="walk-head"><div><small></small><strong></strong></div><button data-cmd="returnFamily">返回手记</button></div>
 <div class="walk-console"><div class="row"><b></b><span></span></div><input type="range" aria-label="人物行程" min="0" max="1000" value="0"><div class="wards"><button>家门口</button><button>途中</button><button>到达</button><button>返程</button><button>暂停</button></div></div>`;
  parent.append(ui);
  const range = ui.querySelector("input")!;
  const buttons = ui.querySelectorAll(
    ".wards button",
  ) as NodeListOf<HTMLButtonElement>;
  const label = ui.querySelector("b")!,
    location = ui.querySelector("span")!;
  const backBtn = ui.querySelector<HTMLButtonElement>('[data-cmd="returnFamily"]')!;
  let walk: Walk | undefined,
    phase = 0,
    playing = false;
  function pause() {
    playing = false;
    buttons[4].textContent = phase >= 1 ? "重播" : "播放";
  }
  function jump(p: number) {
    phase = p;
    pause();
    refresh();
  }
  range.oninput = () => jump(range.valueAsNumber / 1000);
  buttons.forEach(
    (b, i) =>
      (b.onclick = () => {
        if (i < 4) return jump([0, 0.23, 0.5, 0.77][i]);
        if (playing) pause();
        else {
          if (phase >= 1) phase = 0;
          playing = true;
          buttons[4].textContent = "暂停";
        }
        refresh();
      }),
  );
  reduced.addEventListener("change", () => {
    if (reduced.matches) pause();
    buttons[4].disabled = reduced.matches;
  });
  return (next: Walk | undefined, dt: number) => {
    if (!next) {
      walk = undefined;
      return;
    }
    if (next !== walk) {
      walk = next;
      phase = next.initialPhase ?? 0;
      backBtn.textContent = next.returnLabel ?? "返回手记";
      playing = !reduced.matches;
      ui.querySelector("small")!.textContent =
        next.subLabel ?? "第 " + next.day + " 周　/　当前街景";
      ui.querySelector("strong")!.textContent = next.name + " · " + next.job;
      buttons[0].textContent = next.mode === "move" ? "出发" : "家门口";
      buttons[3].hidden = next.mode === "move";
      buttons[4].textContent = playing ? "暂停" : "播放";
      buttons[4].disabled = reduced.matches;
    }
    const moving = next.mode === "move";
    if (playing) {
      phase = Math.min(1, phase + (dt * 0.46 * 0.62) / next.length);
      if (phase >= 1 || (moving && phase >= 0.5)) {
        phase = 1;
        pause();
      }
    }
    const pose = walkPose(next, phase);
    const hour =
      phase < 0.46
        ? next.start + phase / 0.46
        : phase <= 0.54 || moving
          ? next.start +
            1 +
            ((Math.min(0.54, phase) - 0.46) / 0.08) *
              (next.end - next.start - 1)
          : next.end + (phase - 0.54) / 0.46;
    range.value = String(Math.round(phase * 1000));
    label.textContent = clockLabel(hour % 24) + "　" + pose.stage;
    location.textContent = pose.moving
      ? pose.returning
        ? next.address
        : next.destination
      : next.address;
    onPhaseChange?.(next, phase);
    return { phase, pose, hour: hour % 24 };
  };
}
