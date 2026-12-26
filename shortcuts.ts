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
