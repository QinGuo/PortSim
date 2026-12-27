import * as T from "three";
import type { State } from "./game.ts";

export interface HarborPropsRig {
  update(s: State, t: number, activeSpotId: string): void;
  dispose(): void;
}

export function createHarborPropsRig(
  activeStage: T.Group,
  ink: number,
  cream: number,
  coral: number,
  amber: number,
): HarborPropsRig {
  // 3D Substation Meter & Breaker Inspection Kiosk on Lot 3 (power) SW corner for 谁能停机 (mode === 0).
  const kiosk = new T.Group();
  kiosk.name = "SubstationInspectionKiosk";
  kiosk.position.set(4.58, 0.062, -2.38);
  kiosk.visible = false;
  const kSlate = new T.MeshStandardMaterial({ color: ink, roughness: 0.48, metalness: 0.35 });
  const kCream = new T.MeshStandardMaterial({ color: cream, roughness: 0.55, metalness: 0.05 });
  const kGlass = new T.MeshStandardMaterial({ color: 0x3b6978, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.62 });
  const kTeal = new T.MeshStandardMaterial({ color: 0x2f9e95, roughness: 0.32, metalness: 0.2 });
  const kOrange = new T.MeshStandardMaterial({ color: 0xe66a3c, roughness: 0.42, metalness: 0.2 });
  const kBrass = new T.MeshStandardMaterial({ color: amber, roughness: 0.28, metalness: 0.65 });
  const kLampMat = new T.MeshBasicMaterial({ color: 0x74ceca });
  const kBase = new T.Mesh(new T.BoxGeometry(0.66, 0.08, 0.46), kSlate);
  kBase.position.y = 0.04;
  kBase.castShadow = kBase.receiveShadow = true;
  const kBody = new T.Mesh(new T.BoxGeometry(0.56, 0.62, 0.34), kSlate);
  kBody.position.y = 0.39;
  kBody.castShadow = kBody.receiveShadow = true;
  const kCap = new T.Mesh(new T.BoxGeometry(0.62, 0.06, 0.40), kCream);
  kCap.position.y = 0.72;
  kCap.castShadow = true;
  const kPipe1 = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.52, 8), kOrange);
  kPipe1.position.set(0.14, 0.66, -0.34);
  kPipe1.rotation.x = Math.PI / 2;
  const kPipe2 = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.52, 8), kTeal);
  kPipe2.position.set(-0.14, 0.66, -0.34);
  kPipe2.rotation.x = Math.PI / 2;
  const kMeterFrame = new T.Mesh(new T.BoxGeometry(0.24, 0.20, 0.04), kCream);
  kMeterFrame.position.set(-0.11, 0.48, 0.175);
  const kMeterGlass = new T.Mesh(new T.BoxGeometry(0.20, 0.16, 0.02), kGlass);
  kMeterGlass.position.set(-0.11, 0.48, 0.192);
  const meterSpinner = new T.Group();
  meterSpinner.position.set(-0.11, 0.48, 0.184);
  const discBar = new T.Mesh(new T.BoxGeometry(0.14, 0.025, 0.015), kOrange);
  const discHub = new T.Mesh(new T.CylinderGeometry(0.022, 0.022, 0.02, 8), kBrass);
  discHub.rotation.x = Math.PI / 2;
  meterSpinner.add(discBar, discHub);
  const kBeacon = new T.Mesh(new T.CylinderGeometry(0.055, 0.065, 0.10, 10), kLampMat);
  kBeacon.position.set(0.16, 0.80, 0);
  const rosterBoard = new T.Group();
  const rBack = new T.Mesh(new T.BoxGeometry(0.03, 0.30, 0.22), new T.MeshStandardMaterial({ color: 0x8b5d3b, roughness: 0.7 }));
  const rSheet = new T.Mesh(new T.BoxGeometry(0.02, 0.24, 0.18), kCream);
  rSheet.position.x = -0.02;
  const rHeader = new T.Mesh(new T.BoxGeometry(0.016, 0.04, 0.14), kOrange);
  rHeader.position.set(-0.028, 0.08, 0);
  rosterBoard.position.set(-0.30, 0.42, 0.02);
  rosterBoard.add(rBack, rSheet, rHeader);
  const knifePivot = new T.Group();
  knifePivot.position.set(0.15, 0.36, 0.19);
  const leverArm = new T.Mesh(new T.BoxGeometry(0.035, 0.22, 0.035), kOrange);
  leverArm.position.y = 0.11;
  const leverGrip = new T.Mesh(new T.CylinderGeometry(0.03, 0.03, 0.10, 8), kCream);
  leverGrip.rotation.z = Math.PI / 2;
  leverGrip.position.y = 0.22;
  knifePivot.add(leverArm, leverGrip);
  const auditSealPlaque = new T.Group();
  const sealBase = new T.Mesh(new T.BoxGeometry(0.16, 0.12, 0.026), kTeal);
  const sealStrip = new T.Mesh(new T.BoxGeometry(0.12, 0.04, 0.030), kCream);
  sealStrip.position.y = 0.015;
  auditSealPlaque.position.set(-0.11, 0.25, 0.182);
  auditSealPlaque.add(sealBase, sealStrip);
  const manualWrenchRack = new T.Group();
  const wShaft = new T.Mesh(new T.CylinderGeometry(0.018, 0.018, 0.26, 8), kBrass);
  const wCross = new T.Mesh(new T.BoxGeometry(0.14, 0.032, 0.032), kOrange);
  wCross.position.y = 0.12;
  const wTag = new T.Mesh(new T.BoxGeometry(0.07, 0.09, 0.014), kCream);
  wTag.position.set(0.05, 0.02, 0.018);
  manualWrenchRack.position.set(0.30, 0.38, 0.08);
  manualWrenchRack.add(wShaft, wCross, wTag);
  kiosk.add(
    kBase, kBody, kCap, kPipe1, kPipe2, kMeterFrame, kMeterGlass, meterSpinner,
    kBeacon, rosterBoard, knifePivot, auditSealPlaque, manualWrenchRack,
  );

  // Post-vote Resolution Prop: Stamped short-term contract sheet pressed over unbroken meter seal (延期谈判).
  const extensionSealSheet = new T.Group();
  extensionSealSheet.name = "ExtensionSealSheet";
  extensionSealSheet.position.set(-0.11, 0.56, 0.215);
  extensionSealSheet.visible = false;
  const exPaper = new T.Mesh(new T.BoxGeometry(0.16, 0.13, 0.014), kCream);
  const exHeader = new T.Mesh(new T.BoxGeometry(0.13, 0.025, 0.018), kTeal);
  exHeader.position.y = 0.04;
  const exStamp = new T.Mesh(new T.CylinderGeometry(0.028, 0.028, 0.018, 12), new T.MeshStandardMaterial({ color: 0xc93b2b, roughness: 0.55 }));
  exStamp.rotation.x = Math.PI / 2;
  exStamp.position.set(0.035, -0.025, 0.006);
  extensionSealSheet.add(exPaper, exHeader, exStamp);
  kiosk.add(extensionSealSheet);
  activeStage.add(kiosk);

  // 3D Street Epilogue Prop A: 《昂贵的自由》 Ah Tang's new price board & old meal-voucher drawer box.
  const epWood = new T.MeshStandardMaterial({ color: 0x8f5f3b, roughness: 0.72 });
  const epCoral = new T.MeshStandardMaterial({ color: coral, roughness: 0.48 });
  const epSlate = new T.MeshStandardMaterial({ color: 0x26323f, roughness: 0.62 });
  const epPaper = new T.MeshStandardMaterial({ color: 0xfbf4e4, roughness: 0.85 });
  const costlyFreedomProp = new T.Group();
  costlyFreedomProp.name = "AhTangNewPriceBoard";
  costlyFreedomProp.position.set(-2.0, 0.062, -2.52);
  costlyFreedomProp.visible = false;
  const aFront = new T.Mesh(new T.BoxGeometry(0.28, 0.42, 0.032), epWood);
  aFront.position.set(0, 0.21, 0.055);
  aFront.rotation.x = -0.16;
  aFront.castShadow = true;
  const aBack = new T.Mesh(new T.BoxGeometry(0.28, 0.42, 0.032), epWood);
  aBack.position.set(0, 0.21, -0.055);
  aBack.rotation.x = 0.16;
  aBack.castShadow = true;
  const aBoard = new T.Mesh(new T.BoxGeometry(0.23, 0.30, 0.016), epPaper);
  aBoard.position.set(0, 0.23, 0.078);
  aBoard.rotation.x = -0.16;
  const aHeader = new T.Mesh(new T.BoxGeometry(0.24, 0.06, 0.022), epCoral);
  aHeader.position.set(0, 0.34, 0.062);
  aHeader.rotation.x = -0.16;
  const aLine1 = new T.Mesh(new T.BoxGeometry(0.16, 0.02, 0.020), epSlate);
  aLine1.position.set(0, 0.24, 0.080);
  aLine1.rotation.x = -0.16;
  const aLine2 = new T.Mesh(new T.BoxGeometry(0.14, 0.02, 0.020), epSlate);
  aLine2.position.set(0, 0.18, 0.090);
  aLine2.rotation.x = -0.16;
  const aHingeL = new T.Mesh(new T.BoxGeometry(0.035, 0.025, 0.05), kBrass);
  aHingeL.position.set(-0.09, 0.41, 0);
  const aHingeR = new T.Mesh(new T.BoxGeometry(0.035, 0.025, 0.05), kBrass);
  aHingeR.position.set(0.09, 0.41, 0);
  const vBox = new T.Mesh(new T.BoxGeometry(0.22, 0.10, 0.16), epWood);
  vBox.position.set(0.28, 0.05, -0.02);
  vBox.castShadow = vBox.receiveShadow = true;
  const vDrawer = new T.Mesh(new T.BoxGeometry(0.18, 0.065, 0.10), new T.MeshStandardMaterial({ color: 0xa9744d, roughness: 0.68 }));
  vDrawer.position.set(0.28, 0.05, 0.08);
  const vKnob = new T.Mesh(new T.SphereGeometry(0.016, 8, 6), kBrass);
  vKnob.position.set(0.28, 0.05, 0.138);
  const vCoupons = new T.Mesh(new T.BoxGeometry(0.12, 0.022, 0.07), epPaper);
  vCoupons.position.set(0.28, 0.092, 0.06);
  vCoupons.rotation.y = 0.22;
  costlyFreedomProp.add(aFront, aBack, aBoard, aHeader, aLine1, aLine2, aHingeL, aHingeR, vBox, vDrawer, vKnob, vCoupons);
  activeStage.add(costlyFreedomProp);

  // 3D Street Epilogue Prop B: 《数字附庸》 priority-power application terminal & queue-ticket printer.
  const digitalVassalProp = new T.Group();
  digitalVassalProp.name = "PriorityPowerQueueTerminal";
  digitalVassalProp.position.set(-2.0, 0.062, -2.52);
  digitalVassalProp.visible = false;
  const dvBase = new T.Mesh(new T.BoxGeometry(0.42, 0.07, 0.34), kSlate);
  dvBase.position.y = 0.035;
  dvBase.castShadow = dvBase.receiveShadow = true;
  const dvPost = new T.Mesh(new T.BoxGeometry(0.32, 0.56, 0.24), epSlate);
  dvPost.position.y = 0.35;
  dvPost.castShadow = true;
  const dvCap = new T.Mesh(new T.BoxGeometry(0.36, 0.05, 0.28), kTeal);
  dvCap.position.y = 0.645;
  const dvScreen = new T.Mesh(new T.BoxGeometry(0.22, 0.16, 0.02), new T.MeshBasicMaterial({ color: 0x3ec5c0 }));
  dvScreen.position.set(0, 0.46, 0.122);
  const dvSlot = new T.Mesh(new T.BoxGeometry(0.18, 0.032, 0.04), kSlate);
  dvSlot.position.set(0, 0.31, 0.126);
  const vassalSlipPivot = new T.Group();
  vassalSlipPivot.position.set(0, 0.30, 0.145);
  const vassalSlip = new T.Mesh(new T.BoxGeometry(0.13, 0.21, 0.008), epPaper);
  vassalSlip.position.y = -0.10;
  vassalSlipPivot.add(vassalSlip);
  const vassalLampMat = new T.MeshBasicMaterial({ color: 0x22efea });
  const dvLamp = new T.Mesh(new T.CylinderGeometry(0.042, 0.048, 0.08, 10), vassalLampMat);
  dvLamp.position.set(0.09, 0.70, 0);
  digitalVassalProp.add(dvBase, dvPost, dvCap, dvScreen, dvSlot, vassalSlipPivot, dvLamp);
  activeStage.add(digitalVassalProp);

  // Post-vote Resolution Prop: Dual overlapping grid maps at ferry pier apron (分区共存).
  const partitionMapStand = new T.Group();
  partitionMapStand.name = "PartitionDualGridMap";
  partitionMapStand.position.set(1.38, 0.062, 5.45);
  partitionMapStand.visible = false;
  const pmLegL = new T.Mesh(new T.BoxGeometry(0.04, 0.56, 0.04), kSlate);
  pmLegL.position.set(-0.22, 0.28, 0);
  const pmLegR = new T.Mesh(new T.BoxGeometry(0.04, 0.56, 0.04), kSlate);
  pmLegR.position.set(0.22, 0.28, 0);
  const pmFrame = new T.Mesh(new T.BoxGeometry(0.58, 0.36, 0.04), kCream);
  pmFrame.position.set(0, 0.54, 0);
  pmFrame.castShadow = true;
  const pmMapA = new T.Mesh(new T.BoxGeometry(0.26, 0.24, 0.015), kOrange);
  pmMapA.position.set(-0.08, 0.54, 0.025);
  const pmMapB = new T.Mesh(new T.BoxGeometry(0.26, 0.24, 0.015), new T.MeshStandardMaterial({ color: 0x22b8cf, roughness: 0.4, transparent: true, opacity: 0.78 }));
  pmMapB.position.set(0.08, 0.54, 0.036);
  const pmCardPost = new T.Mesh(new T.BoxGeometry(0.08, 0.28, 0.08), kTeal);
  pmCardPost.position.set(0.42, 0.14, 0.04);
  const pmCardPad = new T.Mesh(new T.BoxGeometry(0.11, 0.025, 0.11), kBrass);
  pmCardPad.position.set(0.42, 0.29, 0.04);
  partitionMapStand.add(pmLegL, pmLegR, pmFrame, pmMapA, pmMapB, pmCardPost, pmCardPad);
  activeStage.add(partitionMapStand);

  // 3D Street Epilogue Prop C: 《美丽新动物园》
  const braveNewZooProp = new T.Group();
  braveNewZooProp.name = "SimulatedSeawallPod";
  braveNewZooProp.position.set(-4.92, 0.062, 5.26);
  braveNewZooProp.visible = false;
  const bzLegL = new T.Mesh(new T.BoxGeometry(0.05, 0.16, 0.22), kSlate);
  bzLegL.position.set(-0.24, 0.08, 0);
  const bzLegR = new T.Mesh(new T.BoxGeometry(0.05, 0.16, 0.22), kSlate);
  bzLegR.position.set(0.24, 0.08, 0);
  const bzSeat = new T.Mesh(new T.BoxGeometry(0.62, 0.045, 0.24), epWood);
  bzSeat.position.set(0, 0.18, 0);
  bzSeat.castShadow = bzSeat.receiveShadow = true;
  const bzBack = new T.Mesh(new T.BoxGeometry(0.62, 0.16, 0.04), epWood);
  bzBack.position.set(0, 0.30, -0.10);
  bzBack.rotation.x = -0.14;
  bzBack.castShadow = true;
  const bzHelmetMat = new T.MeshStandardMaterial({ color: 0xffd54a, roughness: 0.34, metalness: 0.1 });
  const bzHelmetDome = new T.Mesh(new T.SphereGeometry(0.075, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58), bzHelmetMat);
  bzHelmetDome.position.set(-0.14, 0.205, 0.02);
  bzHelmetDome.castShadow = true;
  const bzHelmetBrim = new T.Mesh(new T.CylinderGeometry(0.088, 0.092, 0.016, 12), bzHelmetMat);
  bzHelmetBrim.position.set(-0.14, 0.205, 0.02);
  const bzPodBase = new T.Mesh(new T.CylinderGeometry(0.14, 0.16, 0.08, 12), kCream);
  bzPodBase.position.set(0.56, 0.04, 0.02);
  bzPodBase.castShadow = bzPodBase.receiveShadow = true;
  const bzPodStem = new T.Mesh(new T.CylinderGeometry(0.055, 0.07, 0.34, 10), kSlate);
  bzPodStem.position.set(0.56, 0.22, 0.02);
  const braveHoloMat = new T.MeshBasicMaterial({
    color: 0x45e6df,
    transparent: true,
    opacity: 0.56,
    side: T.DoubleSide,
  });
  const bzHoloScreen = new T.Mesh(new T.BoxGeometry(0.32, 0.24, 0.018), braveHoloMat);
  bzHoloScreen.position.set(0.56, 0.46, 0.02);
  bzHoloScreen.rotation.y = -0.35;
  const bzHoloRim = new T.Mesh(new T.BoxGeometry(0.34, 0.022, 0.03), kTeal);
  bzHoloRim.position.set(0.56, 0.34, 0.02);
  bzHoloRim.rotation.y = -0.35;
  braveNewZooProp.add(bzLegL, bzLegR, bzSeat, bzBack, bzHelmetDome, bzHelmetBrim, bzPodBase, bzPodStem, bzHoloScreen, bzHoloRim);
  activeStage.add(braveNewZooProp);

  // 3D Street Epilogue Prop D: 《玻璃全景监狱》
  const glassPanopticonProp = new T.Group();
  glassPanopticonProp.name = "PublicNoticeAndQueueDispenser";
  glassPanopticonProp.position.set(-2.92, 0.062, 5.62);
  glassPanopticonProp.visible = false;
  const gpLegL = new T.Mesh(new T.BoxGeometry(0.045, 0.56, 0.045), kSlate);
  gpLegL.position.set(-0.20, 0.28, 0);
  const gpLegR = new T.Mesh(new T.BoxGeometry(0.045, 0.56, 0.045), kSlate);
  gpLegR.position.set(0.20, 0.28, 0);
  const gpBoard = new T.Mesh(new T.BoxGeometry(0.50, 0.34, 0.045), epWood);
  gpBoard.position.set(0, 0.48, 0);
  gpBoard.castShadow = gpBoard.receiveShadow = true;
  const gpTrim = new T.Mesh(new T.BoxGeometry(0.54, 0.05, 0.08), kTeal);
  gpTrim.position.set(0, 0.67, 0);
  const gpFlyerA = new T.Mesh(new T.BoxGeometry(0.11, 0.14, 0.012), epPaper);
  gpFlyerA.position.set(-0.14, 0.50, 0.028);
  const gpFlyerB = new T.Mesh(new T.BoxGeometry(0.10, 0.12, 0.012), epCoral);
  gpFlyerB.position.set(0.02, 0.47, 0.028);
  const gpPeeled = new T.Mesh(
    new T.BoxGeometry(0.11, 0.13, 0.008),
    new T.MeshStandardMaterial({ color: 0xdecbb0, roughness: 0.9 }),
  );
  gpPeeled.position.set(0.16, 0.50, 0.026);
  gpPeeled.rotation.z = -0.06;
  const gpMast = new T.Mesh(new T.CylinderGeometry(0.026, 0.032, 0.92, 8), kSlate);
  gpMast.position.set(-0.34, 0.46, -0.06);
  gpMast.castShadow = true;
  const panopticonCamPivot = new T.Group();
  panopticonCamPivot.position.set(-0.34, 0.92, -0.06);
  const gpCamArm = new T.Mesh(new T.BoxGeometry(0.14, 0.038, 0.045), kCream);
  gpCamArm.position.set(0, 0, 0.06);
  const gpCamLens = new T.Mesh(new T.SphereGeometry(0.034, 8, 6), new T.MeshBasicMaterial({ color: 0x3ec5c0 }));
  gpCamLens.position.set(0, -0.01, 0.14);
  panopticonCamPivot.add(gpCamArm, gpCamLens);
  const gpDispBody = new T.Mesh(new T.BoxGeometry(0.18, 0.34, 0.14), epCoral);
  gpDispBody.position.set(0.42, 0.17, 0.02);
  gpDispBody.castShadow = gpDispBody.receiveShadow = true;
  const gpDispTop = new T.Mesh(new T.BoxGeometry(0.20, 0.045, 0.16), kCream);
  gpDispTop.position.set(0.42, 0.355, 0.02);
  const gpTicket = new T.Mesh(new T.BoxGeometry(0.08, 0.10, 0.01), epPaper);
  gpTicket.position.set(0.42, 0.24, 0.105);
  gpTicket.rotation.x = -0.35;
  glassPanopticonProp.add(
    gpLegL, gpLegR, gpBoard, gpTrim, gpFlyerA, gpFlyerB, gpPeeled, gpMast,
    panopticonCamPivot, gpDispBody, gpDispTop, gpTicket,
  );
  activeStage.add(glassPanopticonProp);

  // 3D Street Epilogue Prop E: 《赛博九龙城寨》
  const cyberKowloonProp = new T.Group();
  cyberKowloonProp.name = "BlueprintCrateAndLampWall";
  cyberKowloonProp.position.set(3.52, 0.062, 4.72);
  cyberKowloonProp.visible = false;
  const ckCrate = new T.Mesh(new T.BoxGeometry(0.36, 0.20, 0.26), epWood);
  ckCrate.position.set(-0.22, 0.10, 0);
  ckCrate.castShadow = ckCrate.receiveShadow = true;
  const ckCrateRim = new T.Mesh(new T.BoxGeometry(0.40, 0.035, 0.30), kBrass);
  ckCrateRim.position.set(-0.22, 0.205, 0);
  const ckScrollMatA = epPaper;
  const ckScrollMatB = new T.MeshStandardMaterial({ color: 0x74ceca, roughness: 0.65 });
  const ckTube1 = new T.Mesh(new T.CylinderGeometry(0.034, 0.034, 0.36, 10), ckScrollMatA);
  ckTube1.position.set(-0.30, 0.30, -0.02);
  ckTube1.rotation.z = 0.28;
  const ckTube2 = new T.Mesh(new T.CylinderGeometry(0.032, 0.032, 0.32, 10), ckScrollMatB);
  ckTube2.position.set(-0.20, 0.29, 0.04);
  ckTube2.rotation.z = -0.18;
  const ckTube3 = new T.Mesh(new T.CylinderGeometry(0.030, 0.030, 0.28, 10), ckScrollMatA);
  ckTube3.position.set(-0.10, 0.27, -0.03);
  ckTube3.rotation.z = 0.14;
  const ckRack = new T.Mesh(new T.BoxGeometry(0.38, 0.54, 0.14), epSlate);
  ckRack.position.set(0.24, 0.27, -0.02);
  ckRack.castShadow = ckRack.receiveShadow = true;
  const ckRackCap = new T.Mesh(new T.BoxGeometry(0.42, 0.04, 0.18), kSlate);
  ckRackCap.position.set(0.24, 0.555, -0.02);
  const kowloonAmberMat = new T.MeshBasicMaterial({ color: 0xffc65a });
  const kowloonCyanMat = new T.MeshBasicMaterial({ color: 0x45e6df });
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 4; col++) {
      const lamp = new T.Mesh(
        new T.BoxGeometry(0.055, 0.042, 0.018),
        (row + col) % 2 === 0 ? kowloonAmberMat : kowloonCyanMat,
      );
      lamp.position.set(0.11 + col * 0.088, 0.18 + row * 0.13, 0.056);
      cyberKowloonProp.add(lamp);
    }
  }
  cyberKowloonProp.add(ckCrate, ckCrateRim, ckTube1, ckTube2, ckTube3, ckRack, ckRackCap);
  activeStage.add(cyberKowloonProp);

  // 3D Street Epilogue Prop F: 《玻璃棺里的食莲人》
  const lotusInGlassProp = new T.Group();
  lotusInGlassProp.name = "LateFerryEpisodeShelter";
  lotusInGlassProp.position.set(1.92, 0.062, 5.45);
  lotusInGlassProp.visible = false;
  const lgPostL = new T.Mesh(new T.BoxGeometry(0.042, 0.58, 0.042), kTeal);
  lgPostL.position.set(-0.30, 0.29, -0.14);
  const lgPostR = new T.Mesh(new T.BoxGeometry(0.042, 0.58, 0.042), kTeal);
  lgPostR.position.set(0.30, 0.29, -0.14);
  const lgPostFL = new T.Mesh(new T.BoxGeometry(0.038, 0.58, 0.038), kTeal);
  lgPostFL.position.set(-0.30, 0.29, 0.14);
  const lgPostFR = new T.Mesh(new T.BoxGeometry(0.038, 0.58, 0.038), kTeal);
  lgPostFR.position.set(0.30, 0.29, 0.14);
  const lgRoof = new T.Mesh(new T.BoxGeometry(0.68, 0.035, 0.36), kGlass);
  lgRoof.position.set(0, 0.59, 0);
  const lgBackWall = new T.Mesh(new T.BoxGeometry(0.60, 0.48, 0.025), kGlass);
  lgBackWall.position.set(0, 0.30, -0.14);
  const lgFridge = new T.Mesh(
    new T.BoxGeometry(0.22, 0.44, 0.16),
    new T.MeshStandardMaterial({ color: 0xf4e8d6, roughness: 0.36, metalness: 0.12 }),
  );
  lgFridge.position.set(-0.15, 0.22, -0.02);
  lgFridge.castShadow = lgFridge.receiveShadow = true;
  const lgFridgeHandle = new T.Mesh(new T.BoxGeometry(0.02, 0.12, 0.02), kBrass);
  lgFridgeHandle.position.set(-0.07, 0.24, 0.068);
  const lgReceipt = new T.Mesh(new T.BoxGeometry(0.085, 0.10, 0.01), epPaper);
  lgReceipt.position.set(-0.16, 0.30, 0.066);
  const lgMagnet = new T.Mesh(new T.CylinderGeometry(0.014, 0.014, 0.012, 10), epCoral);
  lgMagnet.rotation.x = Math.PI / 2;
  lgMagnet.position.set(-0.16, 0.335, 0.075);
  const lgStand = new T.Mesh(new T.BoxGeometry(0.06, 0.24, 0.06), kSlate);
  lgStand.position.set(0.16, 0.12, 0.02);
  const lotusScreenMat = new T.MeshBasicMaterial({ color: 0xffb36c });
  const lgScreenFrame = new T.Mesh(new T.BoxGeometry(0.28, 0.21, 0.035), kSlate);
  lgScreenFrame.position.set(0.16, 0.30, 0.03);
  lgScreenFrame.castShadow = true;
  const lgScreen = new T.Mesh(new T.BoxGeometry(0.24, 0.165, 0.018), lotusScreenMat);
  lgScreen.position.set(0.16, 0.30, 0.048);
  lotusInGlassProp.add(
    lgPostL, lgPostR, lgPostFL, lgPostFR, lgRoof, lgBackWall, lgFridge, lgFridgeHandle,
    lgReceipt, lgMagnet, lgStand, lgScreenFrame, lgScreen,
  );
  activeStage.add(lotusInGlassProp);

  // 3D Foundry Prop (远期二 · 谁能开厂)
  const slipwayCradle = new T.Group();
  slipwayCradle.name = "ApprenticeSlipwayCradle";
  slipwayCradle.position.set(-0.68, 0.062, 6.18);
  slipwayCradle.visible = false;
  const scTimber = new T.MeshStandardMaterial({ color: 0x8d6342, roughness: 0.85, metalness: 0.04 });
  const scHullCream = new T.MeshStandardMaterial({ color: 0xf0e6d2, roughness: 0.45, metalness: 0.06 });
  const scHullTrim = new T.MeshStandardMaterial({ color: 0x2f6d74, roughness: 0.5, metalness: 0.12 });
  const scTarp = new T.MeshStandardMaterial({ color: 0xc86d51, roughness: 0.88, metalness: 0.0 });
  const cradleBeaconMat = new T.MeshBasicMaterial({ color: 0x45e6df });
  const scBase = new T.Mesh(new T.BoxGeometry(0.92, 0.045, 0.44), kSlate);
  scBase.position.set(0, 0.0225, 0);
  scBase.receiveShadow = true;
  slipwayCradle.add(scBase);
  for (const sx of [-0.30, 0, 0.30]) {
    const sleeper = new T.Mesh(new T.BoxGeometry(0.08, 0.06, 0.38), scTimber);
    sleeper.position.set(sx, 0.07, 0);
    sleeper.castShadow = sleeper.receiveShadow = true;
    slipwayCradle.add(sleeper);
    for (const sz of [-0.15, 0.15]) {
      const chock = new T.Mesh(new T.BoxGeometry(0.06, 0.11, 0.045), scTimber);
      chock.position.set(sx, 0.125, sz);
      chock.castShadow = true;
      slipwayCradle.add(chock);
    }
  }
  const scPost = new T.Mesh(new T.BoxGeometry(0.045, 0.62, 0.045), kTeal);
  scPost.position.set(-0.42, 0.31, -0.17);
  scPost.castShadow = true;
  const scArm = new T.Mesh(new T.BoxGeometry(0.28, 0.035, 0.035), kTeal);
  scArm.position.set(-0.30, 0.60, -0.17);
  const scBeacon = new T.Mesh(new T.SphereGeometry(0.048, 12, 10), cradleBeaconMat);
  scBeacon.position.set(-0.18, 0.56, -0.17);
  slipwayCradle.add(scPost, scArm, scBeacon);

  const trialWorkRig = new T.Group();
  for (const rx of [-0.22, 0, 0.22]) {
    const rib = new T.Mesh(new T.BoxGeometry(0.035, 0.22, 0.26), scTimber);
    rib.position.set(rx, 0.18, 0);
    rib.castShadow = true;
    trialWorkRig.add(rib);
  }
  const keelBeam = new T.Mesh(new T.BoxGeometry(0.68, 0.045, 0.06), scTimber);
  keelBeam.position.set(0, 0.11, 0);
  const trialLampMat = new T.MeshBasicMaterial({ color: 0xffc65a });
  const trialLamp = new T.Mesh(new T.BoxGeometry(0.09, 0.06, 0.06), trialLampMat);
  trialLamp.position.set(0.32, 0.31, 0.16);
  trialWorkRig.add(keelBeam, trialLamp);
  trialWorkRig.visible = false;
  slipwayCradle.add(trialWorkRig);

  const finishedPrototypeHull = new T.Group();
  const hullBody = new T.Mesh(new T.BoxGeometry(0.68, 0.16, 0.24), scHullCream);
  hullBody.position.set(0, 0.18, 0);
  hullBody.castShadow = hullBody.receiveShadow = true;
  const hullBow = new T.Mesh(new T.ConeGeometry(0.12, 0.22, 4), scHullCream);
  hullBow.rotation.z = -Math.PI / 2;
  hullBow.rotation.x = Math.PI / 4;
  hullBow.position.set(0.45, 0.18, 0);
  hullBow.castShadow = true;
  const hullStripe = new T.Mesh(new T.BoxGeometry(0.70, 0.045, 0.252), scHullTrim);
  hullStripe.position.set(0, 0.22, 0);
  const cabin = new T.Mesh(new T.BoxGeometry(0.22, 0.13, 0.16), scHullCream);
  cabin.position.set(-0.08, 0.31, 0);
  cabin.castShadow = true;
  const hullFlagPole = new T.Mesh(new T.CylinderGeometry(0.01, 0.01, 0.26, 8), kBrass);
  hullFlagPole.position.set(-0.08, 0.48, 0);
  const hullFlag = new T.Mesh(new T.BoxGeometry(0.14, 0.085, 0.015), new T.MeshBasicMaterial({ color: 0x45e6df }));
  hullFlag.position.set(-0.01, 0.56, 0);
  finishedPrototypeHull.add(hullBody, hullBow, hullStripe, cabin, hullFlagPole, hullFlag);
  finishedPrototypeHull.visible = false;
  slipwayCradle.add(finishedPrototypeHull);

  const emptyCradleTarp = new T.Group();
  const tarpRoll = new T.Mesh(new T.BoxGeometry(0.54, 0.085, 0.24), scTarp);
  tarpRoll.position.set(0, 0.12, 0);
  tarpRoll.rotation.y = 0.08;
  tarpRoll.castShadow = tarpRoll.receiveShadow = true;
  const tarpTag = new T.Mesh(new T.BoxGeometry(0.11, 0.14, 0.018), epPaper);
  tarpTag.position.set(-0.36, 0.26, -0.13);
  emptyCradleTarp.add(tarpRoll, tarpTag);
  emptyCradleTarp.visible = false;
  slipwayCradle.add(emptyCradleTarp);
  activeStage.add(slipwayCradle);

  // 3D Treaty Prop (远期三 · 谁能退出)
  const treatyRelayPost = new T.Group();
  treatyRelayPost.name = "BayTreatyRelayPost";
  treatyRelayPost.position.set(7.38, 0.062, -2.38);
  treatyRelayPost.visible = false;
  const trPlinth = new T.Mesh(new T.CylinderGeometry(0.24, 0.28, 0.11, 8), kSlate);
  trPlinth.position.set(0, 0.055, 0);
  trPlinth.castShadow = trPlinth.receiveShadow = true;
  const trPylon = new T.Mesh(new T.CylinderGeometry(0.065, 0.09, 0.72, 10), kTeal);
  trPylon.position.set(0, 0.44, 0);
  trPylon.castShadow = true;
  const trCap = new T.Mesh(new T.CylinderGeometry(0.16, 0.12, 0.07, 8), kBrass);
  trCap.position.set(0, 0.81, 0);
  const trBeaconMats = [
    new T.MeshBasicMaterial({ color: 0x6c7a89 }),
    new T.MeshBasicMaterial({ color: 0x6c7a89 }),
    new T.MeshBasicMaterial({ color: 0x6c7a89 }),
  ];
  const armAngles = [Math.PI * 1.25, Math.PI * 1.75, 0];
  armAngles.forEach((ang, idx) => {
    const armGrp = new T.Group();
    armGrp.position.set(0, 0.62 - idx * 0.11, 0);
    armGrp.rotation.y = ang;
    const boom = new T.Mesh(new T.BoxGeometry(0.26, 0.036, 0.036), kSlate);
    boom.position.set(0.14, 0, 0);
    const bulb = new T.Mesh(new T.SphereGeometry(0.056, 12, 10), trBeaconMats[idx]);
    bulb.position.set(0.27, 0.015, 0);
    armGrp.add(boom, bulb);
    treatyRelayPost.add(armGrp);
  });
  treatyRelayPost.add(trPlinth, trPylon, trCap);
  activeStage.add(treatyRelayPost);

  const allGroups = [
    kiosk, costlyFreedomProp, digitalVassalProp, partitionMapStand,
    braveNewZooProp, glassPanopticonProp, cyberKowloonProp, lotusInGlassProp,
    slipwayCradle, treatyRelayPost,
  ];

  function update(s: State, t: number, activeSpotId: string) {
    const sd = s.city?.shutdown;
    kiosk.visible = !!sd;
    if (sd) {
      rosterBoard.visible = sd.rosterPosted;
      auditSealPlaque.visible = sd.sealKind === "audit" || sd.sealKind === "dual";
      manualWrenchRack.visible = sd.sealKind === "drill" || sd.sealKind === "dual";
      if (sd.stage === "desync_alert") {
        meterSpinner.rotation.z = -t * 5.2;
        knifePivot.rotation.x = 0.15;
        kLampMat.color.setHex(Math.sin(t * 6.5) > 0 ? 0xff4632 : 0xffb84a);
      } else if (sd.stage === "isolated_safe") {
        meterSpinner.rotation.z = 0;
        knifePivot.rotation.x = 1.15;
        kLampMat.color.setHex(0x52e0a4);
      } else if (sd.stage === "blank_roster") {
        meterSpinner.rotation.z = -t * 1.8;
        knifePivot.rotation.x = 0.15;
        kLampMat.color.setHex(0xffbe4f);
      } else {
        meterSpinner.rotation.z = -t * 1.2;
        knifePivot.rotation.x = 0.25;
        kLampMat.color.setHex(sd.sharedWarning ? 0xff9a3e : 0x74ceca);
      }
    }
    (window as Window & { __PORTSIM_SHUTDOWN_3D__?: object }).__PORTSIM_SHUTDOWN_3D__ = {
      visible: !!sd,
      stage: sd?.stage ?? "hidden",
      sealKind: sd?.sealKind ?? "none",
      rosterPosted: sd?.rosterPosted ?? false,
      sharedWarning: sd?.sharedWarning ?? false,
    };
    const ep = s.city?.epilogue;
    costlyFreedomProp.visible = !!ep?.costlyFreedom;
    braveNewZooProp.visible = !!ep?.braveNewZoo;
    glassPanopticonProp.visible = !!ep?.glassPanopticon;
    cyberKowloonProp.visible = !!ep?.cyberKowloon;
    lotusInGlassProp.visible = !!ep?.lotusInGlass;
    digitalVassalProp.visible = !!ep?.digitalVassal;
    extensionSealSheet.visible = !!ep?.extensionSeal;
    partitionMapStand.visible = !!ep?.partitionMap;
    if (ep?.braveNewZoo) {
      braveHoloMat.opacity = 0.44 + Math.sin(t * 2.1) * 0.12;
      bzHoloScreen.position.y = 0.46 + Math.sin(t * 1.6) * 0.015;
    }
    if (ep?.glassPanopticon) {
      const pl = ep.panopticonLot;
      glassPanopticonProp.position.set(
        4 * ((pl % 4) - 1.5) - 0.92,
        0.062,
        4 * (Math.floor(pl / 4) - 1) + 1.62,
      );
      panopticonCamPivot.rotation.y = Math.sin(t * 0.9) * 0.45;
    }
    if (ep?.cyberKowloon) {
      const kl = ep.kowloonLot;
      cyberKowloonProp.position.set(
        4 * ((kl % 4) - 1.5) + 1.52,
        0.062,
        4 * (Math.floor(kl / 4) - 1) + 0.72,
      );
      kowloonAmberMat.color.setHex(Math.sin(t * 2.8) > -0.2 ? 0xffc65a : 0xd9922b);
      kowloonCyanMat.color.setHex(Math.cos(t * 2.3) > -0.2 ? 0x45e6df : 0x249c98);
    }
    if (ep?.lotusInGlass) {
      lotusScreenMat.color.setHex(Math.sin(t * 1.9) > 0 ? 0xffb36c : 0xe899c4);
    }
    if (ep?.digitalVassal) {
      const vl = ep.vassalLot;
      digitalVassalProp.position.set(
        4 * ((vl % 4) - 1.5) + 1.34,
        0.062,
        4 * (Math.floor(vl / 4) - 1) + 1.62,
      );
      vassalSlipPivot.rotation.x = -0.32 + Math.sin(t * 2.4) * 0.05;
      vassalLampMat.color.setHex(Math.sin(t * 3.8) > 0 ? 0x22efea : 0xffbe4f);
    }
    (window as Window & { __PORTSIM_EPILOGUE_3D__?: object }).__PORTSIM_EPILOGUE_3D__ = {
      active: !!ep,
      resolution: ep?.resolution ?? -1,
      costlyFreedom: !!ep?.costlyFreedom,
      braveNewZoo: !!ep?.braveNewZoo,
      glassPanopticon: !!ep?.glassPanopticon,
      panopticonLot: ep?.panopticonLot ?? -1,
      cyberKowloon: !!ep?.cyberKowloon,
      kowloonLot: ep?.kowloonLot ?? -1,
      lotusInGlass: !!ep?.lotusInGlass,
      digitalVassal: !!ep?.digitalVassal,
      vassalLot: ep?.vassalLot ?? -1,
      extensionSeal: !!ep?.extensionSeal,
      partitionMap: !!ep?.partitionMap,
    };
    const fdVis = s.city?.foundry;
    slipwayCradle.visible = Boolean(
      fdVis?.visible || (s.city?.area === 0 && activeSpotId === "slipway"),
    );
    if (fdVis?.visible) {
      trialWorkRig.visible = fdVis.stage === "trial_running";
      finishedPrototypeHull.visible = fdVis.stage === "hull_ready";
      emptyCradleTarp.visible = fdVis.stage === "empty_cradle";
      hullFlag.visible = fdVis.publicBp;
      if (fdVis.stage === "trial_running") {
        cradleBeaconMat.color.setHex(Math.sin(t * 4.5) > 0 ? 0xffc65a : 0xff8c42);
        trialLampMat.color.setHex(Math.sin(t * 6.0) > -0.1 ? 0xffdf7e : 0xff9b38);
      } else if (fdVis.stage === "hull_ready") {
        cradleBeaconMat.color.setHex(0x52e0a4);
      } else if (fdVis.stage === "empty_cradle") {
        cradleBeaconMat.color.setHex(Math.sin(t * 3.5) > 0 ? 0xff5f45 : 0xc86d51);
      } else if (fdVis.stage === "quota_active") {
        cradleBeaconMat.color.setHex(0x45e6df);
      } else if (fdVis.stage === "central_rush") {
        cradleBeaconMat.color.setHex(0xffbe4f);
      } else {
        cradleBeaconMat.color.setHex(0x74ceca);
      }
    }
    (window as Window & { __PORTSIM_FOUNDRY_3D__?: object }).__PORTSIM_FOUNDRY_3D__ = {
      visible: !!fdVis?.visible,
      stage: fdVis?.stage ?? "hidden",
      exclusive: !!fdVis?.exclusive,
      publicBp: !!fdVis?.publicBp,
      hullVisible: finishedPrototypeHull.visible,
      emptyTarpVisible: emptyCradleTarp.visible,
    };
    const trVis = s.city?.treaty;
    treatyRelayPost.visible = Boolean(
      trVis?.visible || (s.city?.area === 0 && activeSpotId === "relay"),
    );
    if (trVis?.visible) {
      for (let i = 0; i < 3; i++) {
        const tier = trVis.tiers[i] ?? 0;
        const isAlert = trVis.alertCity === i;
        if (isAlert && Math.sin(t * 5.2) > 0) {
          trBeaconMats[i].color.setHex(0xff5a42);
        } else if (tier === 2) {
          trBeaconMats[i].color.setHex(0x52e0a4);
        } else if (tier === 1) {
          trBeaconMats[i].color.setHex(Math.sin(t * 2.4 + i) > -0.3 ? 0xffbe4f : 0xd9922b);
        } else {
          trBeaconMats[i].color.setHex(trVis.lensCity === i ? 0x45e6df : 0x6c7a89);
        }
      }
    }
    (window as Window & { __PORTSIM_TREATY_3D__?: object }).__PORTSIM_TREATY_3D__ = {
      visible: !!trVis?.visible,
      lensCity: trVis?.lensCity ?? -1,
      tiers: trVis?.tiers ?? [0, 0, 0],
      alertCity: trVis?.alertCity ?? -1,
    };
  }

  function dispose() {
    for (const grp of allGroups) {
      grp.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose();
          const ms = Array.isArray(o.material) ? o.material : [o.material];
          ms.forEach((m) => m.dispose());
        }
      });
      grp.removeFromParent();
    }
  }

  return { update, dispose };
}
