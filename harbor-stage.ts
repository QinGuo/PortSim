import * as T from "three";
import { wardToWorld } from "./relief.ts";
import type { FieldSpot, LongTermEvidenceId } from "./field-ops.ts";

export interface Act4VisualHint {
  active: boolean;
  regime: number;
  custodyWards: number[];
  gateUpgrade: boolean;
}

export interface HarborStageRig {
  fieldSpotLayer: HTMLDivElement;
  syncFieldSpots: (
    spots: FieldSpot[] | undefined,
    activeSpotId: string,
    show: boolean,
  ) => void;
  projectFieldSpots: (
    projectLocal: (lx: number, ly: number, lz: number) => { x: number; y: number; visible: boolean },
    width: number,
    height: number,
    lotScreenPts?: { x: number; y: number }[],
  ) => void;
  updateProps: (
    t: number,
    remedies: Partial<Record<LongTermEvidenceId, boolean>> | undefined,
    evidencesActive: boolean,
    hasDriftOrMulti: boolean,
    act4: Act4VisualHint | undefined,
    skylineArea: number,
    cityVisible: boolean,
  ) => void;
  dispose: () => void;
}

export function createHarborStageRig(
  parent: HTMLElement,
  activeStage: T.Group,
  cityStage: T.Group,
  ink: number,
  cream: number,
  amber: number,
): HarborStageRig {
  // 1. Non-modal DOM field-spot markers layer (projected from 3D world positions)
  const fieldSpotLayer = document.createElement("div");
  fieldSpotLayer.className = "field-spot-layer";
  fieldSpotLayer.hidden = true;
  parent.insertBefore(fieldSpotLayer, document.querySelector("#goal"));

  let currentSpots: FieldSpot[] = [];
  let spotButtons: HTMLButtonElement[] = [];

  const ensureButtons = (count: number) => {
    while (spotButtons.length < count) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "field-spot";
      b.dataset.cmd = "fieldSpot";
      fieldSpotLayer.append(b);
      spotButtons.push(b);
    }
    spotButtons.forEach((b, i) => {
      b.hidden = i >= count;
    });
  };

  // 2. GDD §12.3 3D micro-props on activeStage (zero textures)
  const slateMat = new T.MeshStandardMaterial({ color: ink, roughness: 0.48, metalness: 0.35 });
  const creamMat = new T.MeshStandardMaterial({ color: cream, roughness: 0.56, metalness: 0.06 });
  const screenGlowMat = new T.MeshBasicMaterial({ color: 0x45e6df });
  const benchLampMat = new T.MeshBasicMaterial({ color: amber });

  // Harbor同频播报屏 (3.2, 0.062, 6.15)
  const screenProp = new T.Group();
  screenProp.name = "HarborBroadcastScreen";
  screenProp.position.set(3.2, 0.062, 6.15);
  screenProp.visible = false;
  const scPole = new T.Mesh(new T.BoxGeometry(0.08, 0.62, 0.08), slateMat);
  scPole.position.y = 0.31;
  const scFrame = new T.Mesh(new T.BoxGeometry(0.56, 0.34, 0.06), slateMat);
  scFrame.position.y = 0.68;
  const scPanel = new T.Mesh(new T.BoxGeometry(0.46, 0.24, 0.02), screenGlowMat);
  scPanel.position.set(0, 0.68, 0.032);
  screenProp.add(scPole, scFrame, scPanel);
  activeStage.add(screenProp);

  // 维修间手动复位台 (-6.8, 0.062, 5.6)
  const benchProp = new T.Group();
  benchProp.name = "ManualResetBench";
  benchProp.position.set(-6.8, 0.062, 5.6);
  benchProp.visible = false;
  const bnTop = new T.Mesh(new T.BoxGeometry(0.66, 0.07, 0.36), creamMat);
  bnTop.position.y = 0.34;
  const bnLegL = new T.Mesh(new T.BoxGeometry(0.07, 0.34, 0.28), slateMat);
  bnLegL.position.set(-0.24, 0.17, 0);
  const bnLegR = new T.Mesh(new T.BoxGeometry(0.07, 0.34, 0.28), slateMat);
  bnLegR.position.set(0.24, 0.17, 0);
  const bnLamp = new T.Mesh(new T.SphereGeometry(0.065, 8, 6), benchLampMat);
  bnLamp.position.set(0, 0.44, 0);
  benchProp.add(bnTop, bnLegL, bnLegR, bnLamp);
  activeStage.add(benchProp);

  // 3. Stage 2 · Act IV 3D DualGridFerryGate (1.45, 0.062, 5.85) on activeStage
  const ferryGate = new T.Group();
  ferryGate.name = "DualGridFerryGate";
  ferryGate.position.set(1.45, 0.062, 5.85);
  ferryGate.visible = false;
  const gatePillarGeo = new T.BoxGeometry(0.11, 0.88, 0.11);
  const gateLeft = new T.Mesh(gatePillarGeo, slateMat);
  gateLeft.position.set(-0.42, 0.44, 0);
  const gateRight = new T.Mesh(gatePillarGeo, slateMat);
  gateRight.position.set(0.42, 0.44, 0);
  const gateBeam = new T.Mesh(new T.BoxGeometry(0.98, 0.14, 0.16), slateMat);
  gateBeam.position.set(0, 0.90, 0);
  const gateMatL = new T.MeshBasicMaterial({ color: 0x45e6df });
  const gateMatR = new T.MeshBasicMaterial({ color: amber });
  const gateStripL = new T.Mesh(new T.BoxGeometry(0.36, 0.06, 0.19), gateMatL);
  gateStripL.position.set(-0.20, 0.90, 0);
  const gateStripR = new T.Mesh(new T.BoxGeometry(0.36, 0.06, 0.19), gateMatR);
  gateStripR.position.set(0.20, 0.90, 0);
  ferryGate.add(gateLeft, gateRight, gateBeam, gateStripL, gateStripR);
  activeStage.add(ferryGate);

  // 4. Stage 2 · Act IV Dual-Grid Ward Perimeter Rings on cityStage
  const wardRingGeo = new T.RingGeometry(8.9, 9.45, 48);
  wardRingGeo.rotateX(-Math.PI / 2);
  const wardRingMats = [0, 1, 2, 3].map(
    () =>
      new T.MeshBasicMaterial({
        color: 0x45e6df,
        transparent: true,
        opacity: 0.42,
        side: T.DoubleSide,
        depthWrite: false,
      }),
  );
  const wardRings = [0, 1, 2, 3].map((w) => {
    const [wx, wz] = wardToWorld(w, 0, 0);
    const ring = new T.Mesh(wardRingGeo, wardRingMats[w]);
    ring.position.set(wx, 0.14, wz);
    ring.visible = false;
    cityStage.add(ring);
    return ring;
  });

  function syncFieldSpots(
    spots: FieldSpot[] | undefined,
    activeSpotId: string,
    show: boolean,
  ) {
    currentSpots = show && spots?.length ? spots : [];
    fieldSpotLayer.hidden = currentSpots.length === 0;
    ensureButtons(currentSpots.length);
    currentSpots.forEach((sp, i) => {
      const b = spotButtons[i];
      b.dataset.arg = sp.id;
      b.dataset.spotKind = sp.kind;
      b.className = `field-spot tone-${sp.tone}${sp.id === activeSpotId ? " active" : ""}`;
      b.textContent = `${sp.icon} ${sp.label}`;
      b.setAttribute("aria-label", `${sp.label}：${sp.sub}`);
    });
  }

  function projectFieldSpots(
    projectLocal: (lx: number, ly: number, lz: number) => { x: number; y: number; visible: boolean },
    width: number,
    height: number,
    lotScreenPts: { x: number; y: number }[] = [],
  ) {
    if (fieldSpotLayer.hidden || !currentSpots.length || !width || !height) return;
    const placed: { cx: number; cy: number }[] = [];
    currentSpots.forEach((sp, i) => {
      const b = spotButtons[i];
      if (!b) return;
      const pt = projectLocal(sp.localX, sp.localY, sp.localZ);
      const padX = 54;
      const padY = 48;
      if (
        !pt.visible ||
        pt.x < -padX ||
        pt.x > width + padX ||
        pt.y < -padY ||
        pt.y > height + padY
      ) {
        b.style.opacity = "0";
        b.style.pointerEvents = "none";
        return;
      }
      let cx = Math.max(48, Math.min(width - 48, pt.x));
      let cy = Math.max(48, Math.min(height - 56, pt.y));
      // 2-pass repulsion away from all 12 lot pins & earlier field spots
      for (let pass = 0; pass < 2; pass++) {
        for (const lp of lotScreenPts) {
          if (Math.abs(cx - lp.x) < 54 && Math.abs(cy - 12 - lp.y) < 28) {
            cy += cy - 12 >= lp.y ? 26 : -26;
          }
        }
        for (const prev of placed) {
          if (Math.abs(cx - prev.cx) < 84 && Math.abs(cy - prev.cy) < 26) {
            cy += cy >= prev.cy ? 26 : -26;
          }
        }
        cy = Math.max(48, Math.min(height - 56, cy));
      }
      placed.push({ cx, cy });
      b.style.opacity = "1";
      b.style.pointerEvents = "auto";
      b.style.transform = `translate(${cx.toFixed(1)}px, ${cy.toFixed(1)}px) translate(-50%, -100%)`;
    });
  }

  function updateProps(
    t: number,
    remedies: Partial<Record<LongTermEvidenceId, boolean>> | undefined,
    evidencesActive: boolean,
    hasDriftOrMulti: boolean,
    act4: Act4VisualHint | undefined,
    _skylineArea: number,
    cityVisible: boolean,
  ) {
    const inOldPort = cityVisible && _skylineArea === 0;
    const showScreen = Boolean(
      inOldPort && (evidencesActive || hasDriftOrMulti || remedies?.harbor_screens),
    );
    screenProp.visible = showScreen;
    if (showScreen) {
      screenGlowMat.color.setHex(
        remedies?.harbor_screens
          ? 0xf5b552
          : Math.sin(t * 2.8) > 0
            ? 0x45e6df
            : 0x1e8e94,
      );
    }
    const showBench = Boolean(inOldPort && remedies?.manual_bench);
    benchProp.visible = showBench;
    if (showBench) {
      benchLampMat.color.setHex(Math.sin(t * 1.9) > -0.2 ? 0xffcf5a : 0xd9922b);
    }

    const act4On = Boolean(cityVisible && act4?.active);
    ferryGate.visible = Boolean(act4On && _skylineArea === 0);
    if (ferryGate.visible && act4) {
      const pulse = 0.5 + 0.5 * Math.sin(t * 2.6);
      if (act4.regime === 0) {
        gateMatL.color.setHex(pulse > 0.3 ? 0x45e6df : 0x249c98);
        gateMatR.color.setHex(0x45e6df);
      } else if (act4.regime === 1) {
        gateMatL.color.setHex(0xf5b552);
        gateMatR.color.setHex(0xe87a58);
      } else if (act4.regime === 2) {
        gateMatL.color.setHex(act4.gateUpgrade ? 0x52e0a4 : 0xffbe4f);
        gateMatR.color.setHex(0x45e6df);
      } else {
        gateMatL.color.setHex(0x45e6df);
        gateMatR.color.setHex(0xf5b552);
      }
    }
    if (act4On && act4) {
      wardRings.forEach((ring, w) => {
        ring.visible = true;
        const isCustody = act4.custodyWards.includes(w);
        wardRingMats[w].color.setHex(isCustody ? 0x45e6df : 0xf5b552);
        wardRingMats[w].opacity = 0.28 + 0.16 * Math.sin(t * 1.8 + w);
      });
    } else {
      wardRings.forEach((ring) => {
        ring.visible = false;
      });
    }
  }

  function dispose() {
    fieldSpotLayer.remove();
    wardRingGeo.dispose();
    wardRingMats.forEach((m) => m.dispose());
    gateMatL.dispose();
    gateMatR.dispose();
    screenGlowMat.dispose();
    benchLampMat.dispose();
    slateMat.dispose();
    creamMat.dispose();
  }

  return {
    fieldSpotLayer,
    syncFieldSpots,
    projectFieldSpots,
    updateProps,
    dispose,
  };
}
