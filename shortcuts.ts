export interface HarborKeyInput {
  key: string;
  code?: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  shiftKey?: boolean;
  isHome: boolean;
  modalOpen: boolean;
  isReplaying: boolean;
  isTracking: boolean;
  isInputFocused: boolean;
  isInteractiveFocused: boolean;
  isGovernor: boolean;
}

export function resolveHarborKeyCommand(input: HarborKeyInput): string | null {
  if (
    input.isHome ||
    input.modalOpen ||
    input.isReplaying ||
    input.isTracking ||
    input.isInputFocused ||
    input.altKey
  ) {
    return null;
  }
  const key = input.key;
  if (input.ctrlKey || input.metaKey) {
    if (!input.shiftKey && (key === "z" || key === "Z")) return "undo";
    return null;
  }
  if (key === "r" || key === "R") return "rotate";
  if (key === "h" || key === "H" || key === "0") return "homeCam";
  if (key === "+" || key === "=") return "zoomIn";
  if (key === "-" || key === "_") return "zoomOut";
  if (key === "v" || key === "V") return "photo";
  if (key === "z" || key === "Z") return "undo";
  if (key === "?") return "worldGuide";
  if (key === "1" || key === "2" || key === "3" || key === "4") {
    return (input.isGovernor ? "slot" : "card") + (Number(key) - 1);
  }
  if (key === "l" || key === "L") {
    return input.isGovernor ? "cycleLayer" : null;
  }
  if (key === "m" || key === "M") {
    return input.isGovernor ? "birdseye" : null;
  }
  if (key === "t" || key === "T") {
    return input.isGovernor ? "tacticalDock" : null;
  }
  if (key === " " || input.code === "Space") {
    return input.isInteractiveFocused ? null : "next";
  }
  return null;
}

export interface GovShortcutHooks {
  modal: HTMLDialogElement;
  mainEl: HTMLElement;
  mode: number;
  getState: () => {
    page: string;
    lookCity: number;
    layer: number;
    hasUndo: boolean;
    used: number;
    day: number;
    maxDay: number;
    maxLayer: number;
  };
  act: (key: string) => void;
  camera?: {
    rotateQuarter(): void;
    resetCamera(): void;
    zoomBy(factor: number): void;
    togglePhoto(): void;
    toggleBirdseye?(): void;
  };
}

export function attachGovShortcuts(h: GovShortcutHooks): void {
  window.addEventListener("keydown", (e) => {
    const active = document.activeElement;
    const isInputFocused =
      active instanceof HTMLElement &&
      (active.tagName === "INPUT" ||
        active.tagName === "TEXTAREA" ||
        active.tagName === "SELECT" ||
        active.isContentEditable);
    const isInteractiveFocused =
      active instanceof HTMLElement &&
      !!active.closest("button, a[href], summary, [role='button']");
    const cmd = resolveHarborKeyCommand({
      key: e.key,
      code: e.code,
      ctrlKey: e.ctrlKey,
      metaKey: e.metaKey,
      altKey: e.altKey,
      shiftKey: e.shiftKey,
      isHome: false,
      modalOpen: h.modal.open,
      isReplaying: h.mainEl.classList.contains("replaying"),
      isTracking: h.mainEl.classList.contains("tracking"),
      isInputFocused,
      isInteractiveFocused,
      isGovernor: true,
    });
    if (!cmd) return;
    const st = h.getState();
    if (cmd === "rotate") {
      e.preventDefault();
      h.camera?.rotateQuarter();
    } else if (cmd === "homeCam") {
      e.preventDefault();
      h.camera?.resetCamera();
    } else if (cmd === "zoomIn") {
      e.preventDefault();
      h.camera?.zoomBy(1.35);
    } else if (cmd === "zoomOut") {
      e.preventDefault();
      h.camera?.zoomBy(1 / 1.35);
    } else if (cmd === "photo") {
      e.preventDefault();
      h.camera?.togglePhoto();
    } else if (cmd === "birdseye") {
      e.preventDefault();
      h.camera?.toggleBirdseye?.();
    } else if (cmd === "tacticalDock" && [0, 3, 4].includes(h.mode)) {
      e.preventDefault();
      h.act("toggleDeck");
    } else if (cmd === "worldGuide") {
      e.preventDefault();
      h.act("worldGuide");
    } else if (cmd.startsWith("slot")) {
      const idx = Number(cmd.slice(4));
      e.preventDefault();
      if (st.page === "visit") {
        if (st.lookCity >= 0 && idx <= 2) h.act("lookCity" + idx);
        else h.act("visitArea" + idx);
      } else {
        h.act("area" + idx);
      }
    } else if (cmd === "cycleLayer" && st.page === "") {
      e.preventDefault();
      h.act("layer" + ((st.layer + 1) % (st.maxLayer + 1)));
    } else if (cmd === "undo" && st.hasUndo && st.used >= 0) {
      e.preventDefault();
      h.act("undo");
    } else if (cmd === "next" && st.day <= st.maxDay && st.page === "") {
      e.preventDefault();
      h.act("next");
    }
  });
}
