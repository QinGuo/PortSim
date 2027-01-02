import { renderGovChrome, renderGovModalBody, type GovModalContext } from "./gov-modals.ts";
import {
  actFourIssue,
  buildXiaoManReturnWalk,
  enterActFour,
  renderXiaoManMemoryOverlay,
  type ReserveFocus,
} from "./act-four.ts";
import {
  applyFieldRemedy,
  computeFieldSpots,
  renderFieldHudCard,
  type LongTermEvidenceId,
} from "./field-ops.ts";
import {
  pruneIneligibleSupplyChains,
  toggleSupplyChain,
  type SupplyChainId,
} from "./bay-life.ts";
import {
  applyRetrofit,
  getRetrofitSpec,
  redevelopLot,
  renderTileHudCard,
  type RetrofitId,
} from "./evolution.ts";
import {
  acceptSituationalOffer,
  vetoCradleDrift,
  type CradleOfferId,
} from "./cradle-ai.ts";
import { clashVoiceIds, resolveClash } from "./civic-clash.ts";
import {
  applySandboxPreset,
  defaultSandboxLab,
  recordCampaignChapterWin,
  triggerChapterDecree,
  type ConvoyPerkId,
  type SandboxLabState,
} from "./campaign-voyage.ts";
import { resolveStorylet } from "./storylets.ts";
import {
  acceptCharter,
  acceptCradlePact,
  changeAiWithRatchet,
  charterWard,
  claimCombo,
  detectLiveCombos,
  forceUnplugCradle,
  reconcileApexAfterUndo,
  renderSandboxDock,
  resolveApexCinemaBeat,
  triggerEdict,
  type PactId,
} from "./apex.ts";
import {
  ORIGIN_ORDER,
  applyOrigin,
  recordUnlockedMedals,
} from "./tide.ts";
import { itinerary } from "./walks.ts";
import {
  defaultDossier,
} from "./shutdown.ts";
import {
  ACT_VOICE_CLIPS,
  ACT4_VOICE_CLIPS,
  CAST_VOICE_CLIPS,
  CRADLE_VOICE_CLIPS,
  PETITION_VOICE_BASE_ID,
  VOICE_CLIPS,
  VOTE_VOICE_CLIPS,
  WELCOME_VOICE_CLIP,
  WELCOME_VOICE_ID,
} from "./voices.ts";
import {
  buildMayorPosterPayload,
  encodeBaySnapshot,
  handleGovSaveCmd,
  handleGovSaveFileChange,
  renderBayCardModal,
  runBayShareAction,
} from "./bay-share.ts";
import { rollRandomMutators, toggleMutatorList, type MutatorId } from "./bay-mutators.ts";
import { toggleImmersionMode } from "./immersion.ts";
import { resolveTangFilmVariant, type TangFilmVariant } from "./tang-variants.ts";
import { attachGovShortcuts } from "./shortcuts.ts";
import {
  analyzeStandardBuildChoice,
  analyzeStandardLawChoice,
  analyzeStandardTechChoice,
  closeBuildAnalysisDialog,
  isBuildCoachMuted,
  openBuildAnalysisDialog,
  setBuildCoachMuted,
  type BuildChoiceAnalysis,
} from "./build-coach.ts";
import { recordLastMode, renderModeMenu } from "./home.ts";
import {
  computeStandardCoachStep,
  isTutorialSkipped,
  setTutorialSkipped,
} from "./tutorial.ts";
import { formatStandardBuildToast, spawnBuildToast, spawnWeekSailBanner } from "./fx.ts";
import {
  epilogueVoiceId,
  evaluateEpilogues,
} from "./epilogues.ts";
import {
  applyBlueprintChoice,
  defaultFoundry,
  type BlueprintChoice,
  type FoundryRoute,
} from "./foundry.ts";
import {
  INHERITANCE_ORDER,
  applyInheritance,
  loadArchivedLegacy,
  saveArchivedLegacy,
} from "./legacy.ts";
import {
  recordTreatyChange,
  recordTreatyRenewal,
  treatyExitFee,
  type TreatyTier,
} from "./treaties.ts";
import { voices, petitions, respond } from "./council.ts";
import { projectFamilies } from "./families.ts";
import { forecast, upcoming } from "./hazards.ts";
import {
  evaluateStandardLotOption,
  evaluateStandardPlacement,
} from "./placement.ts";
import {
  computeHarborBubbles,
  type HarborBubble,
} from "./bubbles.ts";
import {
  decide,
  ratify,
  prices,
  buildPrice,
  newCity,
  duration,
  breakthrough,
  choices,
  construct,
  economy,
  issue,
  blocker,
  settle,
  tally,
  plan,
  surface,
  type City,
} from "./society.ts";
import { type State } from "./game.ts";
const get = (q: string) => document.querySelector<HTMLElement>(q)!;
export const modeMenu = () => renderModeMenu();
const fixedSeed = () => {
  const w =
    typeof window !== "undefined"
      ? (window as { __PORTSIM_SEED__?: number }).__PORTSIM_SEED__
      : undefined;
  if (typeof w === "number" && Number.isInteger(w) && w > 0) return w;
  const q =
    typeof location !== "undefined"
      ? Number(new URLSearchParams(location.search).get("seed"))
      : 0;
  return Number.isInteger(q) && q > 0 ? q : 0;
};
const seed = () => fixedSeed() || Math.floor(Math.random() * 100000) + 1;
export interface CameraControl {
  zoomBy(factor: number): void;
  rotateQuarter(): void;
  resetCamera(): void;
  togglePhoto(): void;
  toggleBirdseye?(): void;
  focusArea?(area: number): void;
  focusLocal?(lx: number, lz: number, targetZoom?: number): void;
  captureCanvas?(): HTMLCanvasElement;
  playMorning?(fromGesture?: boolean, variant?: TangFilmVariant): void;
  triggerCinema?(kind: "build" | "crisis" | "triumph" | "sail"): void;
}
export function governor(
  mode: number,
  display: (state: State, sel: number, builtTile?: number) => void,
  audio: ReturnType<typeof import("./audio").createAudio>,
  fresh = false,
  promo = false,
  cameraControl?: CameraControl,
) {
  recordLastMode(mode);
  const key = "portsim-city-1-" + mode;
  let c = newCity(mode, seed()),
    area = 0,
    layer = 0,
    selected = -1,
    page = "intro",
    preview = -1,
    hoverPreview = -1,
    member = 0,
    recordDay = 0,
    epiloguePick = -1,
    treatyFocus = 0,
    treatyLens = -1,
    lookCity = -1,
    buildLens = -1,
    pendingBuiltTile = -1,
    lawCoach: { lawId: number; analysis: BuildChoiceAnalysis } | null = null,
    activeBubbles: HarborBubble[] = [],
    walkReturn: "family" | "report" | "map" | "act4" = "family",
    xiaomanPhase = 0.02,
    saveMsg = "",
    saveErr = false,
    bayCardUrl = "",
    bayCardMsg = "",
    muted = false,
    saved = true,
    deckOpen = false,
    deckTab = 0,
    activeFieldSpot = "",
    ratchetNotice = "",
    undo: City | null = null;
  const modal = document.querySelector("dialog")!;
  get("main").classList.add("governor");
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (fresh) {
        muted = Boolean(parsed.muted);
      } else {
        ({ c, area, muted, undo } = parsed);
        page = "";
      }
    }
  } catch {
    saved = false;
  }
  audio.setMuted(muted);
  function autoPlayWelcome() {
    if (
      mode !== 0 ||
      muted ||
      !audio.isAutoVoiceEnabled() ||
      audio.activeVoiceId() === WELCOME_VOICE_ID
    )
      return;
    audio.playVoice(WELCOME_VOICE_ID, WELCOME_VOICE_CLIP.dataUri);
  }
  function autoPlayClip(voiceId: number) {
    if (muted || !audio.isAutoVoiceEnabled() || voiceId < 0) return;
    if (audio.activeVoiceId() === voiceId) return;
    audio.playVoiceById(voiceId, () => render());
  }
  function autoPlayCrisisVoice(q: ReturnType<typeof issue>) {
    if (!q) return;
    if (q.e >= 100) {
      autoPlayClip(c.act4?.regime === 0 ? 242 : 111);
      return;
    }
    const vid = [240, 0, 2, 3, 4][q.e] ?? -1;
    if (vid >= 0) autoPlayClip(vid);
  }
  function autoPlayCouncilVoice() {
    if (mode !== 0 || c.day > duration(c)) return;
    const clashVids = clashVoiceIds(c.civic?.activeClash);
    if (clashVids) {
      autoPlayClip(clashVids[0]);
      return;
    }
    const dueIdx = voices(c)
      .slice(0, 3)
      .findIndex((v) => v.due || v.strike);
    if (dueIdx >= 0) autoPlayClip(PETITION_VOICE_BASE_ID + dueIdx);
  }
  function autoPlayActiveEpilogue() {
    if (mode !== 0 || c.final < 0) return;
    const ev = evaluateEpilogues(c, member, epiloguePick);
    const vid = epilogueVoiceId(ev.active?.id);
    if (vid >= 0) autoPlayClip(vid);
  }
  function isIssuePending(
    city: City,
    q: ReturnType<typeof issue>,
  ): boolean {
    if (!q) return false;
    if (q.e >= 100) {
      const q4 = actFourIssue(city);
      return q4 ? q4.chosen < 0 || (q4.chosen === 2 && !q.available) : false;
    }
    return (
      city.decisions[q.e] < 0 || (city.decisions[q.e] === 2 && !q.available)
    );
  }
  function render() {
    try {
      localStorage.setItem(key, JSON.stringify({ c, area, muted, undo }));
    } catch {
      saved = false;
    }
    const r = economy(c),
      t = tally(c),
      last = c.log.at(-1),
      done = c.day > duration(c);
    const groups = voices(c);
    const cases = groups.filter((v) => v.due).length;
    const protests = groups.flatMap((v, i) =>
      v.strike ? [petitions[i].strike] : [],
    );
    const families =
      mode === 0 ? (done ? last?.families : projectFamilies(c, r)) : undefined;
    const epEval =
      mode === 0 && c.final >= 0
        ? evaluateEpilogues(c, member, epiloguePick)
        : null;
    const canFollow = !!document.querySelector("section.three");
    const account =
      c.log.find((l) => l.day === recordDay)?.families?.[member] ??
      families?.[member];
    const trail =
      page === "xiaomanWalk" && mode === 0 && c.final >= 0
        ? buildXiaoManReturnWalk(c)
        : (page === "walk" || page === "relocate") && account
          ? itinerary(c, account, member, page === "relocate")
          : undefined;
    if (trail && (walkReturn === "report" || walkReturn === "map")) {
      trail.returnLabel = walkReturn === "map" ? "返回港区" : "返回战报";
      trail.initialPhase =
        typeof matchMedia !== "undefined" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0.23
          : 0.08;
    }
    get("main").classList.toggle("tracking", !!trail);
    const ask = issue(c),
      pending = isIssuePending(c, ask),
      tech = breakthrough(c),
      blocked = blocker(c);
    const alert = upcoming(c);
    const risk = forecast(c, alert?.day);
    const warning = alert
      ? (alert.day === c.day ? "本周" : "第 " + alert.day + " 周") +
        " · " +
        alert.name
      : "";
    const visiting = page === "visit";
    const coach =
      mode === 0 &&
      !visiting &&
      !trail &&
      !done &&
      !isTutorialSkipped("standard")
        ? computeStandardCoachStep(c, area, selected, !!tech, !!blocked, blocked)
        : null;
    if (
      coach?.tile !== undefined &&
      page === "" &&
      layer === 0 &&
      !get("main").classList.contains("photo")
    )
      get("main").dataset.coachTile = String(coach.tile);
    else delete get("main").dataset.coachTile;
    if (
      coach &&
      c.day <= 2 &&
      !cases &&
      !protests.length &&
      !blocked &&
      buildLens < 0
    )
      get("main").dataset.calmHud = "1";
    else delete get("main").dataset.calmHud;
    if (done && page === "")
      page = c.act4?.active ? "act4Result" : c.final < 0 ? "vote" : "result";
    if (page !== "laws" && lawCoach) lawCoach = null;
    const modalCtx: GovModalContext = {
      c,
      r,
      t,
      mode,
      area,
      layer,
      selected,
      page,
      preview,
      member,
      recordDay,
      treatyFocus,
      treatyLens,
      lookCity,
      buildLens,
      fresh,
      promo,
      muted,
      saved,
      done,
      visiting,
      canFollow,
      hasUndo: !!undo,
      saveMsg,
      saveErr,
      ratchetNotice,
      lawCoach,
      cases,
      protests,
      groups,
      families,
      account,
      trail,
      epEval,
      ask,
      pending,
      tech,
      blocked,
      alert,
      risk,
      warning,
      proposal: plan(c),
      coach,
      activeVoiceId: audio.activeVoiceId(),
      voiceProgress: audio.voiceProgress(),
      isMusicMuted: audio.isMusicMuted(),
      isCaptionsEnabled: audio.isCaptionsEnabled(),
      isAutoVoiceEnabled: audio.isAutoVoiceEnabled(),
    };
    const chrome = renderGovChrome(modalCtx);
    get("header").innerHTML = chrome.headerHtml;
    get("#goal").classList.toggle("terrain", layer === 6 || layer === 7);
    get("main").dataset.area = String(area);
    if (chrome.goalHtml) get("#goal").innerHTML = chrome.goalHtml;
    else get("#goal").textContent = chrome.goalText;
    get("#hint").textContent = chrome.hintText;
    get("footer").innerHTML = chrome.footerHtml;
    get("main").classList.toggle("visiting", visiting);
    if (page === "result" || page === "act4Result") {
      if (mode === 0 && c.final >= 0) saveArchivedLegacy(c);
      recordUnlockedMedals(c, t.score);
    }
    const { html: modalRaw } = renderGovModalBody(modalCtx);
    const html =
      page === "bayCard"
        ? renderBayCardModal(bayCardUrl, encodeBaySnapshot(c), bayCardMsg) +
          `<button data-cmd="${c.act4?.completed ? "act4Result" : "result"}" class="dark">返回结局</button>`
        : modalRaw;
    const scroll = modal.scrollTop;
    const openingModal = Boolean(html && !modal.open);
    const modesOpen =
      modal.dataset.page === page &&
      !!modal.querySelector<HTMLDetailsElement>(".guide-modes")?.open;
    modal.innerHTML = html;
    if (modesOpen)
      modal
        .querySelector<HTMLDetailsElement>(".guide-modes")
        ?.setAttribute("open", "");
    if (html && !modal.open) modal.showModal();
    if (!html) modal.close();
    if (openingModal) audio.syncCaptionLayer();
    if (html) closeBuildAnalysisDialog();
    if (html)
      modal.scrollTop =
        modal.dataset.page === page && page !== "family" ? scroll : 0;
    modal.dataset.page = page;
    const hostParent = document.querySelector("section.three") ?? document.querySelector("section");
    let deckHost = document.getElementById("sandboxDeckHost");
    if (!deckHost && hostParent) {
      deckHost = document.createElement("div");
      deckHost.id = "sandboxDeckHost";
      hostParent.append(deckHost);
    }
    const showDeck =
      deckOpen &&
      !html &&
      !visiting &&
      !trail &&
      !done &&
      [0, 3, 4].includes(mode) &&
      !get("main").classList.contains("photo");
    if (showDeck && deckHost) {
      get("main").dataset.deckOpen = "1";
      deckHost.hidden = false;
      deckHost.innerHTML = renderSandboxDock(
        c,
        area,
        deckTab,
        r,
        ratchetNotice,
        audio.activeVoiceId(),
        {
          storm: r.hazard.storm,
          workerStrike: Boolean(groups[0]?.strike),
          hasPendingPetition: cases > 0,
        },
      );
    } else if (deckHost) {
      delete get("main").dataset.deckOpen;
      deckHost.hidden = true;
      deckHost.innerHTML = "";
    }
    let tileHudHost = document.getElementById("tileHudCardHost");
    if (!tileHudHost && hostParent) {
      tileHudHost = document.createElement("div");
      tileHudHost.id = "tileHudCardHost";
      hostParent.append(tileHudHost);
    }
    const selLoc = selected >= 0 ? area * 12 + selected : -1;
    const showTileHud =
      !html &&
      !showDeck &&
      !visiting &&
      !trail &&
      !done &&
      layer === 0 &&
      selected >= 0 &&
      selLoc >= 0 &&
      c.grid[selLoc] >= 0 &&
      c.grid[selLoc] !== 6 &&
      !get("main").classList.contains("photo");
    if (showTileHud && tileHudHost) {
      tileHudHost.hidden = false;
      tileHudHost.innerHTML = renderTileHudCard(c, area, selected, r);
    } else if (tileHudHost) {
      tileHudHost.hidden = true;
      tileHudHost.innerHTML = "";
    }
    let fieldHudHost = document.getElementById("fieldHudCardHost");
    if (!fieldHudHost && hostParent) {
      fieldHudHost = document.createElement("div");
      fieldHudHost.id = "fieldHudCardHost";
      hostParent.append(fieldHudHost);
    }
    if (activeFieldSpot) get("main").dataset.fieldSpot = activeFieldSpot;
    else delete get("main").dataset.fieldSpot;
    const showFieldHud =
      Boolean(activeFieldSpot) &&
      !html &&
      !showDeck &&
      !showTileHud &&
      !visiting &&
      !trail &&
      !done &&
      layer === 0 &&
      !get("main").classList.contains("photo");
    if (showFieldHud && fieldHudHost) {
      const fHtml = renderFieldHudCard(c, area, activeFieldSpot, audio.activeVoiceId());
      if (fHtml) {
        fieldHudHost.hidden = false;
        fieldHudHost.innerHTML = fHtml;
      } else {
        activeFieldSpot = "";
        delete get("main").dataset.fieldSpot;
        fieldHudHost.hidden = true;
        fieldHudHost.innerHTML = "";
      }
    } else if (fieldHudHost) {
      fieldHudHost.hidden = true;
      fieldHudHost.innerHTML = "";
    }
    let xmHost = document.getElementById("xiaomanMemoryHost");
    if (!xmHost && hostParent) {
      xmHost = document.createElement("div");
      xmHost.id = "xiaomanMemoryHost";
      hostParent.append(xmHost);
    }
    const dockFab = document.querySelector<HTMLElement>("aside [data-tactical-dock]");
    if (dockFab) {
      const hasCue =
        !done &&
        !deckOpen &&
        (detectLiveCombos(c).some((x) => x.ready && !x.claimed) ||
          Boolean(c.act4?.active && c.day === 21));
      if (hasCue) dockFab.dataset.dockCue = "1";
      else delete dockFab.dataset.dockCue;
    }
    if (showTileHud || showFieldHud || showDeck)
      get("main").dataset.overlayFocus = "card";
    else delete get("main").dataset.overlayFocus;
    if (!done && c.day >= 6 && buildLens < 0)
      get("main").dataset.midgame = "1";
    else delete get("main").dataset.midgame;
    if (page === "xiaomanWalk" && mode === 0 && c.final >= 0 && xmHost) {
      xmHost.hidden = false;
      xmHost.innerHTML = renderXiaoManMemoryOverlay(c, xiaomanPhase, audio.activeVoiceId());
    } else if (xmHost) {
      xmHost.hidden = true;
      xmHost.innerHTML = "";
    }
    const surfaceView = surface(
      c,
      trail?.area ?? area,
      trail ? 0 : layer,
      trail ? -1 : treatyLens,
      trail ? -1 : lookCity,
    );
    if (trail && surfaceView.city) {
      surfaceView.city.follow = trail;
      surfaceView.city.walkers = [trail];
      const past = c.log[trail.day - 1];
      if (past) {
        surfaceView.city.stores = past.stores;
        const event = forecast(c, trail.day);
        surfaceView.city.rain = event.storm || event.flood;
        surfaceView.city.closed = event.storm;
        surfaceView.city.hot =
          event.event?.kind === "dry" || event.event?.kind === "hot";
        surfaceView.day = [4, 13].includes(trail.day) ? 4 : 1;
      }
    }
    const ghostKind =
      !trail && selected >= 0
        ? page === "preview" && preview >= 0
          ? preview
          : page === "lot" && hoverPreview >= 0
            ? hoverPreview
            : -1
        : -1;
    if (ghostKind >= 0 && surfaceView.city) {
      surfaceView.ghostTile = selected;
      surfaceView.ghostKind = ghostKind;
      const previewLinks = evaluateStandardLotOption(c, area * 12 + selected, ghostKind).links;
      if (previewLinks.length) surfaceView.hintLinks = previewLinks;
    } else if (!trail && surfaceView.city) {
      if (buildLens >= 0 && c.used === -1 && layer === 0 && !done && !visiting) {
        const overlay = evaluateStandardPlacement(c, area, buildLens);
        surfaceView.ghostKind = buildLens;
        if (Object.keys(overlay.hints).length) surfaceView.pinHints = overlay.hints;
        if (Object.keys(overlay.hoverLinks).length) surfaceView.hoverLinks = overlay.hoverLinks;
      }
    }
    if (!trail && surfaceView.city && layer === 0 && buildLens < 0 && treatyLens < 0 && !done && !visiting) {
      activeBubbles = computeHarborBubbles(c, area);
      if (activeBubbles.length) surfaceView.bubbles = activeBubbles;
    } else {
      activeBubbles = [];
    }
    if (page !== "lot") hoverPreview = -1;
    get("main").dataset.buildFocus = page === "lot" || page === "preview" || buildLens >= 0 ? "1" : "";
    const builtTile = pendingBuiltTile;
    pendingBuiltTile = -1;
    display(surfaceView, trail ? -1 : selected, builtTile !== -1 ? builtTile : undefined);
  }
  function pushGhostPreview(nextHover: number) {
    if (page !== "lot" || selected < 0 || nextHover === hoverPreview) return;
    hoverPreview = nextHover;
    const sv = surface(c, area, layer, treatyLens, lookCity);
    if (sv.city && hoverPreview >= 0) {
      sv.ghostTile = selected;
      sv.ghostKind = hoverPreview;
      const links = evaluateStandardLotOption(c, area * 12 + selected, hoverPreview).links;
      if (links.length) sv.hintLinks = links;
    }
    display(sv, selected);
  }
  function act(key: string, arg = "") {
    const id = Number(key.match(/\d+$/)?.[0] ?? 0),
      cmd = key.replace(/\d+$/, "");
    const idx = selected + area * 12;
    audio.unlock();
    if (cmd === "toggleDeck") {
      deckOpen = !deckOpen;
      if (deckOpen) {
        page = "";
        activeFieldSpot = "";
      }
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "fieldSpot") {
      const spots = computeFieldSpots(c, area);
      const sp = spots.find((x) => x.id === arg);
      if (activeFieldSpot === arg) {
        activeFieldSpot = "";
      } else {
        activeFieldSpot = arg;
        selected = -1;
        deckOpen = false;
        page = "";
        if (sp) cameraControl?.focusLocal?.(sp.localX, sp.localZ, 1.55);
        if (arg === "clash") {
          const clashVids = clashVoiceIds(c.civic?.activeClash);
          if (clashVids) autoPlayClip(clashVids[0]);
        }
      }
      audio.play("click");
      render();
      return;
    } else if (cmd === "closeFieldHud") {
      activeFieldSpot = "";
      audio.play("click");
      render();
      return;
    } else if (cmd === "fieldFoundryRoute" && mode === 0) {
      const routes: FoundryRoute[] = ["balanced", "quota", "apprentice", "central"];
      c.foundry ??= defaultFoundry();
      c.foundry.route = routes[Number(arg)] ?? "balanced";
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "fieldFoundryEx" && mode === 0) {
      c.foundry ??= defaultFoundry();
      c.foundry.exclusiveDispatch = !c.foundry.exclusiveDispatch;
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "fieldBlueprint" && mode === 0) {
      const choicesBP: BlueprintChoice[] = ["public", "license", "coop"];
      const res = applyBlueprintChoice(c, choicesBP[Number(arg)] ?? "public");
      c.foundry = res.foundry;
      c.cash += res.cashDelta;
      audio.play("stamp");
      render();
      return;
    } else if (cmd === "fieldKioskAct" && mode === 0) {
      c.dossier ??= defaultDossier();
      if (arg === "roster") c.dossier.day8RosterChecked = true;
      else if (arg === "check") {
        c.investigated = true;
        c.dossier.day14MeterChecked = true;
      } else if (arg === "keeper") c.dossier.day14KeeperAsked = true;
      else if (arg === "override") c.dossier.protocol = "override";
      else if (arg === "cosign") c.dossier.protocol = "cosign";
      audio.play("stamp");
      render();
      return;
    } else if (cmd === "fieldClash") {
      const res = resolveClash(c, id as 0 | 1 | 2);
      if (res.ok) {
        c = res.city;
        activeFieldSpot = "";
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "applyRemedy" && mode === 0) {
      const res = applyFieldRemedy(c, arg as LongTermEvidenceId);
      if (res.ok) {
        c = res.city;
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (key === "startAct4" && mode === 0 && c.final >= 0) {
      c = enterActFour(c);
      activeFieldSpot = "";
      selected = -1;
      page = "";
      audio.play("day");
      const a4Clip = ACT4_VOICE_CLIPS[0];
      if (a4Clip && !muted) audio.playVoice(a4Clip.index, a4Clip.dataUri, () => render());
      render();
      return;
    } else if (cmd === "act4Result" && mode === 0 && c.act4?.active) {
      page = "act4Result";
      audio.play("click");
      render();
      return;
    } else if (key === "result20" && mode === 0 && c.final >= 0) {
      page = "result";
      audio.play("click");
      render();
      return;
    } else if (cmd === "xiaomanWalk" && mode === 0 && c.final >= 0) {
      area = 0;
      layer = 0;
      selected = -1;
      deckOpen = false;
      activeFieldSpot = "";
      xiaomanPhase = 0.02;
      walkReturn = c.act4?.completed ? "act4" : "family";
      page = "xiaomanWalk";
      audio.play("click");
      const xmClip = ACT4_VOICE_CLIPS[2];
      if (xmClip && !muted) audio.playVoice(xmClip.index, xmClip.dataUri, () => render());
      render();
      return;
    } else if (cmd === "tangOutcome" || cmd === "tangXiaoman") {
      const lastRow = c.log.at(-1);
      const variant = resolveTangFilmVariant({
        lost: c.final === 0 || (c.grid.some((k, i) => k === 2 && !c.off[i]) && (lastRow?.stores ?? 4) < 4),
        stores: lastRow?.stores ?? economy(c).stores,
        xiaoman: cmd === "tangXiaoman",
      });
      cameraControl?.playMorning?.(true, variant);
      return;
    } else if (cmd === "bayCard") {
      const cv = cameraControl?.captureCanvas?.();
      if (cv) {
        const payload = buildMayorPosterPayload(c, tally(c));
        import("./mayor-poster.ts").then(({ renderMayorPoster }) => {
          bayCardUrl = renderMayorPoster(cv, payload);
          bayCardMsg = "";
          page = "bayCard";
          render();
        });
      }
      return;
    } else if (cmd === "toggleMutator" && mode === 0 && c.day === 1 && c.used === -1) {
      const prevOrigin = c.tide?.origin ?? "standard";
      const prevDyn = Boolean(c.tide?.dynamic);
      const nextMuts = toggleMutatorList(c.tide?.mutators, arg as MutatorId);
      c = applyOrigin(newCity(0, c.seed), prevOrigin, prevDyn);
      c.tide = { origin: prevOrigin, dynamic: prevDyn, mutators: nextMuts };
      page = "intro";
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "rollMutators" && mode === 0 && c.day === 1 && c.used === -1) {
      const prevOrigin = c.tide?.origin ?? "standard";
      const prevDyn = Boolean(c.tide?.dynamic);
      const nextMuts = rollRandomMutators(c.seed + (c.tide?.mutators?.length ?? 0) * 13 + Math.floor(performance.now()));
      c = applyOrigin(newCity(0, c.seed), prevOrigin, prevDyn);
      c.tide = { origin: prevOrigin, dynamic: prevDyn, mutators: nextMuts };
      page = "intro";
      audio.play("click");
      render();
      return;
    } else if (runBayShareAction(cmd, modal, bayCardUrl, c, (msg) => { bayCardMsg = msg; render(); })) {
      return;
    } else if (cmd === "act4Reserve" && c.act4?.active) {
      c = { ...c, act4: { ...c.act4, reserveFocus: arg as ReserveFocus } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "act4Mobilize" && c.act4?.active) {
      c = { ...c, act4: { ...c.act4, coopMobilize: !c.act4.coopMobilize } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "act4Transfer" && c.act4?.active) {
      const val = Math.max(-1, Math.min(1, Number(arg))) as -1 | 0 | 1;
      c = { ...c, act4: { ...c.act4, gridTransfer: val } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "act4Pass" && c.act4?.active) {
      c = { ...c, act4: { ...c.act4, passSubsidy: !c.act4.passSubsidy } };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "toggleDeckFromModal") {
      page = "";
      deckOpen = true;
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "deckTab") {
      const maxTab = mode === 4 ? 3 : 2;
      deckTab = Math.max(0, Math.min(maxTab, id));
      deckOpen = true;
      audio.play("click");
      render();
      return;
    } else if (cmd === "toggleChain") {
      const res = toggleSupplyChain(c, arg as SupplyChainId);
      if (res.ok) {
        c = res.city;
        audio.play(res.active ? "tech" : "toggle");
      }
      render();
      return;
    } else if (cmd === "retrofitLot") {
      const [locStr, rid] = arg.split(":");
      const res = applyRetrofit(c, Number(locStr), rid as RetrofitId);
      if (res.ok) {
        c = res.city;
        audio.play("build");
        spawnBuildToast(Number(locStr) % 12, {
          title: "二阶改造完成",
          chips: ["★ 已升级"],
          tone: "good",
        });
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "redevelopLot") {
      const loc = Number(arg);
      const wasUsed = c.used === loc;
      const res = redevelopLot(c, loc);
      if (res.ok) {
        c = res.city;
        if (wasUsed && undo) {
          c = reconcileApexAfterUndo(c, undo);
          undo = null;
        }
        c = pruneIneligibleSupplyChains(c);
        selected = -1;
        page = "";
        audio.play("undo");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "openLotModal") {
      page = "lot";
      audio.play("click");
      render();
      return;
    } else if (cmd === "closeTileHud") {
      selected = -1;
      page = "";
      audio.play("click");
      render();
      return;
    } else if (cmd === "acceptCradleOffer") {
      const res = acceptSituationalOffer(c, arg as CradleOfferId);
      if (res.ok) {
        c = res.city;
        ratchetNotice = res.notice;
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "vetoDrift") {
      const res = vetoCradleDrift(c);
      if (res.ok) {
        c = res.city;
        audio.play("win");
      } else {
        audio.play("warn");
      }
      ratchetNotice = res.notice;
      render();
      return;
    } else if (cmd === "resolveClash") {
      const res = resolveClash(c, id as 0 | 1 | 2);
      if (res.ok) {
        c = res.city;
        audio.play("stamp");
      } else {
        audio.play("warn");
      }
      page = "council";
      render();
      return;
    } else if (cmd === "pickConvoy" && mode === 3 && c.campaign) {
      if (c.campaign.unlockedPerks.includes(arg as ConvoyPerkId)) {
        c = {
          ...c,
          campaign: { ...c.campaign, activePerk: arg as ConvoyPerkId },
        };
        audio.play("toggle");
      }
      render();
      return;
    } else if (cmd === "sbFreeBuild" && mode === 4) {
      const lab = c.sandboxLab ?? defaultSandboxLab();
      c = { ...c, sandboxLab: { ...lab, freeBuild: !lab.freeBuild }, used: -1 };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "sbWeather" && mode === 4) {
      const lab = c.sandboxLab ?? defaultSandboxLab();
      c = {
        ...c,
        sandboxLab: {
          ...lab,
          weatherOverride: arg as SandboxLabState["weatherOverride"],
        },
      };
      audio.play("toggle");
      render();
      return;
    } else if (cmd === "sbPreset" && mode === 4) {
      c = applySandboxPreset(
        c,
        arg === "blacklight_megaport" ? "blacklight_megaport" : "garden_commons",
        area,
      );
      audio.play("build");
      render();
      return;
    } else if (cmd === "sbClearWard" && mode === 4) {
      c = applySandboxPreset(c, "clear_ward", area);
      selected = -1;
      audio.play("undo");
      render();
      return;
    } else if (cmd === "sbAllLaws" && mode === 4) {
      c = { ...c, laws: c.laws.map(() => true) };
      audio.play("stamp");
      render();
      return;
    } else if (cmd === "claimCombo") {
      const res = claimCombo(c, arg);
      if (res.claimed) {
        c = res.city;
        audio.play("win");
        cameraControl?.triggerCinema?.(resolveApexCinemaBeat("combo"));
        if (selected >= 0) {
          spawnBuildToast(selected, {
            title: "阵型授牌",
            chips: [`+${res.cashDelta} 资金`],
            tone: "good",
          });
        }
      }
      render();
      return;
    } else if (cmd === "charterWard") {
      const res = charterWard(c, id);
      if (res.ok) {
        c = res.city;
        audio.play("win");
        cameraControl?.triggerCinema?.(resolveApexCinemaBeat("charter"));
        if (id >= 0 && id <= 3) cameraControl?.focusArea?.(id);
      }
      render();
      return;
    } else if (cmd === "acceptCharter") {
      const res = acceptCharter(c, arg);
      if (res.ok) {
        c = res.city;
        audio.play("stamp");
        cameraControl?.triggerCinema?.(resolveApexCinemaBeat("charter"));
      }
      render();
      return;
    } else if (cmd === "edict") {
      const res = triggerEdict(c, id);
      if (res.ok) {
        c = res.city;
        if (id === 2) {
          undo = null;
          page = "";
        }
        audio.play("tech");
        cameraControl?.triggerCinema?.(resolveApexCinemaBeat("edict", id));
      } else {
        audio.play("warn");
      }
      render();
      return;
    } else if (cmd === "acceptPact") {
      const res = acceptCradlePact(c, arg as PactId);
      if (res.ok) {
        c = res.city;
        ratchetNotice = "已签署《摇篮》接管契约（可在第三页签或调度页拔除）。";
        audio.play("stamp");
        cameraControl?.triggerCinema?.(resolveApexCinemaBeat("pact"));
        const offerClip = CRADLE_VOICE_CLIPS[0];
        if (offerClip && !muted) {
          audio.playVoice(offerClip.index, offerClip.dataUri, () => render());
        }
      }
      render();
      return;
    } else if (cmd === "forceUnplug") {
      const res = forceUnplugCradle(c);
      if (res.ok) c = res.city;
      ratchetNotice = res.notice;
      audio.play(res.ok ? "toggle" : "warn");
      if (res.ok) {
        const clean = res.notice.includes("合法接管");
        cameraControl?.triggerCinema?.(resolveApexCinemaBeat(clean ? "unplug_clean" : "unplug_pain"));
      }
      if (res.ok && !muted) {
        const warnClip = CRADLE_VOICE_CLIPS[1];
        if (warnClip) {
          audio.playVoice(warnClip.index, warnClip.dataUri, () => render());
        }
      }
      render();
      return;
    } else if (cmd === "origin" && mode === 0 && c.day === 1 && c.used === -1) {
      const kind = ORIGIN_ORDER[id] ?? "standard";
      const dyn = Boolean(c.tide?.dynamic);
      c = applyOrigin(newCity(0, c.seed), kind, dyn);
      undo = null;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
      audio.play("click");
      render();
      return;
    } else if (cmd === "toggleDynamic" && mode === 0 && c.day === 1) {
      c = {
        ...c,
        tide: {
          origin: c.tide?.origin ?? "standard",
          dynamic: !c.tide?.dynamic,
        },
      };
      page = "intro";
      audio.play("toggle");
      render();
      return;
    }
    if (
      cmd !== "playVoice" &&
      cmd !== "playClip" &&
      cmd !== "playCast" &&
      cmd !== "playVote" &&
      cmd !== "playAct" &&
      cmd !== "playActFour" &&
      cmd !== "playCradle" &&
      cmd !== "toggle" &&
      cmd !== "off" &&
      cmd !== "statOff" &&
      cmd !== "resumeAll" &&
      cmd !== "statResumeAll" &&
      cmd !== "law" &&
      cmd !== "prescribe" &&
      cmd !== "deal" &&
      cmd !== "resolve"
    )
      audio.play("click");
    if (
      [
        "close",
        "resolve",
        "next",
        "end",
        "inspectGrid",
        "visit",
        "epilogue",
        "dossier",
        "log",
        "people",
        "trade",
        "foundry",
        "chapter",
        "again",
        "same",
        "fresh",
        "reset",
        "modes",
        "saveTransfer",
        "intro",
        "pause",
        "worldGuide",
        "restartTutorial",
        "witness",
        "witnessMove",
        "witnessToday",
        "bubble",
      ].includes(cmd)
    ) {
      audio.stopVoice();
    }
    if (cmd === "playCast") {
      const clip = CAST_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playVote") {
      const clip = VOTE_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playAct") {
      const clip = ACT_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playActFour") {
      const clip = ACT4_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playCradle") {
      const clip = CRADLE_VOICE_CLIPS[id];
      if (clip) audio.playVoice(clip.index, clip.dataUri, () => render());
    } else if (cmd === "playVoice") {
      const clip = VOICE_CLIPS[id];
      if (clip) audio.playVoice(id, clip.dataUri, () => render());
    } else if (cmd === "playClip") {
      audio.playVoiceById(id, () => render());
    } else if ((cmd === "walk" || cmd === "relocate") && mode === 0) {
      buildLens = -1;
      walkReturn = "family";
      page = cmd;
    } else if (
      (cmd === "witness" ||
        cmd === "witnessMove" ||
        cmd === "witnessToday") &&
      mode === 0
    ) {
      buildLens = -1;
      member = Math.max(0, Math.min(2, id));
      recordDay = cmd === "witnessToday" ? 0 : (c.log.at(-1)?.day ?? 0);
      walkReturn = "report";
      page = cmd === "witnessMove" ? "relocate" : "walk";
    } else if (cmd === "bubble") {
      const bb = activeBubbles[id];
      if (!bb) return;
      const a = bb.action;
      if (a.type === "preview") {
        area = a.area; selected = a.tile; preview = a.block; layer = 0; buildLens = -1; page = "preview";
      } else if (a.type === "modal") {
        if (a.page === "dossier" && mode === 0) {
          if (c.day === 9) { c.dossier ??= defaultDossier(); c.dossier.day9Visited = true; }
          if (c.day >= 15) { c.dossier ??= defaultDossier(); c.dossier.day15Visited = true; }
        }
        page = a.page;
        if (page === "council") autoPlayCouncilVoice();
      } else if (a.type === "resident") {
        area = a.area; selected = a.tile; layer = 5; page = "resident";
        const rWho = [10, 1, 3].indexOf(a.tile);
        if (rWho >= 0 && CAST_VOICE_CLIPS[rWho]) autoPlayClip(CAST_VOICE_CLIPS[rWho].index);
      } else if (a.type === "family") {
        member = a.member; recordDay = 0; epiloguePick = -1; page = "family";
      } else if (a.type === "witness" && mode === 0) {
        buildLens = -1; member = Math.max(0, Math.min(2, a.member));
        recordDay = c.log.at(-1)?.day ?? 0; walkReturn = "map";
        page = a.relocate ? "relocate" : "walk";
      }
    } else if (cmd === "returnFamily") {
      if (walkReturn === "act4") {
        walkReturn = "family";
        page = c.act4?.completed ? "act4Result" : "result";
      } else if (walkReturn === "report") {
        walkReturn = "family";
        page = "report";
      } else if (walkReturn === "map") {
        walkReturn = "family";
        page = "";
        selected = -1;
      } else if (page === "xiaomanWalk") {
        page = c.act4?.completed ? "act4Result" : "result";
      } else {
        page = "family";
      }
    }
    else if (cmd === "respond") {
      c = respond(c, id);
      page = "council";
    } else if (cmd === "family" || cmd === "switchFamily") {
      member = id;
      epiloguePick = -1;
      if (cmd === "family") recordDay = 0;
      page = "family";
    } else if (cmd === "record") {
      recordDay = id;
    } else if (cmd === "fund" && mode === 4) c.cash += 500;
    else if (cmd === "unlock" && mode === 4)
      c.tech = c.tech.includes(id)
        ? c.tech.filter((k) => k !== id)
        : [...c.tech, id];
    else if (cmd === "visitArea") {
      area = id;
      lookCity = -1;
    } else if (cmd === "visit") {
      buildLens = -1;
      layer = 0;
      lookCity = -1;
      page = "visit";
      selected = -1;
    } else if (cmd === "layer") {
      if (id > 0) buildLens = -1;
      layer = id;
      lookCity = -1;
      page = "";
      selected = -1;
    } else if (cmd === "lens") {
      buildLens = buildLens === id ? -1 : id;
      layer = 0;
      lookCity = -1;
      page = "";
      selected = -1;
    } else if (cmd === "lensOff") {
      buildLens = -1;
    } else if (cmd === "area") {
      area = id;
      lookCity = -1;
      activeFieldSpot = "";
      page = "";
      selected = -1;
    } else if (cmd === "close") {
      page = "";
      lookCity = -1;
      selected = -1;
      walkReturn = "family";
    } else if (cmd === "audio") {
      muted = !muted;
      audio.setMuted(muted);
    } else if (cmd === "music") {
      audio.setMusicMuted(!audio.isMusicMuted());
    } else if (cmd === "autovoice") {
      audio.setAutoVoiceEnabled(!audio.isAutoVoiceEnabled());
    } else if (cmd === "cc") {
      audio.setCaptionsEnabled(!audio.isCaptionsEnabled());
    } else if (cmd === "toggleImmersion") {
      toggleImmersionMode();
      audio.play("toggle");
    } else if (cmd === "storylet" && mode === 0 && arg) {
      c = resolveStorylet(c, arg, id === 1 ? 1 : 0).city;
      audio.play("stamp");
    } else if (cmd === "chapterDecree" && mode === 3) {
      c = triggerChapterDecree(c);
      audio.play("stamp");
    } else if (cmd === "saveTransfer") {
      saveMsg = "";
      saveErr = false;
      page = "saveTransfer";
    } else if (
      handleGovSaveCmd(cmd, mode, key, modal, audio, (msg, err, loaded) => {
        if (loaded) {
          ({ c, area, muted, undo } = loaded);
          audio.setMuted(Boolean(muted));
          selected = -1;
          buildLens = -1;
          lawCoach = null;
        }
        saveMsg = msg;
        saveErr = err;
        page = "saveTransfer";
        render();
      })
    ) {
      return;
    } else if (cmd === "stat") {
      page = "stat" + Math.max(0, Math.min(3, id));
    } else if (cmd === "statOff") {
      c.off[id] = !c.off[id];
      audio.play("toggle");
    } else if (cmd === "statResumeAll" || cmd === "resumeAll") {
      c.off.fill(false);
      audio.play("toggle");
    } else if (cmd === "jumpLot") {
      area = Math.floor(id / 12);
      selected = id % 12;
      layer = 0;
      lookCity = -1;
      page = "";
    } else if (["chapter", "again", "same", "fresh"].includes(cmd)) {
      const nextCarry =
        mode === 3 && cmd === "chapter"
          ? recordCampaignChapterWin(c)
          : mode === 3 && cmd === "same"
            ? c.campaign
            : undefined;
      c = newCity(
        mode,
        cmd === "same"
          ? c.seed
          : fixedSeed()
            ? (c.seed % 100000) + 1
            : seed(),
        mode === 3 && cmd !== "again"
          ? c.chapter + Number(cmd === "chapter")
          : 0,
      );
      if (nextCarry) c.campaign = nextCarry;
      undo = null;
      area = 0;
      layer = 0;
      selected = -1;
      epiloguePick = -1;
      treatyFocus = 0;
      treatyLens = -1;
      lookCity = -1;
      buildLens = -1;
      walkReturn = "family";
      lawCoach = null;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
      autoPlayWelcome();
    } else if (cmd === "preview") {
      preview = id;
      page = "preview";
    } else if (cmd === "recommend") {
      const next = plan(c);
      if (next) {
        area = Math.floor(next.used / 12);
        selected = next.used % 12;
        preview = next.grid[next.used];
        page = "preview";
      }
    } else if (cmd === "build") {
      const before = c;
      const builtLocal = selected;
      const builtLoc = idx;
      const builtKind = preview;
      const next = construct(c, idx, preview);
      if (next) {
        undo = structuredClone(c);
        c = next;
        buildLens = -1;
        pendingBuiltTile = builtLocal;
        page = "";
        selected = -1;
        audio.play("build");
        spawnBuildToast(builtLocal, formatStandardBuildToast(before, next, builtKind));
        if (
          mode === 0 &&
          !isTutorialSkipped("standard") &&
          !isBuildCoachMuted("standard")
        ) {
          const analysis = analyzeStandardBuildChoice(
            before,
            c,
            builtKind,
            builtLoc,
          );
          render();
          openBuildAnalysisDialog(analysis, {
            onUndo: () => act("undo"),
            onMute: () => setBuildCoachMuted("standard", true),
          });
          return;
        }
      }
    } else if (cmd === "undo" && undo && c.used >= 0) {
      closeBuildAnalysisDialog();
      const usedLoc = c.used;
      // Pre-1.3 saves paid the base price, including on slopes.
      c.cash += c.paid ?? prices[c.grid[usedLoc]];
      c.paid = 0;
      c.grid[usedLoc] = undo.grid[usedLoc];
      c.off[usedLoc] = undo.off[usedLoc];
      c.used = -1;
      const curRet = c.evo?.retrofits?.[usedLoc];
      const oldRet = undo.evo?.retrofits?.[usedLoc];
      if (c.evo && curRet && curRet !== oldRet) {
        const rCost = mode === 4 ? 0 : (getRetrofitSpec(curRet)?.cost ?? 0);
        const nextRetrofits = { ...c.evo.retrofits };
        if (oldRet) nextRetrofits[usedLoc] = oldRet;
        else delete nextRetrofits[usedLoc];
        c.cash += rCost;
        c.evo = {
          ...c.evo,
          retrofits: nextRetrofits,
          lastRetrofitDay: undo.evo?.lastRetrofitDay ?? 0,
        };
      }
      c = reconcileApexAfterUndo(c, undo);
      c = pruneIneligibleSupplyChains(c);
      undo = null;
      audio.play("undo");
    } else if (cmd === "toggle" || cmd === "off") {
      const i = cmd === "off" ? id : idx;
      c.off[i] = !c.off[i];
      audio.play("toggle");
    } else if (cmd === "law") {
      const before = structuredClone(c);
      c.laws[id] = !c.laws[id];
      audio.play("stamp");
      if (
        mode === 0 &&
        !isTutorialSkipped("standard") &&
        !isBuildCoachMuted("standard")
      ) {
        lawCoach = {
          lawId: id,
          analysis: analyzeStandardLawChoice(before, c, id),
        };
        render();
        modal.scrollTop = 0;
        return;
      } else {
        lawCoach = null;
      }
    } else if (cmd === "prescribe") {
      const before = structuredClone(c);
      if (!c.laws[id]) c.laws[id] = true;
      audio.play("stamp");
      page = "laws";
      if (
        mode === 0 &&
        !isTutorialSkipped("standard") &&
        !isBuildCoachMuted("standard")
      ) {
        lawCoach = {
          lawId: id,
          analysis: analyzeStandardLawChoice(before, c, id),
        };
      } else {
        lawCoach = null;
      }
      render();
      modal.scrollTop = 0;
      return;
    } else if (cmd === "undoLaw" && lawCoach) {
      c.laws[lawCoach.lawId] = !c.laws[lawCoach.lawId];
      lawCoach = null;
      audio.play("undo");
      page = "laws";
    } else if (cmd === "okLaw") {
      lawCoach = null;
      page = "laws";
    } else if (cmd === "muteCoach") {
      setBuildCoachMuted("standard", true);
      lawCoach = null;
      page = "laws";
    } else if (cmd === "deal") {
      const i = Math.floor(id / 10),
        v = id % 10;
      const fee = c.contracts[i] === 1 && v !== 1 ? treatyExitFee(c, c.contracts[i]) : 0;
      if (fee) c.cash -= fee;
      c.contracts[i] = v;
      if (mode === 0) {
        c.treaties = recordTreatyChange(c, i, v as TreatyTier, fee);
      }
      audio.play("stamp");
    } else if (cmd === "foundry" && mode === 0) {
      page = "foundry";
    } else if (cmd === "foundryRoute" && mode === 0) {
      const routes: FoundryRoute[] = ["balanced", "quota", "apprentice", "central"];
      c.foundry ??= defaultFoundry();
      c.foundry.route = routes[id] ?? "balanced";
      page = "foundry";
    } else if (cmd === "foundryExclusive" && mode === 0) {
      c.foundry ??= defaultFoundry();
      c.foundry.exclusiveDispatch = !c.foundry.exclusiveDispatch;
      page = "foundry";
    } else if (cmd === "blueprint" && mode === 0) {
      const choicesBP: BlueprintChoice[] = ["public", "license", "coop"];
      const res = applyBlueprintChoice(c, choicesBP[id] ?? "public");
      c.foundry = res.foundry;
      c.cash += res.cashDelta;
      page = "foundry";
    } else if (cmd === "inspectFoundry" && mode === 0) {
      area = 0;
      layer = 0;
      lookCity = -1;
      selected = -1;
      page = "visit";
    } else if (cmd === "lookCity" && mode === 0) {
      lookCity = Math.max(0, Math.min(2, id));
      selected = -1;
      layer = 0;
      page = "visit";
    } else if (cmd === "applyHeir" && mode === 0 && c.day === 1 && c.used === -1) {
      const archived = loadArchivedLegacy();
      const kind = INHERITANCE_ORDER[id] ?? "blueprint";
      c = applyInheritance(newCity(0, c.seed), kind, archived);
      undo = null;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
    } else if (cmd === "clearHeir" && mode === 0 && c.day === 1 && c.used === -1) {
      c = newCity(0, c.seed);
      undo = null;
      page = "intro";
    } else if (cmd === "launchHeir" && mode === 0) {
      const archived = saveArchivedLegacy(c);
      const kind = INHERITANCE_ORDER[id] ?? "blueprint";
      c = applyInheritance(newCity(0, seed()), kind, archived);
      undo = null;
      area = 0;
      layer = 0;
      selected = -1;
      epiloguePick = -1;
      treatyFocus = 0;
      treatyLens = -1;
      lookCity = -1;
      deckOpen = false;
      ratchetNotice = "";
      page = "intro";
    } else if (cmd === "exitPreview" && mode === 0) {
      lookCity = -1;
      treatyFocus = Math.max(0, Math.min(2, id));
      page = "treatyDetail";
    } else if (cmd === "trade") {
      lookCity = -1;
      page = "trade";
    } else if (cmd === "renewTreaty" && mode === 0) {
      const ci = Math.max(0, Math.min(2, id));
      c.treaties = recordTreatyRenewal(c, ci, "renew");
      treatyFocus = ci;
      page = "treatyDetail";
    } else if (cmd === "rejectTreaty" && mode === 0) {
      const ci = Math.max(0, Math.min(2, id));
      c.treaties = recordTreatyRenewal(c, ci, "reject");
      treatyFocus = ci;
      page = "treatyDetail";
    } else if (cmd === "mapTreaty" && mode === 0) {
      const ci = Math.max(0, Math.min(2, id));
      treatyLens = treatyLens === ci ? -1 : ci;
      lookCity = -1;
      layer = 0;
      selected = -1;
      page = "";
    } else if (cmd === "more" || cmd === "less")
      c.levels[id] += cmd === "more" ? 4 : -4;
    else if (cmd === "suggest")
      c.levels = economy({ ...c, ai: 4 }).allocation.map(
        (n) => Math.floor(n / 4) * 4,
      );
    else if (cmd === "zero") c.levels.fill(0);
    else if (cmd === "ai") {
      const res = changeAiWithRatchet(c, id);
      c = res.city;
      ratchetNotice = res.notice;
      audio.play(res.blocked ? "warn" : "toggle");
      if (res.blocked) cameraControl?.triggerCinema?.(resolveApexCinemaBeat("ratchet_block"));
      if (res.blocked && !muted) {
        const warnClip = CRADLE_VOICE_CLIPS[1];
        if (warnClip) {
          audio.playVoice(warnClip.index, warnClip.dataUri, () => render());
        }
      }
    }
    else if (cmd === "tech") {
      const before = structuredClone(c);
      c.tech.push(id);
      page = "";
      audio.play("tech");
      if (
        mode === 0 &&
        !isTutorialSkipped("standard") &&
        !isBuildCoachMuted("standard")
      ) {
        const analysis = analyzeStandardTechChoice(before, c, id);
        render();
        openBuildAnalysisDialog(analysis, {
          onUndo: () => {
            c.tech = c.tech.filter((k) => k !== id);
            page = "tech";
            render();
          },
          onMute: () => setBuildCoachMuted("standard", true),
        });
        return;
      }
    } else if (cmd === "check") {
      c.investigated = true;
      if (mode === 0) {
        c.dossier ??= defaultDossier();
        c.dossier.day14MeterChecked = true;
      }
    } else if (cmd === "roster" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day8RosterChecked = true;
    } else if (cmd === "opinions" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day11OpinionsChecked = true;
    } else if (cmd === "elevator" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day11ElevatorChecked = true;
    } else if (cmd === "elevPolicy" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.elevatorPolicy = id === 2 ? "platform_auto" : "recheck_window";
    } else if (cmd === "training" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day17TrainingChecked = true;
    } else if (cmd === "trainPolicy" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.trainingPolicy = id === 2 ? "keep_overlap" : "stagger_subsidy";
    } else if (cmd === "keeper" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.day14KeeperAsked = true;
    } else if (cmd === "protocol" && mode === 0) {
      c.dossier ??= defaultDossier();
      c.dossier.protocol = id === 2 ? "override" : "cosign";
    } else if (cmd === "dossier" && mode === 0) {
      if (c.day === 9) {
        c.dossier ??= defaultDossier();
        c.dossier.day9Visited = true;
      }
      if (c.day >= 15) {
        c.dossier ??= defaultDossier();
        c.dossier.day15Visited = true;
      }
      page = "dossier";
    } else if (cmd === "inspectGrid" && mode === 0) {
      layer = 3;
      selected = 3;
      page = "";
    } else if (cmd === "resolve") {
      c = decide(c, id);
      page = "";
      undo = null;
      audio.play("stamp");
    } else if (cmd === "epilogue" && mode === 0) {
      page = "epilogue";
      autoPlayActiveEpilogue();
    } else if ((cmd === "pickEpilogue" || cmd === "openEpilogue") && mode === 0) {
      epiloguePick = id;
      page = "epilogue";
      autoPlayActiveEpilogue();
    } else if (cmd === "visitObject" && mode === 0) {
      const target = evaluateEpilogues(c, member, epiloguePick).active;
      if (target) {
        area = target.area;
        selected = target.lot;
      }
      layer = 0;
      page = "visit";
    } else if (cmd === "end") {
      c = ratify(c, id);
      epiloguePick = -1;
      page = "result";
      audio.play("win");
      autoPlayActiveEpilogue();
    } else if (cmd === "next") {
      closeBuildAnalysisDialog();
      const q = issue(c);
      if (breakthrough(c)) page = "tech";
      else if (isIssuePending(c, q)) {
        page = "issue";
        cameraControl?.triggerCinema?.(resolveApexCinemaBeat("crisis"));
        autoPlayCrisisVoice(q);
      } else if (blocker(c))
        page = c.cash + economy(c).budget < 0 ? "laws" : "dispatch";
      else {
        const proposed = c.ai === 5 ? plan(c) : null;
        if (proposed && !blocker(proposed)) c = proposed;
        c = settle(c);
        const settledRow = c.log.at(-1);
        pendingBuiltTile = -2;
        if (settledRow) spawnWeekSailBanner(settledRow.day, settledRow.cargo, settledRow.stores);
        undo = null;
        buildLens = -1;
        selected = -1;
        audio.play("day");
        page =
          c.day > duration(c)
            ? c.act4?.active
              ? "act4Result"
              : "vote"
            : "report";
        if (page === "vote") {
          autoPlayClip(241);
        } else if (page === "act4Result") {
          autoPlayClip(112);
        } else if (mode === 0 && (c.day === 7 || c.day === 14)) {
          autoPlayClip(c.day === 7 ? 106 : 107);
        }
      }
    } else if (cmd === "skipTutorial") {
      setTutorialSkipped("standard", true);
      lawCoach = null;
      closeBuildAnalysisDialog();
    } else if (cmd === "restartTutorial") {
      setTutorialSkipped("standard", false);
      setBuildCoachMuted("standard", false);
      page = "";
    } else if (cmd === "worldGuide") {
      page = "worldGuide";
    } else if (cmd === "actBrief" && mode === 0) {
      page = "act";
    } else {
      page = cmd;
      if (page === "intro") autoPlayWelcome();
      if (page === "council") autoPlayCouncilVoice();
    }
    render();
  }
  document.onclick = (e) => {
    if ((e.target as HTMLElement).closest("a[href]")) audio.stopVoice();
    const btnEl = (e.target as HTMLElement).closest("button");
    const cmd = btnEl?.dataset.cmd;
    if (cmd) act(cmd, btnEl?.dataset.arg ?? "");
  };
  modal.oncancel = (e) => {
    e.preventDefault();
    act("close");
  };
  modal.addEventListener("pointerover", (e) => {
    if (page !== "lot") return;
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>("button.lot-build-card[data-cmd^='preview']");
    if (btn) pushGhostPreview(Number(btn.dataset.cmd!.slice(7)));
  });
  modal.addEventListener("pointerleave", () => {
    if (page === "lot" && hoverPreview >= 0) pushGhostPreview(-1);
  });
  modal.addEventListener("click", (e) => {
    if (e.target === modal && (page === "lot" || page === "preview" || page === "report")) {
      act("close");
    }
  });
  document.addEventListener("change", (e) => {
    const input = e.target as HTMLInputElement | null;
    if (!input || !input.matches("input[data-save-file]")) return;
    const file = input.files?.[0];
    input.value = "";
    if (!file) return;
    handleGovSaveFileChange(file, key, modal, audio, (msg, err, loaded) => {
      if (loaded) {
        ({ c, area, muted, undo } = loaded);
        audio.setMuted(Boolean(muted));
        selected = -1;
        buildLens = -1;
        lawCoach = null;
      }
      saveMsg = msg;
      saveErr = err;
      page = "saveTransfer";
      render();
    });
  });
  attachGovShortcuts({
    modal,
    mainEl: get("main"),
    mode,
    camera: cameraControl,
    act,
    getState: () => ({
      page,
      lookCity,
      layer,
      hasUndo: !!undo,
      used: c.used,
      day: c.day,
      maxDay: duration(c),
      maxLayer: upcoming(c) ? 7 : 6,
    }),
  });
  window.addEventListener("portsim:xiaoman-phase", (ev) => {
    const ph = Number((ev as CustomEvent<number>).detail ?? 0);
    if (!Number.isFinite(ph) || page !== "xiaomanWalk") return;
    if (Math.abs(ph - xiaomanPhase) < 0.005) return;
    xiaomanPhase = ph;
    const xmHost = document.getElementById("xiaomanMemoryHost");
    if (xmHost && mode === 0 && c.final >= 0) {
      xmHost.hidden = false;
      xmHost.innerHTML = renderXiaoManMemoryOverlay(c, xiaomanPhase, audio.activeVoiceId());
    }
  });
  render();
  if (page === "intro") autoPlayWelcome();
  return (i: number) => {
    if (i >= 100 && i <= 103) {
      if (page === "walk" || page === "relocate") return;
      const target = i - 100;
      act(page === "visit" ? "visitArea" + target : "area" + target);
      cameraControl?.focusArea?.(target);
      return;
    }
    if (i < 0 || page === "walk" || page === "relocate" || c.day > duration(c))
      return;
    activeFieldSpot = "";
    selected = i;
    const loc = area * 12 + i;
    if (
      buildLens >= 0 &&
      c.used === -1 &&
      layer === 0 &&
      choices(c, loc).includes(buildLens) &&
      buildPrice(c, loc, buildLens) <= c.cash
    ) {
      preview = buildLens;
      page = "preview";
    } else if (layer === 5 && [10, 1, 3].includes(i)) {
      page = "resident";
      const rWho = [10, 1, 3].indexOf(i);
      if (rWho >= 0 && CAST_VOICE_CLIPS[rWho]) autoPlayClip(CAST_VOICE_CLIPS[rWho].index);
    } else if (
      layer === 0 &&
      c.grid[loc] >= 0 &&
      c.grid[loc] !== 6
    ) {
      deckOpen = false;
      page = "";
    } else {
      page = "lot";
    }
    render();
  };
}
