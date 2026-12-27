import * as T from "three";
import type { HarborBubble } from "./bubbles.ts";
import type { State } from "./game.ts";
import { areas } from "./society.ts";

export interface HarborBubbleRig {
  layer: HTMLDivElement;
  getHoverBubble(): HarborBubble | undefined;
  setState(bubbles: HarborBubble[], state: State | undefined): void;
  layout(
    width: number,
    height: number,
    camera: T.Camera,
    lots: { btn: HTMLButtonElement; point: T.Vector3 }[],
    toolbar: HTMLElement | null,
    state: State | undefined,
  ): void;
  dispose(): void;
}

export function createHarborBubbleRig(
  parent: HTMLElement,
  lots: { btn: HTMLButtonElement; point: T.Vector3 }[],
  onHoverChange: () => void,
): HarborBubbleRig {
  let hoverBubbleIdx = -1;
  let currentBubbles: HarborBubble[] = [];
  let currentBubbleTier = "";
  let lastState: State | undefined;
  let lastW = 0;
  let lastH = 0;

  const bubbleLayer = document.createElement("div");
  bubbleLayer.className = "bubble-layer";
  bubbleLayer.hidden = true;
  const svgNs = "http://www.w3.org/2000/svg";
  const bubbleSvg = document.createElementNS(svgNs, "svg");
  bubbleSvg.setAttribute("class", "bubble-tethers");
  bubbleSvg.setAttribute("aria-hidden", "true");
  const bubbleLines = [0, 1].map(() => {
    const lineEl = document.createElementNS(svgNs, "path");
    lineEl.setAttribute("class", "bubble-line");
    lineEl.setAttribute("fill", "none");
    bubbleSvg.append(lineEl);
    return lineEl;
  });
  const bubbleDots = [0, 1].map(() => {
    const dotEl = document.createElementNS(svgNs, "circle");
    dotEl.setAttribute("class", "bubble-dot");
    dotEl.setAttribute("r", "3.2");
    bubbleSvg.append(dotEl);
    return dotEl;
  });
  bubbleLayer.append(bubbleSvg);
  const bubbleBtns = [0, 1].map((idx) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "map-bubble";
    b.dataset.cmd = "bubble" + idx;
    b.hidden = true;
    bubbleLayer.append(b);
    return b;
  });
  parent.insertBefore(bubbleLayer, document.querySelector("#goal"));

  const getBubbleTier = () =>
    lastW <= 360 || lastH <= 250
      ? "tiny"
      : lastW <= 520 || lastH <= 440
        ? "mid"
        : "wide";

  function clearBubbleTargetRings() {
    for (const lot of lots) lot.btn.classList.remove("bubble-target");
  }

  function syncBubbleDom() {
    const tier = getBubbleTier();
    currentBubbleTier = tier;
    bubbleLayer.className = `bubble-layer bubble-tier-${tier}`;
    const cityArea = lastState?.city?.area ?? -1;
    const show =
      currentBubbles.length > 0 &&
      !!lastState?.city &&
      lastState.city.layer === 0 &&
      !lastState.city.follow;
    bubbleLayer.hidden = !show;
    bubbleBtns.forEach((btn, idx) => {
      const b = show ? currentBubbles[idx] : undefined;
      if (!b) {
        btn.hidden = true;
        bubbleLines[idx].setAttribute("d", "");
        bubbleLines[idx].style.opacity = "0";
        bubbleDots[idx].style.opacity = "0";
        return;
      }
      const cross = b.area !== cityArea;
      const areaTag = cross ? `↗${areas[b.area]}` : "";
      btn.hidden = false;
      btn.className = `map-bubble bubble-${b.kind} tone-${b.tone}${cross ? " cross-area" : ""}`;
      btn.dataset.bubbleKind = b.kind;
      btn.dataset.bubbleId = b.id;
      btn.setAttribute(
        "aria-label",
        `${b.speaker}：${b.body}${cross ? `（${areas[b.area]}）` : ""}`,
      );
      if (tier === "tiny") {
        btn.innerHTML = `<span class="bb-pill">${cross ? `${areaTag}·` : ""}${b.badge}</span>`;
      } else if (tier === "mid") {
        btn.innerHTML = `<span class="bb-pill">${cross ? `${areaTag} · ` : ""}${b.text}</span>`;
      } else {
        btn.innerHTML =
          `<div class="bb-head"><strong>${b.speaker}</strong>` +
          (cross ? `<span class="bb-area">${areaTag}</span>` : "") +
          `</div><div class="bb-body">${b.body}</div>` +
          (b.sub ? `<div class="bb-sub">${b.sub}</div>` : "");
      }
    });
  }

  function layout(
    width: number,
    height: number,
    camera: T.Camera,
    lotList: { btn: HTMLButtonElement; point: T.Vector3 }[],
    toolbar: HTMLElement | null,
    state: State | undefined,
  ) {
    lastW = width;
    lastH = height;
    lastState = state;
    if (bubbleLayer.hidden || !width || !height || !state?.city) return;
    if (getBubbleTier() !== currentBubbleTier) syncBubbleDom();
    const tier = currentBubbleTier;
    const pRect = parent.getBoundingClientRect();
    if (!pRect.width || !pRect.height) return;
    bubbleSvg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    type Box = { l: number; t: number; r: number; b: number };
    const toBox = (el: Element | null, pad = 3): Box | null => {
      if (!el) return null;
      if ((el as HTMLElement).hidden) return null;
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return null;
      const rc = el.getBoundingClientRect();
      if (rc.width < 1 || rc.height < 1) return null;
      return {
        l: rc.left - pRect.left - pad,
        t: rc.top - pRect.top - pad,
        r: rc.right - pRect.left + pad,
        b: rc.bottom - pRect.top + pad,
      };
    };
    const overlapArea = (a: Box, b: Box) => {
      const ox = Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l));
      const oy = Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
      return ox * oy;
    };
    const hardObstacles: Box[] = [];
    const pinObstacles: Box[] = [];
    const gBox = toBox(document.querySelector("#goal"), 4);
    const hBox = toBox(document.querySelector("#hint"), 4);
    const aBox = toBox(toolbar, 4);
    if (gBox) hardObstacles.push(gBox);
    if (hBox) hardObstacles.push(hBox);
    if (aBox) hardObstacles.push(aBox);
    for (const lot of lotList) {
      const lb = toBox(lot.btn, 3);
      if (lb) pinObstacles.push(lb);
    }
    const placed: Box[] = [];
    const cityArea = state.city.area;
    const margin = tier === "tiny" ? 5 : 8;
    const goalBottom = gBox ? gBox.b + 4 : margin + 28;
    const hintTop = hBox ? hBox.t - 4 : height - margin - 24;
    const lineCols: Record<string, string> = {
      ai: "#1e8e94",
      auto: "#166f7d",
      warn: "#d4791b",
      street: "#8f6c47",
      urgent: "#c0392b",
    };
    bubbleBtns.forEach((btn, idx) => {
      const b = currentBubbles[idx];
      if (!b || btn.hidden) {
        bubbleLines[idx].setAttribute("d", "");
        bubbleLines[idx].style.opacity = "0";
        bubbleDots[idx].style.opacity = "0";
        return;
      }
      const bWidth = btn.offsetWidth || (tier === "tiny" ? 96 : tier === "mid" ? 132 : 196);
      const bHeight = btn.offsetHeight || (tier === "tiny" ? 22 : tier === "mid" ? 26 : 62);
      const sameArea = b.area === cityArea && !!lotList[b.tile];
      const anchorPt = sameArea
        ? lotList[b.tile].point.clone().project(camera)
        : null;
      const ax = anchorPt ? ((anchorPt.x + 1) * width) / 2 : width / 2;
      const ay = anchorPt ? ((1 - anchorPt.y) * height) / 2 - (tier === "wide" ? 22 : 12) : height / 2;
      const clampX = (x: number) =>
        Math.max(margin, Math.min(width - margin - bWidth, x));
      const clampY = (y: number) =>
        Math.max(margin, Math.min(height - margin - bHeight, y));
      const candidates: [number, number][] = [];
      if (tier === "wide") {
        if (sameArea) {
          candidates.push(
            [ax + 34, ay - bHeight - 28],
            [ax - bWidth - 34, ay - bHeight - 28],
            [ax - bWidth / 2, ay - bHeight - 48],
            [ax + 44, ay + 14],
            [ax - bWidth - 44, ay + 14],
          );
        }
        candidates.push(
          [margin + 4, goalBottom + 6],
          [width - margin - bWidth - 4, goalBottom + 6],
          [margin + 4, height * 0.22],
          [width - margin - bWidth - 4, height * 0.22],
          [margin + 4, hintTop - bHeight - 8],
          [width - margin - bWidth - 4, hintTop - bHeight - 8],
          [margin + 4, goalBottom + 6 + bHeight + 10],
          [width - margin - bWidth - 4, goalBottom + 6 + bHeight + 10],
          [margin + 4, height * 0.44],
          [width - margin - bWidth - 4, height * 0.44],
        );
      } else if (tier === "mid") {
        if (idx === 0) {
          candidates.push(
            [margin, goalBottom + 4],
            [width - margin - bWidth, goalBottom + 4],
            [margin, hintTop - bHeight - 6],
            [width - margin - bWidth, hintTop - bHeight - 6],
          );
        } else {
          candidates.push(
            [width - margin - bWidth, goalBottom + 4],
            [margin, hintTop - bHeight - 6],
            [margin, goalBottom + 4],
            [width - margin - bWidth, hintTop - bHeight - 6],
          );
        }
        candidates.push(
          [margin, goalBottom + bHeight + 10],
          [width - margin - bWidth, goalBottom + bHeight + 10],
        );
      } else {
        if (idx === 0) {
          candidates.push(
            [margin, goalBottom + 2],
            [width - margin - bWidth, goalBottom + 2],
            [margin, height - bHeight - 30],
            [width - margin - bWidth, height - bHeight - 30],
          );
        } else {
          candidates.push(
            [width - margin - bWidth, goalBottom + 2],
            [margin, height - bHeight - 30],
            [margin, goalBottom + 2],
            [width - margin - bWidth, height - bHeight - 30],
          );
        }
        candidates.push(
          [margin, Math.max(goalBottom + 2, height * 0.48 - bHeight / 2)],
          [width - margin - bWidth, Math.max(goalBottom + 2, height * 0.48 - bHeight / 2)],
        );
      }
      let bestX = clampX(candidates[0][0]);
      let bestY = clampY(candidates[0][1]);
      let bestScore = Infinity;
      const targetPinBox = sameArea ? toBox(lotList[b.tile].btn, 3) : null;
      for (const [cx, cy] of candidates) {
        const x = clampX(cx);
        const y = clampY(cy);
        const cand: Box = { l: x, t: y, r: x + bWidth, b: y + bHeight };
        let hardPen = 0;
        for (const ob of hardObstacles) hardPen += overlapArea(cand, ob) * 100;
        for (const ob of placed) hardPen += overlapArea(cand, ob) * 100;
        if (targetPinBox) hardPen += overlapArea(cand, targetPinBox) * 50;
        let pinPen = 0;
        for (const ob of pinObstacles) pinPen += overlapArea(cand, ob) * 8;
        const distPen = sameArea ? Math.hypot(x + bWidth / 2 - ax, y + bHeight / 2 - ay) * 0.02 : 0;
        const score = hardPen + pinPen + distPen;
        if (score < bestScore) {
          bestScore = score;
          bestX = x;
          bestY = y;
        }
        if (hardPen === 0 && pinPen === 0) {
          bestX = x;
          bestY = y;
          break;
        }
      }
      btn.style.left = Math.round(bestX) + "px";
      btn.style.top = Math.round(bestY) + "px";
      placed.push({
        l: bestX - 4,
        t: bestY - 4,
        r: bestX + bWidth + 4,
        b: bestY + bHeight + 4,
      });
      if (sameArea && tier === "wide") {
        const sx = bestX + bWidth / 2 < ax ? bestX + bWidth : bestX;
        const sy = bestY + bHeight * 0.55;
        const mx = (sx + ax) / 2;
        const my = Math.min(sy, ay) - 18;
        bubbleLines[idx].setAttribute(
          "d",
          `M ${sx.toFixed(1)} ${sy.toFixed(1)} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ax.toFixed(1)} ${ay.toFixed(1)}`,
        );
        bubbleLines[idx].setAttribute("stroke", lineCols[b.tone] ?? "#1e8e94");
        bubbleLines[idx].style.opacity = "0.78";
        bubbleDots[idx].setAttribute("cx", ax.toFixed(1));
        bubbleDots[idx].setAttribute("cy", ay.toFixed(1));
        bubbleDots[idx].setAttribute("fill", lineCols[b.tone] ?? "#1e8e94");
        bubbleDots[idx].style.opacity = "0.92";
      } else {
        bubbleLines[idx].setAttribute("d", "");
        bubbleLines[idx].style.opacity = "0";
        bubbleDots[idx].style.opacity = "0";
      }
    });
  }

  bubbleLayer.addEventListener("pointerover", (e) => {
    const bb = (e.target as HTMLElement).closest<HTMLButtonElement>(".map-bubble");
    if (!bb || !lastState) return;
    const idx = Number((bb.dataset.cmd ?? "").replace("bubble", ""));
    if (Number.isNaN(idx) || idx === hoverBubbleIdx) return;
    hoverBubbleIdx = idx;
    clearBubbleTargetRings();
    const hb = currentBubbles[idx];
    if (hb && lastState.city && hb.area === lastState.city.area && lots[hb.tile]) {
      lots[hb.tile].btn.classList.add("bubble-target");
    }
    onHoverChange();
  });
  bubbleLayer.addEventListener("pointerout", (e) => {
    if (!lastState || hoverBubbleIdx < 0) return;
    const fromBb = (e.target as HTMLElement).closest?.(".map-bubble");
    if (!fromBb) return;
    const nextBb = (e.relatedTarget as HTMLElement | null)?.closest?.(".map-bubble");
    if (nextBb === fromBb) return;
    hoverBubbleIdx = -1;
    clearBubbleTargetRings();
    onHoverChange();
  });

  function setState(bubbles: HarborBubble[], state: State | undefined) {
    lastState = state;
    currentBubbles = bubbles;
    hoverBubbleIdx = -1;
    clearBubbleTargetRings();
    syncBubbleDom();
  }

  return {
    layer: bubbleLayer,
    getHoverBubble: () => (hoverBubbleIdx >= 0 ? currentBubbles[hoverBubbleIdx] : undefined),
    setState,
    layout,
    dispose: () => bubbleLayer.remove(),
  };
}
