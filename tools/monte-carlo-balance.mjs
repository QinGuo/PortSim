#!/usr/bin/env node
/**
 * 26-Week Monte Carlo Balance & Invariant Simulator for PortSim.
 * Runs 6 distinct Mayor AI archetypes across deterministic seeds (default 60 each = 360 runs,
 * 9,360 simulated weeks), rotating Bay Mutators, verifying zero NaN/deadlocks, strict Week 20
 * referendum tally immutability across Act IV, and reachability of all 4 endings & regimes.
 *
 * Exports runMonteCarloAudit() and runSubsystemMatrixAudit() for fast unit tests in tests.mjs.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  actFourIssue,
  decideActFour,
  enterActFour,
  evaluateActFourOutcome,
} from "../act-four.ts";
import {
  acceptCharter,
  availableCharters,
  charterWard,
  claimCombo,
  detectLiveCombos,
  wardSpecialtyProgress,
} from "../apex.ts";
import { MUTATOR_ORDER } from "../bay-mutators.ts";
import { detectTriggeredClash, resolveClash } from "../civic-clash.ts";
import { home, port, power, shops, tiles } from "../game.ts";
import { activeStoryletForWeek, resolveStorylet } from "../storylets.ts";
import {
  ORIGIN_ORDER,
  applyOrigin,
  evaluateRunMedals,
  getActiveHazardCalendar,
} from "../tide.ts";
import {
  blocker,
  breakthrough,
  buildPrice,
  choices,
  construct,
  decide,
  economy,
  issue,
  newCity,
  offers,
  plan,
  ratify,
  settle,
  tally,
} from "../society.ts";

const OUT_DIR = path.join(process.cwd(), ".local", "playtest");
const JSON_REPORT = path.join(OUT_DIR, "monte-carlo-balance-report.json");
const MD_REPORT = path.join(OUT_DIR, "monte-carlo-balance-report.md");

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ARCHETYPES = [
  {
    id: "industrial_custody",
    label: "工业托管线",
    targetVote: 0,
    ai: 4,
    techPref: [0, 6, 3, 2, 10, 5, 9, 8, 11, 4, 7, 1],
    lawTargets: [7, 5],
    buildOrder: [0, 2, 3, 6, 11, 1, 10, 7, 9],
  },
  {
    id: "self_rule_foundry",
    label: "自主留守工坊线",
    targetVote: 1,
    ai: 1,
    techPref: [2, 6, 4, 5, 7, 8, 1, 11, 9, 3, 0, 10],
    lawTargets: [1, 9, 7],
    buildOrder: [0, 3, 6, 1, 9, 7, 5, 4, 13],
  },
  {
    id: "deferred_negotiator",
    label: "延期谈判线",
    targetVote: 2,
    ai: 2,
    techPref: [8, 2, 5, 11, 6, 4, 7, 1, 3, 9, 0, 10],
    lawTargets: [7, 8, 5],
    buildOrder: [3, 0, 1, 7, 6, 9, 5, 4, 10],
  },
  {
    id: "dual_grid_coexistence",
    label: "双电网分区共存线",
    targetVote: 3,
    ai: 1,
    techPref: [8, 5, 2, 11, 6, 4, 7, 1, 3, 9, 0, 10],
    lawTargets: [8, 7],
    buildOrder: [3, 0, 2, 1, 6, 5, 7, 9, 4, 13],
  },
  {
    id: "heuristic_new_player",
    label: "新手启发式（含变局词缀）",
    targetVote: -1,
    ai: 1,
    techPref: [2, 6, 5, 8, 1, 4, 7, 3, 9, 11, 0, 10],
    lawTargets: [1, 7],
    buildOrder: [0, 1, 3, 6, 7, 5, 4, 9],
  },
  {
    id: "adversarial_grid_stress",
    label: "极端缺电高压线（零微电网+紧缩+老化）",
    targetVote: 0,
    ai: 2,
    forbidMicrogrid: true,
    forceOrigin: "austerity",
    forceMutators: ["grid_aging"],
    techPref: [4, 3, 0, 6, 2, 10, 5, 9, 11, 7, 1, 8],
    lawTargets: [7],
    buildOrder: [0, 1, 6, 7, 5, 4, 9, 12],
  },
];

function assertFiniteEco(r, ctx) {
  for (const k of ["watts", "remaining", "cargo", "stores", "mood", "rights", "budget"]) {
    if (!Number.isFinite(r[k])) {
      throw new Error(`Non-finite economy.${k}=${r[k]} at ${ctx}`);
    }
  }
}

function tryPickBuild(c, arch, rng) {
  if (c.used !== -1) return c;
  // Heuristic new player follows the in-game AI plan 70% of weeks
  if (arch.id === "heuristic_new_player" && rng() < 0.7) {
    const p = plan(c);
    if (p) {
      const rp = economy(p);
      if (rp.watts >= 0 && rp.remaining >= 0 && p.cash + rp.budget >= 0) return p;
    }
  }

  const countKind = (kind) => c.grid.filter((k) => k === kind).length;
  const ecoNow = economy(c);
  const wantPowerNow =
    (arch.id === "dual_grid_coexistence" || arch.id === "deferred_negotiator") &&
    countKind(3) < 2;
  const cargoBehindNow =
    c.mode === 0 &&
    c.day <= 18 &&
    tally(c).cargo + ecoNow.cargo * Math.max(0, 20 - c.day + 1) < 330;

  const candidates = [];
  for (let loc = 0; loc < 48; loc++) {
    const opts = choices(c, loc);
    if (!opts.length) continue;
    const area = Math.floor(loc / 12);
    const local = loc % 12;
    for (const k of opts) {
      if (arch.forbidMicrogrid && k === 3) continue;
      const price = buildPrice(c, loc, k);
      if (price > c.cash) continue;
      // Keep cash reserve on dual_grid_coexistence before Week 20 so split vote (cash >= 80) stays open.
      if (arch.id === "dual_grid_coexistence" && c.day >= 17 && c.cash - price < 85 && !(k === 3 && countKind(3) < 2)) continue;
      // Avoid retiring Old Port night shift in self_rule_foundry
      if (arch.id === "self_rule_foundry" && k === 2 && area === 0) continue;
      const next = construct(c, loc, k);
      const rNext = economy(next);
      if (rNext.watts < 0 || rNext.remaining < 0 || next.cash + rNext.budget < 0) continue;

      let score = arch.buildOrder.indexOf(k);
      score = score < 0 ? 1 : 20 - score * 2;
      if (wantPowerNow && k === 3) score += 30;
      if (cargoBehindNow && (k === 2 || (k === 0 && tiles[local].neighbors.includes(port)))) score += 10;
      if (k === 0 && tiles[local].neighbors.includes(port)) score += 9;
      if (k === 1 && tiles[local].neighbors.includes(home)) score += 8;
      if (k === 5 && tiles[local].neighbors.some((n) => c.grid[area * 12 + n] === 0)) score += 7;
      if (k === 3 && ecoNow.watts < 6) score += 14;
      if (k === 2 && arch.id === "industrial_custody" && area === 0) score += 16;
      if (k === 2 && arch.id === "self_rule_foundry" && area !== 0 && c.day >= 8) score += 4;
      if (k === 1 && rNext.stores < 4) score += 12;
      score += rng() * 3.0;
      candidates.push({ next, score });
    }
  }
  if (!candidates.length) return c;
  candidates.sort((a, b) => b.score - a.score);
  return candidates[0].next;
}

function applyLawsAndAi(c, arch) {
  let out = { ...c };
  if (c.day === 1) {
    out.ai = arch.ai;
  } else if (arch.id === "industrial_custody" && c.day >= 12) {
    out.ai = 4;
  }
  if (arch.id === "heuristic_new_player") {
    // Mirror a real player clicking the "🤖无人港缺8算" bubble when an unmanned port is starved
    const ports = out.grid.filter((k, i) => k === 2 && !out.off[i]).length;
    if (ports > 0 && out.levels[0] < ports * 8) {
      for (const target of [ports * 8, 8]) {
        if (target <= out.levels[0]) continue;
        const levels = [...out.levels];
        levels[0] = target;
        const cand = { ...out, levels };
        if (economy(cand).remaining >= 0) {
          out = cand;
          break;
        }
      }
    }
  }
  if (c.day >= 3 && c.day <= 18) {
    const laws = [...out.laws];
    for (const lid of arch.lawTargets) {
      if (laws[lid]) continue;
      // Only enact if budget & cash stay healthy
      if (lid === 8 && c.day < 5) continue;
      if (lid === 1 && c.day < 4) continue;
      if (lid === 7 && c.day < 4) continue;
      const cand = { ...out, laws: laws.map((v, i) => (i === lid ? true : v)) };
      const r = economy(cand);
      if (cand.cash + r.budget >= (arch.id === "dual_grid_coexistence" ? 45 : 15) && r.remaining >= 0) {
        out = cand;
        laws[lid] = true;
      }
    }
  }
  return out;
}

function resolveBlockerSafely(c) {
  let cur = c;
  for (let guard = 0; guard < 64; guard++) {
    const reason = blocker(cur);
    if (!reason) return cur;
    if (reason.includes("科技")) {
      if (!breakthrough(cur)) return cur;
      const list = offers(cur).filter((x) => x !== undefined);
      if (!list.length) return cur;
      cur = { ...cur, tech: [...cur.tech, list[0]] };
      continue;
    }
    if (reason.includes("提案")) {
      const q = issue(cur);
      if (!q) return cur;
      const rq = economy(cur);
      const can2 = q.available && rq.remaining >= 0 && rq.watts >= 0;
      const opt = can2 ? 2 : cur.cash >= q.cost ? 0 : 1;
      cur = cur.act4?.active && cur.day >= 21 ? decideActFour(cur, opt) : decide(cur, opt);
      continue;
    }
    if (reason.includes("算力")) {
      const eco = economy(cur);
      const levels = [...cur.levels];
      const idx = levels.findIndex(
        (v, i) => v > 0 && !eco.managed.includes(i) && !(cur.laws[5] && i === 3),
      );
      if (idx >= 0) {
        levels[idx] = Math.max(0, levels[idx] - 4);
        cur = { ...cur, levels };
        continue;
      }
      // Pause an unmanned port or compute consumer
      const pIdx = cur.grid.findIndex((k, i) => k === 2 && !cur.off[i]);
      if (pIdx >= 0) {
        const off = [...cur.off];
        off[pIdx] = true;
        cur = { ...cur, off };
        continue;
      }
      return cur;
    }
    if (reason.includes("电力")) {
      const off = [...cur.off];
      const powerKinds = [0, 10, 11, 5, 1, 4, 12, 6, 13];
      let pIdx = -1;
      for (const pk of powerKinds) {
        pIdx = cur.grid.findIndex((k, i) => k === pk && !off[i]);
        if (pIdx >= 0) break;
      }
      if (pIdx < 0) {
        pIdx = cur.grid.findIndex((k, i) => k >= 0 && k !== 3 && !off[i]);
      }
      if (pIdx >= 0) {
        off[pIdx] = true;
        cur = { ...cur, off };
        continue;
      }
      if (cur.act4?.active && cur.act4.regime === 3 && cur.act4.gridTransfer !== -1) {
        cur = { ...cur, act4: { ...cur.act4, gridTransfer: -1 } };
        continue;
      }
      return cur;
    }
    if (reason.includes("预算")) {
      const laws = [...cur.laws];
      const drop = [1, 2, 3, 9, 5, 4, 0, 7, 8].find((i) => laws[i]);
      if (drop !== undefined) {
        laws[drop] = false;
        cur = { ...cur, laws };
        continue;
      }
      const contracts = [...cur.contracts];
      const ci = contracts.findIndex((v) => v > 0);
      if (ci >= 0) {
        contracts[ci] = 0;
        cur = { ...cur, contracts };
        continue;
      }
      return cur;
    }
    return cur;
  }
  return cur;
}

function simulateRun(arch, seedIdx, mutators) {
  const rng = mulberry32((seedIdx + 1) * 9973 + arch.id.length * 131);
  let c = newCity(0, seedIdx + 1);
  if (mutators.length || arch.forceOrigin) {
    c = {
      ...c,
      tide: {
        charter: c.tide?.charter ?? "balanced",
        ...(arch.forceOrigin ? { origin: arch.forceOrigin } : c.tide?.origin ? { origin: c.tide.origin } : {}),
        dynamic: false,
        mutators: [...mutators],
      },
    };
  }
  let relocations = 0;
  for (let w = 1; w <= 20; w++) {
    c = applyLawsAndAi(c, arch);
    if (breakthrough(c)) {
      const list = offers(c).filter((x) => x !== undefined);
      if (list.length) {
        const picked =
          arch.techPref.find((t) => list.includes(t)) ?? list[0];
        c = { ...c, tech: [...c.tech, picked] };
      }
    }
    c = tryPickBuild(c, arch, rng);
    if (!arch.forbidMicrogrid) {
      for (const cb of detectLiveCombos(c)) {
        if (cb.ready) c = claimCombo(c, cb.spec.id).city;
      }
      for (const wd of wardSpecialtyProgress(c)) {
        if (wd.ready) c = charterWard(c, wd.spec.ward).city;
      }
      if (!c.apex?.activeCharter) {
        const ecoC = economy(c);
        const ch = availableCharters(c).find(
          (sp) =>
            (sp.id === "coastal_fast" && ecoC.cargo >= 14) ||
            (sp.id === "northern_coldchain" && ecoC.cargo >= 18 && ecoC.care >= 60),
        );
        if (ch) c = acceptCharter(c, ch.id).city;
      }
      const st = activeStoryletForWeek(c);
      if (st) {
        const opt = st.options[0].cashDelta < 0 && c.cash < -st.options[0].cashDelta + 80 ? 1 : 0;
        c = resolveStorylet(c, st.id, opt).city;
      }
      const cl = c.civic?.activeClash ?? detectTriggeredClash(c);
      if (cl && w <= 18) {
        c = resolveClash(c, rng() < 0.5 ? 0 : 1).city;
      }
    }
    const ask = issue(c);
    if (ask && c.decisions[ask.e] < 0) {
      const opt = ask.available
        ? 2
        : arch.id === "industrial_custody" && ask.cost > 25
          ? 1
          : c.cash >= ask.cost
            ? 0
            : 1;
      c = decide(c, opt);
    }
    c = resolveBlockerSafely(c);
    const r = economy(c);
    assertFiniteEco(r, `${arch.id}#${seedIdx} w=${w}`);
    c = settle(c);
    if (!Number.isFinite(c.cash)) throw new Error(`NaN cash at ${arch.id}#${seedIdx} w=${w}`);
    const lastLog = c.log.at(-1);
    if (lastLog?.families?.some((f) => f.address === "渡口合租房")) relocations++;
  }

  const t20 = tally(c);
  const t20Snap = JSON.stringify(t20);
  let vote = arch.targetVote;
  if (arch.id === "heuristic_new_player") {
    vote = t20.split ? 3 : t20.support >= 52 ? 0 : 1;
  } else if (vote === 3 && !t20.split) {
    vote = 2; // fallback if cash < 80 or microgrids/exit law short
  }
  c = ratify(c, vote);
  c = enterActFour(c);
  if (c.act4) {
    if (vote === 0) c.act4.reserveFocus = "street";
    if (vote === 1) c.act4.coopMobilize = true;
    if (vote === 3) c.act4.passSubsidy = true;
  }

  for (let w = 21; w <= 26; w++) {
    c = tryPickBuild(c, arch, rng);
    const q4 = actFourIssue(c);
    if (q4 && q4.chosen < 0) {
      const r4 = economy(c);
      const can2 = q4.available && r4.remaining >= 0 && r4.watts >= 0;
      const opt = can2 ? 2 : c.cash >= q4.cost ? 0 : 1;
      c = decideActFour(c, opt);
    }
    c = resolveBlockerSafely(c);
    const r = economy(c);
    assertFiniteEco(r, `${arch.id}#${seedIdx} act4 w=${w}`);
    c = settle(c);
  }

  // Strict invariant: Week 20 referendum log fields MUST stay immutable after Act IV!
  // (t.split reflects live c.cash >= 80 / grid / laws[8], which legitimately changes in Weeks 21-26.)
  const t26 = tally(c);
  assert.deepEqual(
    { votes: t26.votes, support: t26.support, cargo: t26.cargo, science: t26.science, score: t26.score, path: t26.path },
    { votes: t20.votes, support: t20.support, cargo: t20.cargo, science: t20.science, score: t20.score, path: t20.path },
    `Week 20 tally mutated during Act IV (${arch.id}#${seedIdx})`,
  );
  const out4 = evaluateActFourOutcome(c);
  const medals = evaluateRunMedals(c, t20.score);
  const last20 = c.log[19];
  return {
    archetype: arch.id,
    seed: seedIdx + 1,
    mutators,
    mandateWon: t20.score,
    cargo20: t20.cargo,
    stores20: last20?.stores ?? 0,
    support20: t20.support,
    splitUnlocked: t20.split,
    vote,
    act4Won: out4.passed,
    act4Cargo: out4.act4Cargo,
    relocated: relocations > 0,
    blackoutSurvivor: medals.includes("blackout_survivor"),
  };
}

export function runMonteCarloAudit({ seedsPerArchetype = 60, quiet = false } = {}) {
  const all = [];
  const byArch = {};
  const voteCounts = [0, 0, 0, 0];
  const act4Wins = [0, 0, 0, 0];
  const mutatorStats = {};
  for (const m of MUTATOR_ORDER) {
    mutatorStats[m] = { runs: 0, mandateWins: 0, cargoSum: 0, act4Wins: 0 };
  }

  for (const arch of ARCHETYPES) {
    const runs = [];
    for (let i = 0; i < seedsPerArchetype; i++) {
      let muts = [];
      if (arch.forceMutators?.length) {
        const second = MUTATOR_ORDER.filter((m) => !arch.forceMutators.includes(m))[i % (MUTATOR_ORDER.length - arch.forceMutators.length)];
        muts = i % 2 === 0 ? [...arch.forceMutators, second] : [...arch.forceMutators];
      } else if (arch.id === "heuristic_new_player") {
        const m1 = MUTATOR_ORDER[i % MUTATOR_ORDER.length];
        const m2 = MUTATOR_ORDER[(i + 1 + Math.floor(i / MUTATOR_ORDER.length)) % MUTATOR_ORDER.length];
        muts = i % 3 === 0 ? [m1, m2 === m1 ? MUTATOR_ORDER[(i + 2) % MUTATOR_ORDER.length] : m2] : [m1];
      } else if (i % 6 === 5) {
        muts = [MUTATOR_ORDER[Math.floor(i / 6) % MUTATOR_ORDER.length]];
      }
      const res = simulateRun(arch, i, muts);
      runs.push(res);
      all.push(res);
      voteCounts[res.vote]++;
      if (res.act4Won) act4Wins[res.vote]++;
      for (const m of muts) {
        mutatorStats[m].runs++;
        if (res.mandateWon) mutatorStats[m].mandateWins++;
        mutatorStats[m].cargoSum += res.cargo20;
        if (res.act4Won) mutatorStats[m].act4Wins++;
      }
    }
    const n = runs.length;
    byArch[arch.id] = {
      label: arch.label,
      runs: n,
      mandateWinPct: +((runs.filter((r) => r.mandateWon).length / n) * 100).toFixed(1),
      avgCargo20: +(runs.reduce((s, r) => s + r.cargo20, 0) / n).toFixed(1),
      avgStores20: +(runs.reduce((s, r) => s + r.stores20, 0) / n).toFixed(2),
      avgSupportPct: +(runs.reduce((s, r) => s + r.support20, 0) / n).toFixed(1),
      splitUnlockPct: +((runs.filter((r) => r.splitUnlocked).length / n) * 100).toFixed(1),
      act4WinPct: +((runs.filter((r) => r.act4Won).length / n) * 100).toFixed(1),
      relocationPct: +((runs.filter((r) => r.relocated).length / n) * 100).toFixed(1),
      blackoutSurvivorPct: +((runs.filter((r) => r.blackoutSurvivor).length / n) * 100).toFixed(1),
    };
  }

  const summary = {
    createdAt: new Date().toISOString(),
    totalRuns: all.length,
    totalSimulatedWeeks: all.length * 26,
    crashes: 0,
    nanCount: 0,
    tallyImmutableChecks: all.length,
    voteCounts,
    act4Wins,
    archetypes: byArch,
    mutators: Object.fromEntries(
      Object.entries(mutatorStats).map(([id, st]) => [
        id,
        {
          runs: st.runs,
          mandateWinPct: st.runs ? +((st.mandateWins / st.runs) * 100).toFixed(1) : 0,
          avgCargo20: st.runs ? +(st.cargoSum / st.runs).toFixed(1) : 0,
          act4WinPct: st.runs ? +((st.act4Wins / st.runs) * 100).toFixed(1) : 0,
        },
      ]),
    ),
  };

  if (!quiet) {
    fs.mkdirSync(OUT_DIR, { recursive: true });
    fs.writeFileSync(JSON_REPORT, JSON.stringify(summary, null, 2) + "\n");
    const lines = [
      "# PortSim 26-Week Monte Carlo Balance Report",
      "",
      `- Total Runs: **${summary.totalRuns}** (**${summary.totalSimulatedWeeks}** simulated weeks)`,
      `- Crashes: **0** · NaN Checks: **0** · Tally Immutable: **${summary.tallyImmutableChecks}/${summary.totalRuns}**`,
      `- Referendum Ending Counts (0/1/2/3): **${voteCounts.join(" / ")}**`,
      `- Act IV Regime Wins (0/1/2/3): **${act4Wins.join(" / ")}**`,
      "",
      "## Archetype Matrix",
      "",
      "| Archetype | Runs | 20-Wk Mandate Win% | Avg Cargo | Avg Shops | Avg Support% | Split Unlock% | Act IV Win% | Relocation% | Vigil Medal% |",
      "| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |",
    ];
    for (const [id, st] of Object.entries(byArch)) {
      lines.push(
        `| \`${id}\` (${st.label}) | ${st.runs} | ${st.mandateWinPct}% | ${st.avgCargo20} | ${st.avgStores20} | ${st.avgSupportPct}% | ${st.splitUnlockPct}% | ${st.act4WinPct}% | ${st.relocationPct}% | ${st.blackoutSurvivorPct}% |`,
      );
    }
    lines.push("", "## Bay Mutator Impact", "", "| Mutator | Runs | Mandate Win% | Avg Cargo | Act IV Win% |", "| --- | ---: | ---: | ---: | ---: |");
    for (const [id, st] of Object.entries(summary.mutators)) {
      lines.push(`| \`${id}\` | ${st.runs} | ${st.mandateWinPct}% | ${st.avgCargo20} | ${st.act4WinPct}% |`);
    }
    fs.writeFileSync(MD_REPORT, lines.join("\n") + "\n");
    console.log(lines.join("\n"));
  }
  return summary;
}

/**
 * Deterministic Origin x Dynamic-Tide x Subsystem Matrix Audit.
 * Verifies all 5 Origins (standard/union/academy/syndicate/austerity) x static/dynamic
 * hazard calendars across 20+6 weeks, ensuring dynamic hazards never collide with Heatwave
 * weeks 4 or 13 and zero NaN/deadlocks occur across origins & subsystems.
 */
export function runSubsystemMatrixAudit({ seedsPerOrigin = 2 } = {}) {
  let runs = 0;
  let dynamicCalendarChecks = 0;
  const originStats = {};
  for (const origin of ORIGIN_ORDER) {
    originStats[origin] = { runs: 0, mandateWins: 0, act4Wins: 0 };
    for (const dynamic of [false, true]) {
      for (let i = 0; i < seedsPerOrigin; i++) {
        const seed = i + 1 + (dynamic ? 10 : 0);
        const rng = mulberry32(seed * 7919 + origin.length * 173);
        const arch = ARCHETYPES[i % 4];
        let c = applyOrigin(newCity(0, seed), origin, dynamic);
        if (dynamic) {
          const cal = getActiveHazardCalendar(c);
          assert.equal(cal.length, 5);
          for (let j = 0; j < cal.length; j++) {
            assert.notEqual(cal[j].day, 4, `Dynamic hazard collided with Week 4 heatwave (seed=${seed})`);
            assert.notEqual(cal[j].day, 13, `Dynamic hazard collided with Week 13 heatwave (seed=${seed})`);
            if (j > 0) assert.ok(cal[j].day > cal[j - 1].day);
          }
          dynamicCalendarChecks++;
        }
        for (let w = 1; w <= 20; w++) {
          c = applyLawsAndAi(c, arch);
          if (breakthrough(c)) {
            const list = offers(c).filter((x) => x !== undefined);
            if (list.length) c = { ...c, tech: [...c.tech, arch.techPref.find((t) => list.includes(t)) ?? list[0]] };
          }
          const planned = plan(c);
          c = planned && economy(planned).watts >= 0 && economy(planned).remaining >= 0 && planned.cash + economy(planned).budget >= 0
            ? planned
            : tryPickBuild(c, arch, rng);
          const st = activeStoryletForWeek(c);
          if (st) c = resolveStorylet(c, st.id, w % 2 === 0 ? 0 : 1).city;
          const cl = c.civic?.activeClash ?? detectTriggeredClash(c);
          if (cl && w <= 18) c = resolveClash(c, w % 2 === 0 ? 0 : 1).city;
          const ask = issue(c);
          if (ask && c.decisions[ask.e] < 0) {
            c = decide(c, ask.available ? 2 : c.cash >= ask.cost ? 0 : 1);
          }
          c = resolveBlockerSafely(c);
          assertFiniteEco(economy(c), `matrix:${origin}:${dynamic}#${seed} w=${w}`);
          c = settle(c);
          assert.ok(Number.isFinite(c.cash));
        }
        const t20 = tally(c);
        const vote = t20.split ? 3 : arch.targetVote === 3 ? 2 : arch.targetVote;
        c = ratify(c, vote);
        c = enterActFour(c);
        for (let w = 21; w <= 26; w++) {
          c = tryPickBuild(c, arch, rng);
          const q4 = actFourIssue(c);
          if (q4 && q4.chosen < 0) {
            const r4 = economy(c);
            c = decideActFour(c, q4.available && r4.remaining >= 0 && r4.watts >= 0 ? 2 : c.cash >= q4.cost ? 0 : 1);
          }
          c = resolveBlockerSafely(c);
          assertFiniteEco(economy(c), `matrix:${origin}:${dynamic}#${seed} w=${w}`);
          c = settle(c);
        }
        const t26 = tally(c);
        assert.deepEqual(
          { votes: t26.votes, support: t26.support, cargo: t26.cargo, science: t26.science, score: t26.score, path: t26.path },
          { votes: t20.votes, support: t20.support, cargo: t20.cargo, science: t20.science, score: t20.score, path: t20.path },
        );
        const out4 = evaluateActFourOutcome(c);
        runs++;
        originStats[origin].runs++;
        if (t20.score) originStats[origin].mandateWins++;
        if (out4.passed) originStats[origin].act4Wins++;
      }
    }
  }
  return { runs, dynamicCalendarChecks, originStats };
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) {
  const t0 = Date.now();
  const s = runMonteCarloAudit({ seedsPerArchetype: 60, quiet: false });
  assert.equal(s.totalRuns, ARCHETYPES.length * 60);
  for (let v = 0; v < 4; v++) {
    assert.ok(s.voteCounts[v] > 0, `Referendum ending ${v} unreachable!`);
    assert.ok(s.act4Wins[v] > 0, `Act IV regime ${v} has zero wins!`);
  }
  const m = runSubsystemMatrixAudit({ seedsPerOrigin: 3 });
  assert.equal(m.runs, ORIGIN_ORDER.length * 2 * 3);
  console.log(`\nPASS: Monte Carlo ${s.totalRuns} runs (${s.totalSimulatedWeeks.toLocaleString()} weeks) + ${m.runs} Origin/Dynamic matrix runs in ${Date.now() - t0} ms -> ${JSON_REPORT}`);
}
