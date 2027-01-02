import test from "node:test";
import assert from "node:assert/strict";
import { start, advance, build, read, cost, breakfastStreet, marketAlternative } from "./game.ts";
test("旧码头双邻接和加固费", () => {
  const s = start(),
    b = build(s, 0, 9);
  assert.equal(cost(0, 9), 220);
  assert.equal(b.cash, 100);
  assert.equal(read(b).stores, 5);
  assert.equal(read(b).cargo, 13);
  assert.equal(build(b, 1, 4), null);
  assert.deepEqual(s, start());
});
test("热浪和停机不恢复夜班", () => {
  let s = advance(build(start(), 0, 6));
  s = advance(build(s, 2, 10));
  s.tech = 0;
  s = advance(s);
  assert.equal(read(s).watts, -4);
  assert.throws(() => advance(s));
  s.off[0] = true;
  assert.equal(read(s).cpu, -12);
  assert.throws(() => advance(s));
  s.off[2] = s.off[3] = true;
  assert.equal(read(s).stores, 2);
  assert.equal(read(advance(s)).watts, 20);
});
test("社区团购与电站独立调度", () => {
  let s = advance(build(start(), 0, 4));
  s = advance(build(s, 3, 3));
  s.tech = 1;
  s = advance(s);
  assert.equal(read(s).stores, 6);
  s.off[3] = true;
  assert.equal(read(s).stores, 5);
  assert.equal(read(s).watts, 8);
});
test("无建设只装运60批", () => {
  let s = start();
  for (let i = 1; i <= 6; i++) {
    if (i === 3) s.tech = 2;
    s = advance(s);
  }
  assert.equal(s.total, 60);
  assert.throws(() => advance(s));
});
import { traffic, shipMotion, lift, perimeter, circuit } from "./motion.ts";
test("环道闭合，车辆平稳通过四段圆弧", () => {
  const L = perimeter(4, 2, 0.38);
  for (let i = 1; i <= 2000; i++) {
    const a = circuit((L * (i - 1)) / 2000, 4, 2, 0.38),
      b = circuit((L * i) / 2000, 4, 2, 0.38);
    assert.ok(Math.abs(Math.hypot(b.x - a.x, b.z - a.z) - L / 2000) < 0.00001);
  }
});
test("斑马线放行时车辆处于停止状态", () => {
  for (const t of [0, 13, 26]) {
    for (let i = 0; i < 4; i++) {
      assert.deepEqual(traffic(t, i), traffic(t + 2.99, i));
      assert.equal(traffic(t, i).braking, true);
    }
  }
});
test("吊具下放至甲板或台车，带箱越过岸沿前升起", () => {
  for (let frame = 0; frame < 38 * 60; frame++) {
    const t = frame / 60,
      ship = shipMotion(t),
      hook = lift(ship.phase, ship.y);
    if (hook.attached) {
      assert.equal(ship.x, 1.84);
      assert.equal(ship.z, 7.28);
    }
    if (hook.z > 5.4 && hook.z < 6.91) assert.ok(hook.bottom > 1);
  }
  for (const t of [11, 16, 19, 24]) {
    const s = shipMotion(t),
      job = lift(t, s.y);
    assert.ok(
      Math.abs(job.bottom - ([11, 24].includes(t) ? s.y + 0.93 : 0.185)) <
        0.0001,
    );
  }
});
import { daylight, clockLabel, quality } from "./daylight.ts";
test("全天关键帧插值连续，午夜回到同一光照", () => {
  assert.deepEqual(daylight(0), daylight(24));
  assert.equal(clockLabel(24), "00:00");
  assert.equal(clockLabel(18 + 1 / 3), "18:20");
  let prev = daylight(0);
  for (let minute = 1; minute <= 1440; minute++) {
    const current = daylight(minute / 60);
    assert.ok(Math.abs(current.dir.length() - 1) < 1e-7);
    assert.ok(current.dir.distanceTo(prev.dir) < 0.015);
    assert.ok(Math.abs(current.lit - prev.lit) < 0.04);
    assert.ok(Math.abs(current.power - prev.power) < 0.25);
    for (const key of ["gold", "night", "lit", "mist"])
      assert.ok(current[key] >= 0 && current[key] <= 1);
    prev = current;
  }
});
test("日落后住户逐渐开灯，凌晨亮灯率下降", () => {
  assert.ok(daylight(13).lit < daylight(18).lit);
  assert.ok(daylight(18).lit < daylight(19).lit);
  assert.ok(daylight(2).lit < daylight(22).lit);
  assert.ok(daylight(19).night > daylight(18 + 1 / 3).night);
  assert.ok(daylight(5.5).mist > daylight(13).mist);
});
test("四档画质依次增加像素预算、反射精度、阴影分辨率和 MSAA 采样", () => {
  assert.equal(quality.length, 4);
  for (const key of ["pixels", "ratio", "mirror", "shadow"]) {
    for (let i = 0; i < quality.length - 1; i++)
      assert.ok(quality[i][key] < quality[i + 1][key], `${key} tier ${i} < ${i + 1}`);
  }
  assert.deepEqual(
    quality.map((q) => q.samples),
    [0, 0, 2, 4],
  );
});

import { success, parallel, cargoGoal } from "./game.ts";
import { voice } from "./stories.ts";
test("遍历单设施建设日期、选址、科技及可行停机组合，最多 81 批", () => {
  let best = 0;
  for (let kind = 0; kind < 4; kind++)
    for (let tile = 0; tile < 12; tile++)
      for (let when = 1; when <= 6; when++)
        for (let tech = 0; tech < 3; tech++) {
          let s = start();
          while (s && s.day <= 6) {
            if (s.day === 3) s.tech = tech;
            if (s.day === when) s = build(s, kind, tile);
            if (!s) break;
            // With no dock, dispatch has no effect on later production. Keep the daily maximum.
            let next = null;
            for (let mask = 0; mask < 16; mask++) {
              const d = { ...s, off: s.off.map((_, i) => !!(mask & (1 << i))) };
              if (read(d).watts < 0 || read(d).cpu < 0) continue;
              const a = advance(d);
              if (!next || a.total > next.total) next = a;
            }
            s = next;
          }
          if (s) {
            best = Math.max(best, s.total);
            assert.equal(success(s), false);
          }
        }
  assert.equal(best, 81);
  assert.equal(cargoGoal, 82);
});
test("旧目标保留。新委托同时检查装运和早餐铺", () => {
  const s = { ...start(), day: 7, total: 78 };
  assert.ok(success(s, 72));
  assert.ok(!success(s));
  assert.ok(success({ ...s, total: 82 }));
  assert.ok(!success({ ...s, total: 103, lost: true }));
});
test("平行回放可复算、无写回，保留可行的其他建设和技术", () => {
  for (const mode of ["crew", "auto", "empty"]) {
    let s = start();
    const h = [];
    for (let day = 1; day <= 6; day++) {
      if (day === 1 && mode !== "empty") s = build(s, 0, 6);
      if (day === 2 && mode !== "empty")
        s = mode === "auto" ? build(s, 2, 10) : build(s, 3, 3);
      if (day === 3) s.tech = mode === "crew" ? 0 : 2;
      h.push(structuredClone(s));
      s = advance(s);
    }
    const before = structuredClone(h);
    const { route, change } = parallel(h);
    assert.deepEqual(h, before);
    assert.equal(route.length, 6);
    assert.equal(read(route[5]).lost, !s.lost);
    assert.equal(change.includes("示例"), mode === "empty");
    for (const [i, d] of route.entries()) {
      const next = advance(d);
      if (i < 5) assert.equal(next.total, route[i + 1].total);
      if (mode !== "empty") assert.equal(d.tech, h[i].tech);
    }
    if (mode === "auto") {
      assert.equal(read(h[1]).queue, 0);
      assert.equal(read(route[1]).queue, 5);
      assert.notEqual(voice(h[1]).words, voice(route[1]).words);
    }
  }
});

import {
  newCity,
  construct,
  economy,
  offers,
  decide,
  ratify,
  morning,
  tally,
  settle,
  breakthrough,
  issue,
  plan,
  surface,
  duration,
  blocker,
  choices,
} from "./society.ts";
test("四港区共用电网，隔区不相邻，三连站形成集群", () => {
  const c = newCity();
  assert.equal(c.grid.length, 48);
  assert.ok(c.grid.every((_, i) => choices(c, i).length));
  c.grid[6] = 0;
  c.grid[7] = 0;
  c.grid[11] = 0;
  assert.equal(economy(c).cargo, 13);
  assert.equal(economy(c).capacity, 45);
  c.off[7] = true;
  assert.equal(economy(c).capacity, 24);
  assert.equal(economy(c).clusters.length, 0);
  c.grid[12] = 4;
  assert.equal(economy(c).startups, 0);
  assert.equal(surface(c, 0).city.grid[0], -1);
  assert.equal(surface(c, 1).city.grid[0], 4);
});
test("工坊升级、单日施工、算力超配与撤回危机条件", () => {
  let c = construct(newCity(), 6, 6);
  assert.equal(construct(c, 9, 0), null);
  c = construct(settle(c), 6, 11);
  assert.equal(c.grid[6], 11);
  c.day = 4;
  c.tech = [2];
  c.levels[4] = 4;
  assert.throws(() => decide(c, 2));
  c.grid[9] = 0;
  c = decide(c, 2);
  c.levels[4] = 0;
  assert.match(blocker(c), /条件已变/);
  assert.throws(() => settle(c));
  c = decide(c, 1);
  assert.throws(() => decide(c, 0));
  assert.equal(settle(c).day, 5);
});
test("利润和生活能分化，分红、培训与退出权各自起效", () => {
  const c = newCity();
  c.grid[6] = 0;
  c.grid[10] = 2;
  const base = economy(c);
  c.levels[0] = 8;
  const auto = economy(c);
  assert.ok(
    auto.output > base.output &&
      auto.income < base.income &&
      auto.stores < base.stores,
  );
  c.laws[3] = c.laws[9] = true;
  const shared = economy(c);
  assert.ok(
    shared.income > auto.income &&
      shared.stores > auto.stores &&
      shared.jobs > auto.jobs,
  );
  c.ai = 5;
  const before = economy(c);
  c.laws[6] = c.laws[7] = c.laws[8] = true;
  const after = economy(c);
  assert.ok(after.rights > before.rights);
  assert.deepEqual(before.allocation, after.allocation);
  assert.ok(plan(c));
  assert.equal(settle(c).lost[0], true);
});
test("中断日合约、医疗邻接和人工审计限制危机选项", () => {
  const c = newCity(1);
  assert.equal(economy(c).capacity, 16);
  c.day = 5;
  assert.equal(economy(c).capacity, 0);
  c.contracts[1] = 2;
  assert.equal(economy(c).capacity, 16);
  c.grid[5] = 5;
  c.grid[6] = 0;
  assert.ok(issue(c).available);
  c.off[5] = true;
  assert.ok(!issue(c).available);
  c.day = 7;
  c.grid[3] = 3;
  c.laws[7] = true;
  assert.ok(!issue(c).available);
  c.investigated = true;
  assert.ok(issue(c).available);
});
function finishCity(c, play) {
  while (c.day <= duration(c)) {
    play(c);
    if (breakthrough(c)) {
      const options = offers(c);
      assert.equal(new Set(options).size, 3);
      assert.ok(options.every((k) => !c.tech.includes(k)));
      c.tech.push(options[0]);
    }
    const q = issue(c);
    if (q) c = decide(c, q.available ? 2 : 1);
    c = settle(c);
  }
  return c;
}
test("二十天按历日计票，四项终局有条件，分区费用只扣一次", () => {
  const a = finishCity(newCity(), () => {});
  const b = finishCity(newCity(), (c) => {
    c.ai = 5;
  });
  assert.equal(a.log.length, 20);
  assert.equal(a.tech.length, 4);
  assert.ok(tally(a).support < tally(b).support);
  assert.throws(() => ratify(a, 3));
  a.grid[3] = a.grid[15] = 3;
  a.laws[8] = true;
  const end = ratify(a, 3);
  assert.equal(end.cash, a.cash - 80);
  assert.throws(() => ratify(end, 2));
  assert.ok(morning(ratify(a, 0)).stores < morning(ratify(a, 1)).stores);
  assert.equal(morning(ratify(a, 2)).service, 100);
});
test("两项专题与四章战役均存在可通过的建设路线", () => {
  for (const [mode, ch] of [
    [1, 0],
    [2, 0],
    [3, 0],
    [3, 1],
    [3, 2],
    [3, 3],
  ]) {
    const end = finishCity(newCity(mode, 42, ch), (c) => {
      const action = [
        [6, 0],
        [5, 5],
        [3, 3],
        [9, 0],
      ][c.day - 1];
      if (action) Object.assign(c, construct(c, ...action));
      if (ch === 1) c.levels[1] = 8;
      if (mode === 2 || ch === 3) c.laws[1] = c.laws[3] = true;
      if (ch === 2) c.laws[6] = c.laws[7] = true;
    });
    assert.ok(tally(end).score, mode + "-" + ch);
  }
});
test("沙盒超过 20 日仍能建设，无强制公投", () => {
  let c = newCity(4);
  while (c.day <= 24) {
    if (breakthrough(c)) c.tech.push(offers(c)[0]);
    if (issue(c)) c = decide(c, 1);
    c = settle(c);
  }
  assert.ok(construct(c, 4, 0));
  assert.throws(() => ratify(c, 0));
});

import { rhythm, streetLife, commutePose } from "./life.ts";
test("双峰通勤、昼夜连续、傍晚沿同一人行道返程", () => {
  const state = start();
  assert.deepEqual(rhythm(0), rhythm(24));
  assert.ok(streetLife(state, 8).cars > streetLife(state, 13).cars);
  assert.ok(streetLife(state, 18).commute > streetLife(state, 22).commute);
  assert.equal(streetLife(state, 2).customers, 0);
  assert.equal(commutePose(1, 0, false).z, -commutePose(1, 0, true).z);
  assert.equal(commutePose(1, 0, false).x, commutePose(1, 0, true).x);
});
test("撤掉夜班后队伍消失，分红恢复消费但不恢复岗位", () => {
  const c = newCity();
  c.grid[6] = 0;
  c.grid[10] = 2;
  c.levels[0] = 8;
  const a = streetLife(surface(c, 0), 8);
  assert.equal(a.workers, 0);
  assert.equal(a.customers, 0);
  c.laws[1] = c.laws[3] = true;
  const b = streetLife(surface(c, 0), 8);
  assert.equal(b.workers, 0);
  assert.ok(b.customers > a.customers && b.stores > a.stores);
  assert.ok(b.steam > streetLife(surface(c, 0), 23).steam);
});
test("住宅按近期收入、营业与街区投入分段扩建，暂停项目不计入", () => {
  const c = newCity();
  c.grid[4] = 4;
  c.grid[5] = 5;
  assert.equal(surface(c, 0).city.growth, 0);
  c.log = Array.from({ length: 6 }, () => ({ income: 95, stores: 5 }));
  assert.equal(surface(c, 0).city.growth, 3);
  assert.equal(surface(c, 1).city.growth, 1);
  c.off[5] = true;
  assert.equal(surface(c, 0).city.growth, 2);
  c.log.push(...Array.from({ length: 6 }, () => ({ income: 47, stores: 2 })));
  assert.equal(surface(c, 0).city.growth, 0);
});

import { elevation, riverX, bridgeHeight } from "./relief.ts";
test("四区地形给地块、铁路和货轮留出空间", () => {
  for (let a = 0; a < 4; a++) {
    for (let x = -22; x <= 22; x += 0.2) {
      for (const z of [7.28, 7.65, 8.22]) assert.ok(elevation(x, z, a) < 0);
      assert.ok(elevation(x, -6.92, a) <= 0.71);
      if (Math.abs(x) <= 8)
        for (let z = -6; z <= 6; z += 0.2) assert.ok(elevation(x, z, a) <= 0.38);
    }
  }
});
test("旧港山脊、学园湾河道、南岸浅滩和东堤外岛", () => {
  assert.ok(elevation(-12.55, 1.31, 0) > 4);
  for (let z = -7; z <= 6; z += 0.1) assert.ok(elevation(riverX(z), z, 1) < 0);
  assert.ok(elevation(10, 0, 2) > 0 && elevation(14, 0, 2) < 0);
  assert.ok(elevation(12, 2, 3) < 0 && elevation(18, 2, 3) > 0);
  assert.ok(bridgeHeight(13.2) > 0.5);
});

test("坡地首建需足额付款，公园和工坊改建免护坡费", () => {
  const c = newCity();
  c.cash = 104;
  assert.equal(construct(c, 4, 0), null);
  assert.equal(construct(c, 5, 0).cash, 19);
  const park = construct(c, 4, 7);
  assert.equal(park.cash, 64);
  assert.equal(economy(park).mood - economy(construct(c, 5, 7)).mood, 2);
  const workshop = construct(c, 0, 6);
  assert.equal(workshop.paid, 75);
  const next = settle(workshop);
  assert.equal(construct(next, 0, 13).paid, 60);
});
test("河岸冷却按用电高峰重算，可与节能科技叠加", () => {
  const c = newCity();
  c.grid[12] = 0;
  c.grid[16] = 10;
  c.tech = [2];
  assert.equal(economy(c).watts, 18);
  c.day = 13;
  assert.equal(economy(c).watts, 8);
  c.off[12] = true;
  assert.equal(economy(c).terrain.power, 3);
  assert.equal(surface(c, 1, 6).city.marks[0], "暂停");
  assert.equal(surface(c, 1, 6).city.marks[4], "省 3 电");
});
test("两处沙湾消费跨过开店门槛，停机撤回", () => {
  const c = newCity();
  c.grid[31] = 8;
  c.grid[35] = 7;
  assert.equal(economy(c).terrain.mood, 8);
  assert.equal(economy(c).stores, 5);
  c.off[35] = true;
  assert.equal(economy(c).stores, 4);
  assert.equal(economy(c).terrain.spending, 6);
});
test("同一工坊在四区的投资和装运不同，桥头改建不重复加成", () => {
  const routes = [4,16,31,43].map(i => construct(newCity(), i, 6));
  assert.deepEqual(routes.map(c=>c.paid), [75,55,55,55]);
  assert.deepEqual(routes.map(c=>settle(c).log[0].cargo), [10,10,10,12]);
  const c = construct(settle(routes[3]), 43, 11);
  assert.equal(economy(c).terrain.cargo, 2);
  c.off[43] = true;
  assert.equal(economy(c).cargo, 10);
  assert.equal(plan(newCity()).used, 16);
});

import { forecast } from "./hazards.ts";
test("同场台风比较两套布局，封桥不抹掉设施且次日恢复", () => {
  const c = newCity();
  c.day = 6;
  c.grid[43] = 6;
  const before = economy(c);
  assert.equal(before.watts, 13);
  assert.equal(before.cargo, 8);
  assert.equal(before.hazard.bridge, 2);
  assert.equal(surface(c, 3).city.closed, true);
  const saved = settle(c);
  assert.match(saved.log[0].weather, /桥运 −2/);
  assert.equal(economy(saved).cargo, 12);
  assert.equal(surface(saved, 3).city.closed, false);
  c.grid[3] = c.grid[15] = 3;
  assert.equal(economy(c).cargo, 10);
  assert.equal(economy(c).hazard.grid, 0);
  assert.equal(forecast(c, 19).grid, 4);
  c.off[3] = true;
  assert.equal(forecast(c, 19).grid, 8);
});
test("洪水只受共享街边的在运公园保护", () => {
  const c = newCity();
  c.day = 10;
  c.grid[31] = 8;
  c.grid[26] = 7;
  const wet = economy(c);
  assert.equal(wet.hazard.spending, 8);
  c.grid[26] = -1;
  c.grid[30] = 7;
  const safe = economy(c);
  assert.equal(safe.spending - wet.spending, 8);
  assert.equal(wet.hazard.mood - safe.hazard.mood, 3);
  assert.equal(safe.stores - wet.stores, 1);
  // Restoring one shop adds another four points on top of the direct protection.
  assert.equal(safe.mood - wet.mood, 7);
  c.off[30] = true;
  assert.equal(economy(c).hazard.spending, 8);
  assert.equal(forecast(c, 11).spending, 0);
});
test("干旱损失冷却，过热压低内陆算力，芯片与备用云可缓解", () => {
  const c = newCity();
  c.grid[16] = c.grid[6] = 0;
  c.day = 12;
  assert.equal(economy(c).terrain.power, 0);
  c.tech = [2];
  assert.equal(economy(c).terrain.power, 1);
  c.day = 16;
  assert.equal(economy(c).capacity, 22);
  c.tech = [];
  c.levels[1] = c.levels[3] = 12;
  assert.equal(economy(c).capacity, 20);
  assert.match(blocker(c), /算力不足/);
  c.contracts[1] = 2;
  assert.equal(blocker(c), "");
  assert.equal(economy(c).capacity, 36);
});
test("气象预警只作用于标准局，整局记录五次，不修改历史", () => {
  for (const mode of [1,2,3,4]) assert.equal(forecast(newCity(mode),6).event, undefined);
  const c = finishCity(newCity(), () => {});
  assert.deepEqual(c.log.filter(x=>x.weather).map(x=>x.day),[6,10,12,16,19]);
  assert.equal(forecast(c).event,undefined);
});

import {projectFamilies, temporary, net} from "./families.ts";
const householdPreview=c=>projectFamilies(c,economy(c));
test("旧港夜班独立于其他港区；职业培训只在结算后留下技能",()=>{
  const c=newCity();
  c.grid[6]=0;
  c.grid[22]=2;
  c.levels[0]=8;
  assert.equal(householdPreview(c)[0].job,"码头夜班");
  c.grid[10]=2;
  assert.equal(householdPreview(c)[0].job,"待业");
  c.laws[9]=true;
  assert.equal(householdPreview(c)[0].job,"设备维修员");
  c.laws[9]=false;
  assert.equal(householdPreview(c)[0].job,"待业");
  c.laws[9]=true;
  const next=settle(c);
  next.laws[9]=false;
  next.off[10]=true;
  assert.equal(householdPreview(next)[0].job,"设备维修员");
});
test("失业耗尽储蓄后搬家，有储备和新房源才搬回",()=>{
  let c=newCity();
  c.lost[0]=true;
  c.tech=[2];
  for(let i=0;i<3;i++) c=settle(c);
  assert.equal(c.log[2].families[0].address,temporary);
  c.laws[9]=c.laws[1]=true;
  c=settle(decide(c,1));
  c=settle(c);
  assert.ok(householdPreview(c)[0].balance>=12);
  assert.equal(householdPreview(c)[0].address,temporary);
  c.grid[5]=8;
  assert.match(householdPreview(c)[0].address,/灯塔巷/);
});
test("洪水损失、停航转诊和分红进入对应家庭账本",()=>{
  const c=newCity();
  c.day=10;c.grid[31]=8;
  assert.equal(householdPreview(c)[1].extra,5);
  c.grid[30]=7;
  assert.equal(householdPreview(c)[1].extra,0);
  c.day=8;c.decisions[0]=1;c.decisions[1]=1;
  assert.equal(householdPreview(c)[2].extra,7);
  c.tech=[5];
  assert.equal(householdPreview(c)[2].extra,2);
  c.laws[1]=true;
  assert.equal(householdPreview(c).reduce((n,a)=>n+a.dividend,0),18);
});
test("二十天三户逐日对账，读档不重复结算，旧档不补写历史",()=>{
  const c=finishCity(newCity(),()=>{});
  for(const [i,e] of c.log.entries()){
    assert.equal(e.families.length,3);
    for(const [j,a] of e.families.entries()){
      assert.equal(net(a),a.wage+a.dividend+a.share-a.rent-a.living-a.extra);
      if(i)assert.equal(a.opening,c.log[i-1].families[j].balance);
    }
  }
  const old=settle(newCity());
  delete old.log[0].families;
  const saved=JSON.stringify(old);
  assert.deepEqual(householdPreview(old),householdPreview(JSON.parse(saved)));
  assert.equal(JSON.stringify(old),saved);
  const next=settle(old);
  assert.equal(next.log[0].families,undefined);
  assert.equal(next.log[1].families[0].day,2);
  assert.equal(settle(newCity(4)).log[0].families,undefined);
});

import { voices, respond, trustVote } from "./council.ts";
function hearingCity(){
  const c=newCity();
  c.grid[6]=0;c.grid[10]=2;c.ai=3;c.tech=[2];
  return settle(c);
}
test("三份请愿独立处理，培训、持股和审计按日终实际状态生效",()=>{
  const c=hearingCity();
  assert.deepEqual(voices(c).map(v=>v.due),[3,3,3,0]);
  const snapshot=JSON.stringify(c);
  const trained=respond(c,0);
  assert.deepEqual(economy(trained).council.map(v=>v.due),[0,3,3,0]);
  assert.equal(trained.cash,c.cash);
  assert.equal(economy(trained).budget,economy(c).budget-8);
  assert.deepEqual(respond(trained,0),trained);
  const all=respond(respond(trained,10),20);
  const r=economy(all);
  assert.equal(r.stores,4);
  assert.deepEqual(r.council.map(v=>v.trust),[64,64,64,52]);
  const next=settle(all);
  assert.equal(next.cash,c.cash+r.budget);
  assert.equal(next.log.at(-1).families[0].job,"设备维修员");
  assert.ok(voices(next).every(v=>!v.due&&!v.strike));
  assert.equal(trustVote(voices(next),1),-1);
  assert.equal(trustVote(voices(next),5),3);
  assert.equal(trustVote(voices(next),3),0);
  assert.equal(JSON.stringify(c),snapshot);
  trained.laws[9]=false;
  assert.equal(voices(settle(trained))[0].due,3);
});
test("听证驳回可撤销，拒绝后次日停工一次，复工后有冷静期",()=>{
  const c=hearingCity();
  assert.deepEqual(respond(respond(c,2),2),c);
  const refused=respond(respond(respond(c,2),12),22);
  refused.levels[1]=8;
  refused.contracts[1]=2;
  const next=settle(JSON.parse(JSON.stringify(refused)));
  const control=structuredClone(next);
  for(const v of voices(control))v.strike=false;
  const day=economy(next), base=economy(control);
  assert.equal(day.cargo,base.cargo-3);
  assert.equal(day.stores,base.stores-1);
  assert.equal(day.science,base.science-6);
  assert.equal(householdPreview(next)[1].wage,0);
  assert.deepEqual(next.refused,[]);
  const after=settle(next);
  assert.ok(voices(after).slice(0,3).every(v=>!v.strike&&v.rest===2));
  assert.equal(economy(after).science,base.science);
});
test("逾期信任阈值、撤回委托和分红备选方案",()=>{
  const c=hearingCity();
  const deadline=settle(c);
  assert.equal(voices(deadline)[0].trust,50);
  assert.ok(voices(settle(deadline))[0].strike);
  assert.ok(!voices(settle(respond(deadline,0)))[0].strike);
  const high=structuredClone(deadline);
  voices(high)[0].trust=56;
  assert.ok(!voices(settle(high))[0].strike);
  const manual=respond(c,21);
  assert.equal(manual.ai,2);
  assert.equal(economy(manual).council[2].due,0);
  assert.equal(economy(respond(c,11)).council[1].due,0);
});
test("旧档从中性信任接续，其他模式和最后三日不新发请愿",()=>{
  const c=hearingCity();
  delete c.log[0].voices;delete c.log[0].sharing;delete c.refused;
  assert.ok(voices(c).every(v=>v.trust===60));
  assert.equal(voices(settle(c))[0].due,4);
  for(const mode of [1,2,3,4]){
    const s=newCity(mode);s.ai=4;
    assert.equal(settle(s).log[0].voices,undefined);
  }
  c.day=18;
  assert.ok(economy(c).council.every(v=>!v.due));
});

import {itinerary,walkPose,dailyPhase} from "./walks.ts";
test("三位街坊各有住处，沿街步行，夜班跨日后原路回家",()=>{
  const c=newCity(), people=householdPreview(c);
  for(const [i,a] of people.entries()){
    const w=itinerary(c,a,i);
    assert.equal(w.area,[0,2,3][i]);
    assert.equal(surface(c,w.area).city.walkers[0].name,w.name);
    for(let j=1;j<=100;j++){
      const p=walkPose(w,.46*j/100),q=walkPose(w,1-.46*j/100);
      assert.ok(Math.hypot(p.x-q.x,p.z-q.z)<1e-6);
      assert.ok(Math.min(...[-8,-4,0,4,8].map(x=>Math.abs(p.x-x)),...[-6,-2,2,6].map(z=>Math.abs(p.z-z)))<.42);
      assert.ok(Math.abs(p.x)<=8&&Math.abs(p.z)<=6);
    }
    assert.equal(dailyPhase(w,w.start),0);
    assert.equal(walkPose(w,.5).stage,w.destination);
  }
  assert.equal(dailyPhase(itinerary(c,people[0],0),2),.5);
  assert.equal(dailyPhase(itinerary(c,people[0],0),12),0);
  assert.equal(surface(newCity(4),0).city.walkers,undefined);
});
test("预览失业、转岗、罢工与搬家不覆盖同日手记",()=>{
  const day=hearingCity();
  const route=(c)=>itinerary(c,householdPreview(c)[0],0);
  assert.equal(route(day).destination,"招工栏");
  assert.equal(route(respond(day,0)).destination,"维修栈桥");
  const action=settle(respond(day,2));
  const before=JSON.stringify(action);
  assert.equal(route(action).mode,"strike");
  const move=itinerary(action,householdPreview(action)[0],0,true);
  assert.equal(move.mode,"move");
  assert.equal(walkPose(move,1).x,-7.1);
  assert.equal(JSON.stringify(action),before);
  const saved=JSON.parse(JSON.stringify(settle(action)));
  assert.deepEqual(itinerary(saved,saved.log[2].families[0],0),route(action));
});

import {
  defaultDossier,
  inspectDay8Roster,
  inspectDay11Opinions,
  inspectDay14Meter,
  inspectDay17Generation,
  renderDay11IssuePanel,
  renderDay17IssuePanel,
  renderFollowupCard,
  renderPreVoteOpinionsDisclosure,
  renderPostVoteTrestleNote,
  renderDossierModal,
  computeShutdownVisual,
} from "./shutdown.ts";
import { VOICE_CLIPS, renderVoiceButton } from "./voices.ts";
test("相同委托等级下，不同接管条件留下不同的值班表、电表与三维封条证据，且不改经济计票", () => {
  const makeAt14 = (ai, audit, drill, island, contracts = [0, 0, 0]) => {
    const c = newCity(0, 11);
    c.day = 14;
    c.ai = ai;
    c.laws[7] = audit;
    if (drill) c.tech.push(11);
    if (island) c.grid[3] = 3;
    c.contracts = [...contracts];
    c.dossier = {
      ...defaultDossier(),
      day8RosterChecked: true,
      day14MeterChecked: true,
    };
    c.investigated = true;
    return c;
  };
  const a = makeAt14(3, true, false, true);
  const b = makeAt14(3, false, true, true);
  const d = makeAt14(3, true, true, true);
  const lowForced = makeAt14(1, false, false, false, [0, 1, 0]);
  assert.equal(inspectDay14Meter(a).takeoverBasis, "audit_only");
  assert.equal(inspectDay14Meter(b).takeoverBasis, "drill_only");
  assert.equal(inspectDay14Meter(d).takeoverBasis, "dual");
  assert.equal(lowForced.ai, 1);
  assert.equal(inspectDay14Meter(lowForced).forcedLoad, true);
  assert.equal(inspectDay14Meter(lowForced).takeoverBasis, "blocked");
  // Same AI level, distinct 3D seal evidence after settling safe shutdown
  const sa = settle(decide(a, 2));
  const sb = settle(decide(b, 2));
  const sd = settle(decide(d, 2));
  assert.equal(computeShutdownVisual(sa, 0).sealKind, "audit");
  assert.equal(computeShutdownVisual(sb, 0).sealKind, "drill");
  assert.equal(computeShutdownVisual(sd, 0).sealKind, "dual");
  assert.equal(computeShutdownVisual(sa, 0).stage, "isolated_safe");
  // Day 8 roster blank-reclose contrast
  const r8Blank = newCity(0, 11);
  r8Blank.day = 8;
  r8Blank.grid[5] = 5;
  assert.equal(inspectDay8Roster(r8Blank).blankReclose, true);
  r8Blank.grid[3] = 3;
  assert.equal(inspectDay8Roster(r8Blank).blankReclose, false);
  // Economic & vote fields unchanged by dossier investigation toggle
  const raw = makeAt14(3, true, false, true);
  const unchecked = structuredClone(raw);
  unchecked.dossier = defaultDossier();
  unchecked.investigated = false;
  assert.deepEqual(economy(raw).votes, economy(unchecked).votes);
  assert.equal(economy(raw).budget, economy(unchecked).budget);
});
test("完整调查、仅问守站人与全程跳过均可通过 20 天；未查电表绝不剧透十一分钟", () => {
  const skip = finishCity(newCity(0, 21), () => {});
  assert.equal(skip.log.length, 20);
  const d15Skip = structuredClone(skip);
  d15Skip.day = 15;
  assert.doesNotMatch(renderFollowupCard(d15Skip), /十一分钟/);
  assert.doesNotMatch(renderDossierModal(skip, 0), /十一分钟/);
  assert.match(renderDossierModal(skip, 0), /待核实/);

  const partial = finishCity(newCity(0, 21), (c) => {
    if (c.day === 14) {
      c.dossier = { ...defaultDossier(), day14KeeperAsked: true, protocol: "cosign" };
    }
  });
  assert.equal(partial.log.length, 20);
  assert.doesNotMatch(renderDossierModal(partial, 0), /十一分钟/);
  assert.match(renderDossierModal(partial, 0), /维持三院会签/);

  const full = finishCity(newCity(0, 21), (c) => {
    if (c.day === 8) c.dossier = { ...defaultDossier(), day8RosterChecked: true };
    if (c.day === 14) {
      c.grid[3] = 3;
      c.laws[7] = true;
      c.investigated = true;
      c.dossier = {
        ...(c.dossier ?? defaultDossier()),
        day14MeterChecked: true,
        day14KeeperAsked: true,
        protocol: "override",
      };
    }
  });
  assert.equal(full.log.length, 20);
  assert.match(renderDossierModal(full, 0), /十一分钟/);
  assert.match(renderDossierModal(full, 0), /值班工程师可单方拉闸/);
});
test("停机条款区分接诊方与赔付方；旧档缺失记录标注待核实且预览不写回", () => {
  const c1 = newCity(0, 33);
  c1.day = 14;
  c1.grid[3] = 3;
  c1.laws[7] = true;
  c1.investigated = true;
  c1.dossier = { ...defaultDossier(), day14MeterChecked: true, day14KeeperAsked: true, protocol: "cosign" };
  const mCosign = inspectDay14Meter(decide(c1, 2));
  assert.match(mCosign.receiver, /三家联网医院/);
  assert.match(mCosign.payer, /市政公共预算/);

  const c2 = structuredClone(c1);
  c2.dossier.protocol = "override";
  const mOverride = inspectDay14Meter(decide(c2, 2));
  assert.match(mOverride.receiver, /单方拉闸/);
  assert.match(mOverride.payer, /独立审计专项赔付/);

  const old = settle(newCity(0, 33));
  old.day = 15;
  delete old.dossier;
  old.log[0].day = 8;
  delete old.log[0].evidence;
  const before = JSON.stringify(old);
  const html = renderDossierModal(old, 0);
  assert.match(html, /待核实/);
  assert.equal(JSON.stringify(old), before);
});
test("调查线严格隔离于标准局 mode=0，其他模式与 3D 状态机准确切换", () => {
  for (const mode of [1, 2, 3, 4]) {
    const cm = newCity(mode, 7);
    assert.equal(cm.dossier, undefined);
    assert.equal(surface(cm, 0).city.shutdown, undefined);
    const settled = settle(cm);
    assert.equal(settled.log[0].evidence, undefined);
  }
  assert.equal(start().city, undefined);
  const c = newCity(0, 7);
  assert.equal(computeShutdownVisual(c, 0).stage, "idle");
  c.day = 8;
  c.dossier = { ...defaultDossier(), day8RosterChecked: true };
  assert.equal(computeShutdownVisual(c, 0).stage, "blank_roster");
  assert.equal(computeShutdownVisual(c, 0).rosterPosted, true);
  c.grid[3] = 3;
  assert.equal(computeShutdownVisual(c, 0).stage, "local_roster");
  c.day = 14;
  assert.equal(computeShutdownVisual(c, 0).stage, "desync_alert");
  c.laws[7] = true;
  c.investigated = true;
  c.dossier.day14MeterChecked = true;
  const after = settle(decide(c, 2));
  assert.equal(computeShutdownVisual(after, 0).stage, "isolated_safe");
  assert.equal(computeShutdownVisual(after, 0).sealKind, "audit");
});

import {
  evaluateEpilogues,
  computeEpilogueVisual,
  renderEpilogueModal,
  renderYearbookEpilogueSection,
  renderPreVoteStakeCard,
} from "./epilogues.ts";

test("相同发展方向（t.path）因真实经历不同，可分别触发《昂贵的自由》《数字附庸》或均不触发", () => {
  // All three cities follow 共享繁荣 (laws[1]+laws[2] dominate route score), proving zero 1:1 coupling with t.path.
  const aRaw = finishCity(newCity(0, 17), (c) => {
    if (c.day === 1) {
      c.cash = 600;
      c.grid[3] = 3;
      c.laws[1] = true;
      c.laws[2] = true;
      c.laws[8] = true;
      c.laws[7] = true;
    }
  });
  const cityA = ratify(aRaw, 2);

  // Run B: no island grid + ordinary external cloud + Day 8 优先港口 / 批准托管
  const bRaw = finishCity(newCity(0, 17), (c) => {
    if (c.day === 1) {
      c.cash = 600;
      c.laws[1] = true;
      c.laws[2] = true;
      c.contracts = [0, 1, 0];
    }
  });
  const cityB = ratify({ ...bRaw, decisions: [bRaw.decisions[0], 1, bRaw.decisions[2], bRaw.decisions[3], bRaw.decisions[4]] }, 1);

  // Run C: local island grid without 迁移与退出, no ordinary contract, no lost priority
  const cRaw = finishCity(newCity(0, 17), (c) => {
    if (c.day === 1) {
      c.cash = 600;
      c.grid[3] = 3;
      c.laws[1] = true;
      c.laws[2] = true;
      c.laws[7] = true;
    }
  });
  const cityC = ratify(cRaw, 1);

  // All three converge on the exact same development path (共享繁荣)
  assert.equal(tally(cityA).path, "共享繁荣");
  assert.equal(tally(cityB).path, "共享繁荣");
  assert.equal(tally(cityC).path, "共享繁荣");

  const evA = evaluateEpilogues(cityA, 1);
  const evB = evaluateEpilogues(cityB, 2);
  const evC = evaluateEpilogues(cityC, 1);
  assert.deepEqual(evA.list.map((e) => e.id), ["costly_freedom"]);
  assert.deepEqual(evB.list.map((e) => e.id), ["digital_vassal"]);
  assert.deepEqual(evC.list, []);
  assert.equal(evC.active, null);
  assert.match(renderEpilogueModal(cityC, evC), /没有触发/);
  assert.match(renderPreVoteStakeCard(aRaw), /同意托管者/);
  assert.match(renderPreVoteStakeCard(aRaw), /反对者仍依赖/);
});

test("多篇尾声同时成立时按回访家庭优先选择，年鉴支持翻看且每段可追溯至决定与结果", () => {
  const raw = finishCity(newCity(0, 19), (c) => {
    if (c.day === 1) {
      c.grid[3] = 3; // Old Harbor island grid
      c.grid[12] = 4; // District 1 (学园湾) university with NO island grid
      c.laws[8] = true; // 迁移与退出
      c.contracts = [0, 1, 0]; // ordinary public cloud contract
      c.cash = 500;
    }
  });
  // Simulate Day 14 continuing to run externally (distinct from safe stop) while keeping District 0 island + exit
  const both = ratify({ ...raw, decisions: [raw.decisions[0], 1, raw.decisions[2], 1, raw.decisions[4]] }, 2);
  const evAhTang = evaluateEpilogues(both, 1);
  const evLinLan = evaluateEpilogues(both, 2);
  assert.equal(evAhTang.list.length, 2);
  assert.equal(evAhTang.primary?.id, "costly_freedom");
  assert.equal(evLinLan.primary?.id, "digital_vassal");
  assert.equal(evLinLan.primary?.area, 1);
  assert.equal(evLinLan.primary?.lot, 0);
  // Every epilogue traces to concrete decisions & settled metrics
  for (const ep of evAhTang.list) {
    assert.equal(ep.paragraphs.length, 3);
    assert.equal(ep.traces.length, 3);
    for (const tr of ep.traces) {
      assert.ok(tr.decision.length > 4 && tr.result.length > 4);
    }
  }
  const yb = renderYearbookEpilogueSection(both, evAhTang);
  assert.match(yb, /昂贵的自由/);
  assert.match(yb, /数字附庸/);
  assert.match(yb, /openEpilogue0/);
  assert.match(yb, /openEpilogue1/);
  // 3D visual flags isolate per district
  assert.equal(computeEpilogueVisual(both, 0)?.costlyFreedom, true);
  assert.equal(computeEpilogueVisual(both, 0)?.digitalVassal, false);
  assert.equal(computeEpilogueVisual(both, 1)?.costlyFreedom, false);
  assert.equal(computeEpilogueVisual(both, 1)?.digitalVassal, true);
  assert.equal(computeEpilogueVisual(both, 0)?.extensionSeal, true);
});

test("旧版存档缺失 families 记录时回退现行结局且不补写尾声、不改写存档", () => {
  const full = ratify(
    finishCity(newCity(0, 23), (c) => {
      if (c.day === 1) c.grid[3] = 3;
      if (c.day === 2) {
        c.laws[8] = true;
        c.laws[7] = true;
      }
    }),
    1,
  );
  const old = JSON.parse(JSON.stringify(full));
  for (const row of old.log) {
    delete row.families;
    delete row.evidence;
  }
  const snapshot = JSON.stringify(old);
  const ev = evaluateEpilogues(old, 1);
  assert.equal(ev.isLegacySave, true);
  assert.deepEqual(ev.list, []);
  assert.equal(ev.active, null);
  assert.ok(ev.resolutionVisit);
  assert.match(renderEpilogueModal(old, ev), /旧版存档/);
  assert.equal(JSON.stringify(old), snapshot);
});

test("四项公投决议均提供明确区分实际账目与次日估算的回访卡，且尾声严格隔离于 mode=0", () => {
  const base = finishCity(newCity(0, 29), (c) => {
    if (c.day === 1) {
      c.grid[3] = 3;
      c.grid[15] = 3; // second island for 分区共存
      c.laws[8] = true;
      c.cash = 600;
    }
  });
  const beforeVotes = tally(base).votes;
  const beforeEcon = economy(base).budget;
  const titles = new Set();
  const lenses = new Set();
  for (const opt of [0, 1, 2, 3]) {
    const done = ratify(structuredClone(base), opt);
    const ev = evaluateEpilogues(done, 1);
    const rv = ev.resolutionVisit;
    assert.ok(rv);
    titles.add(rv.title);
    lenses.add(rv.lens);
    assert.match(rv.settledLedger, /二十周实际账目/);
    assert.match(rv.morningProjection, /公投次周估算/);
    const dawn = morning(done);
    assert.ok(rv.morningProjection.includes(`${dawn.stays}%`));
    assert.ok(rv.morningProjection.includes(`${dawn.service}%`));
    assert.equal(computeEpilogueVisual(done, 0)?.partitionMap, opt === 3);
    assert.equal(computeEpilogueVisual(done, 0)?.extensionSeal, opt === 2);
  }
  assert.equal(titles.size, 4);
  assert.equal(lenses.size, 4);
  assert.deepEqual(tally(base).votes, beforeVotes);
  assert.equal(economy(base).budget, beforeEcon);
  // Strictly isolated to mode=0 post-vote
  assert.equal(computeEpilogueVisual(base, 0), undefined);
  for (const mode of [1, 2, 3, 4]) {
    const cm = newCity(mode, 7);
    assert.equal(computeEpilogueVisual(cm, 0), undefined);
    assert.equal(surface(cm, 0).city.epilogue, undefined);
  }
});

test("《美丽新动物园》取决于批准托管且无返回通道，保留独立电网与退出权时不触发", () => {
  const base = finishCity(newCity(0, 31), (c) => {
    if (c.day === 1) {
      c.cash = 600;
      c.grid[3] = 3;
      c.laws[8] = true;
    }
  });
  const withExit = ratify(structuredClone(base), 0);
  const noExit = ratify({ ...structuredClone(base), laws: base.laws.map((v, i) => (i === 8 ? false : v)) }, 0);
  const noGrid = ratify({ ...structuredClone(base), grid: base.grid.map((k, i) => (i === 3 ? -1 : k)) }, 0);

  assert.equal(evaluateEpilogues(withExit, 0).list.some((e) => e.id === "brave_new_zoo"), false);
  assert.equal(evaluateEpilogues(noExit, 0).list.some((e) => e.id === "brave_new_zoo"), true);
  assert.equal(evaluateEpilogues(noExit, 0).primary?.id, "brave_new_zoo");
  assert.equal(evaluateEpilogues(noGrid, 0).list.some((e) => e.id === "brave_new_zoo"), true);
  assert.equal(computeEpilogueVisual(noExit, 0)?.braveNewZoo, true);
  assert.equal(computeEpilogueVisual(withExit, 0)?.braveNewZoo, false);
});

test("《玻璃全景监狱》与《赛博九龙城寨》可由同一发展方向分化触发，补齐数据授权或退出权后消除", () => {
  const makeCity = (dataAuth, exitRight) => {
    const raw = finishCity(newCity(0, 37), (c) => {
      if (c.day === 1) {
        c.cash = 650;
        c.grid[0] = 0; // compute station
        c.grid[6] = 6; // workshop (工坊)
        c.grid[7] = 7; // park (公园)
        c.laws[1] = true; // 全民分红 -> 共享繁荣
        c.laws[2] = true; // 公共服务 -> 共享繁荣
        c.laws[6] = dataAuth;
        c.laws[8] = exitRight;
        c.levels[3] = 4; // 社区算力
        c.levels[4] = 4; // 交通算力
        c.ai = 2;
        c.contracts = [0, 0, 1]; // 晴沙港普通平台订单
      }
    });
    return ratify(raw, 1);
  };
  const locked = makeCity(false, false);
  const solvedData = makeCity(true, false);
  const solvedExit = makeCity(false, true);

  assert.equal(tally(locked).path, "共享繁荣");
  assert.equal(tally(solvedData).path, "共享繁荣");
  assert.equal(tally(solvedExit).path, "共享繁荣");

  const idsLocked = evaluateEpilogues(locked, 1).list.map((e) => e.id);
  assert.ok(idsLocked.includes("glass_panopticon"));
  assert.ok(idsLocked.includes("cyber_kowloon"));

  const idsData = evaluateEpilogues(solvedData, 1).list.map((e) => e.id);
  assert.equal(idsData.includes("glass_panopticon"), false);
  assert.ok(idsData.includes("cyber_kowloon"));

  const idsExit = evaluateEpilogues(solvedExit, 1).list.map((e) => e.id);
  assert.ok(idsExit.includes("glass_panopticon"));
  assert.equal(idsExit.includes("cyber_kowloon"), false);

  assert.equal(computeEpilogueVisual(locked, 0)?.glassPanopticon, true);
  assert.equal(computeEpilogueVisual(locked, 0)?.panopticonLot, 7);
  assert.equal(computeEpilogueVisual(locked, 0)?.cyberKowloon, true);
  assert.equal(computeEpilogueVisual(locked, 0)?.kowloonLot, 6);
});

test("《玻璃棺里的食莲人》在补贴保住房且文娱奖励挤占排期时触发，关闭文娱算力时不触发", () => {
  const makeLotus = (arts) => {
    const raw = finishCity(newCity(0, 41), (c) => {
      if (c.day === 1) {
        c.cash = 650;
        c.grid[0] = 0; // 算力站
        c.laws[1] = true; // 全民分红
        c.laws[2] = true; // 公共服务
        c.laws[9] = true; // 职业培训
        c.levels[5] = arts; // 文娱算力
        c.ai = 2;
      }
    });
    return ratify(raw, 1);
  };
  const on = makeLotus(4);
  const off = makeLotus(0);
  assert.ok(evaluateEpilogues(on, 0).list.some((e) => e.id === "lotus_in_glass"));
  assert.equal(evaluateEpilogues(off, 0).list.some((e) => e.id === "lotus_in_glass"), false);
  assert.equal(computeEpilogueVisual(on, 0)?.lotusInGlass, true);
  assert.equal(computeEpilogueVisual(off, 0)?.lotusInGlass, false);
});

test("多篇尾声并存时三户家庭优先路由准确，两列网格渲染且六篇物件与追溯链完整", () => {
  // Craft a city that simultaneously qualifies for 4 distinct epilogues:
  // glass_panopticon + cyber_kowloon + lotus_in_glass + digital_vassal
  const raw = finishCity(newCity(0, 43), (c) => {
    if (c.day === 1) {
      c.cash = 700;
      c.grid[0] = 0;
      c.grid[3] = 3; // District 0 island grid so heatwave/typhoon watts stay positive
      c.grid[6] = 6; // 工坊
      c.grid[7] = 7; // 公园
      c.grid[12] = 4; // 学园湾大学 (no District 1 island -> digital_vassal sits in District 1)
      c.laws[1] = true; // 全民分红
      c.laws[2] = true; // 公共服务
      c.laws[9] = true; // 职业培训
      c.levels[3] = 4; // 社区算力
      c.levels[4] = 4; // 交通算力
      c.levels[5] = 4; // 文娱算力
      c.contracts = [0, 1, 1]; // 星河洲公共云 + 晴沙港平台订单
      c.ai = 2;
    }
  });
  const multi = ratify(
    { ...raw, decisions: [raw.decisions[0], 1, raw.decisions[2], 1, raw.decisions[4]] },
    1,
  );
  const evZhou = evaluateEpilogues(multi, 0);
  const evTang = evaluateEpilogues(multi, 1);
  const evLin = evaluateEpilogues(multi, 2);
  assert.ok(evZhou.list.length >= 4);
  assert.equal(evZhou.primary?.id, "lotus_in_glass");
  assert.equal(evTang.primary?.id, "cyber_kowloon");
  assert.equal(evLin.primary?.id, "digital_vassal");

  // Two-column .pairs layout activates when > 2 epilogues qualify
  const modalHtml = renderEpilogueModal(multi, evZhou);
  const ybHtml = renderYearbookEpilogueSection(multi, evZhou);
  assert.match(modalHtml, /class="pairs"/);
  assert.match(ybHtml, /class="pairs"/);

  // Check every epilogue in the multi set has 3 paragraphs, 3 traces, unique objects
  const seenObjects = new Set();
  for (const ep of evZhou.list) {
    assert.equal(ep.paragraphs.length, 3);
    assert.equal(ep.traces.length, 3);
    assert.ok(!seenObjects.has(ep.objectName));
    seenObjects.add(ep.objectName);
    for (const tr of ep.traces) {
      assert.ok(tr.decision.length > 4 && tr.result.length > 4);
    }
  }
  // District-isolated 3D props: digitalVassal sits in District 1, others in District 0
  assert.equal(computeEpilogueVisual(multi, 0)?.glassPanopticon, true);
  assert.equal(computeEpilogueVisual(multi, 0)?.cyberKowloon, true);
  assert.equal(computeEpilogueVisual(multi, 0)?.lotusInGlass, true);
  assert.equal(computeEpilogueVisual(multi, 0)?.digitalVassal, false);
  assert.equal(computeEpilogueVisual(multi, 1)?.digitalVassal, true);
  assert.equal(computeEpilogueVisual(multi, 1)?.lotusInGlass, false);
});

import { inspectVoyages, modeHref, renderModeMenu } from "./home.ts";
function makeMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    get length() { return map.size; },
    clear() { map.clear(); },
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    key(i) { return [...map.keys()][i] ?? null; },
    removeItem(k) { map.delete(k); },
    setItem(k, v) { map.set(k, String(v)); },
  };
}

test("首页航程检测准确识别六种模式存档进度与「继续上次航程」，且不改写存档 JSON", () => {
  const empty = inspectVoyages(makeMemoryStorage());
  assert.equal(empty.items.length, 6);
  assert.equal(empty.continueVoyage, null);
  assert.equal(empty.items.find((v) => v.mode === 0)?.badge, "新航程 · 完整主线");
  assert.equal(empty.items.find((v) => v.mode === -1)?.badge, "新航程 · 入门切片");

  const stdSave = JSON.stringify({ c: { day: 7, used: -1, final: -1, log: [{ day: 1 }] } });
  const sixSave = JSON.stringify({ s: { day: 7, action: -1, total: 86 }, history: [1, 2, 3, 4, 5, 6] });
  const campSave = JSON.stringify({ c: { day: 4, chapter: 2, used: -1, final: -1, log: [] } });
  const mem = makeMemoryStorage({
    "portsim-city-1-0": stdSave,
    "portsim-v1": sixSave,
    "portsim-city-1-3": campSave,
    "portsim-last-mode": "0",
  });
  const rep = inspectVoyages(mem);
  assert.equal(rep.continueVoyage?.mode, 0);
  assert.equal(rep.items.find((v) => v.mode === 0)?.badge, "进行中 · 第 7 / 20 周");
  assert.equal(rep.items.find((v) => v.mode === -1)?.badge, "已通关 · 86 箱");
  assert.equal(rep.items.find((v) => v.mode === 3)?.badge, "第 3/4 章 · 第 4/10 周");
  assert.equal(mem.getItem("portsim-city-1-0"), stdSave);
  assert.equal(mem.getItem("portsim-v1"), sixSave);
});

test("模式切换菜单保留 6 个 .sail 顺序及返回首页入口，modeHref 保留调试参数", () => {
  const html = renderModeMenu(makeMemoryStorage({ "portsim-city-1-0": JSON.stringify({ c: { day: 12, final: -1, log: [] } }) }));
  const sails = [...html.matchAll(/class="sail"/g)];
  assert.equal(sails.length, 6);
  assert.match(html, /进行中 · 第 12 \/ 20 周/);
  assert.match(html, /class="home-return"/);
  assert.equal(modeHref(-1, "?shop=fail", "/dist/index.html"), "?shop=fail&mode=-1");
  assert.equal(modeHref(0, "?mode=-1&landmarks=fail", "/dist/index.html"), "?mode=0&landmarks=fail");
  assert.equal(modeHref(null, "?mode=0", "/dist/index.html"), "index.html");
  assert.equal(modeHref(null, "?mode=0&shop=fail", "/dist/index.html"), "?shop=fail");
});

import {
  applyBlueprintChoice,
  computeFoundryVisual,
  evaluateFoundryDelta,
  leaseLockedHouseholds,
  previewFoundrySwitch,
  renderDockyardFollowupCard,
  renderFoundryModal,
  settleFoundryDay,
} from "./foundry.ts";
import {
  applyTreatyMapLens,
  computeTreatyVisual,
  inspectCityTreaty,
  isRenewalWindow,
  recordTreatyChange,
  recordTreatyRenewal,
  renderTradeModal,
  renderTreatyDetailModal,
  treatyYearbookSummary,
} from "./treaties.ts";

test("远期二默认均衡态对经济与视觉保持零增量，且严格隔离于 mode=0", () => {
  const c0 = newCity(0, 51);
  const cNoFoundry = { ...structuredClone(c0), foundry: undefined };
  assert.deepEqual(economy(c0), economy(cNoFoundry));
  assert.deepEqual(tally(c0), tally(cNoFoundry));
  assert.equal(computeFoundryVisual(c0, 0), undefined);
  assert.equal(surface(c0, 0).city.foundry, undefined);
  assert.deepEqual(
    evaluateFoundryDelta(c0, {
      watts: 22,
      offline: false,
      local: false,
      islands: 0,
      workshops: 0,
      labs: 0,
      stations: 0,
      hasDrill: false,
      hasExitLaw: false,
      hasDataLaw: false,
    }),
    { watts: 0, output: 0, science: 0, wages: 0, budget: 0, rights: 0, cargo: 0 },
  );
  for (const m of [1, 2, 3, 4]) {
    const cm = newCity(m, 9);
    assert.equal(cm.foundry, undefined);
    assert.equal(cm.treaties, undefined);
    assert.equal(computeFoundryVisual(cm, 0), undefined);
    assert.equal(computeTreatyVisual(cm, 0), undefined);
  }
});

test("远期二同图切换社区配额、学徒试船与集中赶单均可解释，独家调度断供风险可由本地备份缓解", () => {
  const base = newCity(0, 53);
  base.grid[6] = 6; // workshop
  base.grid[5] = 10; // lab
  const baseE = economy(base);

  const quota = structuredClone(base);
  quota.foundry.route = "quota";
  const quotaE = economy(quota);
  assert.equal(quotaE.watts, baseE.watts - 2);
  assert.equal(quotaE.wages, baseE.wages + 6);
  assert.equal(quotaE.rights, Math.min(100, baseE.rights + 3));

  const central = structuredClone(base);
  central.foundry.route = "central";
  const centralE = economy(central);
  assert.equal(centralE.science, baseE.science + 8);
  assert.equal(centralE.cargo, baseE.cargo + 1);
  assert.equal(centralE.output, baseE.output + 12 + 10);

  const exOff = evaluateFoundryDelta(
    { ...structuredClone(base), foundry: { ...base.foundry, exclusiveDispatch: true } },
    { watts: 10, offline: true, local: false, islands: 0, workshops: 1, labs: 1, stations: 0, hasDrill: false, hasExitLaw: false, hasDataLaw: false },
  );
  const exSafe = evaluateFoundryDelta(
    { ...structuredClone(base), foundry: { ...base.foundry, exclusiveDispatch: true } },
    { watts: 10, offline: true, local: true, islands: 1, workshops: 1, labs: 1, stations: 0, hasDrill: true, hasExitLaw: false, hasDataLaw: false },
  );
  assert.ok(exOff.output < exSafe.output);
  assert.ok(exOff.watts < exSafe.watts);

  const pv = previewFoundrySwitch(base, "apprentice", false);
  assert.equal(pv.earliestReassignDay, base.day + 1);
  assert.equal(pv.affectedHouseholds.length, 3);
  assert.match(pv.delayedOrder, /暂缓/);
  assert.match(pv.outageRemedy, /分散路线补救/);
  const html = renderFoundryModal(quota);
  assert.match(html, /谁能开厂/);
  assert.match(html, /最早重分配周/);
});

test("远期二学徒试船结算产出成品船壳或空船架并支持图纸处置，合租房缺授权会暂失节点配额", () => {
  const c = newCity(0, 57);
  c.grid[6] = 6;
  c.foundry.route = "apprentice";
  const next = settle(c);
  assert.equal(next.foundry.route, "balanced");
  assert.equal(next.foundry.trials.length, 1);
  assert.equal(next.foundry.trials[0].outcome, "hull_ready");
  assert.equal(computeFoundryVisual(next, 0)?.stage, "hull_ready");
  assert.match(renderDockyardFollowupCard(next), /成品船壳/);

  const bp = applyBlueprintChoice(next, "license");
  assert.equal(bp.applied, true);
  assert.equal(bp.cashDelta, 24);
  assert.equal(bp.foundry.licensedBlueprints, 1);
  assert.equal(economy({ ...next, foundry: bp.foundry }).budget, economy(next).budget + 4);

  // Offline Day 8 produces empty_cradle with preserved reason
  const failCity = newCity(0, 59);
  failCity.day = 8;
  failCity.foundry.route = "apprentice";
  const failedState = settleFoundryDay(failCity, 5, true, false);
  assert.equal(failedState.trials[0].outcome, "empty_cradle");
  assert.match(failedState.trials[0].reason, /空船架/);
  assert.equal(
    computeFoundryVisual({ ...failCity, foundry: failedState }, 0)?.stage,
    "empty_cradle",
  );

  // Lease-bound node access rule (GDD.md:270)
  const lockedCity = newCity(0, 61);
  lockedCity.foundry.route = "quota";
  const fakePrev = projectFamilies(lockedCity, economy(lockedCity));
  fakePrev[0].address = temporary;
  lockedCity.log.push({
    day: 1,
    cargo: 10,
    income: 60,
    output: 100,
    stores: 4,
    rights: 75,
    mood: 60,
    science: 0,
    votes: [50, 50, 50, 50, 50, 50],
    story: "",
    decision: "",
    action: "未建设",
    route: [0, 0, 0, 0, 0, 0],
    families: fakePrev,
  });
  assert.deepEqual(leaseLockedHouseholds(lockedCity), ["老周"]);
  const fam = projectFamilies(lockedCity, economy(lockedCity));
  assert.match(fam[0].note, /本地节点随租约走/);
  lockedCity.laws[8] = true;
  assert.deepEqual(leaseLockedHouseholds(lockedCity), []);
});

test("远期三覆盖三城六维条款核查、续约窗口与旧版存档待核实且不改写存档", () => {
  const c = newCity(0, 67);
  c.contracts = [1, 1, 1];
  for (let i = 0; i < 3; i++) {
    const info = inspectCityTreaty(c, i);
    assert.ok(info.spec.whySign.length > 6);
    assert.ok(info.spec.whyRefuse.length > 6);
    assert.ok(info.spec.beneficiaries.length > 4);
    assert.ok(info.spec.payerSummary.length > 4);
    assert.ok(info.spec.dataPortability.length > 4);
    assert.ok(info.spec.terminator.length > 4);
    assert.ok(info.servedLots.length >= 1);
    assert.equal(info.exitCost, 25);
  }
  c.laws[8] = true;
  assert.equal(inspectCityTreaty(c, 0).exitCost, 0);
  assert.equal(isRenewalWindow(7), true);
  assert.equal(isRenewalWindow(13), true);
  assert.equal(isRenewalWindow(8), false);

  const tradeHtml = renderTradeModal(c, -1);
  for (let i = 0; i < 3; i++)
    for (let v = 0; v < 3; v++)
      assert.match(tradeHtml, new RegExp(`data-cmd="deal${i}${v}"`));

  // Legacy save missing treaties displays 待核实 without mutating JSON
  const legacy = { ...structuredClone(c), treaties: undefined };
  const snap = JSON.stringify(legacy);
  assert.match(treatyYearbookSummary(legacy), /待核实/);
  assert.match(renderTreatyDetailModal(legacy, 0), /待核实/);
  assert.equal(JSON.stringify(legacy), snap);
});

test("远期三地图透视区分相邻建筑不同网络，记录签约/续约/迁移/退约/拒签全周期", () => {
  const c = newCity(0, 71);
  c.grid[0] = 0; // local compute station
  c.grid[4] = 5; // hospital adjacent to station 0 -> local dual-net
  c.grid[6] = 5; // hospital NOT adjacent to station 0 -> Beichen single-net
  c.contracts = [1, 0, 0];
  const marks = Array(12).fill("");
  const links = [];
  applyTreatyMapLens(c, 0, 0, marks, links);
  assert.equal(marks[4], "本地双网·不断诊");
  assert.equal(marks[6], "北辰单网·退约先停");
  assert.ok(links.length >= 2);

  c.treaties = recordTreatyChange(c, 0, 1, 0);
  assert.equal(c.treaties.records[0].signedDay, 1);
  c.day = 7;
  c.treaties = recordTreatyChange(c, 0, 2, 0);
  assert.equal(c.treaties.records[0].renewalDecision, "migrated");
  c.treaties = recordTreatyRenewal(c, 2, "reject");
  assert.equal(c.treaties.records[2].rejectionCount, 1);
  c.treaties = recordTreatyChange(c, 0, 0, 25);
  assert.equal(c.treaties.records[0].exitCount, 1);
  assert.equal(c.treaties.records[0].exitFeesPaid, 25);
  assert.equal(computeTreatyVisual(c, 0)?.lensCity, 0);
});

test("相同低 AI 委托等级下，星河洲退约可因剩余算力为负触发强制配额锁（GDD 12.2）", () => {
  const unlocked = newCity(0, 73);
  unlocked.ai = 0;
  unlocked.contracts = [0, 1, 0];
  unlocked.levels = [0, 0, 0, 0, 0, 0];
  const infoFree = inspectCityTreaty(unlocked, 1);
  assert.equal(infoFree.forcedQuotaLock, false);
  assert.equal(infoFree.remainingAfterExit, 0);

  const locked = newCity(0, 73);
  locked.ai = 0;
  locked.contracts = [0, 1, 0];
  locked.levels = [0, 8, 0, 0, 0, 0]; // committed 8 research compute on borrowed cloud
  const infoLocked = inspectCityTreaty(locked, 1);
  assert.equal(infoLocked.forcedQuotaLock, true);
  assert.equal(infoLocked.remainingAfterExit, -8);
  assert.match(infoLocked.exitClassification, /强制配额锁/);
  assert.equal(computeTreatyVisual(locked, -1)?.alertCity, 1);
});

import {
  PORTRAITS,
  HOUSEHOLD_PORTRAITS,
  speakerPortraitId,
  avatarImg,
  householdAvatarPair,
  portraitQuote,
} from "./portraits.ts";
import { quotation } from "./replay.ts";
import { familyCards, accountPage } from "./family-view.ts";
import { hearing } from "./council-view.ts";

test("百炼生成六位主要人物头像均为紧凑 WebP data URI 且匹配全部角色名", () => {
  const ids = ["zhou", "tang", "lin", "xiaoman", "tangyi", "linbo"];
  for (const id of ids) {
    const uri = PORTRAITS[id];
    assert.ok(typeof uri === "string" && uri.startsWith("data:image/webp;base64,"));
    assert.ok(uri.length > 2000 && uri.length < 15000, `${id} len=${uri.length}`);
  }
  assert.deepEqual(HOUSEHOLD_PORTRAITS, [
    ["zhou", "xiaoman"],
    ["tang", "tangyi"],
    ["lin", "linbo"],
  ]);
  assert.equal(speakerPortraitId("老周 · 码头工人"), "zhou");
  assert.equal(speakerPortraitId("阿棠 · 早餐铺老板"), "tang");
  assert.equal(speakerPortraitId("林岚 · 电力工程师"), "lin");
  assert.equal(speakerPortraitId("小满翻过旧月票"), "xiaoman");
  assert.equal(speakerPortraitId("唐姨在后厨揉面"), "tangyi");
  assert.equal(speakerPortraitId("林伯坐早班船"), "linbo");
  assert.equal(speakerPortraitId("无人值守港口"), null);
  assert.match(avatarImg("zhou"), /aria-hidden="true"/);
  assert.match(householdAvatarPair(1), /avatar-lead.*avatar-kin/);
  assert.match(portraitQuote("阿棠", "刚出锅"), /quote-avatar/);
});

test("人物头像无缝接入六天对白、三户人家、家庭手记、听证会与街头尾声且不改可见文本", () => {
  const qHtml = quotation(start());
  assert.match(qHtml, /data:image\/webp;base64,/);
  assert.match(qHtml, /quote-avatar/);

  const c = newCity(0, 81);
  const fams = projectFamilies(c, economy(c));
  const cardsHtml = familyCards(fams, true);
  assert.match(cardsHtml, /has-avatar/);
  assert.equal((cardsHtml.match(/avatar-pair/g) ?? []).length, 3);
  assert.match(cardsHtml, /data-cmd="family0"/);
  assert.match(cardsHtml, /data-cmd="family1"/);
  assert.match(cardsHtml, /data-cmd="family2"/);

  const accHtml = accountPage(fams.slice(0, 1).map((a) => ({ ...a })), 0, 1, true);
  assert.match(accHtml, /family-banner/);
  assert.match(accHtml, /avatar-pair-lg/);

  // Trigger a petition for 林岚 (ai=3 without audit) and check hearing avatar
  const cPet = { ...newCity(0, 83), ai: 3 };
  const settledPet = settle(cPet);
  const hearHtml = hearing(settledPet, false);
  assert.match(hearHtml, /case-who/);
  assert.match(hearHtml, /data:image\/webp;base64,/);

  // Check epilogue modal lead avatar pair
  const raw = finishCity(newCity(0, 85), (st) => {
    if (st.day === 1) {
      st.cash = 600;
      st.grid[3] = 3;
      st.laws[8] = true;
    }
  });
  const done = ratify(raw, 1);
  const ev = evaluateEpilogues(done, 1);
  assert.ok(ev.active);
  const epHtml = renderEpilogueModal(done, ev);
  assert.match(epHtml, /epilogue-lead/);
  assert.match(epHtml, /avatar-pair/);
});

import {
  LEGACY_STORAGE_KEY,
  applyInheritance,
  clearArchivedLegacy,
  evaluateLegacyDelta,
  extractArchivedLegacy,
  isExclusiveLockedByLegacy,
  isTreatyExitLockedByLegacy,
  loadArchivedLegacy,
  renderIntroLegacySection,
  renderResultLegacySection,
  saveArchivedLegacy,
} from "./legacy.ts";
import {
  BANNERS,
  EPILOGUE_BANNERS,
  INTRO_HERO_BANNER,
  epilogueBannerImg,
  eventBannerImg,
  voteBannerImg,
} from "./banners.ts";
import { DISTANT_CITY_POSES } from "./distant-poses.ts";

test("远期五空白新档保持绝对零增量，且严格隔离于 mode=0", () => {
  const c0 = newCity(0, 91);
  assert.equal(c0.inheritance, undefined);
  assert.deepEqual(evaluateLegacyDelta(c0, 0), { budget: 0, watts: 0, trained: 0 });
  assert.deepEqual(evaluateLegacyDelta(c0, 2), { budget: 0, watts: 0, trained: 0 });
  assert.equal(isExclusiveLockedByLegacy(c0), false);
  assert.equal(isTreatyExitLockedByLegacy(c0, 0), false);
  assert.equal(extractArchivedLegacy(c0), null);
  for (const m of [1, 2, 3, 4]) {
    const cm = newCity(m, 91);
    assert.equal(applyInheritance(cm, "blueprint").inheritance, undefined);
  }
});

test("远期五三类传承均附带明确赠予与义务，且支持存档往返与清除", () => {
  const done = ratify(
    finishCity(newCity(0, 93), (st) => {
      if (st.day === 1) {
        st.cash = 600;
        st.grid[3] = 3;
        st.contracts = [0, 2, 0]; // 星河洲 highest tier
      }
    }),
    1,
  );
  const mem = makeMemoryStorage();
  const arch = saveArchivedLegacy(done, mem);
  assert.ok(arch);
  assert.equal(arch.treatyCity, 1);
  assert.ok(mem.getItem(LEGACY_STORAGE_KEY));
  assert.deepEqual(loadArchivedLegacy(mem), arch);

  // Blueprint inheritance: Lot 6 pre-built workshop, publicBp=1, upkeep -3, exclusive locked
  const bp = applyInheritance(newCity(0, 101), "blueprint", arch);
  assert.equal(bp.grid[6], 6);
  assert.equal(bp.foundry.publicBlueprints, 1);
  assert.equal(isExclusiveLockedByLegacy(bp), true);
  assert.equal(evaluateLegacyDelta(bp, 0).budget, -3);
  assert.equal(economy(bp).budget, economy({ ...structuredClone(bp), inheritance: undefined }).budget - 3);

  // Treaty inheritance: city 1 active + cash +35, exit locked until Day 7 without laws[8]
  const tr = applyInheritance(newCity(0, 102), "treaty", arch);
  assert.equal(tr.contracts[1], 1);
  assert.equal(tr.cash, 335);
  assert.equal(isTreatyExitLockedByLegacy(tr, 1), true);
  assert.equal(isTreatyExitLockedByLegacy({ ...structuredClone(tr), day: 7 }, 1), false);
  assert.equal(isTreatyExitLockedByLegacy({ ...structuredClone(tr), laws: tr.laws.map((v, i) => (i === 8 ? true : v)) }, 1), false);

  // Apprentice inheritance: trained +6, budget -4, watts +2 (or +1 with active station), Old Zhou starts trained
  const ap = applyInheritance(newCity(0, 103), "apprentice", arch);
  assert.equal(evaluateLegacyDelta(ap, 0).watts, 2);
  assert.equal(evaluateLegacyDelta(ap, 1).watts, 1);
  assert.equal(evaluateLegacyDelta(ap, 0).trained, 6);
  assert.equal(evaluateLegacyDelta(ap, 0).budget, -4);
  assert.equal(projectFamilies(ap, economy(ap))[0].trained, true);

  assert.match(renderResultLegacySection(done), /launchHeir0/);
  assert.match(renderIntroLegacySection(bp, arch), /clearHeir/);
  clearArchivedLegacy(mem);
  assert.equal(loadArchivedLegacy(mem), null);
});

test("百炼生成九张事件与公投横幅插画均为紧凑 WebP data URI 且可正确渲染", () => {
  const keys = Object.keys(BANNERS);
  assert.equal(keys.length, 9);
  for (const k of keys) {
    assert.ok(BANNERS[k].startsWith("data:image/webp;base64,"));
    assert.ok(BANNERS[k].length < 92000, `${k} too large: ${BANNERS[k].length}`);
  }
  assert.ok(INTRO_HERO_BANNER.startsWith("data:image/webp;base64,"));
  assert.notEqual(INTRO_HERO_BANNER, BANNERS.event0_ferry);
  for (let e = 0; e < 5; e++) {
    assert.match(eventBannerImg(e), /class="story-banner"/);
    assert.match(eventBannerImg(e), /aria-hidden="true"/);
    assert.match(eventBannerImg(e), /width="800" height="450"/);
  }
  for (let v = 0; v < 4; v++) {
    assert.match(voteBannerImg(v), /class="story-banner"/);
    assert.match(voteBannerImg(v), /aria-hidden="true"/);
    assert.match(voteBannerImg(v), /width="800" height="450"/);
  }
  assert.equal(eventBannerImg(9), "");
  assert.equal(voteBannerImg(9), "");
});

test("远景隔海三城定位坐标与海湾四城设定完整且互不重叠", () => {
  assert.equal(DISTANT_CITY_POSES.length, 3);
  assert.deepEqual(
    DISTANT_CITY_POSES.map((p) => p.name),
    ["北辰城", "星河洲", "晴沙港"],
  );
  // Every distant city sits well outside the main 16x12 playable harbor frustum
  for (const p of DISTANT_CITY_POSES) {
    assert.ok(Math.hypot(p.focus[0], p.focus[2]) > 28, `${p.name} too close to origin`);
  }
});

test("跨季传承在标准局中与远期二/三兼容，不破坏既有公投计票逻辑", () => {
  const base = newCity(0, 107);
  const bp = applyInheritance(base, "blueprint", {
    version: 1,
    seed: 93,
    path: "自主共同体",
    final: 3,
    cargo: 340,
    stores: 4,
    treatyCity: 0,
    publicBlueprints: 1,
    trainedCount: 3,
  });
  const modalHtml = renderFoundryModal(bp);
  assert.match(modalHtml, /公开船图传承期：不可签独家调度/);
  const tr = applyInheritance(base, "treaty", {
    version: 1,
    seed: 93,
    path: "共享繁荣",
    final: 1,
    cargo: 330,
    stores: 4,
    treatyCity: 0,
    publicBlueprints: 0,
    trainedCount: 0,
  });
  const tradeHtml = renderTradeModal(tr, -1);
  assert.match(tradeHtml, /传承长约锁定期至第 7 周/);
  assert.match(tradeHtml, /lookCity0/);
  assert.match(tradeHtml, /lookCity1/);
  assert.match(tradeHtml, /lookCity2/);
});

test("百炼生成六篇街头尾声插画均为紧凑 WebP data URI 且保持总量可控", () => {
  const expected = [
    "costly_freedom",
    "brave_new_zoo",
    "glass_panopticon",
    "cyber_kowloon",
    "lotus_in_glass",
    "digital_vassal",
  ];
  assert.deepEqual(Object.keys(EPILOGUE_BANNERS).sort(), [...expected].sort());
  let totalChars = 0;
  for (const id of expected) {
    const uri = EPILOGUE_BANNERS[id];
    assert.ok(uri.startsWith("data:image/webp;base64,"), `${id} missing webp prefix`);
    totalChars += uri.length;
    const html = epilogueBannerImg(id);
    assert.match(html, /class="story-banner epilogue-banner"/);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /width="800" height="450"/);
  }
  assert.ok(totalChars <= 200000, `epilogue banners payload too large: ${totalChars}`);
  assert.equal(epilogueBannerImg("unknown_id"), "");
});

test("街头尾声弹窗仅在触发具体尾声时渲染对应插画，旧档与未触发档干净省略", () => {
  const raw = finishCity(newCity(0, 17), (c) => {
    if (c.day === 1) {
      c.cash = 600;
      c.grid[3] = 3;
      c.laws[8] = true;
      c.laws[7] = true;
    }
  });
  const done = ratify(raw, 2);
  const ev = evaluateEpilogues(done, 1);
  assert.ok(ev.active);
  const modalHtml = renderEpilogueModal(done, ev);
  assert.match(modalHtml, /class="story-banner epilogue-banner"/);
  assert.ok(modalHtml.includes(EPILOGUE_BANNERS[ev.active.id].slice(0, 64)));

  const legacy = structuredClone(done);
  for (const row of legacy.log) delete row.families;
  const legacyEval = evaluateEpilogues(legacy, 1);
  assert.equal(legacyEval.isLegacySave, true);
  assert.doesNotMatch(renderEpilogueModal(legacy, legacyEval), /epilogue-banner/);
});

test("第 11 天代理抽检与甲乙街电梯反例区分真假清零，未抽检绝不剧透停在一楼", () => {
  const c11 = newCity(0, 121);
  c11.day = 11;
  c11.laws[6] = true;
  c11.laws[7] = true;
  c11.decisions[2] = 2; // 独立核验

  // Unchecked must not spoil elevator failure or 0.2 kWh standby
  const rawPanel = renderDay11IssuePanel(c11);
  assert.doesNotMatch(rawPanel, /停在一楼|0\.2 kWh/);
  assert.match(rawPanel, /data-cmd="opinions"/);
  assert.match(rawPanel, /data-cmd="elevator"/);

  // Checked reveals exact GDD 12.2 contrast & voice chips 1 and 2
  c11.dossier = {
    ...defaultDossier(),
    day11OpinionsChecked: true,
    day11ElevatorChecked: true,
    elevatorPolicy: "recheck_window",
  };
  const checkedPanel = renderDay11IssuePanel(c11);
  assert.match(checkedPanel, /18\.4 kWh\/日/);
  assert.match(checkedPanel, /0\.2 kWh\/日/);
  assert.match(checkedPanel, /停在一楼/);
  assert.match(checkedPanel, /playVoice1/);
  assert.match(checkedPanel, /playVoice2/);
  assert.match(checkedPanel, /要求本人复核并排人工窗口/);

  const oKeep = inspectDay11Opinions(c11);
  assert.equal(oKeep.verifiablePct, 94);
  assert.equal(oKeep.voiceAgentPreserved, true);
  const oMerge = inspectDay11Opinions({ ...structuredClone(c11), decisions: [-1, -1, 1, -1, -1] });
  assert.equal(oMerge.verifiablePct, 34);
  assert.equal(oMerge.voiceAgentPreserved, false);

  const settled12 = settle(c11);
  assert.match(renderFollowupCard(settled12), /意见复核与电梯窗口/);
  assert.match(renderPreVoteOpinionsDisclosure(settled12), /94%/);

  const skipped12 = settle({ ...newCity(0, 121), day: 11, decisions: [-1, -1, 1, -1, -1] });
  assert.match(renderFollowupCard(skipped12), /待核实/);
  assert.doesNotMatch(renderFollowupCard(skipped12), /停在一楼/);
  assert.match(renderPreVoteOpinionsDisclosure(skipped12), /待核实/);
});

test("第 17 天培训复位核查联动观影奖励撞期与公投次日维修栈桥值班", () => {
  const c17 = newCity(0, 127);
  c17.day = 17;
  c17.grid[4] = 4; // 大学
  c17.grid[6] = 6; // 工坊
  c17.contracts = [0, 0, 1]; // 晴沙港观影补贴 -> 触发撞期
  c17.decisions[4] = 2; // 工学轮换

  const rawPanel = renderDay17IssuePanel(c17);
  assert.doesNotMatch(rawPanel, /19:30–21:00|教室空了半间/);
  assert.match(rawPanel, /data-cmd="training"/);

  c17.dossier = {
    ...defaultDossier(),
    day17TrainingChecked: true,
    trainingPolicy: "keep_overlap",
  };
  const gOverlap = inspectDay17Generation(c17);
  assert.equal(gOverlap.rewardOverlap, true);
  assert.equal(gOverlap.canSoloShift, false);
  assert.match(renderDay17IssuePanel(c17), /playVoice4/);

  const cStagger = {
    ...structuredClone(c17),
    dossier: { ...c17.dossier, trainingPolicy: "stagger_subsidy" },
  };
  const gStagger = inspectDay17Generation(cStagger);
  assert.equal(gStagger.canSoloShift, true);
  assert.ok(gStagger.manualResetPassPct > gOverlap.manualResetPassPct);

  const settled18 = settle(cStagger);
  assert.match(renderFollowupCard(settled18), /维修栈桥实操/);
  assert.match(renderFollowupCard(settled18), /playVoice5/);

  const postVote = ratify({ ...settled18, day: 21 }, 1);
  assert.match(renderPostVoteTrestleNote(postVote), /独立站上了维修栈桥早班/);
  assert.match(renderDossierModal(postVote, 0), /卷五/);
});

test("五次危机调查扩展与政策切换对经济/计票零修改，旧档只读且隔离于 mode=0", () => {
  const base = newCity(0, 131);
  base.day = 11;
  base.grid[3] = 3;
  base.laws[7] = true;
  const investigated = structuredClone(base);
  investigated.dossier = {
    ...defaultDossier(),
    day8RosterChecked: true,
    day11OpinionsChecked: true,
    day11ElevatorChecked: true,
    elevatorPolicy: "recheck_window",
    day14MeterChecked: true,
    day14KeeperAsked: true,
    protocol: "override",
    day17TrainingChecked: true,
    trainingPolicy: "stagger_subsidy",
  };
  assert.deepEqual(economy(base).votes, economy(investigated).votes);
  assert.equal(economy(base).budget, economy(investigated).budget);
  assert.equal(economy(base).cargo, economy(investigated).cargo);
  assert.equal(economy(base).rights, economy(investigated).rights);

  // Old save without dossier fields reads cleanly without mutation
  const old = structuredClone(base);
  delete old.dossier;
  const before = JSON.stringify(old);
  assert.match(renderDossierModal(old, 0), /待核实/);
  assert.equal(JSON.stringify(old), before);

  // Non-standard modes never emit Day 11/17 evidence
  for (const mode of [1, 2, 3, 4]) {
    const cm = newCity(mode, 131);
    assert.equal(settle(cm).log[0].evidence, undefined);
  }
});

test("本地 Qwen3-TTS VoiceDesign 六段离线原声证词格式、音量元数据与总量达标", () => {
  assert.equal(VOICE_CLIPS.length, 6);
  let totalChars = 0;
  for (let i = 0; i < VOICE_CLIPS.length; i++) {
    const c = VOICE_CLIPS[i];
    assert.equal(c.index, i);
    assert.equal(c.model, "qwen3-tts-voicedesign");
    assert.equal(c.audioUrl, `./voices/${c.id}.mp3`);
    assert.ok(c.dataUri.startsWith("data:audio/mpeg;base64,"), `${c.id} invalid mime`);
    assert.ok(c.durationSec >= 2.5, `${c.id} too short: ${c.durationSec}`);
    assert.ok(c.transcript.length >= 20);
    totalChars += c.dataUri.length;
    assert.match(renderVoiceButton(i, -1), /▶ 试听原声/);
    assert.match(renderVoiceButton(i, i), /⏹ 停止原声/);
  }
  assert.ok(totalChars <= 220000, `voice payload too large: ${totalChars}`);
  assert.equal(renderVoiceButton(99), "");
});

import {
  TUTORIAL_STORAGE_KEY,
  computePrologueCoachStep,
  computeStandardCoachStep,
  freshHref,
  isTutorialSkipped,
  newGameHref,
  renderCoachCard,
  renderHomeBriefing,
  renderPrologueIntroBriefing,
  renderStandardIntroBriefing,
  renderWorldGuideModal,
  setTutorialSkipped,
  tutorialHref,
} from "./tutorial.ts";

import {
  renderHomeHeader,
  renderHomeScreen,
  renderNewGameModal,
} from "./home.ts";

test("首页极简主菜单隐藏航程目录与口述条，点击新游戏后进入故事背景简报，freshHref 保留调试参数", () => {
  const hdr = renderHomeHeader(false);
  assert.doesNotMatch(hdr, /航程目录/);
  assert.doesNotMatch(hdr, /data-id="modes"/);
  assert.match(hdr, /data-id="sound"/);

  const brief = renderHomeBriefing("?shop=fail", "/dist/index.html");
  assert.match(brief, /data-home-act="storyVoice"/);
  assert.doesNotMatch(brief, /data-home-act="guide"/);
  assert.doesNotMatch(brief, /class="home-mandate-line"/);
  assert.doesNotMatch(brief, /class="home-brief-copy"/);
  assert.doesNotMatch(brief, /data-home-mode=/);
  assert.doesNotMatch(brief, /class="home-steps"/);
  assert.doesNotMatch(brief, /class="home-tutorial-cta"/);

  // Fresh player: pure 4-item vertical main menu with zero inline story box; 新游戏 -> ?mode=-1&guide=1&intro=1
  const freshHome = renderHomeScreen(makeMemoryStorage());
  assert.doesNotMatch(freshHome, /航程目录/);
  assert.doesNotMatch(freshHome, /home-brief/);
  assert.doesNotMatch(freshHome, /storyVoice/);
  assert.doesNotMatch(freshHome, /data-home-continue/);
  assert.equal((freshHome.match(/data-home-new/g) ?? []).length, 1);
  assert.equal((freshHome.match(/data-home-tutorial="1"/g) ?? []).length, 1);
  assert.match(freshHome, /<a class="home-menu-btn primary" data-home-new data-home-tutorial="1" href="\?mode=-1&guide=1&intro=1"/);
  assert.equal((freshHome.match(/data-id="modes"/g) ?? []).length, 1);
  assert.match(freshHome, /选择模式/);
  assert.equal((freshHome.match(/data-home-act="guide"/g) ?? []).length, 1);
  assert.match(freshHome, /玩法指南/);

  // Story background briefings shown right after starting a new game (both Prologue & Standard)
  const prolIntro = renderPrologueIntroBriefing(82, WELCOME_VOICE_ID, 0.2);
  assert.match(prolIntro, /class="story-banner intro-hero"/);
  assert.match(prolIntro, /class="intro-story"/);
  assert.match(prolIntro, /老周/);
  assert.match(prolIntro, /阿棠/);
  assert.match(prolIntro, /无人码头/);
  assert.match(prolIntro, /临湾港市长/);
  assert.doesNotMatch(prolIntro, /playWelcome|oral-story-card|oral-transcript/);
  assert.match(prolIntro, /class="intro-mandate"/);
  assert.match(prolIntro, /82 箱/);

  const stdIntroLead = renderStandardIntroBriefing();
  assert.match(stdIntroLead, /class="intro-story"/);
  assert.match(stdIntroLead, /临湾港市长/);
  assert.doesNotMatch(stdIntroLead, /playWelcome|oral-story-card|oral-transcript/);
  assert.equal(
    newGameHref(-1, "?shop=fail", "/dist/index.html"),
    "?shop=fail&mode=-1&guide=1&intro=1",
  );

  // Returning player: 继续旅程 promoted to top primary CTA, 新游戏 switches to modal trigger
  const savedHome = renderHomeScreen(
    makeMemoryStorage({
      "portsim-city-1-0": JSON.stringify({ c: { day: 4, used: -1, final: -1, log: [{ day: 1 }] } }),
      "portsim-last-mode": "0",
    }),
  );
  assert.match(savedHome, /<a class="home-menu-btn primary" data-home-continue/);
  assert.match(savedHome, /继续旅程/);
  assert.match(savedHome, /data-id="newGame"/);
  assert.ok(
    savedHome.indexOf("data-home-continue") < savedHome.indexOf("data-home-new"),
    "Returning player Home Screen should put 继续旅程 before 新游戏",
  );

  const newDlg = renderNewGameModal("?shop=fail", "/dist/index.html");
  assert.match(newDlg, /data-new-mode="-1"/);
  assert.match(newDlg, /data-new-mode="0"/);
  assert.match(newDlg, /mode=-1&guide=1&fresh=1/);
  assert.match(newDlg, /mode=0&guide=1&fresh=1/);
  assert.equal(
    freshHref(0, "?mode=-1&landmarks=fail", "/dist/index.html"),
    "?mode=0&landmarks=fail&guide=1&fresh=1",
  );

  const briefPlaying = renderHomeBriefing("?shop=fail", "/dist/index.html", WELCOME_VOICE_ID, 0.5);
  assert.match(briefPlaying, /data-oral-sub/);
  assert.match(briefPlaying, /data-oral-bar/);
  assert.match(briefPlaying, /外城算力与无人码头/);
  assert.equal(
    tutorialHref(-1, "?shop=fail", "/dist/index.html"),
    "?shop=fail&mode=-1&guide=1",
  );
  assert.equal(
    tutorialHref(0, "?mode=-1&landmarks=fail", "/dist/index.html"),
    "?mode=0&landmarks=fail&guide=1",
  );
});

test("六天序章状态机覆盖 1/5 至 5/5 全部关键节点（选址/预览/日结/分岔/补建集市/热浪/重启）", () => {
  const d1 = start();
  const step1 = computePrologueCoachStep(d1, -1, 0, 82);
  assert.equal(step1?.badge, "新手引导 1/5");
  assert.equal(step1?.targetId, "suggest");
  assert.equal(step1?.tile, 6);

  const step2 = computePrologueCoachStep(d1, 6, 0, 82);
  assert.equal(step2?.badge, "新手引导 2/5");
  assert.equal(step2?.targetId, "build");
  assert.match(step2?.body ?? "", /10 → 13 箱/);

  const step2b = computePrologueCoachStep(d1, 9, 0, 82);
  assert.match(step2b?.body ?? "", /加固费/);

  const d1Built = build(d1, 0, 6);
  const step3 = computePrologueCoachStep(d1Built, -1, 0, 82);
  assert.equal(step3?.badge, "新手引导 3/5");
  assert.equal(step3?.targetId, "next");

  const d2 = advance(d1Built);
  const step4 = computePrologueCoachStep(d2, -1, 0, 82);
  assert.equal(step4?.badge, "新手引导 4/5");
  assert.equal(step4?.targetId, "k3");

  // Automated route: Day 3 market rescue, Day 4 heatwave overload, Day 5 resume reminder
  let auto = advance(build(d2, 2, 10));
  auto.tech = 2; // 节能冷却
  const step5m = computePrologueCoachStep(auto, -1, 1, 82);
  assert.equal(step5m?.badge, "新手引导 5/5");
  assert.equal(step5m?.targetId, "k1");
  assert.equal(step5m?.tile, 4);

  auto = advance(build(auto, 1, 4));
  const step5h = computePrologueCoachStep(auto, -1, 0, 82);
  assert.equal(step5h?.targetId, "manage");
  assert.match(step5h?.title ?? "", /热浪/);

  auto.off[1] = true;
  auto = advance(auto);
  const step5r = computePrologueCoachStep(auto, -1, 0, 82);
  assert.equal(step5r?.targetId, "manage");
  assert.match(step5r?.title ?? "", /重启/);
});

test("二十日标准局市长引导与跳过偏好完全独立于游戏存档", () => {
  const mem = makeMemoryStorage({ "portsim-v1": "{\"s\":1}" });
  assert.equal(isTutorialSkipped("prologue", mem), false);
  assert.equal(isTutorialSkipped("standard", mem), false);
  setTutorialSkipped("prologue", true, mem);
  assert.equal(isTutorialSkipped("prologue", mem), true);
  assert.equal(isTutorialSkipped("standard", mem), false);
  assert.ok(mem.getItem(TUTORIAL_STORAGE_KEY));
  assert.equal(mem.getItem("portsim-v1"), "{\"s\":1}");

  const c1 = newCity(0, 77);
  const s1 = computeStandardCoachStep(c1, 0, -1, false, false);
  assert.equal(s1?.badge, "市长引导 1/4");
  assert.equal(s1?.tile, 6);
  const card = renderCoachCard(s1, "cmd");
  assert.doesNotMatch(card, /coachStory|playWelcome|data-oral-sub/);
  assert.match(card, /data-cmd="worldGuide"/);
  assert.match(card, /data-cmd="skipTutorial"/);
  const cardIdPlaying = renderCoachCard(s1, "id", WELCOME_VOICE_ID, 0.9);
  assert.doesNotMatch(cardIdPlaying, /coachStory|playWelcome|data-oral-sub/);
  assert.match(cardIdPlaying, /data-id="worldGuide"/);

  c1.used = 6;
  const s2 = computeStandardCoachStep(c1, 0, -1, false, false);
  assert.equal(s2?.badge, "市长引导 2/4");

  c1.day = 2;
  c1.used = -1;
  assert.equal(computeStandardCoachStep(c1, 0, -1, false, false)?.targetId, "layers");
  c1.day = 3;
  assert.match(computeStandardCoachStep(c1, 0, -1, true, false)?.title ?? "", /技术突破/);
  c1.day = 5;
  assert.equal(computeStandardCoachStep(c1, 0, -1, false, false), null);
});

test("世界观图文指南与标准局就任简报正确嵌入横幅与三户头像，且无剧透", () => {
  const mem = makeMemoryStorage();
  setTutorialSkipped("prologue", true, mem);
  setTutorialSkipped("standard", true, mem);
  const homeGuide = renderWorldGuideModal("home", mem);
  assert.match(homeGuide, /class="story-banner intro-hero"/);
  assert.match(homeGuide, /data-guide-start="-1"/);
  assert.match(homeGuide, /data-guide-start="0"/);
  assert.match(homeGuide, /老周与女儿小满/);
  assert.match(homeGuide, /阿棠与母亲唐姨/);
  assert.match(homeGuide, /林岚与父亲林伯/);
  assert.match(homeGuide, /《摇篮协议》公投/);

  assert.match(renderWorldGuideModal("prologue", mem), /data-id="restartTutorial"/);
  assert.match(renderWorldGuideModal("standard", mem), /data-cmd="restartTutorial"/);
  assert.match(renderStandardIntroBriefing(), /class="intro-mandate"/);
  assert.match(renderStandardIntroBriefing(), /320 箱/);
});

import {
  CAST_VOICE_BASE_ID,
  CAST_VOICE_CLIPS,
  ORAL_STORY_CUES,
  WELCOME_VOICE_CLIP,
  WELCOME_VOICE_ID,
  oralStoryCueAt,
  renderCastVoiceButton,
  renderWelcomeVoiceButton,
} from "./voices.ts";

test("本地 Qwen3-TTS VoiceDesign 背景口述导语体积可控、字幕分句准确且不改变 6 段取证原声数组", () => {
  assert.equal(VOICE_CLIPS.length, 6);
  assert.equal(WELCOME_VOICE_CLIP.id, "welcome_harbor");
  assert.equal(WELCOME_VOICE_CLIP.index, WELCOME_VOICE_ID);
  assert.equal(WELCOME_VOICE_CLIP.model, "qwen3-tts-voicedesign");
  assert.equal(WELCOME_VOICE_CLIP.audioUrl, "./voices/welcome_harbor.mp3");
  assert.ok(WELCOME_VOICE_CLIP.dataUri.startsWith("data:audio/mpeg;base64,"));
  assert.ok(
    WELCOME_VOICE_CLIP.durationSec >= 18 && WELCOME_VOICE_CLIP.durationSec <= 36,
    `Unexpected durationSec: ${WELCOME_VOICE_CLIP.durationSec}`,
  );
  assert.ok(
    WELCOME_VOICE_CLIP.dataUri.length <= 105000,
    `Unexpected dataUri length: ${WELCOME_VOICE_CLIP.dataUri.length}`,
  );
  assert.equal(ORAL_STORY_CUES.length, 3);
  assert.match(oralStoryCueAt(0), /清晨五点半/);
  assert.match(oralStoryCueAt(0), /《?摇篮协议/);
  assert.match(oralStoryCueAt(0.5), /外城算力与无人码头/);
  assert.match(oralStoryCueAt(0.95), /证明人类依然配得上自己掌舵/);
  assert.match(renderWelcomeVoiceButton("id", -1), /data-id="playWelcome"/);
  assert.match(renderWelcomeVoiceButton("id", -1), /🔊 听林岚口述故事背景/);
  assert.match(renderWelcomeVoiceButton("cmd", WELCOME_VOICE_ID), /data-cmd="playWelcome"/);
  assert.match(renderWelcomeVoiceButton("cmd", WELCOME_VOICE_ID), /⏹ 停止背景口述/);
  const homeGuide = renderWorldGuideModal("home");
  assert.doesNotMatch(homeGuide, /playWelcome|oral-story-card|oral-transcript/);
  assert.match(homeGuide, /class="guide-tldr"/);
  const stdGuide = renderWorldGuideModal("standard", undefined, WELCOME_VOICE_ID, 0.5);
  assert.doesNotMatch(stdGuide, /playWelcome|oral-story-card|oral-transcript/);
  const stdIntro = renderStandardIntroBriefing(WELCOME_VOICE_ID, 0.9);
  assert.doesNotMatch(stdIntro, /playWelcome|oral-story-card|oral-transcript/);
  assert.doesNotMatch(stdIntro, /class="intro-lore"/);
});

test("standard.mjs 固定种子 seed=42 全程 20 天稳定达成委托与分区共存", () => {
  let c = construct(newCity(0, 42), 6, 0);
  for (let day = 1; day <= 20; day++) {
    if (day === 2) {
      c = construct(c, 10, 2);
      c.levels[0] = 8;
      c.levels[4] = 4;
      c.laws[3] = true;
      c.laws[7] = true;
      c.laws[8] = true;
    }
    if (day === 3) c.contracts[1] = 2;
    if ([3, 7, 11, 15].includes(day)) c.tech.push(offers(c)[0]);
    if (day === 3) c = construct(c, 3, 3);
    if (day === 5) c = construct(c, 12 + 3, 3);
    if (day === 6) c = construct(c, 12 + 6, 0);
    if (day === 7) {
      c = construct(c, 12 + 5, 5);
      assert.ok(c, "Day 7 hospital build must succeed on seed=42");
    }
    if ([4, 8, 11, 14, 17].includes(day)) {
      if (day === 14) c.investigated = true;
      c = decide(c, day === 17 ? 0 : 2);
    }
    c = settle(c);
  }
  const t = tally(c);
  assert.equal(t.split, true);
  assert.equal(tally(ratify(c, 3)).score, true);
});

test("本地 Qwen3-TTS VoiceDesign 三户自述语音无剧透、互斥编号独立且不改既有数组", () => {
  assert.equal(VOICE_CLIPS.length, 6);
  assert.equal(WELCOME_VOICE_CLIP.index, 100);
  assert.equal(CAST_VOICE_CLIPS.length, 3);
  const expectedIds = ["cast_zhou", "cast_tang", "cast_lin"];
  const expectedNames = ["老周", "阿棠", "林岚"];
  for (let i = 0; i < 3; i++) {
    const clip = CAST_VOICE_CLIPS[i];
    assert.equal(clip.id, expectedIds[i]);
    assert.equal(clip.index, CAST_VOICE_BASE_ID + i);
    assert.equal(clip.model, "qwen3-tts-voicedesign");
    assert.equal(clip.audioUrl, `./voices/${clip.id}.mp3`);
    assert.ok(clip.dataUri.startsWith("data:audio/mpeg;base64,"));
    assert.ok(clip.durationSec >= 5 && clip.durationSec <= 15);
    assert.ok(clip.dataUri.length <= 36000, `${clip.id} too large: ${clip.dataUri.length}`);
    assert.doesNotMatch(clip.transcript, /十一分钟|摇篮协议|停在一楼/);
    assert.match(renderCastVoiceButton(i, "id", -1), new RegExp(`data-id="playCast${i}"`));
    assert.match(renderCastVoiceButton(i, "id", -1), new RegExp(`▶ 听${expectedNames[i]}自述`));
    assert.match(renderCastVoiceButton(i, "cmd", clip.index), new RegExp(`⏹ 停止${expectedNames[i]}自述`));
  }
  assert.equal(renderCastVoiceButton(9), "");
});

test("图文指南弹窗含精简防孤行标题、六种航程对比折叠表与三户自述按钮", () => {
  const html = renderWorldGuideModal("home");
  assert.match(html, /class="world-guide"/);
  assert.match(html, /临湾港：故事背景与市长指南/);
  assert.match(html, /<details class="guide-modes">/);
  for (const modeTitle of [
    "临湾港的六周",
    "二十周标准局",
    "云端断供",
    "就业转型",
    "四城战役",
    "自由沙盒",
  ]) {
    assert.ok(html.includes(modeTitle), `Missing mode ${modeTitle} in guide table`);
  }
  assert.match(html, /data-id="playCast0"/);
  assert.match(html, /data-id="playCast1"/);
  assert.match(html, /data-id="playCast2"/);
  assert.match(html, /mode=1/);
  assert.match(html, /mode=4/);
});

import {
  VOTE_VOICE_BASE_ID,
  VOTE_VOICE_CLIPS,
  renderVoteVoiceButton,
} from "./voices.ts";
import {
  computeCustodyPulse,
  renderCompactDailyReport,
  renderLawsCustodyPreview,
  selectDailySpotlight,
} from "./theatre.ts";

test("本地 Qwen3-TTS VoiceDesign 第 20 天公投交锋原声格式达标且独立编号不干扰既有音频", () => {
  assert.equal(VOICE_CLIPS.length, 6);
  assert.equal(WELCOME_VOICE_CLIP.index, 100);
  assert.equal(CAST_VOICE_CLIPS.length, 3);
  assert.equal(VOTE_VOICE_CLIPS.length, 2);
  const expectedIds = ["vote_oldzhou", "vote_passenger"];
  const expectedTags = ["老周发问", "乘客追问"];
  for (let i = 0; i < 2; i++) {
    const clip = VOTE_VOICE_CLIPS[i];
    assert.equal(clip.id, expectedIds[i]);
    assert.equal(clip.index, VOTE_VOICE_BASE_ID + i);
    assert.equal(clip.model, "qwen3-tts-voicedesign");
    assert.equal(clip.audioUrl, `./voices/${clip.id}.mp3`);
    assert.ok(clip.dataUri.startsWith("data:audio/mpeg;base64,"));
    assert.ok(clip.durationSec >= 2.5 && clip.durationSec <= 12);
    assert.ok(clip.dataUri.length <= 32000, `${clip.id} too large: ${clip.dataUri.length}`);
    assert.match(renderVoteVoiceButton(i, -1), new RegExp(`data-cmd="playVote${i}"`));
    assert.match(renderVoteVoiceButton(i, -1), new RegExp(`▶ 听${expectedTags[i]}`));
    assert.match(renderVoteVoiceButton(i, clip.index), new RegExp(`⏹ 停止${expectedTags[i]}`));
  }
  assert.equal(renderVoteVoiceButton(9), "");
});

test("剧场化日报焦点优先级（搬家 > 罢工 > 夜班变局 > 灾情 > 日常）且保留灾情兜底条", () => {
  let c = newCity(0, 42);
  c.grid[6] = 0;
  c.grid[10] = 2;
  c.levels[0] = 8;
  c = settle(c);
  const sShift = selectDailySpotlight(c, true, [false, false, false]);
  assert.equal(sShift?.badge, "⚙ 夜班与岗位变局");
  assert.equal(sShift?.witnessCmd, "witness0");

  // Simulate disaster day coinciding with default street moment
  const weatherCity = structuredClone(c);
  weatherCity.log[weatherCity.log.length - 1].weather = "台风封桥 · 供电 −4";
  weatherCity.log[weatherCity.log.length - 1].families[0].job = "码头夜班";
  const sWeather = selectDailySpotlight(weatherCity, true, [false, false, false]);
  assert.equal(sWeather?.badge, "⛈ 上周灾情");
  assert.equal(sWeather?.isWeather, true);

  // Strike beats night shift & weather, and report MUST still include 昨日灾情 fallback strip
  const strikeCity = structuredClone(weatherCity);
  const reportHtml = renderCompactDailyReport({
    c: strikeCity,
    canFollow: true,
    activeProtests: [true, false, false],
    news: "",
    cases: 0,
    protestCount: 1,
    budget: 20,
    heat: false,
    hasTech: false,
    activeVoiceId: -1,
  });
  assert.match(reportHtml, /✊ 街头集体行动/);
  assert.match(reportHtml, /witnessToday0/);
  assert.match(reportHtml, /上周灾情/);
  assert.match(reportHtml, /上周家庭结余/);

  // Relocation beats strike
  const moveCity = structuredClone(strikeCity);
  moveCity.log.push(structuredClone(moveCity.log[0]));
  moveCity.log[1].day = 2;
  moveCity.log[1].families[0].address = "旧港 · 渡口合租房";
  const sMove = selectDailySpotlight(moveCity, true, [true, false, false]);
  assert.equal(sMove?.badge, "🏠 街坊搬迁");
  assert.equal(sMove?.witnessCmd, "witnessMove0");
});

test("公投托管风向追踪只读计算准确且随法典/AI委托实时变化", () => {
  const base = newCity(0, 42);
  const snap = JSON.stringify(base);
  const withDividend = structuredClone(base);
  withDividend.laws[1] = true;
  withDividend.laws[8] = true;
  withDividend.grid[3] = 3;
  const withAi = structuredClone(base);
  withAi.ai = 4;

  const pBase = computeCustodyPulse(base, economy(base).votes);
  const pAi = computeCustodyPulse(withAi, economy(withAi).votes);
  assert.ok(pAi.today > pBase.today, `Expected AI L4 (${pAi.today}) > L0 (${pBase.today})`);

  const lawsHtml = renderLawsCustodyPreview(withDividend, economy(withDividend).votes);
  assert.match(lawsHtml, /本周托管意愿/);
  assert.match(lawsHtml, /电网 1\/2/);
  assert.match(lawsHtml, /退出法典 ✓/);
  assert.equal(JSON.stringify(base), snap);
});

import {
  attachPrologueHints,
  evaluateProloguePlacement,
  evaluateStandardLotOption,
  evaluateStandardPlacement,
} from "./placement.ts";

test("六天序章选址提示准确且零侵入原存档状态", () => {
  const s = start();
  const snap = JSON.stringify(s);
  const ov0 = evaluateProloguePlacement(s, 0);
  // Tile 9 is adjacent to port (10) AND home (8) in 4x3 grid
  assert.equal(ov0.hints[9]?.badge, "+3箱+1店");
  assert.equal(ov0.hints[9]?.tone, "dual");
  assert.equal(ov0.hoverLinks[9]?.length, 2);
  // Tile 6 is adjacent to port (10) only
  assert.equal(ov0.hints[6]?.badge, "+3箱");
  assert.equal(ov0.hints[6]?.tone, "good");
  // Tile 4 is adjacent to home (8) only
  assert.equal(ov0.hints[4]?.badge, "+1店");
  assert.equal(ov0.hints[4]?.tone, "warm");

  // Market (kind=1) only highlights residential-adjacent tiles
  const ov1 = evaluateProloguePlacement(s, 1);
  assert.equal(ov1.hints[9]?.badge, "+1店");
  assert.equal(ov1.hints[6], undefined);

  // Unmanned port (kind=2) requires cpu >= 8
  assert.equal(evaluateProloguePlacement(s, 2).hints[10], undefined);
  const withCpu = { ...s, sites: [6, -1, -1, -1] };
  assert.equal(evaluateProloguePlacement(withCpu, 2).hints[10]?.badge, "+5箱");

  // Power upgrade (kind=3) highlights tile 3
  assert.equal(evaluateProloguePlacement(s, 3).hints[3]?.badge, "+12电");

  // attachPrologueHints returns shallow clone without mutating s or running on home/replay
  const view = attachPrologueHints(s, 0, false, false);
  assert.ok(view.pinHints?.[9]);
  assert.equal("pinHints" in s, false);
  assert.equal(attachPrologueHints(s, 0, true, false), s);
  assert.equal(attachPrologueHints(s, 0, false, true), s);
  assert.equal(JSON.stringify(s), snap);
});

test("标准局选址角标严格对齐 economy/sites/hazards 规则且不双算", () => {
  // 1. Old Harbor: station port link +3批 must NOT double-count once a station already touches port (10)
  const c = newCity(0, 42);
  const hPortFirst = evaluateStandardLotOption(c, 6, 0).hint;
  assert.ok(hPortFirst?.badge.includes("+3箱"));
  c.grid[6] = 0;
  const hPortSecond = evaluateStandardLotOption(c, 11, 0).hint;
  assert.equal(Boolean(hPortSecond?.badge.includes("+3箱")), false);

  // 2. 3-station cluster bonus matches economy(c) capacity delta
  c.grid[7] = 0;
  const capBefore = economy(c).capacity;
  const clusterHint = evaluateStandardLotOption(c, 11, 0).hint;
  assert.match(clusterHint?.badge ?? "", /集群\+9算/);
  c.grid[11] = 0;
  assert.equal(economy(c).capacity - capBefore, 12 + 9);

  // 3. Old Harbor slope lot (loc 0): workshop pays 坡-20, park gets 免坡
  assert.match(evaluateStandardLotOption(c, 0, 6).hint?.badge ?? "", /坡-20/);
  assert.match(evaluateStandardLotOption(c, 0, 7).hint?.badge ?? "", /免坡/);

  // 4. Academy Bay (area 1) riverbank lot (loc 12): station saves 2W normal, 3W on heat day
  const cBay = newCity(0, 42);
  assert.match(evaluateStandardLotOption(cBay, 12, 0).hint?.badge ?? "", /省2电/);
  cBay.day = 4;
  assert.match(evaluateStandardLotOption(cBay, 12, 0).hint?.badge ?? "", /省3电/);

  // 5. Academy Bay Day-10 flood protection: park next to riverbank lot 12 (local 1) shows 防洪
  const cFlood = newCity(0, 42);
  cFlood.day = 9;
  assert.match(evaluateStandardLotOption(cFlood, 13, 7).hint?.badge ?? "", /防洪/);

  // 6. South Bay (area 2) sandbar lot (loc 24+7=31): housing gives +4民
  assert.match(evaluateStandardLotOption(cBay, 31, 8).hint?.badge ?? "", /\+4民/);

  // 7. East Embankment (area 3) bridgehead lot (loc 36+7=43): workshop gives +2批
  assert.match(evaluateStandardLotOption(cBay, 43, 6).hint?.badge ?? "", /\+2箱/);

  // 8. evaluateStandardPlacement returns empty when day already built
  const usedCity = { ...newCity(0, 42), used: 6 };
  assert.deepEqual(evaluateStandardPlacement(usedCity, 0, 0).hints, {});
});

import {
  computeAiBubble,
  computeHarborBubbles,
  computeStreetBubble,
  renderAiProposalGuideNote,
} from "./bubbles.ts";

test("AI 主动提案气泡优先级精确且只读不改存档", () => {
  const base = newCity(0, 42);
  const snap = JSON.stringify(base);

  // 1. Default Day 1 proposal from Lin Lan (ai=0)
  const b1 = computeAiBubble(base, 0);
  assert.equal(b1?.kind, "ai");
  assert.equal(b1?.speaker, "林岚");
  assert.equal(b1?.action.type, "preview");
  assert.equal(JSON.stringify(base), snap);

  // 2. Supply deficit (watts < 0) beats everything else
  const lowPower = newCity(0, 42);
  lowPower.grid[0] = 0;
  lowPower.grid[1] = 0;
  lowPower.grid[2] = 0;
  lowPower.grid[4] = 0;
  lowPower.grid[5] = 0;
  assert.ok(economy(lowPower).watts < 0);
  const bDef = computeAiBubble(lowPower, 0);
  assert.equal(bDef?.tone, "urgent");
  assert.match(bDef?.badge ?? "", /余电/);

  // 3. Compute deficit (remaining < 0) triggers dispatch
  const lowCpu = newCity(0, 42);
  lowCpu.levels[1] = 12;
  assert.ok(economy(lowCpu).remaining < 0);
  const bCpu = computeAiBubble(lowCpu, 0);
  assert.equal(bCpu?.action.type, "modal");
  assert.equal(bCpu?.action.page, "dispatch");

  // 4. Starved unmanned port (built & unpaused, not active, capacity >= 8)
  const starved = newCity(0, 42);
  starved.grid[6] = 0;
  starved.grid[10] = 2;
  starved.levels[0] = 0;
  const bStarved = computeAiBubble(starved, 0);
  assert.equal(bStarved?.id, "ai-port-starved");
  assert.equal(bStarved?.action.type, "modal");
  assert.equal(bStarved?.action.page, "dispatch");

  // 5. Imminent storm defense (Day 5, liveGrids < 2)
  const stormPrep = newCity(0, 42);
  stormPrep.day = 5;
  stormPrep.grid[6] = 0;
  stormPrep.cash = 300;
  const bStorm = computeAiBubble(stormPrep, 0);
  assert.equal(bStorm?.id, "ai-storm-grid");
  assert.equal(bStorm?.action.type, "preview");

  // 6. Imminent flood defense (Day 9, unprotected riverbank lot)
  const floodPrep = newCity(0, 42);
  floodPrep.day = 9;
  floodPrep.grid[12] = 0;
  floodPrep.cash = 300;
  const bFlood = computeAiBubble(floodPrep, 0);
  assert.equal(bFlood?.id, "ai-flood-park");
  assert.equal(bFlood?.area, 1);

  // 7. 1-station-away 3-compute cluster
  const clusterGap = newCity(0, 42);
  clusterGap.grid[6] = 0;
  clusterGap.grid[7] = 0;
  clusterGap.cash = 300;
  const bCluster = computeAiBubble(clusterGap, 0);
  assert.equal(bCluster?.id, "ai-cluster-gap");
  assert.match(bCluster?.badge ?? "", /集群\+9算/);

  // 8. L5 auto-build unmanned port highlights night-shift trade-off
  const l5Port = newCity(0, 42);
  l5Port.ai = 5;
  l5Port.grid[6] = 0;
  l5Port.grid[12] = 0;
  l5Port.grid[3] = 3;
  l5Port.cash = 300;
  // Build enough stations so plan(c) proposes unmanned port (k=2) on tile 10
  l5Port.grid[7] = 0;
  l5Port.grid[11] = 0;
  const bL5 = computeAiBubble(l5Port, 0);
  assert.equal(bL5?.tone, "warn");
  assert.match(bL5?.badge ?? "", /L5自建无人港/);

  // 9. Post-build L3 without audit nudges laws modal
  const postL3 = newCity(0, 42);
  postL3.used = 6;
  postL3.ai = 3;
  postL3.laws[7] = false;
  const bAudit = computeAiBubble(postL3, 0);
  assert.equal(bAudit?.id, "ai-no-audit");
  assert.equal(bAudit?.action.type, "modal");
  assert.equal(bAudit?.action.page, "laws");
});

test("街头微气泡严格隔离于标准局且按冲突优先级联动", () => {
  // Non-standard modes never show street bubbles
  const chal = newCity(1, 42);
  assert.equal(computeStreetBubble(chal, 0), null);
  assert.equal(computeHarborBubbles(chal, 0).length <= 1, true);

  // Ambient morning pulse on Day 1
  const d1 = newCity(0, 42);
  assert.equal(computeStreetBubble(d1, 0)?.id, "street-zhou-morning");

  // Pending crisis issue on Day 4 beats ambient
  const d4 = newCity(0, 42);
  d4.day = 4;
  assert.equal(computeStreetBubble(d4, 0)?.id, "street-issue-0");

  // Dossier follow-up on Day 9 after roster check
  const d9 = newCity(0, 42);
  d9.day = 9;
  d9.dossier = {
    day8RosterChecked: true,
    day9Visited: false,
    day11OpinionsChecked: false,
    day11ElevatorChecked: false,
    elevatorPolicy: "recheck_window",
    day14MeterChecked: false,
    day14KeeperAsked: false,
    day15Visited: false,
    day17TrainingChecked: false,
    trainingPolicy: "stagger_subsidy",
    protocol: "cosign",
  };
  assert.equal(computeStreetBubble(d9, 0)?.id, "street-dossier");

  // Petition countdown beats dossier & crisis
  const pet = structuredClone(d4);
  pet.log = [
    {
      day: 3,
      action: "建设",
      cargo: 12,
      stores: 4,
      income: 70,
      spending: 60,
      science: 0,
      rights: 75,
      mood: 60,
      budget: 40,
      votes: [50, 50, 50, 50, 50, 50],
      route: [0, 0, 0, 0, 0, 0],
      story: "",
      voices: [
        { trust: 50, due: 5, strike: false, rest: 0, news: "" },
        { trust: 60, due: 0, strike: false, rest: 0, news: "" },
        { trust: 60, due: 0, strike: false, rest: 0, news: "" },
        { trust: 60, due: 0, strike: false, rest: 0, news: "" },
      ],
    },
  ];
  assert.equal(computeStreetBubble(pet, 0)?.id, "street-petition-0");
  assert.equal(computeStreetBubble(pet, 0)?.action.type, "modal");

  // Active strike beats petition countdown and jumps to 3D witness
  const strike = structuredClone(pet);
  strike.log[0].voices[1].strike = true;
  const bStrike = computeStreetBubble(strike, 0);
  assert.equal(bStrike?.id, "street-strike-1");
  assert.equal(bStrike?.action.type, "witness");
});

test("今日规划弹窗随 AI 委托等级动态切换发言人与代价说明", () => {
  const c0 = newCity(0, 42);
  assert.match(renderAiProposalGuideNote(c0, plan(c0)), /林岚 · 市长参谋/);
  const c3 = { ...c0, ai: 3 };
  assert.match(renderAiProposalGuideNote(c3, plan(c3)), /AI 托管 · L3/);
  assert.match(renderAiProposalGuideNote(c3, plan(c3)), /每周托管意愿 \+15%/);
  const c5 = newCity(0, 42);
  c5.ai = 5;
  c5.grid[6] = 0;
  c5.grid[7] = 0;
  c5.grid[11] = 0;
  c5.grid[3] = 3;
  c5.cash = 300;
  const html5 = renderAiProposalGuideNote(c5, plan(c5));
  assert.match(html5, /AI 全权 · L5/);
  assert.match(html5, /自动落实/);
  assert.match(html5, /永久撤掉本区夜班/);
});

import {
  formatPrologueBuildToast,
  formatStandardBuildToast,
  renderWeekSailStrip,
} from "./fx.ts";
import {
  renderAllWardsFacilityMatrix,
  renderPrologueStatModal,
  renderStandardStatModal,
} from "./inspector.ts";
import {
  PROLOGUE_GRAD_KEY,
  loadPrologueGraduation,
  promotionHref,
  recordPrologueGraduation,
  renderStandardPromotionBriefing,
} from "./tutorial.ts";
import { MUSIC_STORAGE_KEY } from "./audio.ts";
import { readFileSync } from "node:fs";

test("x1.30 修复全部 17 处转义引号并确保动态周数正常插值", () => {
  const files = [
    "council.ts",
    "council-view.ts",
    "family-view.ts",
    "follow.ts",
    "foundry.ts",
    "governor.ts",
    "theatre.ts",
    "treaties.ts",
  ];
  for (const fn of files) {
    const src = readFileSync(fn, "utf8");
    assert.doesNotMatch(src, /\\" \+/, `Escaped quote concatenation found in ${fn}`);
  }
  let c = newCity(0, 42);
  c = settle(c);
  const rep = renderCompactDailyReport({
    c,
    canFollow: true,
    activeProtests: [false, false, false],
    news: "",
    cases: 0,
    protestCount: 0,
    budget: economy(c).budget,
    heat: false,
    hasTech: false,
    activeVoiceId: -1,
  });
  assert.match(rep, /开始第 2 周/);
  assert.match(rep, /第 1 周货轮鸣笛出港/);
  assert.doesNotMatch(rep, /c\.day|alert\.day/);
});

test("x1.30 fx.ts 建造浮字与周结货轮出港条准确反映收益与警示色调", () => {
  const s0 = start();
  const s1 = build(s0, 0, 6);
  const tPort = formatPrologueBuildToast(s0, s1, 0);
  assert.equal(tPort.title, "边缘算力站");
  assert.equal(tPort.tone, "good");
  assert.ok(tPort.chips.includes("+3 箱/周"));
  assert.ok(tPort.chips.includes("+12 算力"));

  const s1a = advance(s1);
  const s2 = build(s1a, 2, 10);
  const tAuto = formatPrologueBuildToast(s1a, s2, 2);
  assert.equal(tAuto.tone, "warn");
  assert.ok(tAuto.chips.includes("−2 店"));

  const c0 = newCity(0, 42);
  const c1 = construct(c0, 6, 0);
  const sc = formatStandardBuildToast(c0, c1, 0);
  assert.equal(sc.title, "算力站");
  assert.ok(sc.chips.includes("+3 箱/周"));
  c1.used = -1;
  const c2 = construct(c1, 10, 2);
  const su = formatStandardBuildToast(c1, c2, 2);
  assert.ok(su.chips.includes("需8工业算力运转"));

  assert.match(renderWeekSailStrip(1, 13, "资金 +40"), /第 1 周货轮鸣笛出港/);
});

test("x1.30 序章直通主线晋升简报区分两条路线且独立于游戏存档", () => {
  assert.equal(MUSIC_STORAGE_KEY, "portsim-music-v1");
  const mem = makeMemoryStorage({ "portsim-v1": "{\"keep\":true}" });
  let sNight = start();
  sNight = advance(build(sNight, 0, 6));
  sNight = advance(build(sNight, 3, 3));
  sNight.tech = 0;
  for (let i = 0; i < 4; i++) sNight = advance(sNight);
  const gNight = recordPrologueGraduation(sNight, 82, mem);
  assert.equal(gNight.route, "night_shift");
  assert.equal(gNight.won, true);
  assert.equal(loadPrologueGraduation(mem)?.cargo, 86);
  assert.equal(mem.getItem("portsim-v1"), "{\"keep\":true}");
  assert.ok(mem.getItem(PROLOGUE_GRAD_KEY));

  const nightBrief = renderStandardPromotionBriefing(gNight);
  assert.match(nightBrief, /有人夜班烟火线/);
  assert.match(nightBrief, /86 箱/);
  assert.match(nightBrief, /没撤掉夜班/);
  assert.doesNotMatch(nightBrief, /playWelcome|oral-story-card/);

  const unmannedBrief = renderStandardPromotionBriefing({
    won: true,
    route: "unmanned_port",
    cargo: 103,
    stores: 3,
    tech: 2,
    mood: 62,
  });
  assert.match(unmannedBrief, /无人码头高产线/);
  assert.match(unmannedBrief, /上了无人码头/);
  assert.match(unmannedBrief, /标准局独立开局.*设施与排班重新安排/);
  assert.match(unmannedBrief, /又回到夜班/);
  assert.match(unmannedBrief, /103 箱/);

  assert.equal(promotionHref("?shop=fail", "/dist/index.html"), "?shop=fail&mode=0&guide=1&promo=1");

  // Home screen promotes graduated prologue player when no standard save exists
  const gradHome = inspectVoyages(
    makeMemoryStorage({
      "portsim-v1": JSON.stringify({ s: { day: 7, action: -1, total: 86 }, history: [1, 2, 3, 4, 5, 6] }),
    }),
  );
  assert.equal(gradHome.promotionReady, true);
  const gradHtml = renderHomeScreen(
    makeMemoryStorage({
      "portsim-v1": JSON.stringify({ s: { day: 7, action: -1, total: 86 }, history: [1, 2, 3, 4, 5, 6] }),
    }),
  );
  assert.match(gradHtml, /data-home-promote="1"/);
  assert.match(gradHtml, /进入二十周主线/);
  assert.match(renderHomeHeader(false, true), /data-id="music"/);
  assert.match(renderHomeHeader(false, true), /配乐关/);
});

test("x1.30 顶栏指标明细与四区一屏设施总览数学口径一致", () => {
  const s = build(start(), 0, 6);
  assert.match(renderPrologueStatModal(s, 0, 82), /资金与建设预算/);
  assert.match(renderPrologueStatModal(s, 1, 82), /余电供需明细/);
  assert.match(renderPrologueStatModal(s, 2, 82), /算力供需明细/);
  assert.match(renderPrologueStatModal(s, 3, 82), /民意与民生留灯/);

  let c = newCity(0, 42);
  c.cash = 900;
  c = construct(c, 6, 0);
  c.used = -1;
  c = construct(c, 12 + 3, 3);
  c.used = -1;
  c = construct(c, 24 + 5, 5);
  c.used = -1;
  c = construct(c, 36 + 6, 6);
  c.off[36 + 6] = true;
  const r = economy(c);

  const m0 = renderStandardStatModal(c, 0);
  assert.match(m0, new RegExp(`<b>\\+${r.budget}</b>|<b>${r.budget}</b>`));
  const m1 = renderStandardStatModal(c, 1);
  assert.match(m1, /data-cmd="statOff6"/);
  assert.match(m1, /data-cmd="statResumeAll"/);
  const m2 = renderStandardStatModal(c, 2);
  assert.match(m2, /全城总算力/);
  assert.match(m2, /data-cmd="statOff6"/);
  const m3 = renderStandardStatModal(c, 3);
  assert.match(m3, new RegExp(`${r.mood}%`));

  const matrix = renderAllWardsFacilityMatrix(c);
  for (const w of ["旧港", "学园湾", "南岸", "东堤"]) {
    assert.ok(matrix.includes(w), `Missing ward ${w} in matrix`);
  }
  assert.match(matrix, /data-cmd="resumeAll"/);
  assert.match(matrix, /data-cmd="jumpLot42"/);
  assert.match(matrix, /data-cmd="off42"/);
});

import {
  actTransitionCloseLabel,
  getStandardAct,
  isActTransitionWeek,
  renderActOverviewModal,
  renderActTransitionFrontispiece,
  renderCrisisActHeader,
} from "./narrative.ts";

test("三幕纪事、公投倒计时、转场扉页与危机条完整且全项目零残留执政文案", () => {
  // 1. Zero remaining 执政 strings in player-facing runtime modules
  for (const mod of ["home.ts", "tutorial.ts", "governor.ts", "bubbles.ts", "voices.ts", "narrative.ts", "theatre.ts", "main.ts", "society.ts"]) {
    const src = readFileSync(mod, "utf8");
    assert.doesNotMatch(src, /执政/, `Found leftover 执政 in ${mod}`);
  }

  // 2. Act mapping & countdown across all boundary weeks
  assert.equal(getStandardAct(1).shortTag, "第一幕·潮起");
  assert.equal(getStandardAct(1).weeksLeft, 20);
  assert.equal(getStandardAct(6).act, 1);
  assert.equal(getStandardAct(7).shortTag, "第二幕·暗涌");
  assert.equal(getStandardAct(7).weeksLeft, 14);
  assert.equal(getStandardAct(13).act, 2);
  assert.equal(getStandardAct(14).shortTag, "第三幕·终局");
  assert.equal(getStandardAct(14).weeksLeft, 7);
  assert.equal(getStandardAct(20).weeksLeft, 1);
  assert.equal(getStandardAct(21).code, "FINALE");
  assert.equal(getStandardAct(21).weeksLeft, 0);

  // 3. Act transition week gating & close button labels
  assert.equal(isActTransitionWeek(0, 6), false);
  assert.equal(isActTransitionWeek(0, 7), true);
  assert.equal(isActTransitionWeek(0, 14), true);
  assert.equal(isActTransitionWeek(1, 7), false);
  assert.equal(actTransitionCloseLabel(0, 7), "踏入第二幕 · 开始第 7 周 ›");
  assert.equal(actTransitionCloseLabel(0, 14), "踏入终局 · 开始第 14 周 ›");
  assert.equal(actTransitionCloseLabel(0, 8), "开始第 8 周");

  // 4. Week 7 & Week 14 frontispieces + 5 crisis countdown headers + standalone overview modal
  const c7 = { ...newCity(0, 42), day: 7, cash: 120 };
  const f7 = renderActTransitionFrontispiece(c7);
  assert.match(f7, /ACT II · 第二幕开启/);
  assert.match(f7, /距《摇篮协议》公投 14 周/);
  assert.match(f7, /第二幕 · 暗涌：云端代管/);

  const c14 = { ...newCity(0, 42), day: 14, cash: 120 };
  c14.grid[3] = 3;
  c14.grid[15] = 3;
  c14.laws[8] = true;
  const f14 = renderActTransitionFrontispiece(c14);
  assert.match(f14, /ACT III · 终局倒计时/);
  assert.match(f14, /双电网 <b>2\/2<\/b>/);
  assert.match(f14, /退出权 <b>✓<\/b>/);

  for (let ei = 0; ei < 5; ei++) {
    const ch = renderCrisisActHeader(c14, ei);
    assert.match(ch, new RegExp(`主线抉择 ${ei + 1}/5`));
    assert.match(ch, /距《摇篮协议》公投 7 周/);
  }

  const ov = renderActOverviewModal(c14);
  assert.match(ov, /《摇篮协议》二十周倒计时/);
  assert.match(ov, /北极星总使命/);
  assert.match(ov, /在运独立电网 2\/2/);
  assert.match(ov, /已颁布 ✓/);
  assert.match(ov, /财政储备 120\/80 ✓/);

  // 5. Prologue intro hooks into 《摇篮协议》 and Mayor narration matches subtitle
  assert.match(WELCOME_VOICE_CLIP.transcript, /市长/);
  assert.match(WELCOME_VOICE_CLIP.transcript, /《摇篮协议》/);
  assert.match(renderPrologueIntroBriefing(82), /《摇篮协议》/);
  assert.match(renderStandardIntroBriefing(), /市长二十周委托/);
});

import {
  BUILD_COACH_STORAGE_KEY,
  analyzePrologueBuildChoice,
  analyzeStandardBuildChoice,
  isBuildCoachMuted,
  renderBuildAnalysisDialogHtml,
  renderPreviewProsConsCard,
  setBuildCoachMuted,
} from "./build-coach.ts";

test("x1.33 教学建造利弊分析覆盖序章与主线全部关键分支，且静音偏好独立隔离", () => {
  // 1. Storage isolation
  const mem = makeMemoryStorage({ "portsim-v1": "{\"ok\":1}" });
  assert.equal(isBuildCoachMuted("prologue", mem), false);
  assert.equal(isBuildCoachMuted("standard", mem), false);
  setBuildCoachMuted("prologue", true, mem);
  assert.equal(isBuildCoachMuted("prologue", mem), true);
  assert.equal(isBuildCoachMuted("standard", mem), false);
  assert.ok(mem.getItem(BUILD_COACH_STORAGE_KEY));
  assert.equal(mem.getItem("portsim-v1"), "{\"ok\":1}");

  // 2. Prologue cases
  const s0 = start();
  const aGold = analyzePrologueBuildChoice(s0, build(s0, 0, 6), 0, 6, 82);
  assert.equal(aGold.tone, "optimal");
  assert.equal(aGold.recommendUndo, false);
  assert.ok(aGold.pros.some((p) => p.includes("+3 箱")));
  assert.ok(aGold.cons.some((c) => c.includes("热浪")));

  const aDual = analyzePrologueBuildChoice(s0, build(s0, 0, 9), 0, 9, 82);
  assert.equal(aDual.tone, "tradeoff");
  assert.equal(aDual.paid, 220);
  assert.ok(aDual.cons.some((c) => c.includes("+120")));

  const aZero = analyzePrologueBuildChoice(s0, build(s0, 0, 0), 0, 0, 82);
  assert.equal(aZero.tone, "caution");
  assert.equal(aZero.recommendUndo, true);
  assert.match(renderBuildAnalysisDialogHtml(aZero), /ba-btn primary">↩ 撤销重选/);

  const aMktBad = analyzePrologueBuildChoice(s0, build(s0, 1, 0), 1, 0, 82);
  assert.equal(aMktBad.recommendUndo, true);

  const aMktGood = analyzePrologueBuildChoice(s0, build(s0, 1, 4), 1, 4, 82);
  assert.equal(aMktGood.tone, "optimal");
  assert.equal(aMktGood.recommendUndo, false);

  const s1 = advance(build(s0, 0, 6));
  const aAuto = analyzePrologueBuildChoice(s1, build(s1, 2, 10), 2, 10, 82);
  assert.equal(aAuto.tone, "tradeoff");
  assert.ok(aAuto.pros.some((p) => p.includes("+5 箱")));
  assert.ok(aAuto.cons.some((c) => /夜班永久撤销.*少开 2 家.*重开/.test(c)));

  const aPow = analyzePrologueBuildChoice(s1, build(s1, 3, 3), 3, 3, 82);
  assert.equal(aPow.tone, "optimal");
  assert.ok(aPow.pros.some((p) => p.includes("+12")));

  // 3. Standard mode cases
  const c0 = newCity(0, 42);
  const cGold = construct(c0, 6, 0);
  const sg = analyzeStandardBuildChoice(c0, cGold, 0, 6);
  assert.equal(sg.tone, "optimal");
  assert.match(renderPreviewProsConsCard(sg), /参谋利弊速判/);

  const cBad = construct(c0, 0, 0);
  const sb = analyzeStandardBuildChoice(c0, cBad, 0, 0);
  assert.equal(sb.tone, "caution");
  assert.equal(sb.recommendUndo, true);

  const cGrid1 = construct(c0, 3, 3);
  cGrid1.used = -1;
  cGrid1.cash = 300;
  const cGrid2 = construct(cGrid1, 15, 3);
  const sGrid2 = analyzeStandardBuildChoice(cGrid1, cGrid2, 3, 15);
  assert.match(sGrid2.badge, /双电网/);

  const cAuto = construct(c0, 10, 2);
  const sAuto = analyzeStandardBuildChoice(c0, cAuto, 2, 10);
  assert.equal(sAuto.tone, "tradeoff");
  assert.ok(sAuto.cons.some((x) => x.includes("永久撤掉旧港夜班")));

  const cGoldOpen = { ...cGold, used: -1 };
  const cHosp = construct(cGoldOpen, 7, 5);
  const sHosp = analyzeStandardBuildChoice(cGoldOpen, cHosp, 5, 7);
  assert.ok(sHosp.pros.some((p) => p.includes("离线接诊")));
});

import {
  ACT_VOICE_BASE_ID,
  ACT_VOICE_CLIPS,
  renderActVoiceButton,
} from "./voices.ts";
import {
  analyzePrologueTechChoice,
  analyzeStandardLawChoice,
  analyzeStandardTechChoice,
  renderLawAnalysisCard,
} from "./build-coach.ts";

test("x1.34 两段幕间旁白与科技/法典利弊分析契约完整", () => {
  // 1. Voice clips keep legacy VOICE_CLIPS === 6 and add 106/107
  assert.equal(VOICE_CLIPS.length, 6);
  assert.equal(ACT_VOICE_BASE_ID, 106);
  assert.equal(ACT_VOICE_CLIPS.length, 2);
  assert.equal(ACT_VOICE_CLIPS[0].id, "act2_week7");
  assert.equal(ACT_VOICE_CLIPS[0].index, 106);
  assert.equal(ACT_VOICE_CLIPS[1].id, "act3_week14");
  assert.equal(ACT_VOICE_CLIPS[1].index, 107);
  assert.match(ACT_VOICE_CLIPS[0].dataUri, /^data:audio\/mpeg;base64,/);
  assert.match(ACT_VOICE_CLIPS[1].dataUri, /^data:audio\/mpeg;base64,/);
  assert.match(renderActVoiceButton(0, -1), /data-cmd="playAct0".*▶ 听第二幕幕间旁白/);
  assert.match(renderActVoiceButton(0, 106), /dark.*⏹ 停止第二幕幕间旁白/);
  assert.match(renderActVoiceButton(1, -1), /data-cmd="playAct1".*▶ 听第三幕终局旁白/);
  assert.match(renderActVoiceButton(1, 107), /dark.*⏹ 停止第三幕终局旁白/);

  // 2. Act voice buttons appear conditionally in frontispiece & overview
  const c6 = newCity(0, 42);
  c6.day = 6;
  assert.doesNotMatch(renderActOverviewModal(c6, -1), /playAct0/);
  assert.doesNotMatch(renderActOverviewModal(c6, -1), /playAct1/);
  const c7 = { ...c6, day: 7 };
  assert.doesNotMatch(renderActTransitionFrontispiece(c7, -1), /playAct0|playAct1|act-voice-row/);
  assert.doesNotMatch(renderActTransitionFrontispiece(c7, 106), /playAct0|playAct1|act-voice-row/);
  assert.match(renderActOverviewModal(c7, -1), /playAct0/);
  assert.doesNotMatch(renderActOverviewModal(c7, -1), /playAct1/);
  const c14 = { ...c6, day: 14 };
  assert.doesNotMatch(renderActTransitionFrontispiece(c14, -1), /playAct0|playAct1|act-voice-row/);
  assert.match(renderActOverviewModal(c14, -1), /playAct0/);
  assert.match(renderActOverviewModal(c14, -1), /playAct1/);

  // 3. Prologue Week 3 tech choice analysis
  let ps = advance(build(start(), 0, 6));
  ps = advance(build(ps, 3, 3));
  const pt0 = analyzePrologueTechChoice(ps, 0, 82);
  assert.equal(pt0.kind, "tech");
  assert.equal(pt0.undoLabel, "↩ 重选科技");
  assert.ok(pt0.pros.some((x) => x.includes("+2 箱")));
  assert.match(renderBuildAnalysisDialogHtml(pt0), /↩ 重选科技/);
  assert.match(renderBuildAnalysisDialogHtml(pt0), /明白了，保留科技/);
  const pt1 = analyzePrologueTechChoice(ps, 1, 82);
  assert.ok(pt1.pros.some((x) => x.includes("早餐铺 +1")));
  const pt2 = analyzePrologueTechChoice(ps, 2, 82);
  assert.match(pt2.badge, /节能/);

  // 4. Standard tech choice analysis
  const st0 = newCity(0, 42);
  const stAfter = { ...st0, tech: [...st0.tech, 8] };
  const sa = analyzeStandardTechChoice(st0, stAfter, 8);
  assert.equal(sa.kind, "tech");
  assert.equal(sa.undoLabel, "↩ 重选科技");
  assert.match(sa.mechanism, /分区共存/);

  // 5. Standard law choice analysis & inline card
  const lawBefore = newCity(0, 42);
  const lawAfter = structuredClone(lawBefore);
  lawAfter.laws[8] = true;
  const la8 = analyzeStandardLawChoice(lawBefore, lawAfter, 8);
  assert.equal(la8.kind, "law");
  assert.equal(la8.tone, "optimal");
  assert.match(la8.custodyShift, /本周托管意愿 \d+% → \d+%/);
  assert.ok(la8.pros.some((x) => x.includes("双电网 · 分区共存")));
  const card = renderLawAnalysisCard(la8);
  assert.match(card, /data-cmd="undoLaw"/);
  assert.match(card, /data-cmd="okLaw"/);
  assert.match(card, /data-cmd="muteCoach"/);
  assert.match(card, /↩ 撤回此项变更/);

  const lawRepeal = structuredClone(lawAfter);
  lawRepeal.laws[8] = false;
  const la8Off = analyzeStandardLawChoice(lawAfter, lawRepeal, 8);
  assert.match(la8Off.badge, /已撤销/);
});

import { readdirSync } from "node:fs";

test("x1.35 货运箱→产值/资金 与 就业/收入→老街留灯因果链完整且零残留量词批", () => {
  // 1. Zero leftover cargo-unit 批 across all root *.ts files
  const allowed = ["批准", "批量", "批阅", "首批", "同批", "下一批", "第一批"];
  const offenders = [];
  for (const fn of readdirSync(".").filter((f) => f.endsWith(".ts")).sort()) {
    const lines = readFileSync(fn, "utf8").split(/\r?\n/);
    for (let i = 0; i < lines.length; i++) {
      let s = lines[i];
      for (const w of allowed) s = s.replaceAll(w, "");
      if (s.includes("批")) offenders.push(`${fn}:${i + 1}: ${lines[i].trim()}`);
    }
  }
  assert.deepEqual(offenders, [], `Found leftover cargo-unit 批:\n${offenders.join("\n")}`);

  // 2. Standard build coach surfaces 港务产值 & employment causality
  const c0 = newCity(0, 42);
  const cPort = construct(c0, 6, 0);
  const aPort = analyzeStandardBuildChoice(c0, cPort, 0, 6);
  assert.ok(aPort.pros.some((p) => p.includes("港务产值 +30")), JSON.stringify(aPort.pros));

  const cAuto = construct(c0, 10, 2);
  const aAuto = analyzeStandardBuildChoice(c0, cAuto, 2, 10);
  assert.ok(aAuto.cons.some((x) => x.includes("永久撤掉旧港夜班工人")), JSON.stringify(aAuto.cons));

  const cWorkshop = construct(c0, 2, 6);
  const aWorkshop = analyzeStandardBuildChoice(c0, cWorkshop, 6, 2);
  assert.ok(aWorkshop.pros.some((p) => p.includes("新增就业岗位")), JSON.stringify(aWorkshop.pros));

  // 3. Stat modals expose cargo->output->wages/profit & jobs->income->spending->stores
  const stdStat0 = renderStandardStatModal(c0, 0);
  assert.match(stdStat0, /箱 → 产值/);
  assert.match(stdStat0, /工资/);
  assert.match(stdStat0, /企业利润/);

  const stdStat3 = renderStandardStatModal(c0, 3);
  assert.match(stdStat3, /全城在岗就业/);
  assert.match(stdStat3, /居民收入 → 街区消费/);

  const ps = start();
  assert.match(renderPrologueStatModal(ps, 0), /货运与拨款关系/);
  assert.match(renderPrologueStatModal(ps, 3), /就业晴雨表/);
});

import {
  LAW_SCHOOLS,
  diagnoseAutomationSyndromes,
  evaluateCrisisDilemma,
  evaluateFinaleGovernanceReport,
  evaluatePrologueEraQuestion,
  evaluateSocialCompass,
  renderCrisisDilemmaCard,
  renderEpilogueRetrospectiveCard,
  renderFinaleGovernanceAnswerCard,
  renderGroupedLaws,
  renderPrologueEraQuestionCard,
  renderReplayEraComparison,
  renderSocialCompassCard,
  renderSocialDiagnosisCard,
} from "./sociology.ts";

test("x1.36 AI 社会症候诊断、四大治港流派与实时社会形态罗盘完整且守恒约束", () => {
  // 1. 4 governance law schools cover 0..9 strictly once each
  const allLawIds = LAW_SCHOOLS.flatMap((s) => [...s.lawIds]).sort((a, b) => a - b);
  assert.deepEqual(allLawIds, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const cBase = newCity(0, 42);
  const groupedHtml = renderGroupedLaws(cBase, (k) => `<button data-cmd="law${k}">L${k}</button>`);
  for (let k = 0; k < 10; k++) {
    const hits = groupedHtml.match(new RegExp(`data-cmd="law${k}"`, "g")) ?? [];
    assert.equal(hits.length, 1, `Expected law${k} exactly once, got ${hits.length}`);
  }

  // 2. Social compass accurately identifies archetypes & weekly shift
  const cCorp = newCity(0, 42);
  cCorp.cash = 900;
  cCorp.grid[6] = 0;
  cCorp.grid[10] = 2;
  cCorp.levels[0] = 8;
  cCorp.grid[2] = 11;
  assert.equal(evaluateSocialCompass(cCorp).primaryName, "超级企业");

  const cShared = structuredClone(cCorp);
  cShared.laws[1] = true;
  cShared.laws[2] = true;
  cShared.laws[3] = true;
  assert.equal(evaluateSocialCompass(cShared).primaryName, "共享繁荣");

  const cInd = newCity(0, 42);
  cInd.grid[6] = 0;
  cInd.grid[5] = 4;
  cInd.grid[1] = 12;
  cInd.levels[3] = 8;
  assert.equal(evaluateSocialCompass(cInd).primaryName, "超级个体");

  const cAuto = newCity(0, 42);
  cAuto.grid[3] = 3;
  cAuto.grid[15] = 3;
  cAuto.laws[8] = true;
  cAuto.grid[6] = 0;
  cAuto.grid[7] = 5;
  assert.equal(evaluateSocialCompass(cAuto).primaryName, "自主共同体");

  const cCustody = newCity(0, 42);
  cCustody.ai = 5;
  assert.equal(evaluateSocialCompass(cCustody).primaryName, "智能托管");

  // Historical Corp -> Live Shared triggers shiftingThisWeek
  const cShift = structuredClone(cShared);
  cShift.log = [
    {
      day: 1,
      action: "扩建",
      cargo: 15,
      stores: 2,
      income: 55,
      science: 0,
      mood: 50,
      rights: 60,
      votes: [55, 55, 55, 55, 55, 55],
      route: [45, 5, 5, 0, 0, 5],
      story: "ok",
    },
  ];
  const compShift = evaluateSocialCompass(cShift);
  assert.equal(compShift.shiftingThisWeek, true);
  assert.equal(compShift.liveLeaderName, "共享繁荣");
  assert.match(renderSocialCompassCard(cShift), /本周转向 → 共享繁荣/);

  // 3. Syndrome diagnosis flags all 4 issues under matching state & NEVER emits law* or <img>
  const cCrisis = newCity(0, 42);
  cCrisis.day = 8;
  cCrisis.lost[0] = true;
  cCrisis.grid[6] = 0;
  cCrisis.grid[10] = 2;
  cCrisis.levels[0] = 8;
  cCrisis.ai = 3;
  cCrisis.contracts[1] = 1;
  const syns = diagnoseAutomationSyndromes(cCrisis);
  assert.ok(syns.length >= 1 && syns.length <= 2);
  const synIds = new Set(syns.map((s) => s.id));
  assert.ok(synIds.has("job_displacement"));
  const diagHtml = renderSocialDiagnosisCard(cCrisis, "laws");
  assert.match(diagHtml, /data-cmd="prescribe/);
  assert.doesNotMatch(diagHtml, /data-cmd="law\d+"/);
  assert.doesNotMatch(diagHtml, /<img\b/i);
  assert.doesNotMatch(diagHtml, /执政/);

  const cBlackbox = newCity(0, 42);
  cBlackbox.ai = 4;
  cBlackbox.day = 9;
  cBlackbox.laws[9] = true;
  cBlackbox.laws[1] = true;
  const bbIds = new Set(diagnoseAutomationSyndromes(cBlackbox).map((s) => s.id));
  assert.ok(bbIds.has("algorithmic_blackbox"));
  assert.ok(bbIds.has("exit_vulnerability"));
});

test("x1.37 五次危机时代两难六阶层推演与六周序章时代追问卡守恒且零剧透", () => {
  const c0 = newCity(0, 42);
  c0.cash = 300;
  for (let e = 0; e < 5; e++) {
    const ev = evaluateCrisisDilemma(c0, e);
    assert.ok(ev, `Expected dilemma eval for event ${e}`);
    assert.equal(ev.options.length, 3);
    for (const opt of ev.options) {
      assert.ok(opt.meanVote >= 0 && opt.meanVote <= 100);
      assert.ok(opt.beneficiaries.length > 0 && opt.bearers.length > 0);
      assert.ok(opt.classShift.length > 0);
    }
    const html = renderCrisisDilemmaCard(c0, e);
    assert.match(html, /class="crisis-dilemma"/);
    assert.doesNotMatch(html, /<button\b/i);
    assert.doesNotMatch(html, /data-cmd="resolve/);
    assert.doesNotMatch(html, /<aside\b/i);
    assert.doesNotMatch(html, /<img\b/i);
    assert.doesNotMatch(html, /执政/);
    if (e === 2) {
      assert.doesNotMatch(html, /停在一楼|电梯|0\.2 kWh/);
    }
    if (e === 3) {
      assert.doesNotMatch(html, /十一分钟/);
    }
  }

  // Quantitative sanity checks on canonical crisis trade-offs
  const ev0 = evaluateCrisisDilemma(c0, 0);
  assert.equal(ev0.options[1].care - ev0.options[0].care, -12);
  assert.ok(ev0.options[1].votes[4] > ev0.options[0].votes[4]);

  const ev2 = evaluateCrisisDilemma(c0, 2);
  assert.equal(ev2.options[1].rights - ev2.options[0].rights, -15);
  assert.ok(ev2.options[1].meanVote > ev2.options[0].meanVote);

  const ev3 = evaluateCrisisDilemma(c0, 3);
  assert.equal(ev3.options[1].rights - ev3.options[0].rights, -15);
  assert.equal(ev3.options[2].rights - ev3.options[0].rights, 8);
  assert.ok(ev3.options[2].meanVote < ev3.options[1].meanVote);

  const ev4 = evaluateCrisisDilemma(c0, 4);
  assert.ok(ev4.options[1].votes[3] < ev4.options[0].votes[3]);
  assert.equal(ev4.options[2].jobs - ev4.options[0].jobs, 3);
  assert.equal(ev4.options[2].jobs - ev4.options[1].jobs, 8);

  // Day 8 locked Option C previews unlocked no-compromise outcome while staying locked
  const ev1Locked = evaluateCrisisDilemma(c0, 1);
  assert.equal(ev1Locked.optionCAvailable, false);
  assert.equal(ev1Locked.options[2].available, false);
  assert.ok(ev1Locked.options[2].care > ev1Locked.options[1].care);

  // Canonical 6-week prologue routes: night_shift (86/4), unmanned_port (103/3), failed (60/4)
  function runPrologue(kind) {
    let s = start();
    const hist = [];
    for (let d = 1; d <= 6; d++) {
      if (kind === "night") {
        if (d === 1) s = build(s, 0, 6);
        if (d === 2) s = build(s, 3, 3);
        if (d === 3) s = { ...s, tech: 0 };
      } else if (kind === "ai") {
        if (d === 1) s = build(s, 0, 6);
        if (d === 2) s = build(s, 2, 10);
        if (d === 3) s = build({ ...s, tech: 2 }, 1, 4);
        if (d === 4) s = { ...s, off: [false, true, false, false] };
        if (d === 5) s = { ...s, off: [false, false, false, false] };
      } else {
        if (d === 3) s = { ...s, tech: 2 };
      }
      hist.push(s);
      s = advance(s);
    }
    return { s, hist };
  }

  const night = runPrologue("night");
  assert.equal(night.s.total, 86);
  const eqNight = evaluatePrologueEraQuestion(night.s, night.hist, cargoGoal);
  assert.equal(eqNight.route, "night_shift");
  assert.equal(eqNight.altCargo, 106);
  assert.equal(eqNight.altStores, 2);
  const nightHtml = renderPrologueEraQuestionCard(night.s, night.hist, cargoGoal);
  assert.match(nightHtml, /第一道时代追问 · 保留夜班/);
  assert.match(nightHtml, /少运 20 箱/);
  assert.match(nightHtml, /机器红利再分配/);
  assert.match(nightHtml, /岗位护航与转岗/);
  assert.match(nightHtml, /算法透明与审计/);
  assert.match(nightHtml, /物理兜底与退出权/);
  assert.doesNotMatch(nightHtml, /<img\b|<button\b|<aside\b|执政/i);

  const ai = runPrologue("ai");
  assert.equal(ai.s.total, 103);
  const eqAi = evaluatePrologueEraQuestion(ai.s, ai.hist, cargoGoal);
  assert.equal(eqAi.route, "unmanned_port");
  assert.equal(eqAi.altCargo, 78);
  const aiHtml = renderPrologueEraQuestionCard(ai.s, ai.hist, cargoGoal);
  assert.match(aiHtml, /第一道时代追问 · 无人码头/);
  assert.match(aiHtml, /多运 25 箱/);
  assert.doesNotMatch(aiHtml, /<img\b|<button\b|<aside\b|执政/i);

  const fail = runPrologue("fail");
  assert.equal(fail.s.total, 60);
  const eqFail = evaluatePrologueEraQuestion(fail.s, fail.hist, cargoGoal);
  assert.equal(eqFail.route, "failed");
  const failHtml = renderPrologueEraQuestionCard(fail.s, fail.hist, cargoGoal);
  assert.match(failHtml, /第一道时代追问 · 失衡困局/);

  // Replay era note emits <p class="replay-era-note"> with zero <blockquote>/<button>
  const altRoute = parallel([...ai.hist]).route;
  const note = renderReplayEraComparison(ai.hist, altRoute, 5);
  assert.match(note, /<p class="replay-era-note">/);
  assert.match(note, /本局多运 \+25 箱/);
  assert.doesNotMatch(note, /<blockquote\b|<button\b|执政/i);
});

test("x1.38 终局社会演化答卷卡与公投四路平行回溯对比准确且守恒约束", () => {
  const c = newCity(0, 42);
  c.day = 21;
  c.final = 3; // 分区共存
  c.cash = 320;
  c.grid[3] = 3;
  c.grid[15] = 3;
  c.laws[1] = true; // 全民分红
  c.laws[3] = true; // 居民持股
  c.laws[8] = true; // 迁移与退出
  c.decisions = [2, 2, 0, 1, -1];
  c.log = Array.from({ length: 20 }, (_, i) => ({
    day: i + 1,
    cargo: 17,
    income: 86,
    output: 190,
    stores: 4,
    rights: 74,
    mood: 72,
    science: 5,
    votes: [48, 48, 48, 48, 48, 48],
    // Weeks 1..10 favor 超级企业 (idx 0); Weeks 11..20 strongly favor 共享繁荣 (idx 1)
    route: i < 10 ? [35, 10, 5, 5, 5, 5] : [10, 65, 5, 5, 5, 5],
    story: "海湾渡轮照常开行。",
    decision: "",
    action: "未建设",
  }));

  const rep = evaluateFinaleGovernanceReport(c, "costly_freedom");
  assert.equal(rep.earlyLeaderName, "超级企业");
  assert.equal(rep.compass.primaryName, "共享繁荣");
  assert.equal(rep.shiftedFromEarly, true);
  assert.match(rep.trajectoryHeadline, /前期「超级企业」→ 终局定格「共享繁荣」/);
  assert.deepEqual(rep.stanceCounts, {
    structural: 2,
    welfare: 1,
    efficiency: 1,
    pending: 1,
  });
  assert.equal(rep.totalLawsEnacted, 3);
  assert.equal(rep.splitReady, true);
  assert.equal(rep.liveGrids, 2);

  // Referendum branches match morning({ ...c, final: opt }) exact math
  for (let opt = 0; opt < 4; opt++) {
    const b = rep.branches[opt];
    const m = morning({ ...c, final: opt });
    assert.equal(b.stays, m.stays);
    assert.equal(b.service, m.service);
    assert.equal(b.stores, m.stores);
    assert.equal(b.chosen, opt === 3);
    assert.equal(b.unlocked, true);
  }

  // Distinct counterfactual text across all 6 epilogue IDs + null
  const epIds = [
    "costly_freedom",
    "brave_new_zoo",
    "glass_panopticon",
    "cyber_kowloon",
    "lotus_in_glass",
    "digital_vassal",
    null,
  ];
  const texts = new Set(
    epIds.map((id) => evaluateFinaleGovernanceReport(c, id).epilogueCounterfactual),
  );
  assert.equal(texts.size, epIds.length);

  // Strict DOM, image, button, legacy-save & non-spoiler invariants
  const finaleHtml = renderFinaleGovernanceAnswerCard(c);
  const retroHtml = renderEpilogueRetrospectiveCard(c, "brave_new_zoo");
  for (const h of [finaleHtml, retroHtml]) {
    assert.doesNotMatch(h, /<button\b|<img\b|<aside\b/i);
    assert.doesNotMatch(h, /class="pairs"/);
    assert.doesNotMatch(h, /执政/);
    assert.doesNotMatch(h, /街头尾声 · 《昂贵的自由》/);
    assert.doesNotMatch(h, /十一分钟|停在一楼|0\.2 kWh/);
  }
  assert.match(finaleHtml, /📜 社会演化终局答卷/);
  assert.match(finaleHtml, /✓ 本局决议/);
  assert.match(retroHtml, /🔄 公投后回溯对比/);
  assert.match(retroHtml, /✓ 当前决议/);

  // Minimal synthetic 1-entry save safety
  const minCity = newCity(0, 7);
  minCity.day = 21;
  minCity.final = 0;
  minCity.log = [
    {
      day: 20,
      cargo: 300,
      income: 70,
      output: 150,
      stores: 3,
      rights: 50,
      mood: 55,
      science: 2,
      votes: [60, 60, 60, 60, 60, 60],
      route: [10, 5, 5, 5, 5, 20],
      story: "",
      decision: "",
      action: "未建设",
    },
  ];
  const minRep = evaluateFinaleGovernanceReport(minCity, null);
  assert.equal(minRep.shiftedFromEarly, false);
  assert.equal(minRep.branches[3].unlocked, false);
  assert.match(renderFinaleGovernanceAnswerCard(minCity), /未解锁/);
});

test("x1.39 TapTap H5 视口元数据更新且源码与清单零个人身份信息残留", () => {
  const html = readFileSync("index.html", "utf8");
  assert.match(html, /user-scalable=no/);
  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /二十周标准局/);
  assert.match(html, /六周序章/);
  assert.doesNotMatch(html, /二十日标准局|六天序章/);

  const files = [
    "index.html",
    "package.json",
    "style.css",
    ...readdirSync(".").filter((f) => f.endsWith(".ts")).sort(),
  ];
  const forbidden = /(qinguo|qin-guo|qins-mac|jggagi)/i;
  const leaks = [];
  for (const fn of files) {
    const text = readFileSync(fn, "utf8");
    const m = text.match(forbidden);
    if (m) leaks.push(`${fn}: ${m[0]}`);
  }
  assert.deepEqual(leaks, [], `Found identity leaks:\n${leaks.join("\n")}`);
});

test("x1.40 UI 与玩法清晰度打磨：section 作用域、听证顺序、压缩罗盘、引导误报、气泡与动态尾声", () => {
  // 1. style.css scopes viewport <section> rules so <dialog> <section> never stretches to 100dvh
  const css = readFileSync("style.css", "utf8");
  assert.doesNotMatch(css, /^section\s*\{/m);
  assert.doesNotMatch(css, /\.replaying\s+section\s*\{/);
  assert.doesNotMatch(css, /main\.home:not\(\.photo\)\s+section\s*\{/);
  assert.doesNotMatch(
    css,
    /main:not\(\.photo\):not\(\.replaying\):not\(\.home\):not\(\.visiting\):not\(\.tracking\)\s+section\s*\{/,
  );
  assert.doesNotMatch(css, /main\.visiting:not\(\.photo\)\s+section/);
  assert.doesNotMatch(css, /main\.tracking:not\(\.photo\)\s+section/);
  assert.match(css, /^main > section\s*\{/m);
  assert.match(css, /\.replaying > section\s*\{/);

  // 2. computeStandardCoachStep distinguishes pending crisis vs budget vs power/compute deficit
  const cCoach = newCity(0, 42);
  cCoach.day = 4;
  assert.match(
    computeStandardCoachStep(cCoach, 0, -1, false, true, "请处理本周提案")?.title ?? "",
    /本周提案/,
  );
  assert.match(
    computeStandardCoachStep(cCoach, 0, -1, false, true, "预算超支，请调整法典或合同")?.title ?? "",
    /预算超支/,
  );
  assert.match(
    computeStandardCoachStep(cCoach, 0, -1, false, true, "电力不足，暂停设施或扩建电网")?.title ?? "",
    /供给不足/,
  );
  // 5-arg backward compatibility
  assert.match(
    computeStandardCoachStep(cCoach, 0, -1, false, true)?.title ?? "",
    /供给不足/,
  );

  // 3. hearing() places active citizen petitions before diagnosisHtml, and diagnosisHtml first when empty
  const diagStub = '<section class="social-diagnosis">DIAG</section>';
  const petCity = newCity(0, 42);
  petCity.grid[6] = 0;
  petCity.grid[10] = 2;
  petCity.levels[0] = 8;
  const settledPet = settle(petCity);
  const hearWithPet = hearing(settledPet, false, diagStub);
  assert.ok(hearWithPet.indexOf('data-cmd="respond0"') >= 0);
  assert.ok(hearWithPet.indexOf("social-diagnosis") > hearWithPet.indexOf('data-cmd="respond0"'));

  const calmCity = newCity(0, 42);
  const hearEmpty = hearing(calmCity, false, diagStub);
  assert.ok(hearEmpty.indexOf("social-diagnosis") >= 0);
  assert.ok(hearEmpty.indexOf("social-diagnosis") < hearEmpty.indexOf("目前没有待处理的请愿"));

  // 4. renderSocialCompassCard(c, true) omits .sc-desc while keeping archetype names
  const fullComp = renderSocialCompassCard(calmCity);
  const compactComp = renderSocialCompassCard(calmCity, true);
  assert.match(fullComp, /class="sc-desc"/);
  assert.match(compactComp, /class="social-compass compact"/);
  assert.doesNotMatch(compactComp, /class="sc-desc"/);
  assert.match(compactComp, /城市社会形态罗盘/);

  // 5. Post-build bubbles surface tech6 traffic, idle compute, foundry, and trade without mutating state
  const bTech6 = newCity(0, 42);
  bTech6.day = 3;
  bTech6.used = 6;
  bTech6.grid[6] = 0;
  bTech6.tech = [6];
  const snapTech6 = JSON.stringify(bTech6);
  const bubbleTech6 = computeAiBubble(bTech6, 0);
  assert.equal(bubbleTech6?.id, "ai-tech6-traffic");
  assert.equal(JSON.stringify(bTech6), snapTech6);

  const bIdle = newCity(0, 42);
  bIdle.day = 2;
  bIdle.used = 6;
  bIdle.grid[6] = 0;
  const bubbleIdle = computeAiBubble(bIdle, 0);
  assert.equal(bubbleIdle?.id, "ai-idle-compute");
  assert.equal(bubbleIdle?.action.type, "modal");

  const bFoundry = newCity(0, 42);
  bFoundry.day = 8;
  bFoundry.used = 7;
  bFoundry.grid[6] = 0;
  bFoundry.grid[7] = 6;
  bFoundry.levels[0] = 12;
  const bubbleFoundry = computeAiBubble(bFoundry, 0);
  assert.equal(bubbleFoundry?.id, "ai-foundry-discover");
  assert.equal(bubbleFoundry?.action.page, "foundry");

  const bTrade = newCity(0, 42);
  bTrade.day = 2;
  bTrade.used = 6;
  const bubbleTrade = computeAiBubble(bTrade, 0);
  assert.equal(bubbleTrade?.id, "ai-trade-discover");
  assert.equal(bubbleTrade?.action.page, "trade");

  // 6. Dynamic costly_freedom counterfactual adapts to active redistribution + final choice
  const cfBase = newCity(0, 42);
  cfBase.day = 21;
  cfBase.final = 3;
  cfBase.grid[3] = 3;
  cfBase.grid[15] = 3;
  cfBase.laws[8] = true;
  cfBase.log = [{
    day: 20, cargo: 350, income: 90, output: 200, stores: 5, rights: 90,
    mood: 80, science: 4, votes: [40, 40, 40, 40, 40, 40], route: [10, 30, 5, 5, 5, 5],
    story: "", decision: "", action: "未建设",
  }];
  const cfPlain = evaluateFinaleGovernanceReport(cfBase, "costly_freedom").epilogueCounterfactual;
  assert.match(cfPlain, /若早先补足《全民分红》或《居民持股》/);

  const cfRed = { ...cfBase, laws: cfBase.laws.slice() };
  cfRed.laws[3] = true; // 居民持股
  const cfWithEq = evaluateFinaleGovernanceReport(cfRed, "costly_freedom").epilogueCounterfactual;
  assert.match(cfWithEq, /本局已启用《居民持股》/);
  assert.match(cfWithEq, /分区共存/);
  assert.doesNotMatch(cfWithEq, /执政|十一分钟|停在一楼|0\.2 kWh|<button|<img|<aside|class="pairs"/);
  assert.notEqual(cfPlain, cfWithEq);
});

import { ALL_VOICE_CLIPS, voiceSubtitleAt } from "./voices.ts";
import { computePinchZoom } from "./gestures.ts";
import {
  exportSaveBundle,
  importSaveBundle,
  renderSaveTransferModal,
  validateSaveSlot,
} from "./save-transfer.ts";
import { resolveHarborKeyCommand } from "./shortcuts.ts";

test("x1.42/x1.47/x1.58/v2.1 浮动语音字幕映射覆盖全部 58 段离线中文原声且正确按比例切句", () => {
  assert.equal(ALL_VOICE_CLIPS.length, 58);
  const w0 = voiceSubtitleAt(100, 0.1);
  const w1 = voiceSubtitleAt(100, 0.55);
  const w2 = voiceSubtitleAt(100, 0.9);
  assert.equal(w0?.speaker, "林岚");
  assert.match(w0?.text ?? "", /清晨五点半/);
  assert.match(w1?.text ?? "", /无人码头/);
  assert.match(w2?.text ?? "", /至少三家老店/);

  const act2Start = voiceSubtitleAt(106, 0.05);
  const act2End = voiceSubtitleAt(106, 0.95);
  assert.equal(act2Start?.speaker, "林岚");
  assert.notEqual(act2Start?.text, act2End?.text);

  const voteSingle = voiceSubtitleAt(105, 0.5);
  assert.match(voteSingle?.speaker ?? "", /早班渡轮常客/);
  assert.match(voteSingle?.text ?? "", /渡轮还开吗/);

  const cOffer0 = voiceSubtitleAt(108, 0.1);
  const cOffer1 = voiceSubtitleAt(108, 0.9);
  assert.equal(cOffer0?.speaker, "《摇篮》AI");
  assert.notEqual(cOffer0?.text, cOffer1?.text);
  const cWarn0 = voiceSubtitleAt(109, 0.1);
  const cWarn1 = voiceSubtitleAt(109, 0.9);
  assert.equal(cWarn0?.speaker, "《摇篮》AI");
  assert.notEqual(cWarn0?.text, cWarn1?.text);

  assert.equal(voiceSubtitleAt(999, 0.5), null);
});

test("x1.42 双指捏合缩放计算严格钳制在 [1, 4.8] 并防零除异常", () => {
  assert.equal(computePinchZoom(1, 100, 200), 2);
  assert.equal(computePinchZoom(2, 200, 100), 1);
  assert.equal(computePinchZoom(2, 100, 500), 4.8);
  assert.equal(computePinchZoom(1.5, 200, 20), 1);
  assert.equal(computePinchZoom(1.5, 0, 0), 1.5);
});

test("x1.42 离线存档备份支持 PS1: 与 JSON 无损往返并拒绝损坏载荷", () => {
  const srcStore = makeMemoryStorage();
  const proSave = {
    s: start(),
    history: [],
    mute: false,
    target: 82,
  };
  proSave.s.day = 2;
  proSave.s.cash = 260;
  proSave.s.total = 13;
  const stdCity = newCity(0, 77);
  stdCity.day = 3;
  stdCity.cash = 215;
  stdCity.grid[6] = 0;
  stdCity.used = 6;
  srcStore.setItem("portsim-v1", JSON.stringify(proSave));
  srcStore.setItem(
    "portsim-city-1-0",
    JSON.stringify({ c: stdCity, area: 0, muted: false, undo: null }),
  );
  srcStore.setItem(
    "portsim-prologue-grad-v1",
    JSON.stringify({ won: true, route: "night_shift", cargo: 86, stores: 4, tech: 0, mood: 72 }),
  );
  srcStore.setItem(
    "portsim-legacy-v1",
    JSON.stringify({ version: 1, seed: 42, path: "共享繁荣", final: 3, cargo: 350, stores: 4, treatyCity: 0, publicBlueprints: 1, trainedCount: 5 }),
  );
  srcStore.setItem("portsim-last-mode", "0");
  srcStore.setItem("unrelated-key", "must-not-export");

  const exported = exportSaveBundle(0, srcStore);
  assert.ok(exported.code.startsWith("PS1:"));
  assert.equal(exported.slotCount, 5);
  assert.doesNotMatch(exported.json, /unrelated-key/);

  // Round-trip via PS1: compact code
  const dst1 = makeMemoryStorage();
  const res1 = importSaveBundle(exported.code, dst1);
  assert.equal(res1.ok, true);
  assert.equal(dst1.getItem("portsim-last-mode"), "0");
  assert.equal(JSON.parse(dst1.getItem("portsim-city-1-0")).c.cash, 215);
  assert.equal(JSON.parse(dst1.getItem("portsim-v1")).s.total, 13);

  // Round-trip via raw JSON
  const dst2 = makeMemoryStorage();
  const res2 = importSaveBundle(exported.json, dst2);
  assert.equal(res2.ok, true);
  assert.equal(dst2.getItem("portsim-legacy-v1"), srcStore.getItem("portsim-legacy-v1"));

  // Corrupt / invalid payloads must NEVER mutate existing storage
  const guarded = makeMemoryStorage({ "portsim-v1": JSON.stringify(proSave) });
  const before = guarded.getItem("portsim-v1");
  assert.equal(importSaveBundle("", guarded).ok, false);
  assert.equal(importSaveBundle("PS1:!!!invalid!!!", guarded).ok, false);
  assert.equal(importSaveBundle(JSON.stringify({ app: "other", schema: 1, slots: {} }), guarded).ok, false);
  assert.equal(
    importSaveBundle(
      JSON.stringify({
        app: "portsim",
        schema: 1,
        slots: { "portsim-city-1-0": { c: { ...stdCity, grid: [0, 1] } } },
      }),
      guarded,
    ).ok,
    false,
  );
  assert.equal(validateSaveSlot("portsim-city-1-0", { c: { ...stdCity, mode: 1 } }), false);
  assert.equal(validateSaveSlot("portsim-last-mode", "9"), false);
  assert.equal(guarded.getItem("portsim-v1"), before);

  const modalHtml = renderSaveTransferModal("cmd", 0, srcStore);
  assert.match(modalHtml, /存档备份与跨端续玩/);
  assert.match(modalHtml, /PS1:/);
  assert.doesNotMatch(modalHtml, /执政|<img/);
});

test("x1.42 桌面快捷键解析保护 Tab 焦点、按钮 Space、弹窗与输入框", () => {
  const base = {
    isHome: false,
    modalOpen: false,
    isReplaying: false,
    isTracking: false,
    isInputFocused: false,
    isInteractiveFocused: false,
    isGovernor: true,
  };
  assert.equal(resolveHarborKeyCommand({ ...base, key: "1" }), "slot0");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "4" }), "slot3");
  assert.equal(resolveHarborKeyCommand({ ...base, isGovernor: false, key: "2" }), "card1");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "r" }), "rotate");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "H" }), "homeCam");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "+" }), "zoomIn");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "=" }), "zoomIn");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "-" }), "zoomOut");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "v" }), "photo");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "l" }), "cycleLayer");
  assert.equal(resolveHarborKeyCommand({ ...base, isGovernor: false, key: "l" }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "z" }), "undo");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "z", metaKey: true }), "undo");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "r", metaKey: true }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "z", ctrlKey: true, shiftKey: true }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: " ", code: "Space" }), "next");
  assert.equal(resolveHarborKeyCommand({ ...base, key: " ", code: "Space", isInteractiveFocused: true }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "Tab" }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "Escape" }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "?" }), "worldGuide");
  assert.equal(resolveHarborKeyCommand({ ...base, key: "r", modalOpen: true }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "r", isHome: true }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "r", isInputFocused: true }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "r", isReplaying: true }), null);
  assert.equal(resolveHarborKeyCommand({ ...base, key: "r", isTracking: true }), null);
});

import {
  DISTRICT_THEMES,
  districtWaterKind,
  districtEmptyLot,
  districtBuiltPark,
  districtPowerPlant,
  districtShopsApron,
  districtHeadlandBeacon,
  districtViaduct,
  districtBackdrop,
} from "./architecture.ts";

test("x1.43 四城区主题、水体分类与建筑几何签名两两区分", () => {
  assert.equal(DISTRICT_THEMES.length, 4);
  for (let a = 0; a < 4; a++) {
    const th = DISTRICT_THEMES[a];
    assert.equal(th.containers.length, 4);
    assert.equal(th.waterTint.length, 3);
    assert.match(th.uiAccent, /^#[0-9a-f]{6}$/i);
  }
  assert.equal(DISTRICT_THEMES[3].turbines, true);
  assert.deepEqual(
    DISTRICT_THEMES.map((t) => t.turbines),
    [false, false, false, true],
  );
  // Water kinds only appear on matching themed water lots, never on market/tennis/bridge/hill lots
  assert.equal(districtWaterKind(0, 6), "well");
  assert.equal(districtWaterKind(0, 0), "none");
  assert.equal(districtWaterKind(0, 2), "none");
  assert.equal(districtWaterKind(1, 0), "canal");
  assert.equal(districtWaterKind(1, 4), "canal");
  assert.equal(districtWaterKind(1, 2), "quadPool");
  assert.equal(districtWaterKind(1, 5), "none");
  assert.equal(districtWaterKind(2, 7), "lagoon");
  assert.equal(districtWaterKind(2, 2), "oasis");
  assert.equal(districtWaterKind(2, 5), "oasis");
  assert.equal(districtWaterKind(2, 0), "none");
  assert.equal(districtWaterKind(3, 6), "mirror");
  assert.equal(districtWaterKind(3, 11), "none");
  assert.equal(districtWaterKind(-1, 6), "none");

  const capture = (fn) => {
    const calls = [];
    let seed = 17;
    const mock = {
      rand() {
        seed = (seed * 16807) % 2147483647;
        return seed / 2147483647;
      },
      part(...args) {
        calls.push(args.map((v) => (typeof v === "number" ? Number(v.toFixed(3)) : v)));
      },
    };
    fn(mock);
    return JSON.stringify(calls);
  };
  const distinctFour = (name, fn) => {
    const sigs = [0, 1, 2, 3].map((a) => capture((m) => fn(m, a)));
    assert.equal(new Set(sigs).size, 4, `${name} must produce 4 distinct geometries`);
  };
  distinctFour("districtEmptyLot(all 8 buildable)", (m, a) => {
    for (const lot of [0, 2, 4, 5, 6, 7, 9, 11]) districtEmptyLot(m, a, lot);
  });
  distinctFour("districtBuiltPark", (m, a) => districtBuiltPark(m, a));
  distinctFour("districtShopsApron", (m, a) => districtShopsApron(m, a));
  distinctFour("districtViaduct", (m, a) => districtViaduct(m, a));
  // Power plants for areas 0..2 are pairwise distinct (area 3 uses Landmark_Power)
  const powSigs = [0, 1, 2].map((a) => capture((m) => districtPowerPlant(m, a, false)));
  assert.equal(new Set(powSigs).size, 3);
  // Headland beacons for areas 1..3 are pairwise distinct (area 0 uses Landmark_Lighthouse)
  const beaconSigs = [1, 2, 3].map((a) => capture((m) => districtHeadlandBeacon(m, a)));
  assert.equal(new Set(beaconSigs).size, 3);
});

import {
  WARD_X,
  WARD_POSES,
  wardToWorld,
  worldToWard,
  nearestWard,
  elevationCity,
  BAY_CAPE,
} from "./relief.ts";

test("x1.45 临湾市二维环湾海岬大地图、非共线四城区与异构街区肌理", () => {
  assert.equal(WARD_POSES.length, 4);
  assert.deepEqual([...WARD_X], WARD_POSES.map((p) => p.x));
  // Distinct orientations & non-collinear 2D bay triangle areas >= 250, pairwise dist >= 30
  assert.equal(new Set(WARD_POSES.map((p) => p.yaw)).size, 4);
  for (let i = 0; i < 4; i++) {
    const [wx, wz] = wardToWorld(i, 3.5, -2.2);
    const [lx, lz] = worldToWard(i, wx, wz);
    assert.ok(Math.hypot(lx - 3.5, lz + 2.2) < 1e-6);
    assert.equal(nearestWard(WARD_POSES[i].x, WARD_POSES[i].z), i);
    for (let j = i + 1; j < 4; j++) {
      const dist = Math.hypot(
        WARD_POSES[i].x - WARD_POSES[j].x,
        WARD_POSES[i].z - WARD_POSES[j].z,
      );
      assert.ok(dist >= 30, `wards ${i}-${j} too close: ${dist}`);
    }
  }
  const triArea = (a, b, c) =>
    Math.abs((b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)) * 0.5;
  for (const [i, j, k] of [
    [0, 1, 2],
    [0, 1, 3],
    [0, 2, 3],
    [1, 2, 3],
  ]) {
    const area = triArea(WARD_POSES[i], WARD_POSES[j], WARD_POSES[k]);
    assert.ok(area > 250, `triangle (${i},${j},${k}) too collinear: area=${area}`);
  }

  // Central Harbor Bay & Harbor Mouth are open deep water; NE Cape is dry land
  assert.ok(elevationCity(-4, -1) < -0.8, "Central harbor bay must stay open water");
  assert.ok(elevationCity(14, 12) < -0.8, "Harbor mouth must stay open water");
  assert.ok(elevationCity(BAY_CAPE[0], BAY_CAPE[1]) > 0.4, "NE cape bridgehead must be dry land");

  // Rotated pads flat/dry & waterfront berths submerged across all 4 wards
  for (let a = 0; a < 4; a++) {
    for (let lx = -8; lx <= 8; lx += 1) {
      for (let lz = -6; lz <= 6; lz += 1) {
        const [wx, wz] = wardToWorld(a, lx, lz);
        assert.ok(elevationCity(wx, wz) <= 0.36, `pad ${a} overflow at local (${lx},${lz})`);
      }
      for (const lz of [7.28, 8.22]) {
        const [wx, wz] = wardToWorld(a, lx, lz);
        const isLH = a === 0 && Math.hypot(lx + 2.6, lz - 10.65) < 1.9;
        if (!isLH) assert.ok(elevationCity(wx, wz) < 0, `berth ${a} blocked at local (${lx},${lz})`);
      }
    }
  }
  // Signature natural landforms: Old Port bluff, Qinghe gorge, South golden spit, East 360° offshore island
  const [sbx, sbz] = wardToWorld(0, -12.55, 1.31);
  assert.ok(elevationCity(sbx, sbz) > 4.0, "Old Port signal bluff must exceed 4.0");
  const [qx, qz] = wardToWorld(1, riverX(0), 0);
  assert.ok(elevationCity(qx, qz) < 0, "Qinghe river mouth must be submerged");
  const [spx, spz] = wardToWorld(2, 10, 0);
  const [sdx, sdz] = wardToWorld(2, 14.8, 0);
  assert.ok(elevationCity(spx, spz) > 0 && elevationCity(sdx, sdz) < 0, "South spit slopes into sea");
  const [eNorthX, eNorthZ] = wardToWorld(3, 0, -14.0);
  const [eWestX, eWestZ] = wardToWorld(3, -11.5, -2.0);
  const [eBridgeX, eBridgeZ] = wardToWorld(3, 12, 2);
  const [eIsletX, eIsletZ] = wardToWorld(3, 17.8, 1.8);
  assert.ok(elevationCity(eNorthX, eNorthZ) < -0.5, "East island north sea channel");
  assert.ok(elevationCity(eWestX, eWestZ) < -0.5, "East island west sea strait");
  assert.ok(elevationCity(eBridgeX, eBridgeZ) < -0.5 && elevationCity(eIsletX, eIsletZ) > 0);

  // 4 heterogeneous districtBackdrop signatures (different part counts, topologies & viaducts)
  const captureV = (fn) => {
    const calls = [];
    let seed = 31;
    const mock = {
      rand: () => ((seed = (seed * 16807) % 2147483647) / 2147483647),
      part: (...args) => calls.push(["p", ...args]),
      tower: (...args) => calls.push(["tower", ...args]),
      tree: (...args) => calls.push(["tree", ...args]),
    };
    fn(mock);
    return JSON.stringify(calls);
  };
  const backdrops = [0, 1, 2, 3].map((a) => captureV((m) => districtBackdrop(m, a)));
  assert.equal(new Set(backdrops).size, 4);
  const v24 = [0, 1, 2, 3].map((a) => captureV((m) => districtViaduct(m, a, 12)));
  assert.equal(new Set(v24).size, 4);
  assert.notEqual(v24[0], captureV((m) => districtViaduct(m, 0)));

  // M hotkey only triggers birdseye in governor mode outside modals
  const baseKey = {
    isHome: false,
    modalOpen: false,
    isReplaying: false,
    isTracking: false,
    isInputFocused: false,
    isInteractiveFocused: false,
    isGovernor: true,
  };
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "m" }), "birdseye");
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "M" }), "birdseye");
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "m", isGovernor: false }), null);
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "m", modalOpen: true }), null);

  // surface() exposes read-only fullGrid / fullPaused / fullGrowth for all 4 wards
  const c = newCity(0, 42);
  c.grid[18] = 4;
  c.off[18] = true;
  const surf = surface(c, 0);
  assert.equal(surf.city.fullGrid.length, 48);
  assert.equal(surf.city.fullPaused.length, 48);
  assert.equal(surf.city.fullGrowth.length, 4);
  assert.equal(surf.city.fullGrid[18], 4);
  assert.equal(surf.city.fullPaused[18], true);
});

import {
  COMBO_SPECS,
  acceptCharter,
  acceptCradlePact,
  availableCharters,
  canTriggerEdict,
  changeAiWithRatchet,
  charterWard,
  claimCombo,
  detectLiveCombos,
  evaluateApexDelta,
  forceUnplugCradle,
  isApexUntouched,
  triggerEdict,
  wardSpecialtyProgress,
} from "./apex.ts";
import {
  MEDAL_SPECS,
  applyOrigin,
  evaluateCampaignRuleDelta,
  evaluateRunMedals,
  getActiveHazardCalendar,
  isTideUntouched,
  loadUnlockedMedals,
  mandateGoals,
  recordUnlockedMedals,
} from "./tide.ts";

test("x1.46 默认均衡态 apex/tide 对经济与公投保持精确零增量", () => {
  const c0 = newCity(0, 42);
  assert.equal(isApexUntouched(c0.apex), true);
  assert.equal(isTideUntouched(c0.tide), true);
  const legacy = { ...structuredClone(c0), apex: undefined, tide: undefined };
  assert.deepEqual(economy(c0), economy(legacy));
  assert.deepEqual(tally(c0), tally(legacy));
  assert.equal(
    evaluateApexDelta(c0, { storm: false, flood: false }).cargo,
    0,
  );
  assert.equal(mandateGoals(c0).cargo, 320);
  assert.equal(mandateGoals(c0).stores, 3);
});

test("x1.46 六大空间连携阵型识别、授牌发奖与停机失效", () => {
  assert.equal(COMBO_SPECS.length, 6);
  // compute_triad + smart_shipyard
  const c = newCity(0, 42);
  c.grid[6] = 0;
  c.grid[7] = 0;
  c.grid[11] = 0;
  c.grid[2] = 6;
  const triad = detectLiveCombos(c).find((x) => x.spec.id === "compute_triad");
  assert.equal(triad?.ready, true);
  const cash0 = c.cash;
  const sci0 = economy(c).science;
  const claimed = claimCombo(c, "compute_triad");
  assert.equal(claimed.claimed, true);
  assert.equal(claimed.city.cash, cash0 + 25);
  assert.equal(economy(claimed.city).science, sci0 + 3);
  // Pausing breaks triad bonus cleanly
  claimed.city.off[7] = true;
  assert.equal(
    detectLiveCombos(claimed.city).find((x) => x.spec.id === "compute_triad")
      ?.active,
    false,
  );

  // smart_shipyard: station adjacent to port (10) and workshop (6) -> station at 6, workshop at 7
  const ship = newCity(0, 42);
  ship.grid[6] = 0;
  ship.grid[7] = 6;
  assert.equal(
    detectLiveCombos(ship).find((x) => x.spec.id === "smart_shipyard")?.ready,
    true,
  );

  // lifeline_grid: hospital(5) adj station(0) + active island(3)
  const life = newCity(0, 42);
  life.grid[3] = 3;
  life.grid[5] = 5;
  life.grid[6] = 0;
  assert.equal(
    detectLiveCombos(life).find((x) => x.spec.id === "lifeline_grid")?.ready,
    true,
  );

  // commons_street: market(1) adj home(8) + coop(9)
  const com = newCity(0, 42);
  com.grid[4] = 1;
  com.grid[5] = 9;
  assert.equal(
    detectLiveCombos(com).find((x) => x.spec.id === "commons_street")?.ready,
    true,
  );

  // creative_campus: university(4) adj park(7) + creative(12)
  const camp = newCity(0, 42);
  camp.grid[4] = 4;
  camp.grid[5] = 7;
  camp.grid[0] = 12;
  assert.equal(
    detectLiveCombos(camp).find((x) => x.spec.id === "creative_campus")?.ready,
    true,
  );

  // green_headland: island(3) + park(7) + lab(10)
  const green = newCity(0, 42);
  green.grid[3] = 3;
  green.grid[0] = 7;
  green.grid[5] = 10;
  assert.equal(
    detectLiveCombos(green).find((x) => x.spec.id === "green_headland")?.ready,
    true,
  );
});

test("x1.46 四区专精授牌与东堤跨海大桥台风断流 vs 双网备份", () => {
  const c = newCity(0, 42);
  c.grid[36 + 0] = 0;
  c.grid[36 + 6] = 6;
  const prog = wardSpecialtyProgress(c);
  assert.equal(prog[3].ready, true);
  const res = charterWard(c, 3);
  assert.equal(res.ok, true);
  assert.equal(res.city.cash, c.cash + 15);
  assert.equal(evaluateApexDelta(res.city, { storm: false, flood: false }).watts, 4);
  assert.equal(evaluateApexDelta(res.city, { storm: false, flood: false }).cargo, 2);
  // Storm with no east+inner independent grid cuts bridge power to 0
  assert.equal(evaluateApexDelta(res.city, { storm: true, flood: false }).watts, 0);
  // Storm with east+inner independent grid preserves +2 backup power
  res.city.grid[3] = 3;
  res.city.grid[36 + 3] = 3;
  assert.equal(evaluateApexDelta(res.city, { storm: true, flood: false }).watts, 2);
  assert.equal(surface(res.city, 3).city.arteries.bridge, "active");
});

test("x1.46 远洋船期订单接单、达标发奖（含破产接盘加成）与违约扣款", () => {
  let c = newCity(0, 42);
  c.grid[6] = 0;
  c.grid[10] = 2;
  c.levels[0] = 8; // cargo >= 18
  const list = availableCharters(c);
  assert.ok(list.some((x) => x.id === "coastal_fast"));
  const acc = acceptCharter(c, "coastal_fast");
  assert.equal(acc.ok, true);
  let next = settle(acc.city);
  assert.equal(next.apex.activeCharter.progress, 1);
  const cashBeforeWin = next.cash;
  const bud = economy(next).budget;
  next = settle(next);
  assert.equal(next.apex.activeCharter, null);
  assert.deepEqual(next.apex.completedCharters, ["coastal_fast"]);
  assert.equal(next.cash, cashBeforeWin + bud + 55);

  // Austerity origin gets +35% bonus
  let au = applyOrigin(newCity(0, 42), "austerity");
  au.grid[6] = 0;
  au.grid[10] = 2;
  au.levels[0] = 8;
  au = acceptCharter(au, "coastal_fast").city;
  au = settle(au);
  const auBud = economy(au).budget;
  const auCash0 = au.cash;
  au = settle(au);
  assert.equal(au.cash, auCash0 + auBud + Math.round(55 * 1.35));

  // Breach penalty when deadline passes without reaching goal
  let br = acceptCharter(newCity(0, 42), "coastal_fast").city;
  br = settle(br);
  br = settle(br);
  br.tech.push(0); // day 3 tech selection required before settle
  const brBud = economy(br).budget;
  const brCash0 = br.cash;
  br = settle(br);
  assert.deepEqual(br.apex.breachedCharters, ["coastal_fast"]);
  assert.equal(br.cash, brCash0 + brBud - 15);
});

test("x1.46 四项市长急令、液冷超频散热回落与连夜扩建同周二建", () => {
  let c = newCity(0, 42);
  // Double build edict requires first build done
  assert.equal(canTriggerEdict(c, 2).ok, false);
  c = construct(c, 6, 0);
  assert.equal(canTriggerEdict(c, 2).ok, true);
  const ed = triggerEdict(c, 2);
  assert.equal(ed.ok, true);
  assert.equal(ed.city.used, -1);
  assert.equal(ed.city.apex.extraBuildUsed, true);
  const second = construct(ed.city, 7, 0);
  assert.ok(second, "Should permit building a second facility in the same week");
  assert.equal(second.grid[6], 0);
  assert.equal(second.grid[7], 0);
  assert.equal(canTriggerEdict(second, 2).ok, false);

  // Overclock triggers +8 capacity now and -2 recovery next week
  const oc = triggerEdict(newCity(0, 42), 0);
  assert.equal(oc.ok, true);
  assert.equal(evaluateApexDelta(oc.city, { storm: false, flood: false }).capacity, 8);
  const next = settle(oc.city);
  assert.equal(next.apex.overclockRecover, true);
  assert.equal(evaluateApexDelta(next, { storm: false, flood: false }).capacity, -2);
  assert.equal(canTriggerEdict(next, 0).ok, false); // cooldown
});

test("x1.46 《摇篮》糖衣炮弹锁、棘轮耦合、审计合法拔插头与冷拔阵痛", () => {
  const c = acceptCradlePact(newCity(0, 42), "cargo").city;
  assert.equal(c.cash, 360);
  assert.equal(c.ai, 3);
  assert.equal(c.apex.cradle.minAi, 3);
  assert.equal(c.apex.cradle.pactWeeksLeft, 3);

  // Ordinary downgrade blocked by pact lock
  const blocked = changeAiWithRatchet(c, 1);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.city.ai, 3);

  // Cold unplug (no audit/drill): costs 30 and causes 1-week withdrawal
  const cold = forceUnplugCradle(c);
  assert.equal(cold.ok, true);
  assert.equal(cold.city.cash, 330);
  assert.equal(cold.city.apex.cradle.withdrawalWeeks, 1);
  assert.equal(evaluateApexDelta(cold.city, { storm: false, flood: false }).capacity, -3);

  // Audited unplug: costs 15, zero withdrawal, permanent +5 rights bonus
  const audited = acceptCradlePact(newCity(0, 42), "grid").city;
  audited.laws[7] = true;
  const clean = forceUnplugCradle(audited);
  assert.equal(clean.ok, true);
  assert.equal(clean.city.cash, 285);
  assert.equal(clean.city.apex.cradle.withdrawalWeeks, 0);
  assert.equal(clean.city.apex.cradle.cleanOverrideBonus, 5);
  assert.equal(evaluateApexDelta(clean.city, { storm: false, flood: false }).rights, 5);

  // High coupling ratchet triggers withdrawal on downgrade without audit
  const highC = newCity(0, 42);
  highC.ai = 4;
  highC.apex.cradle.coupling = 4;
  const down = changeAiWithRatchet(highC, 1);
  assert.equal(down.blocked, false);
  assert.equal(down.city.apex.cradle.withdrawalWeeks, 1);
});

test("x1.46 五大出身宪章、动态潮汐灾害日历与四城战役专属法则", () => {
  const union = applyOrigin(newCity(0, 42), "union");
  assert.equal(union.laws[4], true);
  assert.equal(union.grid[9], 9);
  assert.ok(economy(union).cargo >= 10);

  const acad = applyOrigin(newCity(0, 42), "academy");
  assert.equal(acad.cash, 235);
  assert.equal(acad.grid[12], 0);

  const syn = applyOrigin(newCity(0, 42), "syndicate");
  assert.equal(syn.cash, 385);
  assert.equal(syn.contracts[1], 1);
  assert.equal(mandateGoals(syn).cargo, 380);

  const au = applyOrigin(newCity(0, 42), "austerity");
  assert.equal(au.cash, 195);
  assert.equal(mandateGoals(au).cargo, 360);
  assert.equal(mandateGoals(au).stores, 4);

  // Dynamic hazard calendar produces 5 non-overlapping days and matches forecast()
  const dyn = applyOrigin(newCity(0, 99), "standard", true);
  const cal = getActiveHazardCalendar(dyn);
  assert.equal(cal.length, 5);
  for (let i = 1; i < cal.length; i++) {
    assert.ok(cal[i].day > cal[i - 1].day);
  }
  assert.equal(forecast(dyn, cal[0].day).event?.day, cal[0].day);

  // Campaign mode=3 has 4 distinct regional rule labels
  const labels = [0, 1, 2, 3].map((ch) => evaluateCampaignRuleDelta(newCity(3, 42, ch)).label);
  assert.equal(new Set(labels).size, 4);
  assert.ok(labels.every((l) => l.length > 4));
});

test("x1.46 九枚市长勋章墙解锁、持久化且不改变存档迁移槽位数与 T 快捷键", () => {
  assert.equal(MEDAL_SPECS.length, 9);
  const win = applyOrigin(newCity(0, 42), "austerity", true);
  win.final = 3;
  win.apex.claimedCombos = ["compute_triad", "smart_shipyard", "lifeline_grid"];
  win.apex.completedCharters = ["coastal_fast", "northern_coldchain", "coop_zerocarbon"];
  win.log = [
    {
      day: 20,
      cargo: 430,
      income: 95,
      output: 300,
      stores: 5,
      rights: 90,
      mood: 80,
      science: 15,
      votes: [40, 40, 40, 40, 40, 40],
      route: [10, 20, 10, 30, 10, 5],
      story: "",
      decision: "",
      action: "未建设",
    },
  ];
  const unlocked = evaluateRunMedals(win, true);
  for (const m of [
    "night_lamp",
    "mega_port",
    "physical_brake",
    "combo_architect",
    "charter_admiral",
    "austerity_savior",
    "tide_navigator",
  ]) {
    assert.ok(unlocked.includes(m), `Expected medal ${m}`);
  }
  const mem = makeMemoryStorage();
  recordUnlockedMedals(win, true, mem);
  assert.ok(loadUnlockedMedals(mem).includes("mega_port"));

  // T hotkey triggers tacticalDock only in governor mode
  const baseKey = {
    isHome: false,
    modalOpen: false,
    isReplaying: false,
    isTracking: false,
    isInputFocused: false,
    isInteractiveFocused: false,
    isGovernor: true,
  };
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "t" }), "tacticalDock");
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "T" }), "tacticalDock");
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "t", isGovernor: false }), null);
  assert.equal(resolveHarborKeyCommand({ ...baseKey, key: "t", modalOpen: true }), null);
});

import fs from "node:fs";
import path from "node:path";
import {
  ACT4_VOICE_BASE_ID,
  ACT4_VOICE_CLIPS,
  CRADLE_VOICE_BASE_ID,
  CRADLE_VOICE_CLIPS,
  renderAct4VoiceButton,
  renderCradleVoiceButton,
} from "./voices.ts";
import { renderSandboxDock } from "./apex.ts";
import { parseTangHash, resolveTangFilmVariant } from "./tang-variants.ts";
import {
  decodeBaySnapshot,
  encodeBaySnapshot,
  parseBayHash,
  snapshotToReadOnlyCity,
} from "./bay-share.ts";

test("x1.47/x1.58/v2.1 58 段离线中文外挂语音包完整对齐且《摇篮》双语音接入战术直控舱", () => {
  assert.equal(CRADLE_VOICE_BASE_ID, 108);
  assert.equal(CRADLE_VOICE_CLIPS.length, 2);
  assert.equal(ACT4_VOICE_BASE_ID, 110);
  assert.equal(ACT4_VOICE_CLIPS.length, 3);
  assert.equal(ALL_VOICE_CLIPS.length, 58);
  for (let i = 0; i < 2; i++) {
    const clip = CRADLE_VOICE_CLIPS[i];
    assert.equal(clip.index, 108 + i);
    assert.equal(clip.model, "qwen3-tts-voicedesign");
    assert.equal(clip.audioUrl, `./voices/${clip.id}.mp3`);
    assert.ok(clip.dataUri.startsWith("data:audio/mpeg;base64,"));
  }
  assert.match(renderCradleVoiceButton(0, -1), /data-cmd="playCradle0".*▶ 听《摇篮》契约原声/);
  assert.match(renderCradleVoiceButton(0, 108), /dark.*⏹ 停止《摇篮》契约原声/);
  assert.match(renderCradleVoiceButton(1, -1), /data-cmd="playCradle1".*▶ 听《摇篮》断电警告/);
  assert.match(renderCradleVoiceButton(1, 109), /dark.*⏹ 停止《摇篮》断电警告/);

  const baseCity = newCity(0, 42);
  const rMock = {
    watts: 12,
    remaining: 8,
    capacity: 12,
    allocation: [0, 0, 0, 0, 0, 0],
    managed: [],
    cargo: 10,
    stores: 4,
  };
  const dockOffer = renderSandboxDock(baseCity, 0, 2, rMock, "", -1);
  assert.match(dockOffer, /data-cmd="playCradle0"/);
  const locked = acceptCradlePact(baseCity, "cargo").city;
  const dockLocked = renderSandboxDock(locked, 0, 2, rMock, "", 109);
  assert.match(dockLocked, /data-cmd="playCradle1"/);
  assert.match(dockLocked, /⏹ 停止《摇篮》断电警告/);

  const voicesDir = path.resolve("art/runtime/voices");
  const diskMp3s = fs.readdirSync(voicesDir).filter((f) => f.endsWith(".mp3")).sort();
  const expectedMp3s = ALL_VOICE_CLIPS.map((c) => `${c.id}.mp3`).sort();
  assert.deepEqual(diskMp3s, expectedMp3s);
  for (const clip of ALL_VOICE_CLIPS) {
    const stat = fs.statSync(path.join(voicesDir, `${clip.id}.mp3`));
    assert.ok(stat.size > 12000, `${clip.id}.mp3 too small: ${stat.size} B`);
  }
});

test("x1.49 harbor_craft.glb 25 件零贴图精模资产包完整且满足预算", () => {
  const glbPath = path.resolve("art/runtime/harbor_craft.glb");
  assert.ok(fs.existsSync(glbPath), "harbor_craft.glb missing");
  const buf = fs.readFileSync(glbPath);
  assert.ok(buf.byteLength > 100000, `harbor_craft.glb unexpectedly small: ${buf.byteLength}`);
  assert.ok(buf.byteLength <= 500000, `harbor_craft.glb exceeds 500 KB budget: ${buf.byteLength}`);
  assert.equal(buf.readUInt32LE(0), 0x46546c67); // glTF magic
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  assert.equal((gltf.images ?? []).length, 0, "harbor_craft.glb must carry zero raster images");
  assert.ok(
    (gltf.extensionsUsed ?? []).includes("EXT_meshopt_compression"),
    "harbor_craft.glb must be Meshopt-compressed",
  );
  const nodeNames = new Set((gltf.nodes ?? []).map((n) => n.name));
  const expectedRoots = [
    "Craft_University",
    "Craft_Hospital",
    "Craft_Workshop",
    "Craft_Factory",
    "Craft_Creative",
    "Craft_Institute",
    "Craft_Apartment",
    "Craft_Coop",
    "Craft_SupplyCoop",
    "Craft_Power_OldPort",
    "Craft_Power_Campus",
    "Craft_Power_South",
    "Craft_Beacon_Campus",
    "Craft_Beacon_South",
    "Craft_Beacon_East",
    "Craft_Home_OldPort",
    "Craft_Home_Campus",
    "Craft_Home_South",
    "Craft_Home_East",
    "Craft_CargoShip",
    "Craft_Ferry",
    "Craft_Sailboat",
    "Craft_Skiff",
    "Craft_TurbineTower",
    "Craft_TurbineRotor",
  ];
  for (const name of expectedRoots) {
    assert.ok(nodeNames.has(name), `Missing root node ${name} in harbor_craft.glb`);
  }
  assert.ok(nodeNames.has("ShipRadar"), "Missing ShipRadar pivot in Craft_CargoShip");
  assert.ok(nodeNames.has("Power_Upgrade_Tier"), "Missing Power_Upgrade_Tier node");
  assert.ok(nodeNames.has("Home_Growth_Tier"), "Missing Home_Growth_Tier node");
});

import {
  SUPPLY_CHAIN_SPECS,
  computeWardVitality,
  evaluateBayChainDelta,
  inspectSupplyChains,
  isBayUntouched,
  toggleSupplyChain,
} from "./bay-life.ts";
import { computeSceneAudioProfile } from "./audio.ts";
import {
  RETROFIT_SPECS,
  applyRetrofit,
  canRetrofitLot,
  evaluateEvolutionDelta,
  isEvoUntouched,
  redevelopLot,
  renderTileHudCard,
} from "./evolution.ts";
import {
  acceptSituationalOffer,
  computeCradleVisual,
  evaluateCradleOpsDelta,
  isCradleOpsUntouched,
  suggestSituationalOffer,
  vetoCradleDrift,
} from "./cradle-ai.ts";
import {
  CLASH_SPECS,
  civicTrustVotes,
  detectTriggeredClash,
  isCivicUntouched,
  renderCivicClashCards,
  resolveClash,
} from "./civic-clash.ts";
import {
  CAMPAIGN_CHAPTER_EVENTS,
  CAMPAIGN_CHAPTER_META,
  applySandboxPreset,
  isSandboxLabUntouched,
  recordCampaignChapterWin,
  renderCampaignVoyageStrip,
  renderSandboxWorkshopPanel,
} from "./campaign-voyage.ts";

test("x1.50 G1–G5 默认未激活态保持精确零经济与公投漂移", () => {
  const c0 = newCity(0, 42);
  assert.equal(isBayUntouched(c0.bay), true);
  assert.equal(isEvoUntouched(c0.evo), true);
  assert.equal(isCradleOpsUntouched(c0.cradleOps), true);
  assert.equal(isCivicUntouched(c0.civic), true);
  const legacy = {
    ...structuredClone(c0),
    bay: undefined,
    evo: undefined,
    cradleOps: undefined,
    civic: undefined,
    campaign: undefined,
    sandboxLab: undefined,
  };
  assert.deepEqual(economy(c0), economy(legacy));
  assert.deepEqual(tally(c0), tally(legacy));
  assert.deepEqual(computeWardVitality(c0, 4, [false, false, false, false], []), [4, 4, 4, 4]);
  assert.equal(isSandboxLabUntouched(newCity(4, 1).sandboxLab), true);
});

test("x1.50 G1 跨湾产业链启用、台风断流/双网备线、早船断链与分区烟火度", () => {
  assert.equal(SUPPLY_CHAIN_SPECS.length, 3);
  let c = newCity(0, 42);
  c.grid[12 + 4] = 4; // 学园湾 大学
  c.grid[36 + 6] = 6; // 东堤 工坊
  c.grid[24 + 9] = 9; // 南岸 合作社
  c.grid[6] = 6; // 旧港 工坊
  c.grid[12 + 0] = 0; // 学园湾 算力站

  c = toggleSupplyChain(c, "campus_fab").city;
  c = toggleSupplyChain(c, "ferry_fresh").city;
  c = toggleSupplyChain(c, "heavy_slipway").city;
  const calm = evaluateBayChainDelta(c, { storm: false, workerStrike: false });
  assert.equal(calm.science, 3);
  assert.equal(calm.cargo, 4);
  assert.equal(calm.spending, 12);
  assert.equal(calm.jobs, 4);

  // Storm without east+inner independent grid severs campus_fab and halves ferry_fresh
  const storm = evaluateBayChainDelta(c, { storm: true, workerStrike: true });
  assert.equal(storm.cargo, 0);
  assert.equal(storm.spending, 6);
  // Adding east + inner independent grid keeps campus_fab at backup half-output
  c.grid[3] = 3;
  c.grid[36 + 3] = 3;
  const backup = inspectSupplyChains(c, true, false).find((x) => x.spec.id === "campus_fab");
  assert.equal(backup?.state, "backup");

  // Cancelling early ferry severs ferry_fresh
  c.decisions[0] = 1;
  assert.equal(
    inspectSupplyChains(c, false, false).find((x) => x.spec.id === "ferry_fresh")?.state,
    "severed",
  );

  // Per-ward vitality diverges when South Shore has markets & Old Harbor has night-shift retired
  const vit = computeWardVitality(c, 4, [true, false, false, false], []);
  assert.ok(vit[2] > vit[0]);
});

test("x1.50 G1 自适应海港音景随镜头、店铺、无人港与台风切换", () => {
  const street = computeSceneAudioProfile({
    zoom: 2.8,
    zone: "shops",
    stores: 6,
    automatedDock: false,
    aiLevel: 0,
    strike: false,
    storm: false,
  });
  assert.ok(street.shopLevel > 0.7);
  assert.equal(street.servoLevel, 0);
  assert.equal(street.bellSuppressed, false);

  const autoPort = computeSceneAudioProfile({
    zoom: 2.5,
    zone: "port",
    stores: 2,
    automatedDock: true,
    aiLevel: 4,
    strike: false,
    storm: true,
  });
  assert.equal(autoPort.surfHz, 520);
  assert.equal(autoPort.shopLevel, 0);
  assert.ok(autoPort.servoLevel > 0.7);
  assert.equal(autoPort.bellSuppressed, true);
});

test("x1.50 G2 十项二阶建筑改造、每周限次、暂停失效与付费腾退拆改", () => {
  assert.equal(RETROFIT_SPECS.length, 10);
  let c = construct(newCity(0, 42), 6, 0); // 旧港 #7 算力站
  c.cash = 200;
  const r1 = applyRetrofit(c, 6, "station_liquid");
  assert.equal(r1.ok, true);
  assert.equal(r1.city.evo.retrofits[6], "station_liquid");
  assert.ok(r1.city.grid[6] <= 13, "c.grid must stay within save-transfer schema 0..13");
  assert.equal(validateSaveSlot("portsim-city-1-0", { c: r1.city }), true);
  assert.equal(evaluateEvolutionDelta(r1.city, { floodedLots: [], hot: false, chips: false }).capacity, 6);

  // One retrofit per week in standard mode
  r1.city.grid[7] = 8;
  assert.equal(canRetrofitLot(r1.city, 7, "home_arcade").ok, false);

  // Pausing removes active retrofit bonus
  const paused = structuredClone(r1.city);
  paused.off[6] = true;
  assert.equal(evaluateEvolutionDelta(paused, { floodedLots: [], hot: false, chips: false }).capacity, 0);

  // Floating tile HUD card renders cleanly
  const hud = renderTileHudCard(r1.city, 0, 6, { active: [], watts: 10, remaining: 8 });
  assert.match(hud, /id="tileHudCard"/);
  assert.match(hud, /液冷超算中心/);

  // Edge micro-station shields non-riverbank overheat loss
  let e = newCity(0, 42);
  e.grid[6] = 0;
  e.evo.retrofits[6] = "station_edge";
  const edHot = evaluateEvolutionDelta(e, { floodedLots: [], hot: true, chips: false });
  assert.equal(edHot.hotShieldedLots, 1);
  assert.equal(edHot.capacity, 6);

  // Paid redevelopment clears lot, removes retrofit, preserves c.lost irreversibility
  r1.city.lost[0] = true;
  const cashBefore = r1.city.cash;
  const red = redevelopLot(r1.city, 6);
  assert.equal(red.ok, true);
  assert.equal(red.city.grid[6], -1);
  assert.equal(red.city.evo.retrofits[6], undefined);
  assert.equal(red.city.cash, cashBefore - 30);
  assert.equal(red.city.lost[0], true);
});

test("x1.50 G3 《摇篮》主动提案、目标漂移与独立审计驳回 + 3D 无人机阶梯", () => {
  let c = newCity(0, 42);
  c.cash = 60;
  const sug = suggestSituationalOffer(c, { watts: 10, remaining: 4 });
  assert.equal(sug?.id, "fiscal_bailout");

  const acc = acceptSituationalOffer(c, "port_autopilot");
  assert.equal(acc.ok, true);
  assert.equal(acc.city.ai, 3);
  assert.equal(evaluateCradleOpsDelta(acc.city).cargo, 4);
  assert.ok(computeCradleVisual(acc.city).droneCount >= 2);

  // Settle at AI >= 4 without audit while engaged spawns Goal Drift
  let d = structuredClone(acc.city);
  d.ai = 4;
  d = settle(d);
  assert.ok(d.cradleOps.activeDrift, "Expected Goal Drift at AI L4 without audit after accepting offer");
  assert.equal(computeCradleVisual(d).driftAlert, true);

  // Without audit veto fails; with audit veto succeeds & grants +4 rights, -1 coupling
  assert.equal(vetoCradleDrift(d).ok, false);
  d.laws[7] = true;
  const coupBefore = d.apex.cradle.coupling;
  const vet = vetoCradleDrift(d);
  assert.equal(vet.ok, true);
  assert.equal(vet.city.cradleOps.activeDrift, null);
  assert.equal(vet.city.apex.cradle.coupling, Math.max(0, coupBefore - 1));
  assert.equal(evaluateCradleOpsDelta(vet.city).rights, 4);
});

test("x1.50 G4 六阶层市民议事会与双人对质听证（A/B/折中方案与选票联动）", () => {
  assert.equal(CLASH_SPECS.length, 4);
  let c = newCity(0, 42);
  c.day = 3;
  c.grid[5] = 5; // 医院 unlocks synth on night_compute_vs_clinic
  assert.equal(detectTriggeredClash(c), "night_compute_vs_clinic");
  c.civic.activeClash = "night_compute_vs_clinic";
  const card = renderCivicClashCards(c, false);
  assert.match(card, /双人利益对质/);
  assert.match(card, /小满/);
  assert.match(card, /林伯/);

  // Option A boosts youth trust & hurts elder trust
  const optA = resolveClash(c, 0);
  assert.equal(optA.ok, true);
  assert.equal(optA.city.civic.youthTrust, 70);
  assert.equal(optA.city.civic.elderTrust, 52);
  assert.ok(civicTrustVotes(optA.city).youth < 0);
  assert.ok(civicTrustVotes(optA.city).elder > 0);

  // Synthesis Option C spends 15 cash and improves both sides
  const optC = resolveClash(c, 2);
  assert.equal(optC.ok, true);
  assert.equal(optC.city.cash, c.cash - 15);
  assert.equal(optC.city.civic.youthTrust, 66);
  assert.equal(optC.city.civic.elderTrust, 66);
});

test("x1.50 G5 四城战役专属危机与跨章继承 + 沙盒造景工坊与手动天气", () => {
  assert.equal(CAMPAIGN_CHAPTER_META.length, 4);
  for (const ch of [1, 2, 3]) {
    assert.equal(CAMPAIGN_CHAPTER_EVENTS[ch].length, 5);
    const cc = newCity(3, 42, ch);
    cc.day = 2; // first campaign incident week
    assert.equal(issue(cc)?.lines[0], CAMPAIGN_CHAPTER_EVENTS[ch][0][0]);
  }
  const ch0 = newCity(3, 42, 0);
  ch0.log = [{ day: 1, cargo: 140, output: 1400, income: 80, stores: 4, rights: 75, mood: 70, science: 10, votes: [40,40,40,40,40,40], route: [10,10,10,10,10,10], story: "", decision: "", action: "未建设" }];
  const mem = makeMemoryStorage();
  const carry = recordCampaignChapterWin(ch0, mem);
  assert.deepEqual(carry.completedChapters, [0]);
  assert.equal(carry.activePerk, "flagship_freighter");
  const ch1 = newCity(3, 42, 1);
  ch1.campaign = carry;
  assert.equal(economy(ch1).cargo, economy(newCity(3, 42, 1)).cargo + 2);
  assert.match(renderCampaignVoyageStrip(ch1), /四城远航航线/);
  assert.match(renderCampaignVoyageStrip(ch1), /临湾旗舰货轮/);

  // Sandbox workshop: freeBuild allows multi-build same week, weatherOverride drives forecast
  let sb = newCity(4, 1);
  sb.sandboxLab.freeBuild = true;
  sb = construct(sb, 6, 0);
  sb = construct(sb, 7, 0);
  assert.equal(sb.grid[6], 0);
  assert.equal(sb.grid[7], 0);
  assert.equal(sb.used, -1);

  sb.sandboxLab.weatherOverride = "storm";
  assert.equal(forecast(sb).storm, true);
  assert.match(renderSandboxWorkshopPanel(sb, 0), /沙盒造景/);

  const preset = applySandboxPreset(sb, "garden_commons", 2);
  assert.equal(preset.grid[24 + 2], 7);
  assert.equal(preset.evo.retrofits[24 + 2], "park_wetland");
  const cleared = applySandboxPreset(preset, "clear_ward", 2);
  assert.equal(cleared.grid[24 + 2], -1);
});

import {
  EVIDENCE_SPECS,
  applyFieldRemedy,
  computeFieldSpots,
  evaluateFieldOpsDelta,
  inspectLongTermEvidences,
  isFieldOpsUntouched,
  renderActPacingStrip,
  renderFieldHudCard,
} from "./field-ops.ts";
import { hasMakerOrEdgeRetrofit } from "./foundry.ts";
import { hasMicrogridRetrofit, treatyExitFee } from "./treaties.ts";

test("x1.51 M-A fieldOps 默认零漂移且 GDD §12.3 六处现场证物可触发可处置", () => {
  assert.equal(EVIDENCE_SPECS.length, 6);
  const c0 = newCity(0, 42);
  assert.equal(isFieldOpsUntouched(c0.fieldOps), true);
  const legacy = { ...structuredClone(c0), fieldOps: undefined };
  assert.deepEqual(economy(c0), economy(legacy));
  assert.deepEqual(tally(c0), tally(legacy));
  assert.deepEqual(projectFamilies(c0, economy(c0)), projectFamilies(legacy, economy(legacy)));
  assert.match(renderActPacingStrip(c0), /一幕 1–6/);

  // Trigger multiple GDD §12.3 evidences in Act II+
  let c = structuredClone(c0);
  c.day = 9;
  c.cash = 200;
  c.ai = 4;
  c.lost[0] = true;
  c.contracts = [1, 1, 1];
  c.laws[9] = true;
  const evs = inspectLongTermEvidences(c);
  assert.equal(evs.filter((e) => e.triggered).length, 6, "All 6 §12.3 evidences should trigger under test conditions");

  const r1 = applyFieldRemedy(c, "harbor_screens");
  assert.equal(r1.ok, true);
  const d1 = evaluateFieldOpsDelta(r1.city);
  assert.equal(d1.budget, -3);
  assert.equal(d1.rights, 4);
  assert.equal(d1.voteBias, -2);

  const r2 = applyFieldRemedy(r1.city, "outage_order");
  assert.equal(r2.ok, true);
  assert.equal(r2.city.cash, 180);
  assert.equal(r2.city.civic.elderTrust, 64);

  const hudEv = renderFieldHudCard(r2.city, 0, "evidence:harbor_screens");
  assert.match(hudEv, /id="fieldHudCard"/);
  assert.match(hudEv, /已处置落实/);
});

test("x1.51 M-A 分幕现场锚点（Act I→III）与非模态 #fieldHudCard 渲染", () => {
  let w1 = newCity(0, 42);
  w1.day = 1;
  // W1 untouched has zero distracting field spots
  assert.equal(computeFieldSpots(w1, 0).length, 0);

  // Ready combo appears even in W1
  w1.grid[6] = 0;
  w1.grid[7] = 0;
  w1.grid[11] = 0;
  assert.ok(computeFieldSpots(w1, 0).some((sp) => sp.kind === "combo"));

  // Act II W9 exposes kiosk/slipway/relay and clash when active
  w1.day = 9;
  w1.civic.activeClash = "night_compute_vs_clinic";
  const spots = computeFieldSpots(w1, 0);
  assert.ok(spots.length <= 3, "Must cap field spots to 3 to avoid clutter");
  assert.ok(spots.some((sp) => sp.kind === "clash"));
  assert.match(renderFieldHudCard(w1, 0, "kiosk"), /配电室封条与电表/);
  assert.match(renderFieldHudCard(w1, 0, "slipway"), /学徒船架/);
  assert.match(renderFieldHudCard(w1, 0, "relay"), /三城协定快速闸口/);
  assert.match(renderFieldHudCard(w1, 0, "clash"), /双人对质/);
});

test("x1.51 M-A 跨系统深度咬合（二阶改造↔试船/退约，跨湾链↔家庭账本与行程）", () => {
  let c = newCity(0, 42);
  c.grid[6] = 0;
  c.grid[3] = 3;
  c.evo.retrofits[6] = "station_edge";
  c.evo.retrofits[3] = "grid_micro";
  c.foundry.route = "apprentice";
  c.contracts[0] = 1;

  assert.equal(hasMakerOrEdgeRetrofit(c), true);
  assert.equal(hasMicrogridRetrofit(c), true);
  assert.equal(treatyExitFee(c, 1), 15);
  c.laws[8] = true;
  assert.equal(treatyExitFee(c, 1), 0);

  // Maker/edge retrofit grants +2 science in apprentice route & +2 effective watts margin on hull trial
  const settled = settleFoundryDay(c, -2, false, false);
  assert.equal(settled.trials.at(-1)?.outcome, "hull_ready");

  // Bay supply chains flow into household wages & itinerary destinations
  c.grid[12 + 4] = 4;
  c.grid[36 + 6] = 6;
  c.grid[24 + 9] = 9;
  c.grid[7] = 6;
  c.lost[0] = true;
  c.laws[9] = true;
  const cPlain = structuredClone(c);
  const cChain = structuredClone(c);
  cChain.bay.activeChains = ["heavy_slipway", "ferry_fresh", "campus_fab"];
  const fPlain = projectFamilies(cPlain, economy(cPlain));
  const fChain = projectFamilies(cChain, economy(cChain));
  assert.equal(fChain[0].wage, fPlain[0].wage + 2);
  assert.equal(fChain[1].wage, fPlain[1].wage + 2);
  assert.equal(fChain[2].wage, fPlain[2].wage + 2);
  assert.match(fChain[1].note, /早班渡轮/);
  assert.match(itinerary(cChain, fChain[1], 1).destination, /鲜食接货/);
});

import {
  actFourIssue,
  buildXiaoManReturnWalk,
  computeActFourVisual,
  countSealChips,
  enterActFour,
  evaluateActFourDelta,
  evaluateActFourOutcome,
  renderActFourDockSection,
  renderActFourFinaleModal,
  renderXiaoManMemoryOverlay,
} from "./act-four.ts";

function makeWeek20City(finalChoice = 3) {
  let c = construct(newCity(0, 42), 6, 0);
  for (let day = 1; day <= 20; day++) {
    if (day === 2) {
      c = construct(c, 10, 2);
      c.levels[0] = 8;
      c.levels[4] = 4;
      c.laws[3] = true;
      c.laws[7] = true;
      c.laws[8] = true;
    }
    if (day === 3) c.contracts[1] = 2;
    if ([3, 7, 11, 15].includes(day)) c.tech.push(offers(c)[0]);
    if (day === 3) c = construct(c, 3, 3);
    if (day === 5) c = construct(c, 12 + 3, 3);
    if (day === 6) c = construct(c, 12 + 6, 0);
    if (day === 7) c = construct(c, 12 + 5, 5);
    if ([4, 8, 11, 14, 17].includes(day)) {
      if (day === 14) c.investigated = true;
      c = decide(c, day === 17 ? 0 : 2);
    }
    c = settle(c);
  }
  return ratify(c, finalChoice);
}

test("x1.52 M-B duration 不变量与第 20 周公投 tally 在第四幕期间完全不可变", () => {
  const w20 = makeWeek20City(3);
  assert.equal(duration(w20), 20);
  assert.deepEqual(evaluateActFourDelta(w20), {
    watts: 0, capacity: 0, cargo: 0, output: 0, wages: 0, spending: 0, care: 0, rights: 0, mood: 0, budget: 0,
  });
  const tBefore = tally(w20);

  let a4 = enterActFour(w20);
  assert.equal(duration(a4), 26);
  assert.equal(a4.day, 21);
  assert.equal(a4.act4.regime, 3);
  assert.equal(a4.act4.custodyWards.length, 2);

  // Settle week 21 -> week 20 tally must remain byte-for-byte identical
  a4 = settle(a4);
  assert.equal(a4.day, 22);
  assert.deepEqual(tally(a4), tBefore);
});

test("x1.52 M-B 四种第四幕体制（0/1/2/3）、专属杠杆及第 22/25 周危机", () => {
  // Regime 0: approved custody + 2% reserve focus
  let r0 = enterActFour(makeWeek20City(0));
  r0.act4.reserveFocus = "clinic";
  assert.equal(evaluateActFourDelta(r0).care, 12);
  r0.act4.reserveFocus = "ferry";
  assert.equal(evaluateActFourDelta(r0).rights, 6);

  // Regime 1: rejected + cloud withdrawal W21-23 + coop mobilize
  let r1 = enterActFour(makeWeek20City(1));
  assert.equal(evaluateActFourDelta(r1).capacity, -6);
  r1.act4.coopMobilize = true;
  assert.equal(evaluateActFourDelta(r1).capacity, 0);

  // Regime 2: deferred negotiation + seal chips
  let r2 = enterActFour(makeWeek20City(2));
  assert.ok(countSealChips(r2, 75) >= 3);
  r2 = settle(r2);
  assert.equal(r2.day, 22);
  assert.ok(actFourIssue(r2), "Week 22 crisis must fire in Act IV");
  r2 = decide(r2, 2);
  assert.equal(r2.act4.crisis22, 2);
  assert.equal(r2.decisions.length, 5, "Must preserve decisions length=5");

  // Regime 3: split coexistence dual-grid levers + complete W21-26
  let r3 = enterActFour(makeWeek20City(3));
  r3.act4.gridTransfer = -1;
  r3.act4.passSubsidy = true;
  assert.equal(evaluateActFourDelta(r3).watts, 6);
  assert.equal(evaluateActFourDelta(r3).spending, 10);
  assert.match(renderActFourDockSection(r3), /一湾双网/);
  for (let d = 21; d <= 26; d++) {
    if (d === 22 || d === 25) r3 = decide(r3, 2);
    r3 = settle(r3);
  }
  assert.equal(r3.day, 27);
  assert.equal(r3.act4.completed, true);
  assert.equal(evaluateActFourOutcome(r3).act4Cargo > 0, true);
  assert.match(renderActFourFinaleModal(r3), /多年后：陪小满/);
});

test("x1.52 M-B 第四幕第 24 周存档通过 save-transfer 严格校验", () => {
  let c = enterActFour(makeWeek20City(3));
  c.act4.passSubsidy = true;
  c = settle(c);
  c = decide(c, 2);
  c = settle(c);
  c = settle(c);
  assert.equal(c.day, 24);
  assert.equal(validateSaveSlot("portsim-city-1-0", { c }), true);
  assert.equal(computeActFourVisual(c)?.active, true);
});

test("x1.52 M-B 《多年后：小满归港》行程与四阶段记忆随进度动态更新", () => {
  let c = enterActFour(makeWeek20City(3));
  c.act4.passSubsidy = true;
  const w = buildXiaoManReturnWalk(c);
  assert.equal(w.isXiaoManReturn, true);
  assert.equal(w.area, 0);
  assert.match(w.subLabel, /清晨 06:15/);
  assert.match(renderXiaoManMemoryOverlay(c, 0.05), /① 临湾渡口/);
  assert.match(renderXiaoManMemoryOverlay(c, 0.18), /② 旧港船坞/);
  assert.match(renderXiaoManMemoryOverlay(c, 0.30), /③ 灯塔巷/);
  assert.match(renderXiaoManMemoryOverlay(c, 0.48), /④ 阿棠早点铺/);
});

// 1.8.0-x1.55 (v1.0.0-rc3) regressions
import {
  acceptCharter as acceptCharterX55,
  charterWard as charterWardX55,
  claimCombo as claimComboX55,
  reconcileApexAfterUndo as reconcileApexAfterUndoX55,
} from "./apex.ts";
import {
  pruneIneligibleSupplyChains as pruneChainsX55,
  toggleSupplyChain as toggleChainX55,
} from "./bay-life.ts";
import { isCradleLockBlockingL2 as isCradleLockBlockingL2X55 } from "./council.ts";
import { decideActFour as decideActFourX55 } from "./act-four.ts";
import {
  getStandardAct as getStandardActX55,
  renderActOverviewModal as renderActOverviewModalX55,
} from "./narrative.ts";
import { getActiveHazardCalendar as getActiveHazardCalendarX55 } from "./tide.ts";
import {
  exportSaveBundle as exportSaveBundleX55,
  importSaveBundle as importSaveBundleX55,
} from "./save-transfer.ts";
import { digestCityView as digestCityViewX55 } from "./state-digest.ts";
import { renderLotEvolutionSection as renderLotEvoX55 } from "./evolution.ts";
import { surface as surfaceX55 } from "./society.ts";

test("x1.55 transactional undo 回滚连携/专精/跨湾链/二阶改造，并清理 redevelopLot 的 used 标记", () => {
  // 1) build compute station at Old Port lot 9 (adjacent to port 10 and workshop 6 -> smart_shipyard)
  let base = newCity(0, 42);
  base.grid[6] = 6; // existing workshop
  base.grid[5] = 0; // existing compute station
  base.grid[7] = 0; // existing compute station
  base.grid[2] = 0; // compute station
  base.cash = 500;
  const prior = structuredClone(base);
  const startCash = prior.cash;

  let c = construct(base, 6, 0); // rebuild/construct on an empty lot
  // Actually build on lot 9 adjacent to port 10 and workshop 6
  const prior9 = structuredClone(newCity(0, 42));
  prior9.grid[6] = 6; // workshop on lot 6 (neighbors: 2, 5, 7, 10)
  prior9.cash = 500;
  let built = construct(structuredClone(prior9), 9, 0); // lot 9 neighbors: 5, 8, 10
  // Add compute triad on lot 6/2/5 so smart_shipyard/compute_triad triggers on the newly built lot
  let priorTriad = structuredClone(newCity(0, 42));
  priorTriad.grid[5] = 0; // neighbors: 1,4,6,9
  priorTriad.grid[7] = 0; // neighbors: 3,6,11
  priorTriad.cash = 600;
  let afterBuild = construct(structuredClone(priorTriad), 6, 0); // connects 5 & 7 -> compute_triad!
  assert.equal(afterBuild.used, 6);

  // UI renders data-cmd="undo" on newly built lot
  assert.match(renderTileHudCard(afterBuild, 0, 6, { active: [], watts: 10, remaining: 8 }), /data-cmd="undo"/);
  assert.match(renderLotEvoX55(afterBuild, 6), /data-cmd="undo"/);

  // Claim combo (+25 cash), apply retrofit (-cost), enable heavy_slipway supply chain if eligible
  const comboRes = claimComboX55(afterBuild, "compute_triad");
  assert.equal(comboRes.claimed, true);
  afterBuild = comboRes.city;
  assert.ok(afterBuild.apex.claimedCombos.includes("compute_triad"));

  const retRes = applyRetrofit(afterBuild, 6, "station_liquid");
  assert.equal(retRes.ok, true);
  afterBuild = retRes.city;
  assert.equal(afterBuild.evo.retrofits[6], "station_liquid");

  // Also test supply chain pruning (campus_fab needs >=2 research or compute+workshop; heavy_slipway needs port/workshop)
  let cChain = newCity(0, 42);
  cChain.grid[12 + 6] = 10; // workshop in ward 1? Wait: heavy_slipway uses Old Port lot 6 workshop
  cChain.grid[6] = 6;
  const chToggle = toggleChainX55(cChain, "heavy_slipway");
  if (chToggle.ok) {
    cChain = chToggle.city;
    assert.ok(cChain.bay.activeChains.includes("heavy_slipway"));
    cChain.grid[6] = -1;
    cChain = pruneChainsX55(cChain);
    assert.equal(cChain.bay.activeChains.includes("heavy_slipway"), false);
  }

  // Test charterWard rollback when undoing the 2nd qualifying building in a ward
  let priorCharter = structuredClone(newCity(0, 42));
  priorCharter.grid[0] = 0;
  priorCharter.cash = 600;
  const charterBuilt = construct(structuredClone(priorCharter), 4, 0);
  const cw = charterWardX55(charterBuilt, 0);
  assert.equal(cw.ok, true);
  const revertedWard = structuredClone(cw.city);
  revertedWard.grid[4] = -1;
  const rec = reconcileApexAfterUndoX55(revertedWard, priorCharter);
  assert.equal(Boolean(rec.apex?.charteredWards?.[0]), false);

  // Now simulate exact governor undo rollback on afterBuild
  const paidAmt = afterBuild.paid;
  afterBuild.cash += paidAmt;
  afterBuild.grid[6] = priorTriad.grid[6];
  afterBuild.off[6] = priorTriad.off[6];
  afterBuild.paid = 0;
  afterBuild.used = -1;
  // Refund retrofit
  const rCost = RETROFIT_SPECS.find((s) => s.id === "station_liquid").cost;
  const nextRet = { ...afterBuild.evo.retrofits };
  delete nextRet[6];
  afterBuild.evo = { ...afterBuild.evo, retrofits: nextRet, lastRetrofitDay: priorTriad.evo?.lastRetrofitDay ?? 0 };
  afterBuild.cash += rCost;
  afterBuild = reconcileApexAfterUndoX55(afterBuild, priorTriad);
  afterBuild = pruneChainsX55(afterBuild);
  assert.equal(afterBuild.cash, priorTriad.cash);
  assert.equal(afterBuild.apex.claimedCombos.includes("compute_triad"), false);
  assert.equal(afterBuild.evo.retrofits[6], undefined);
  assert.equal(afterBuild.evo.lastRetrofitDay, 0);

  // redevelopLot on c.used === loc clears used & paid
  const builtRed = construct(structuredClone(priorTriad), 6, 0);
  assert.equal(builtRed.used, 6);
  const rd = redevelopLot(builtRed, 6);
  assert.equal(rd.ok, true);
  assert.equal(rd.city.used, -1);
  assert.equal(rd.city.paid, 0);
  assert.equal(rd.city.grid[6], -1);
  assert.ok(startCash > 0);
});

test("x1.55 市民听证会严格遵守《摇篮》接管锁与耦合度回退", () => {
  let c = newCity(0, 42);
  c.ai = 3;
  c.log.push({
    day: 5,
    action: "结算",
    cargo: 12,
    stores: 4,
    income: 50,
    mood: 68,
    story: "test",
    voices: [
      { trust: 60, due: 0, strike: false, rest: 0, news: "" },
      { trust: 60, due: 0, strike: false, rest: 0, news: "" },
      { trust: 45, due: 7, strike: false, rest: 0, news: "待答复" },
      { trust: 60, due: 0, strike: false, rest: 0, news: "" },
    ],
  });
  c.apex = {
    claimedCombos: [],
    charteredWards: {},
    activeCharter: null,
    completedCharters: [],
    edictCooldowns: {},
    overclockDay: 0,
    cradle: { coupling: 3, minAi: 3, pactWeeksLeft: 3, acceptedPacts: ["auto_port"], lastPenaltyDay: 0 },
  };
  assert.equal(isCradleLockBlockingL2X55(c), true);
  const blocked = respond(c, 21);
  assert.equal(blocked.ai, 3, "Must NOT bypass Cradle lock via hearing respond(21)");

  // Unlock pact, keep high coupling >= 2 and no independent audit (law 7) -> ratchet withdrawal triggers
  const unlocked = structuredClone(c);
  unlocked.apex.cradle.pactWeeksLeft = 0;
  unlocked.apex.cradle.minAi = 0;
  unlocked.cash = 200;
  assert.equal(isCradleLockBlockingL2X55(unlocked), false);
  const res = respond(unlocked, 21);
  assert.equal(res.ai, 2);
  assert.equal(res.apex.cradle.withdrawalWeeks, 1, "High coupling rollback must trigger 1-week withdrawal penalty");
});

test("x1.55 第四幕完整生态：防重复扣款、第23周行人、四幕总览、第25周台风、请愿与船期订单", () => {
  let c = enterActFour(makeWeek20City(3));
  c.day = 22;
  c.act4.crisis22 = -1;
  c.cash = 200;
  const once = decideActFourX55(c, 0);
  assert.equal(once.act4.crisis22, 0);
  assert.throws(() => decideActFourX55(once, 0), /已处理本周提案/);

  // Week 23 live walkers
  let c23 = enterActFour(makeWeek20City(3));
  c23 = settle(c23);
  c23 = decide(c23, 2);
  c23 = settle(c23);
  assert.equal(c23.day, 23);
  const vis = surfaceX55(c23, 0, 0);
  assert.ok(Array.isArray(vis.city.walkers) && vis.city.walkers.length > 0, "Week 23 walkers must remain alive");

  // 4-act overview modal
  assert.equal(getStandardActX55(20, false).act, 3);
  assert.equal(getStandardActX55(23, true).act, 4);
  assert.equal(getStandardActX55(23, true).code, "ACT IV");
  const ov = renderActOverviewModalX55(c23);
  assert.match(ov, /第四幕/);
  assert.match(ov, /ACT IV|潮汐之后/);

  // Week 25 storm strictly gated on Act IV
  const calBase = getActiveHazardCalendarX55(makeWeek20City(3));
  assert.equal(calBase.some((e) => e.day === 25), false);
  const calAct4 = getActiveHazardCalendarX55(c23);
  const w25 = calAct4.find((e) => e.day === 25);
  assert.ok(w25 && w25.kind === "storm" && /双网边界台风/.test(w25.name));

  // Act IV Week 22 petitions remain active (maxDay = 26)
  let cPet = enterActFour(makeWeek20City(3));
  cPet.ai = 4;
  cPet.laws[7] = false;
  cPet = settle(cPet);
  const w22Voices = cPet.log.at(-1).voices;
  assert.ok(w22Voices.some((v) => v.due > 0), "Act IV Week 22 should allow new petitions");

  // post_tide_convoy charter available and settles in Act IV
  let cChar = enterActFour(makeWeek20City(3));
  cChar.cash = 200;
  const acc = acceptCharterX55(cChar, "post_tide_convoy");
  assert.equal(acc.ok, true);
  assert.equal(acc.city.apex.activeCharter.id, "post_tide_convoy");
  const cashPreSettle = acc.city.cash;
  const settled = settle(acc.city);
  assert.ok(settled.apex.completedCharters.length >= 1 || settled.apex.activeCharter !== null);
  assert.ok(settled.cash >= cashPreSettle - 20);
});

test("x1.55 save-transfer 支持勋章墙与四城战役舰队传承，并拒绝异常子对象", () => {
  const mem = () => {
    const m = new Map();
    return {
      getItem: (k) => m.get(k) ?? null,
      setItem: (k, v) => m.set(k, String(v)),
      removeItem: (k) => m.delete(k),
      clear: () => m.clear(),
    };
  };
  const src = mem();
  const c = enterActFour(makeWeek20City(3));
  src.setItem("portsim-city-1-0", JSON.stringify({ c }));
  src.setItem("portsim-medals-v1", JSON.stringify(["iron_spine", "night_lamp"]));
  src.setItem("portsim-campaign-fleet-v1", JSON.stringify({ completedChapters: [0, 1], totalCargo: 680, unlockedPerks: ["express_hull"], activePerk: "express_hull" }));
  const exp = exportSaveBundleX55(0, src);
  assert.equal(exp.slotCount, 3);
  assert.ok(exp.code.startsWith("PS1:"));

  const dst = mem();
  const imp = importSaveBundleX55(exp.code, dst);
  assert.equal(imp.ok, true);
  assert.deepEqual(JSON.parse(dst.getItem("portsim-medals-v1")), ["iron_spine", "night_lamp"]);
  assert.equal(JSON.parse(dst.getItem("portsim-campaign-fleet-v1")).totalCargo, 680);

  // Reject malformed act4 / evo / medals atomically
  const sentinel = JSON.stringify({ untouched: true });
  dst.setItem("portsim-last-mode", "0");
  dst.setItem("sentinel", sentinel);
  const badAct4 = structuredClone(c);
  badAct4.act4 = { active: "yes", regime: 99 };
  const badRes1 = importSaveBundleX55(
    JSON.stringify({ app: "portsim", schema: 1, exportedAt: new Date().toISOString(), activeMode: 0, slots: { "portsim-city-1-0": { c: badAct4 } } }),
    dst,
  );
  assert.equal(badRes1.ok, false);
  assert.equal(dst.getItem("sentinel"), sentinel);

  const badRes2 = importSaveBundleX55(
    JSON.stringify({ app: "portsim", schema: 1, exportedAt: new Date().toISOString(), activeMode: 0, slots: { "portsim-medals-v1": [123] } }),
    dst,
  );
  assert.equal(badRes2.ok, false);
});

test("x1.55 state-digest WeakMap 缓存命中并敏锐捕捉视觉字段变化", () => {
  const base = {
    rain: false,
    hot: false,
    closed: false,
    grid: [-1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1, -1],
    paused: [false, false, false, false, false, false, false, false, false, false, false, false],
    stores: 4,
    area: 0,
    active: false,
    growth: 0,
    demand: 0,
    layer: 0,
    links: [],
    marks: Array(12).fill(""),
    retrofits: {},
    fieldSpots: [],
    act4Visual: { active: false, regime: 0, custodyWards: [], gateUpgrade: false },
    walkers: [],
  };
  const d0 = digestCityViewX55(base);
  const d0Again = digestCityViewX55(base);
  assert.equal(d0, d0Again);

  const dGrid = digestCityViewX55({ ...base, grid: [0, ...base.grid.slice(1)] });
  assert.notEqual(d0, dGrid);
  const dRet = digestCityViewX55({ ...base, retrofits: { 6: "station_liquid" } });
  assert.notEqual(d0, dRet);
  const dSpot = digestCityViewX55({
    ...base,
    fieldSpots: [{ id: "slipway", label: "船坞", sub: "试船", tone: "amber", ward: 0, lx: 0, ly: 0, lz: 0, kind: "evidence" }],
  });
  assert.notEqual(d0, dSpot);
  const dAct4 = digestCityViewX55({
    ...base,
    act4Visual: { active: true, regime: 3, custodyWards: [1], gateUpgrade: true },
  });
  assert.notEqual(d0, dAct4);
  const dWalk = digestCityViewX55({
    ...base,
    walkers: [{ who: 0, day: 23, area: 0, mode: "commute", start: 6, end: 18, kit: "work", points: [[0, 0]] }],
  });
  assert.notEqual(d0, dWalk);
});

import {
  loadVoiceInlineFallback,
  registerInlineVoiceLoader,
} from "./voices.ts";

test("x1.56 Milestone G 语音内联兜底懒加载接口与静态 PWA/OG 图标完整有效", async () => {
  // 1) Direct return for existing clip
  const direct = await loadVoiceInlineFallback(WELCOME_VOICE_ID);
  assert.equal(direct, WELCOME_VOICE_CLIP.dataUri);

  // 2) Custom async loader delegation on synthetic voiceId, then reset
  let calledWith = -1;
  registerInlineVoiceLoader(async (vid) => {
    calledWith = vid;
    return `data:audio/mpeg;base64,MOCK_${vid}`;
  });
  try {
    const delegated = await loadVoiceInlineFallback(9999);
    assert.equal(calledWith, 9999);
    assert.equal(delegated, "data:audio/mpeg;base64,MOCK_9999");
  } finally {
    registerInlineVoiceLoader(null);
  }
  assert.equal(await loadVoiceInlineFallback(9999), "");

  // 3) Generated PNG icons & OG card exist with valid signature + exact IHDR dimensions
  const expected = [
    ["icon-512.png", 512, 512, 250 * 1024],
    ["icon-192.png", 192, 192, 60 * 1024],
    ["apple-touch-icon.png", 180, 180, 60 * 1024],
    ["og-cover.png", 1200, 630, 350 * 1024],
  ];
  const pngSig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  for (const [name, expW, expH, maxBytes] of expected) {
    const buf = fs.readFileSync(path.join(process.cwd(), "art", "runtime", "web", name));
    assert.ok(buf.subarray(0, 8).equals(pngSig), `${name} invalid PNG signature`);
    const width = buf.readUInt32BE(16);
    const height = buf.readUInt32BE(20);
    assert.equal(width, expW, `${name} width mismatch`);
    assert.equal(height, expH, `${name} height mismatch`);
    assert.ok(buf.length < maxBytes, `${name} too large: ${buf.length} >= ${maxBytes}`);
  }
});

test("x1.57 lot build & resource icons: SVG invariants and rule-accurate chips", async () => {
  const {
    getStandardBlockResourceChips,
    renderBlockIcon,
    renderNeighborTag,
    renderResIcon,
    renderResourceChip,
  } = await import("./lot-icons.ts");

  // 1) All 14 building icons emit accessible vector-only SVGs with zero <text> elements
  for (let id = 0; id <= 13; id++) {
    const svg = renderBlockIcon(id);
    assert.match(svg, /<svg[^>]*aria-hidden="true"/, `block ${id} missing aria-hidden svg`);
    assert.doesNotMatch(svg, /<text\b/i, `block ${id} must not emit <text>`);
    assert.match(svg, new RegExp(`b-ico-${id}\\b`));
  }

  // 2) All 12 resource mini icons emit accessible vector-only SVGs with zero <text> elements
  const resKinds = [
    "cash", "power", "compute", "cargo", "jobs", "income",
    "spending", "stores", "science", "care", "mood", "slope",
  ];
  for (const kind of resKinds) {
    const svg = renderResIcon(kind);
    assert.match(svg, /<svg[^>]*aria-hidden="true"/, `res ${kind} missing aria-hidden svg`);
    assert.doesNotMatch(svg, /<text\b/i, `res ${kind} must not emit <text>`);
    assert.match(svg, new RegExp(`r-ico-${kind}\\b`));
  }

  // 3) Neighbor chips include icons for known districts/facilities and clean empty pill
  assert.match(renderNeighborTag("早餐街"), /b-ico-1/);
  assert.match(renderNeighborTag("空地"), /is-empty/);

  // 4) Rule-accurate slope & riverbank/tech resource chips
  const base = newCity(0, 42);
  const hillsideStation = getStandardBlockResourceChips(base, 0, 0);
  assert.ok(hillsideStation.some((ch) => ch.icon === "slope" && ch.text === "含护坡 +20"));
  assert.ok(hillsideStation.some((ch) => ch.icon === "power" && ch.text === "耗 6 电"));
  assert.match(renderResourceChip(hillsideStation[0]), /res-chip tone-warn/);

  // Park exempt from slope fee
  const hillsidePark = getStandardBlockResourceChips(base, 0, 7);
  assert.equal(hillsidePark.some((ch) => ch.icon === "slope"), false);

  // Workshop conversion exempt from slope fee
  const workshopCity = { ...base, grid: base.grid.slice() };
  workshopCity.grid[0] = 6;
  const workshopFactory = getStandardBlockResourceChips(workshopCity, 0, 11);
  assert.equal(workshopFactory.some((ch) => ch.icon === "slope"), false);

  // Academy Bay riverbank (loc = 12) saves 2 power; 高效芯片 (tech 2) saves another 2
  const riverStation = getStandardBlockResourceChips(base, 12, 0);
  assert.ok(riverStation.some((ch) => ch.icon === "power" && ch.text === "耗 4 电"));
  const chipCity = { ...base, tech: [2] };
  const riverChipStation = getStandardBlockResourceChips(chipCity, 12, 0);
  assert.ok(riverChipStation.some((ch) => ch.icon === "power" && ch.text === "耗 2 电"));

  // Independent grid (k = 3) reflects 海上风电 (tech 8)
  const gridBase = getStandardBlockResourceChips(base, 3, 3);
  assert.ok(gridBase.some((ch) => ch.icon === "power" && ch.text === "供 14 电"));
  const windCity = { ...base, tech: [8] };
  const gridWind = getStandardBlockResourceChips(windCity, 3, 3);
  assert.ok(gridWind.some((ch) => ch.icon === "power" && ch.text === "供 22 电"));
});








import { supplyShortage } from "./game.ts";

test("PS-01 末周引导与周结一致，保留旧委托且可补救时给出可行操作", () => {
  for (const [total, lost, target, expected] of [
    [50, false, 82, "还差 22 箱"],
    [73, true, 82, "还差 1 家店"],
    [50, true, 82, "还差 22 箱、1 家店"],
    [72, false, 82, "可达成"],
    [62, false, 72, "可达成"],
  ]) {
    const s = { ...start(), day: 6, tech: 2, total, lost };
    const step = computePrologueCoachStep(s, -1, 0, target);
    assert.ok(step.title.includes(`${total + 10}/${target} 箱`));
    assert.ok((step.title + step.body).includes(expected));
    assert.equal(step.title.includes("可达成"), success(advance(s), target));
  }
  const market = { ...start(), day: 6, tech: 2, total: 93, lost: true };
  const buildStep = computePrologueCoachStep(market, -1, 0, 82);
  assert.match(buildStep.body, /建.*即可达标/);
  assert.ok(success(advance(build(market, Number(buildStep.targetId.slice(1)), buildStep.tile))));
  const paused = build(market, 1, 4);
  paused.off[1] = true;
  const step = computePrologueCoachStep(paused, -1, 0, 82);
  assert.match(step.title, /103\/82 箱 · 2\/3 店 · 未达标/);
  assert.match(step.body, /恢复街区集市/);
  assert.equal(step.targetId, "manage");
});

test("PS-02 调度建议只列实际可切换设施，按电力和算力缺口给出方案", () => {
  const s = { ...start(), day: 4, tech: 0, sites: [6, -1, -1, 3] };
  s.off[0] = true;
  assert.equal(read(s).watts, 20);
  assert.equal(read(s).cpu, -4);
  const step = computePrologueCoachStep(s, -1, 0, 82);
  assert.match(step.title, /缺算力 4/);
  assert.match(step.body, /恢复边缘算力站/);
  assert.doesNotMatch(step.title + step.body, /热浪|缺电|集市/);
  assert.equal(s.off[0], true);
  s.off[0] = false;
  assert.equal(computePrologueCoachStep(s, -1, 0, 82).targetId, "next");
  s.sites[3] = -1;
  const heat = computePrologueCoachStep(s, -1, 0, 82);
  assert.match(heat.title, /热浪 · 缺电 4/);
  assert.match(heat.body, /暂停边缘算力站、暂停智能排泊/);
  s.off[0] = s.off[3] = true;
  assert.doesNotThrow(() => advance(s));
  // With the current supply minimum the two deficits cannot coincide in play.
  assert.equal(supplyShortage({ watts: -4, cpu: -8 }), "缺电 4、缺算力 8");
  const noStation = { ...start(), day: 3, tech: 1 };
  assert.match(computePrologueCoachStep(noStation, -1, 0, 82).body, /暂停社区团购/);
});

test("PS-04 科研高低不改变突破周次，引导与科技和建设分析均说明实际用途", () => {
  for (const research of [0, 12]) {
    const c = construct(newCity(), 6, 0);
    c.levels[1] = research;
    assert.equal(economy(c).science, research);
    for (const day of [3, 7, 11, 15]) {
      c.day = day - 1;
      assert.equal(breakthrough(c), false);
      c.day = day;
      assert.equal(breakthrough(c), true);
      if (day === 3) {
        const step = computeStandardCoachStep(c, 0, -1, true, true);
        assert.match(step.title, /第 3 周.*技术突破/);
        assert.match(step.body, /按周解锁.*财政.*托管/);
        assert.doesNotMatch(step.title, /科研已满/);
      }
      c.tech.push(offers(c)[0]);
      assert.equal(breakthrough(c), false);
    }
  }
  const base = construct(newCity(), 6, 0);
  base.used = -1;
  base.levels[1] = 8;
  const lab = analyzeStandardBuildChoice(base, construct(base, 7, 10), 10, 7);
  assert.match(lab.pros.join(" "), /科研产出.*财政/);
  assert.match(lab.mechanism, /按周解锁/);
  assert.match(analyzeStandardTechChoice(base, { ...base, tech: [3] }, 3).mechanism, /按周解锁/);
});

test("PS-05 渡轮 C 失效、恢复及改选后，卡片状态与实际周结一致", () => {
  let c = construct(newCity(), 6, 0);
  c.day = 4;
  c.tech = [6];
  c.levels[4] = 4;
  c = decide(c, 2);
  assert.equal(evaluateCrisisDilemma(c).options[2].statusTone, "selected");
  c.levels[4] = 0;
  const invalid = evaluateCrisisDilemma(c).options[2];
  assert.equal(invalid.selected, false);
  assert.equal(invalid.available, false);
  assert.equal(invalid.statusTone, "locked");
  assert.match(renderCrisisDilemmaCard(c), /原选项已失效.*交通算力 0\/4/);
  assert.doesNotMatch(renderCrisisDilemmaCard(c), /tone-selected|✓ 已选/);
  assert.throws(() => settle(c), /重选/);
  c.levels[4] = 4;
  assert.equal(evaluateCrisisDilemma(c).options[2].selected, true);
  assert.equal(settle(c).day, 5);
  c.levels[4] = 0;
  const changed = decide(c, 0);
  assert.equal(evaluateCrisisDilemma(changed).options[0].selected, true);
  assert.equal(settle(changed).day, 5);
});

test("PS-01 末周新建无人码头的浮窗显示真实累计值，不承诺过关", () => {
  let s = start();
  for (let week = 1; week <= 4; week++) {
    if (week === 3) s.tech = 2;
    s = advance(s);
  }
  const week6 = advance(build(s, 0, 6));
  const dock = build(week6, 2, 10);
  const result = advance(dock);
  assert.equal(result.total, 71);
  assert.equal(read(result).stores, 2);
  for (const target of [82, 72]) {
    const html = renderBuildAnalysisDialogHtml(analyzePrologueBuildChoice(week6, dock, 2, 10, target));
    assert.ok(html.includes(`累计 71/${target} 箱，营业 2/3 店`));
    assert.match(html, /每周装运 \+5 箱/);
    assert.doesNotMatch(html, /轻松突破|永久占用|补建|承诺过关/);
    assert.equal(success(result, target), false);
  }
  const week3 = advance(advance(build(start(), 0, 6)));
  const tech = analyzePrologueTechChoice(week3, 0, 82);
  assert.match(tech.pros.join(" "), /累计 41\/82 箱/);
  assert.doesNotMatch(analyzePrologueTechChoice(week3, 2).mechanism, /稳过|避免全港/);
});

import { orderTicket } from "./breakfast.ts";

function fifthWeekRoute(dock = true, market = false) {
  const days = [];
  let s = start();
  for (let i = 1; i <= 6; i++) {
    if (i === 1) s = build(s, 0, 6);
    if (i === 2) s = build(s, 3, 3);
    if (i === 3) s.tech = 0;
    if (i === 5 && dock) s = build(s, 2, 10);
    if (i === 6 && market) s = build(s, 1, 4);
    days.push(structuredClone(s));
    s = advance(s);
  }
  return days;
}

test("第五周 ∙ 周结前停机可留班，周结后停机不能复岗", () => {
  const [,,,, pending, after] = fifthWeekRoute();
  const crew = fifthWeekRoute(false);
  const coach = computePrologueCoachStep(crew[4], -1, 1, 82);
  assert.match(coach.body, /15 箱 . 4 店.*20 箱 . 2 店/);
  assert.equal(advance(crew[5]).total, 86);
  assert.equal(breakfastStreet(pending).firstShiftLoss, true);
  assert.equal(pending.lost, false);
  assert.equal(advance(pending).lost, true);
  assert.equal(advance(pending).total, 76);
  pending.off[2] = true;
  assert.equal(breakfastStreet(pending).crowd, "workers");
  assert.equal(advance(pending).lost, false);
  assert.equal(advance(pending).total, 71);
  after.off[2] = true;
  assert.equal(breakfastStreet(after).dockRunning, false);
  assert.equal(breakfastStreet(after).crowd, "quiet");
  assert.equal(advance(after).total, 91);
  assert.equal(read(advance(after)).stores, 2);
});

test("第六周 ∙ 同一前五周只改变住宅集市，双向比较不动存档或拨款", () => {
  for (const on of [false, true]) {
    const days = fifthWeekRoute(true, on);
    const before = structuredClone(days);
    const alt = marketAlternative(days);
    assert.deepEqual(alt, fifthWeekRoute(true, !on)[5]);
    assert.deepEqual(days, before);
    assert.equal(advance(alt).total, 96);
    assert.equal(advance(days[5]).total, 96);
    assert.equal(success(advance(alt)), !on);
    assert.equal(success(advance(days[5])), on);
    assert.deepEqual(breakfastStreet(alt).open, [true, true, !on, false]);
    assert.equal(breakfastStreet(alt).crowd, on ? "quiet" : "market");
    assert.equal(advance(alt).lost, true);
    assert.equal(alt.cash, on ? 200 : 120);
  }
});

test("第三扇门 ∙ 无效选址、资金不足、已有建设、第三间本已开门时隐藏假设", () => {
  assert.equal(marketAlternative(fifthWeekRoute(false)), null);
  const days = fifthWeekRoute();
  const closed = days[5];
  for (const change of [
    { cash: 79 }, { action: 3 }, { sites: [6, 0, 10, 3] },
    { sites: [6, -1, 10, -1], day: 4 }, { tech: 1 }, { sites: [9, -1, 10, 3] },
  ]) {
    days[5] = { ...closed, ...change };
    assert.equal(marketAlternative(days), null);
  }
  assert.equal(marketAlternative(days.slice(0, 4)), null);
  days[5] = { ...closed, sites: [6, 4, 10, 3], off: [false, true, false, false] };
  assert.equal(marketAlternative(days).cash, closed.cash);
  assert.equal(marketAlternative(days).off[1], false);
  days[5].off[1] = false;
  assert.equal(marketAlternative(days).off[1], true);
  assert.equal(days[5].off[1], false);
});

test("第三扇门 ∙ 台词、取餐单、声景与晋升简报只认实际营业状态", () => {
  const days = fifthWeekRoute();
  const quiet = days[5], market = marketAlternative(days);
  assert.match(voice(days[4]).words, /工牌/);
  assert.match(voice(quiet).words, /卷帘门没开/);
  assert.match(orderTicket(quiet), /暂停营业/);
  assert.match(voice(market).words, /篮子/);
  assert.match(orderTicket(market), /街坊赶集/);
  const group = { ...quiet, tech: 1 };
  assert.equal(breakfastStreet(group).crowd, "group");
  assert.match(voice(group).words, /团购单/);
  assert.equal(breakfastStreet({ ...quiet, sites: [9, -1, 10, 3] }).crowd, "residents");
  assert.equal(breakfastStreet(build(quiet, 1, 0)).crowd, "quiet");
  const profile = (s) => computeSceneAudioProfile({
    zone: "shops", zoom: 2, stores: read(s).stores, automatedDock: true,
    aiLevel: 0, strike: false, storm: false, crowd: breakfastStreet(s).crowd,
  });
  assert.ok(profile(quiet).shopLevel < profile(market).shopLevel);
  assert.notEqual(profile(group).shopHz, profile(market).shopHz);
  assert.match(renderStandardPromotionBriefing(recordPrologueGraduation(advance(quiet), 82, makeMemoryStorage({}))), /卷帘门/);
  assert.match(renderStandardPromotionBriefing(recordPrologueGraduation(advance(market), 82, makeMemoryStorage({}))), /第三扇门开着/);
});

test("六周未建站只能看示例，不能把它算成本局仅变更码头的得失", () => {
  const days = [];
  let s = start();
  for (let w = 1; w <= 6; w++) {
    if (w === 3) s.tech = 2;
    days.push(structuredClone(s));
    s = advance(s);
  }
  assert.equal(parallel(days).example, true);
  assert.equal(parallel(fifthWeekRoute()).example, false);
  assert.doesNotMatch(renderPrologueEraQuestionCard(s, days, 82), /平行无人线约为/);
});

import { createAudio } from "./audio.ts";

test("阿棠早点小景声景 ∙ 截停旁白、切入清晨街景档案并在退出后无损恢复", () => {
  const audio = createAudio();
  const initialCtx = {
    zone: "port",
    zoom: 1.2,
    stores: 2,
    automatedDock: true,
    crowd: "quiet",
    aiLevel: 4,
    strike: false,
    storm: true,
  };
  audio.setSceneContext(initialCtx);
  const before = audio.getSceneProfile();
  assert.equal(before.zone, "port");
  assert.equal(before.servoLevel > 0, true);
  assert.equal(before.surfHz, 520);

  const film = audio.beginMorningFilm(false);
  const during = audio.getSceneProfile();
  assert.equal(during.zone, "shops");
  assert.equal(during.servoLevel, 0);
  assert.equal(during.surfHz, 340);
  assert.equal(during.bellSuppressed, false);
  assert.doesNotThrow(() => {
    film.step(0, 0.3, true);
    film.step(3.4, 3.6, true);
    film.step(6.4, 6.6, true);
    film.step(8.7, 9.0, false);
    film.step(12.0, 12.4, true);
  });
  film.end();
  assert.deepEqual(audio.getSceneProfile(), before);
  film.end(); // idempotent
  assert.deepEqual(audio.getSceneProfile(), before);
});

test("x1.58 第四幕 3 段离线配音、四体制声景微调与阿棠四态分镜映射", () => {
  assert.deepEqual(
    ACT4_VOICE_CLIPS.map((c) => c.id),
    ["act4_week21", "act4_crisis_zhou", "epilogue_xiaoman"],
  );
  for (let i = 0; i < 3; i++) {
    const clip = ACT4_VOICE_CLIPS[i];
    assert.equal(clip.index, 110 + i);
    assert.equal(clip.audioUrl, `./voices/${clip.id}.mp3`);
    assert.ok(clip.dataUri.startsWith("data:audio/mpeg;base64,"));
    assert.ok(clip.durationSec >= 5.0);
    assert.ok(voiceSubtitleAt(clip.index, 0.2)?.text.length);
  }
  assert.match(renderAct4VoiceButton(0, -1), /data-cmd="playActFour0"/);
  assert.match(renderAct4VoiceButton(2, 112), /dark.*⏹ 停止小满归港独白/);

  const base = {
    zone: "ward",
    zoom: 1,
    stores: 3,
    automatedDock: false,
    crowd: "workers",
    aiLevel: 2,
    strike: false,
    storm: false,
  };
  const none = computeSceneAudioProfile(base);
  const r0 = computeSceneAudioProfile({ ...base, act4Regime: 0 });
  const r1 = computeSceneAudioProfile({ ...base, act4Regime: 1 });
  const r2 = computeSceneAudioProfile({ ...base, act4Regime: 2 });
  const r3 = computeSceneAudioProfile({ ...base, act4Regime: 3 });
  assert.equal(none.surfHz, 340);
  assert.equal(r0.surfHz, 268);
  assert.equal(r0.bellSuppressed, true);
  assert.ok(r0.servoLevel >= 0.42);
  assert.equal(r1.surfHz, 372);
  assert.ok(r1.shopLevel >= 0.16);
  assert.equal(r2.surfHz, 318);
  assert.equal(r3.bellSuppressed, false);

  assert.equal(parseTangHash("#atang"), "nightshift");
  assert.equal(parseTangHash("#atang=shuttered"), "shuttered");
  assert.equal(parseTangHash("#atang=market"), "market");
  assert.equal(parseTangHash("#atang=xiaoman"), "xiaoman");
  assert.equal(parseTangHash("#unknown"), null);
  assert.equal(resolveTangFilmVariant({ lost: false, stores: 4 }), "nightshift");
  assert.equal(resolveTangFilmVariant({ lost: true, stores: 2 }), "shuttered");
  assert.equal(resolveTangFilmVariant({ lost: true, stores: 3 }), "market");
  assert.equal(resolveTangFilmVariant({ lost: true, stores: 2, xiaoman: true }), "xiaoman");
});

test("x1.58 PB1 只读海湾快照编码紧凑、校验和防篡改且零家庭隐私泄露", () => {
  let c = newCity(0, 42);
  c.grid[0] = 0;
  c.grid[5] = 2;
  c.grid[14] = 3;
  c.off[5] = true;
  c.day = 26;
  c.final = 3;
  c.ai = 2;
  c.evo = { retrofits: { 0: "station_edge", 14: "grid_micro" }, lastRetrofitDay: 12 };
  c.apex = {
    ...c.apex,
    claimedCombos: ["compute_triad"],
    charteredWards: [true, false, true, false],
  };
  c.act4 = {
    active: true,
    regime: 3,
    custodyWards: [1, 3],
    gridTransfer: 0,
    passSubsidy: true,
    reserveFocus: "street",
    coopMobilize: false,
    crisis22: 2,
    crisis25: 0,
    startCargo: 340,
    completed: true,
  };
  c.log = [{ day: 26, action: "结", cargo: 412, stores: 5, jobs: 40, income: 80, output: 100, spending: 60, profits: 20, budget: 10, science: 8, care: 70, rights: 74, mood: 78, votes: [40, 40, 40, 40, 40, 40], route: [40, 40, 40, 40, 40, 40], story: "", decision: "", weather: "" }];

  const code = encodeBaySnapshot(c, 18.5);
  assert.ok(code.startsWith("PB1-"));
  assert.ok(code.length < 140, `Expected compact PB1 code < 140 chars, got ${code.length}`);

  const parsed = parseBayHash("#bay=" + code);
  assert.ok(parsed);
  assert.equal(parsed.day, 26);
  assert.equal(parsed.final, 3);
  assert.equal(parsed.act4Active, true);
  assert.equal(parsed.act4Regime, 3);
  assert.equal(parsed.cargo, 412);
  assert.equal(parsed.stores, 5);
  assert.equal(parsed.mood, 78);
  assert.equal(parsed.rights, 74);
  assert.equal(parsed.grid[0], 0);
  assert.equal(parsed.grid[5], 2);
  assert.equal(parsed.grid[14], 3);
  assert.equal(parsed.off[5], true);
  assert.deepEqual(parsed.retrofits, [
    [0, "station_edge"],
    [14, "grid_micro"],
  ]);

  const ro = snapshotToReadOnlyCity(parsed);
  assert.equal(ro.grid[5], 2);
  assert.equal(ro.off[5], true);
  assert.equal(ro.log.length, 1);
  assert.equal(ro.log[0].families, undefined);

  // Tamper one payload char -> checksum must reject
  const badChar = code[code.length - 1] === "A" ? "B" : "A";
  assert.equal(decodeBaySnapshot(code.slice(0, -1) + badChar), null);
});

import { buildPrice, events } from "./society.ts";
import { petitions } from "./council.ts";
import {
  MUTATOR_ORDER,
  MUTATOR_SPECS,
  activeMutators,
  rollRandomMutators,
  toggleMutatorList,
} from "./bay-mutators.ts";
import { computeAdaptiveScoreMix } from "./audio.ts";

test("x1.59 海湾变局词缀默认零漂移、6 项非对称规则与存档校验", () => {
  assert.equal(MUTATOR_ORDER.length, 6);
  const base = newCity(0, 42);
  const baseEcon = economy(base);
  assert.deepEqual(activeMutators(base), []);
  assert.equal(isTideUntouched(base.tide), true);

  // Toggling up to 2 mutators keeps FIFO cap of 2
  let list = toggleMutatorList([], "shipping_winter");
  list = toggleMutatorList(list, "grid_aging");
  list = toggleMutatorList(list, "silicon_embargo");
  assert.deepEqual(list, ["grid_aging", "silicon_embargo"]);
  const rolled = rollRandomMutators(42);
  assert.equal(rolled.length, 2);
  assert.notEqual(rolled[0], rolled[1]);
  assert.deepEqual(rollRandomMutators(42), rolled);

  // grid_aging reduces power by 4, cuts Microgrid price by 20
  const gridCity = newCity(0, 42);
  gridCity.tide = { origin: "standard", dynamic: false, mutators: ["grid_aging"] };
  assert.equal(isTideUntouched(gridCity.tide), false);
  assert.equal(economy(gridCity).watts, baseEcon.watts - 4);
  assert.equal(buildPrice(gridCity, 3, 3), buildPrice(base, 3, 3) - 20);

  // shipping_winter reduces cargo by 2
  const winCity = newCity(0, 42);
  winCity.tide = { origin: "standard", dynamic: false, mutators: ["shipping_winter"] };
  assert.equal(economy(winCity).cargo, baseEcon.cargo - 2);

  // silicon_embargo raises Compute price by 20
  const silCity = newCity(0, 42);
  silCity.tide = { origin: "standard", dynamic: false, mutators: ["silicon_embargo"] };
  assert.equal(buildPrice(silCity, 6, 0), buildPrice(base, 6, 0) + 20);

  // silver_ferry rewards 0 retired wards with spending +12 (+1 open shop -> +2 shop budget) and budget +6
  const slvCity = newCity(0, 42);
  slvCity.tide = { origin: "standard", dynamic: false, mutators: ["silver_ferry"] };
  assert.equal(economy(slvCity).spending, baseEcon.spending + 12);
  assert.equal(economy(slvCity).stores, baseEcon.stores + 1);
  assert.equal(economy(slvCity).budget, baseEcon.budget + 6 + 2);

  // Save validation accepts <= 2 valid mutators and rejects invalid / >2
  assert.equal(
    validateSaveSlot("portsim-city-1-0", { c: gridCity, area: 0, muted: false, undo: null }),
    true,
  );
  const badMut = structuredClone(gridCity);
  badMut.tide.mutators = ["not_a_mutator"];
  assert.equal(
    validateSaveSlot("portsim-city-1-0", { c: badMut, area: 0, muted: false, undo: null }),
    false,
  );
  badMut.tide.mutators = ["shipping_winter", "grid_aging", "silicon_embargo"];
  assert.equal(
    validateSaveSlot("portsim-city-1-0", { c: badMut, area: 0, muted: false, undo: null }),
    false,
  );
});

test("x1.59 三层自适应配乐混合", () => {
  const calmCtx = {
    zoom: 1.5,
    zone: "shops",
    stores: 4,
    automatedDock: false,
    crowd: "workers",
    aiLevel: 0,
    strike: false,
    storm: false,
  };
  const calmMix = computeAdaptiveScoreMix(computeSceneAudioProfile(calmCtx), calmCtx);
  assert.equal(calmMix.progression, "dawn_major");
  assert.ok(calmMix.warmth >= 0.8 && calmMix.tension === 0);

  const cradleCtx = { ...calmCtx, stores: 2, automatedDock: true, aiLevel: 4, crowd: "quiet" };
  const cradleMix = computeAdaptiveScoreMix(computeSceneAudioProfile(cradleCtx), cradleCtx);
  assert.equal(cradleMix.progression, "cradle_glass");
  assert.ok(cradleMix.order >= 0.8);

  const stormCtx = { ...calmCtx, storm: true, strike: true };
  const stormMix = computeAdaptiveScoreMix(computeSceneAudioProfile(stormCtx), stormCtx);
  assert.equal(stormMix.progression, "storm_minor");
  assert.ok(stormMix.tension >= 0.7);
});

import * as THREE_TEST from "three";
import { computeWardStateDigest, createHarborWardCuller } from "./harbor-cull.ts";

test("v1.1.0 48格脏标记摘要：未变港区精准跳过，变动字段即时失效", () => {
  const g0 = Array(12).fill(-1);
  g0[0] = 0;
  const p0 = Array(12).fill(false);
  const d1 = computeWardStateDigest(1, false, -1, 4, 0, false, false, "hd:true:true", g0, p0, undefined, "");
  const d2 = computeWardStateDigest(1, false, -1, 4, 0, false, false, "hd:true:true", g0, p0, undefined, "");
  assert.equal(d1, d2);

  const g1 = [...g0];
  g1[2] = 6;
  const d3 = computeWardStateDigest(1, false, -1, 4, 0, false, false, "hd:true:true", g1, p0, undefined, "");
  assert.notEqual(d1, d3);

  const p1 = [...p0];
  p1[0] = true;
  const d4 = computeWardStateDigest(1, false, -1, 4, 0, false, false, "hd:true:true", g0, p1, undefined, "");
  assert.notEqual(d1, d4);

  const d5 = computeWardStateDigest(1, false, -1, 4, 0, false, false, "hd:true:true", g0, p0, { 12: "solar" }, "");
  assert.notEqual(d1, d5);

  const culler = createHarborWardCuller();
  assert.equal(culler.shouldSyncWard(1, d1), true);
  assert.equal(culler.shouldSyncWard(1, d2), false);
  assert.equal(culler.stats.wardSyncsExecuted, 1);
  assert.equal(culler.stats.wardSyncsSkipped, 1);
  culler.invalidateDigests();
  assert.equal(culler.shouldSyncWard(1, d2), true);
});

test("v1.1.0 视锥裁剪：聚焦单区时裁剪远端港区，鸟瞰与强制显示保留全部48格", () => {
  const culler = createHarborWardCuller();
  const makeWard = (area) => ({
    area,
    group: new THREE_TEST.Group(),
    skyline: new THREE_TEST.Group(),
    cells: Array.from({ length: 12 }, () => ({ root: new THREE_TEST.Group(), key: "k" })),
  });
  const wards = [0, 1, 2, 3].map(makeWard);
  const cam = new THREE_TEST.OrthographicCamera(-10.8, 10.8, 6.75, -6.75, 0.1, 240);
  const wp = WARD_POSES[0];
  cam.position.set(wp.x + 28.3, 31, wp.z + 28.3);
  cam.lookAt(wp.x, 0.48, wp.z);
  cam.updateProjectionMatrix();
  cam.updateMatrixWorld();

  culler.syncCulling(cam, wards, 0, false);
  assert.equal(wards[0].group.visible, true);
  assert.equal(wards[0].cells.every((c) => c.root.visible), true);
  assert.ok(culler.stats.culledWards >= 2, `Expected >=2 culled wards, got ${culler.stats.culledWards}`);
  assert.ok(culler.stats.culledCells >= 24, `Expected >=24 culled cells, got ${culler.stats.culledCells}`);
  assert.equal(wards[3].group.visible, false, "Ward 3 (East island) should be culled from Ward 0 close view");

  // Bird's-eye / forceShowAll unhides all 4 wards and 48 cells
  culler.syncCulling(cam, wards, 0, true);
  assert.equal(culler.stats.visibleWards, 4);
  assert.equal(culler.stats.visibleCells, 48);
  assert.equal(culler.stats.culledWards, 0);
  assert.ok(wards.every((w) => w.group.visible && w.skyline.visible && w.cells.every((c) => c.root.visible)));
});

import { runMonteCarloAudit, runSubsystemMatrixAudit } from "./tools/monte-carlo-balance.mjs";

test("v1.4.0 蒙特卡洛 26 周四路线平衡性与公投账本不可变巡检", () => {
  const s = runMonteCarloAudit({ seedsPerArchetype: 4, quiet: true });
  assert.equal(s.totalRuns, 24);
  assert.equal(s.crashes, 0);
  assert.equal(s.nanCount, 0);
  assert.equal(s.tallyImmutableChecks, 24);
  for (let v = 0; v < 4; v++) {
    assert.ok(s.voteCounts[v] > 0, `Ending ${v} should be reachable in 24-run smoke`);
    assert.ok(s.act4Wins[v] > 0, `Act IV regime ${v} should be winnable in 24-run smoke`);
  }
  assert.equal(s.archetypes.dual_grid_coexistence.splitUnlockPct, 100);
  assert.equal(s.archetypes.adversarial_grid_stress.blackoutSurvivorPct, 100);
  assert.ok(
    Object.values(s.mutators).filter((m) => m.runs > 0).length >= 5,
    "24-run smoke should cover at least 5 of 6 mutators",
  );
});

test("v1.4.1 极端供电软锁防护：全城耗电设施停机后第四幕恒温托管叠加台风与电网老化零软锁", () => {
  // 1. Act IV Week 25 Typhoon + Regime 0 (-10W) + 0 Microgrids + Tech 4 (-2W)
  //    + austerity (-4W) + grid_aging (-4W) with 1 Market (1), 1 Park (7), 1 Berth (0)
  const base20 = makeWeek20City(0);
  let c = enterActFour(base20);
  c.day = 25;
  c.used = 0;
  c.cash = 12;
  c.grid = Array(48).fill(-1);
  c.off = Array(48).fill(false);
  c.grid[0] = 7; // Park (0W)
  c.grid[6] = 2; // Berth / Port Terminal (0W)
  c.grid[1] = 1; // Market (-2W, pausable consumer)
  c.tech = [4]; // Retraining (-2W passive)
  c.tide = {
    charter: "balanced",
    origin: "austerity",
    dynamic: false,
    mutators: ["grid_aging"],
  };
  c = decideActFourX55(c, 1);

  // While the Market is online, negative power MUST still block settlement (no free power)
  assert.ok(economy(c).watts < 0, `Expected negative watts with active Market, got ${economy(c).watts}`);
  assert.equal(blocker(c), "电力不足，暂停设施或扩建电网");

  // Pausing ONLY the Market (leaving 0W Park & Berth active) triggers emergency standby floor
  c.off[1] = true;
  assert.equal(economy(c).watts, 0);
  assert.equal(blocker(c), "");
  assert.equal(settle(c).day, 26);

  // 2. Week 4 Heatwave (-12W) + austerity (-4W) + grid_aging (-8W) = -2W raw with 0 consumers
  let h = newCity(0, 7);
  h.day = 4;
  h.cash = 10;
  h.used = 0;
  h.grid = Array(48).fill(-1);
  h.off = Array(48).fill(false);
  h.tide = {
    charter: "balanced",
    origin: "austerity",
    dynamic: false,
    mutators: ["grid_aging"],
  };
  h = decide(h, 1);
  assert.equal(economy(h).watts, 0);
  assert.equal(blocker(h), "");
  assert.equal(settle(h).day, 5);

  // 3. Act IV Regime 3 voluntary gridTransfer === 1 (power export) MUST NOT be masked by floor
  let r3 = enterActFour(makeWeek20City(3));
  r3.day = 25;
  r3.grid = Array(48).fill(-1);
  r3.off = Array(48).fill(false);
  r3.tech = [4];
  r3.tide = {
    charter: "balanced",
    origin: "austerity",
    dynamic: false,
    mutators: ["grid_aging"],
  };
  r3.act4.gridTransfer = 1;
  assert.ok(economy(r3).watts < 0, "Voluntary power export must remain negative until cancelled");
  r3.act4.gridTransfer = 0;
  assert.equal(economy(r3).watts, 0);
});

test("v1.4.2 高难词缀与热浪前夕电网预警：气泡、建造教练、AI 参谋与双语翻译零残留", () => {
  // 1. Default day 1 city stays quiet (no premature heatwave warning)
  const d1 = newCity(0, 42);
  assert.notEqual(computeAiBubble(d1, 0)?.id, "ai-heat-grid");
  assert.equal(plan(d1).used, 16);

  // 2. Day 2 with grid_aging + watts <= 10 triggers aging-grid bubble
  const gAging = newCity(0, 42);
  gAging.day = 2;
  gAging.grid[6] = 0;
  gAging.grid[7] = 0; // 22 - 4 - 12 = 6W
  gAging.tide = {
    charter: "balanced",
    dynamic: false,
    mutators: ["grid_aging"],
  };
  const bAging = computeAiBubble(gAging, 0);
  assert.equal(bAging?.id, "ai-heat-grid");
  assert.equal(bAging?.badge, "⚡电网老化·补独电");
  assert.deepEqual(bAging?.action, { type: "preview", area: 0, tile: 3, block: 3 });

  // 3. Day 3 pre-heatwave with watts = 10 (< 12) triggers bubble & plan() Microgrid
  const d3 = newCity(0, 42);
  d3.day = 3;
  d3.grid[6] = 0;
  d3.grid[7] = 0; // 22 - 12 = 10W (< 12W heatwave drop next week)
  const bHeat = computeAiBubble(d3, 0);
  assert.equal(bHeat?.id, "ai-heat-grid");
  assert.equal(bHeat?.badge, "🌡热浪前补独电");
  const pHeat = plan(d3);
  assert.ok(pHeat && pHeat.used >= 0 && pHeat.grid[pHeat.used] === 3);

  // 4. Build coach pros (Microgrid) & cons (consumer leaving watts < 12 on day 3)
  const mgAfter = construct(gAging, 3, 3);
  const coachMg = analyzeStandardBuildChoice(gAging, mgAfter, 3, 3);
  assert.ok(
    coachMg.pros.some((p) => p.includes("关键抗压：对冲电网老化/紧缩与热浪")),
    `Expected Microgrid buffer pro, got ${JSON.stringify(coachMg.pros)}`,
  );
  const d3Single = newCity(0, 42);
  d3Single.day = 3;
  d3Single.grid[6] = 0; // 16W
  const d3ConsAfter = construct(d3Single, 7, 0); // 10W (< 12W next week)
  const coachWarn = analyzeStandardBuildChoice(d3Single, d3ConsAfter, 0, 7);
  assert.ok(
    coachWarn.cons.some((x) => x.includes("⚡ 电网预警：")),
    `Expected grid warning con, got ${JSON.stringify(coachWarn.cons)}`,
  );
});

test("v1.4.3 芯片紧缺河岸算力引导与零微电网高危提醒", () => {
  // 1. silicon_embargo triggers ai-silicon-river until Academy Bay riverbank node is built
  const se = newCity(0, 42);
  se.tide = {
    charter: "balanced",
    dynamic: false,
    mutators: ["silicon_embargo"],
  };
  const bRiver = computeAiBubble(se, 0);
  assert.equal(bRiver?.id, "ai-silicon-river");
  assert.equal(bRiver?.badge, "🔬芯片紧缺·河岸站");
  assert.equal(bRiver?.area, 1);
  assert.equal(bRiver?.action.type, "preview");
  assert.equal(bRiver?.action.block, 0);

  const seDone = construct(se, 16, 0);
  seDone.used = -1;
  assert.notEqual(computeAiBubble(seDone, 0)?.id, "ai-silicon-river");

  // 2. Build coach rewards Academy Bay Lot #5 (16) and warns on non-river Lot #7 (6)
  const coachRiver = analyzeStandardBuildChoice(se, construct(se, 16, 0), 0, 16);
  assert.ok(
    coachRiver.pros.some((p) => p.includes("芯片紧缺红利：")),
    `Expected silicon_embargo river bonus, got ${JSON.stringify(coachRiver.pros)}`,
  );
  const coachNonRiver = analyzeStandardBuildChoice(se, construct(se, 6, 0), 0, 6);
  assert.ok(
    coachNonRiver.cons.some((x) => x.includes("⚡ 芯片紧缺提示：")),
    `Expected silicon_embargo tip, got ${JSON.stringify(coachNonRiver.cons)}`,
  );

  // 3. Zero-Microgrid risk warning on day >= 5 under grid_aging
  const zg = newCity(0, 42);
  zg.day = 5;
  zg.tide = {
    charter: "balanced",
    dynamic: false,
    mutators: ["grid_aging"],
  };
  const coachZg = analyzeStandardBuildChoice(zg, construct(zg, 6, 0), 0, 6);
  assert.ok(
    coachZg.cons.some((x) => x.includes("⚡ 零微电网高危：")),
    `Expected zero-Microgrid warning, got ${JSON.stringify(coachZg.cons)}`,
  );
});

import { isZeroMicrogridRun, renderMedalWallCard } from "./tide.ts";

test("v1.4.4 隐藏挑战勋章「烛火守夜」（无微电网过台风）：防拆建作弊、战术舱实时追踪、第四幕解锁与三语零残留", () => {
  // 1. Locked Medal Wall hides name behind teaser; unlocked reveals 烛火守夜
  const emptyMem = makeMemoryStorage();
  const lockedHtml = renderMedalWallCard(emptyMem);
  assert.match(lockedHtml, /？？？ · 无微电网过台风/);
  assert.doesNotMatch(lockedHtml, /烛火守夜/);
  assert.match(lockedHtml, /0 \/ 9/);

  const unlockedMem = makeMemoryStorage({
    "portsim-medals-v1": JSON.stringify(["blackout_survivor"]),
  });
  const unlockedHtml = renderMedalWallCard(unlockedMem);
  assert.match(unlockedHtml, /烛火守夜/);
  assert.match(unlockedHtml, /1 \/ 9/);

  // 2. Helper builds a 20-week log fixture
  const makeLog20 = (stores = 4, rights = 68, actionOverride = "未建设") =>
    Array.from({ length: 20 }, (_, i) => ({
      day: i + 1,
      cargo: 15,
      income: 75,
      output: 120,
      stores,
      rights,
      mood: 70,
      science: 8,
      votes: [45, 45, 45, 45, 45, 45],
      route: [10, 15, 10, 10, 10, 10],
      story: "",
      decision: "",
      action: i === 2 ? actionOverride : "未建设",
    }));

  // 3. Default balanced 20-week loss does NOT unlock blackout_survivor
  const afkLoss = newCity(0, 42);
  afkLoss.log = makeLog20(4, 65);
  assert.equal(isZeroMicrogridRun(afkLoss), true);
  assert.equal(evaluateRunMedals(afkLoss, false).includes("blackout_survivor"), false);

  // 4. Anti-exploit: built a Microgrid in Week 3 then replaced it from grid => rejected!
  const cheated = newCity(0, 42);
  cheated.log = makeLog20(4, 70, "旧港 · 独立电网");
  cheated.tide = { origin: "austerity", dynamic: false, mutators: ["grid_aging"] };
  assert.equal(isZeroMicrogridRun(cheated), false);
  assert.equal(evaluateRunMedals(cheated, true).includes("blackout_survivor"), false);

  // 5. Harsh grid (grid_aging / austerity) + >=3 shops at Week 20 unlocks blackout_survivor
  const harsh = newCity(0, 42);
  harsh.log = makeLog20(3, 60);
  harsh.tide = { origin: "austerity", dynamic: false, mutators: ["grid_aging"] };
  assert.equal(evaluateRunMedals(harsh, false).includes("blackout_survivor"), true);

  // 6. Passing Act IV Regime 0 at Week 26 with 0 Microgrids unlocks blackout_survivor
  const act4Win = enterActFour(makeWeek20City(0));
  act4Win.grid = Array(48).fill(-1);
  act4Win.log = [...makeLog20(4, 70), ...Array.from({ length: 6 }, (_, i) => ({
    day: 21 + i,
    cargo: 18,
    income: 78,
    output: 130,
    stores: 4,
    rights: 65,
    mood: 72,
    science: 8,
    votes: [45, 45, 45, 45, 45, 45],
    route: [10, 15, 10, 10, 10, 10],
    story: "",
    decision: "",
    action: "未建设",
  }))];
  act4Win.act4.completed = true;
  assert.equal(evaluateRunMedals(act4Win, false).includes("blackout_survivor"), true);

  // 7. Tactical Deck live badge shows on Week 6 / grid_aging zero-Microgrid and hides once Microgrid built
  const dockCity = newCity(0, 42);
  dockCity.day = 6;
  const dockHtml = renderSandboxDock(dockCity, 0, 0, economy(dockCity));
  assert.match(dockHtml, /data-zero-grid-badge="1"/);
  assert.match(dockHtml, /无微电网过台风/);
  dockCity.grid[3] = 3;
  const dockAfterGrid = renderSandboxDock(dockCity, 0, 0, economy(dockCity));
  assert.doesNotMatch(dockAfterGrid, /data-zero-grid-badge="1"/);
});

import {
  isImmersionMode,
  setImmersionMode,
  toggleImmersionMode,
  renderImmersionTogglePill,
  renderImmersiveCrisisDispatch,
  renderImmersiveLawsBriefing,
  renderChronicleMasthead,
  renderBallotSealBanner,
} from "./immersion.ts";
import { renderUiIcon } from "./lot-icons.ts";
import {
  STUDIO_AUDIO_FILES,
  computeStemGains,
} from "./adaptive-score.ts";
import {
  STORYLETS,
  activeStoryletForWeek,
  resolveStorylet,
  evaluateStoryletDelta,
  renderWeeklyStoryletCard,
} from "./storylets.ts";
import {
  CHAPTER_DECREES,
  chapterDecreeFor,
  triggerChapterDecree,
  evaluateCampaignCarryoverDelta,
  renderChapterDecreeCard,
} from "./campaign-voyage.ts";

test("v2.0 沉浸决策模式、杂志报头与矢量 UI 图腾不变量", () => {
  const store = new Map();
  const mockStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
  };
  assert.equal(isImmersionMode(mockStorage), false);
  assert.equal(toggleImmersionMode(mockStorage), true);
  assert.equal(isImmersionMode(mockStorage), true);
  setImmersionMode(false, mockStorage);
  assert.equal(isImmersionMode(mockStorage), false);

  const c = newCity(0, 42);
  c.day = 4;
  // Without Independent Audit: no raw percentage spoiler or ballot forecast
  const rawDispatch = renderImmersiveCrisisDispatch(c, 0);
  assert.match(rawDispatch, /具体民意与票面变动将于周结后显现/);
  assert.doesNotMatch(rawDispatch, /53%→54%/);
  assert.match(renderImmersiveLawsBriefing(c), /未颁布《独立审计》前/);

  // With Independent Audit enacted: unlocks qualitative polling trend
  c.laws[7] = true;
  const auditedDispatch = renderImmersiveCrisisDispatch(c, 0);
  assert.match(auditedDispatch, /《独立审计》已就位/);
  assert.match(auditedDispatch, /审计初判：/);
  assert.match(renderImmersiveLawsBriefing(c), /独立审计已生效/);

  // Editorial mastheads, ballot seal & zero-<text> vector UI icons
  assert.match(renderChronicleMasthead(5, "二十周标准局"), /临湾晨报/);
  assert.match(renderBallotSealBanner(true), /双网方案就绪/);
  assert.match(renderImmersionTogglePill(true), /aria-pressed="true"/);
  for (const icon of ["seal", "scales", "chronicle", "dispatch", "ballot", "compass", "lantern", "decree"]) {
    const svg = renderUiIcon(icon);
    assert.match(svg, /<svg /);
    assert.doesNotMatch(svg, /<text/i);
  }
});

test("v2.0 实录多轨交互式 OST 资产与 3D 缩放海港声景增益计算", () => {
  for (const fname of STUDIO_AUDIO_FILES) {
    const p = path.join(process.cwd(), "art", "runtime", "audio", fname);
    assert.ok(fs.existsSync(p), `Missing studio audio asset: ${fname}`);
    const sz = fs.statSync(p).size;
    assert.ok(sz > 120_000 && sz < 400_000, `Unexpected size for ${fname}: ${sz}`);
  }
  const warmOverview = computeStemGains(
    { warmth: 0.9, order: 0, tension: 0, progression: "dawn_major" },
    1.0,
    "overview",
    false,
  );
  const cradleStormClose = computeStemGains(
    { warmth: 0.2, order: 0.85, tension: 0.8, progression: "storm_minor" },
    3.2,
    "shops",
    true,
  );
  assert.ok(warmOverview.warm > cradleStormClose.warm);
  assert.equal(warmOverview.cradle, 0);
  assert.ok(cradleStormClose.cradle > 0.2);
  assert.ok(cradleStormClose.storm > 0.2);
  // Zoomed into breakfast street attenuates ocean wind frequency vs wide coastal panorama
  assert.ok(cradleStormClose.foleyHz < warmOverview.foleyHz);
});

test("v2.0 24 项条件涌现《临湾晨报》微事件：零默认漂移、状态响应、防重与存档校验", () => {
  assert.equal(STORYLETS.length, 24);
  const ids = new Set(STORYLETS.map((s) => s.id));
  assert.equal(ids.size, 24, "Storylet IDs must be unique");

  const c0 = newCity(0, 42);
  assert.deepEqual(evaluateStoryletDelta(c0), { mood: 0, rights: 0 });
  // Week 1 & crisis Week 4 should not compete with intro or major crises
  assert.equal(activeStoryletForWeek(c0), null);
  c0.day = 4;
  assert.equal(activeStoryletForWeek(c0), null);

  // Non-crisis Week 5 triggers a deterministic storylet (typhoon sandbag chain)
  c0.day = 5;
  const st = activeStoryletForWeek(c0);
  assert.ok(st && st.id === "typhoon_sandbag_chain", `Expected typhoon_sandbag_chain on W5, got ${st?.id}`);
  assert.match(renderWeeklyStoryletCard(c0), /台风前夜的接力沙袋/);

  // Resolving updates cash, moodBonus, rightsBonus & marks storylet resolved without repeating
  const ecoBefore = economy(c0);
  const { city: c1, outcome } = resolveStorylet(c0, st.id, 0);
  assert.ok(outcome.length > 0);
  assert.equal(c1.cash, c0.cash - 10);
  assert.equal(c1.storylets.resolved[st.id], 0);
  assert.ok(economy(c1).mood >= ecoBefore.mood);
  // Same week shows archived summary card instead of spawning a second storylet
  assert.equal(activeStoryletForWeek(c1), null);
  assert.match(renderWeeklyStoryletCard(c1), /晨报副刊 · 已归档/);
  // Next non-crisis week spawns a fresh unresolved storylet (never repeating resolved ID)
  const cNext = { ...c1, day: 18 };
  assert.notEqual(activeStoryletForWeek(cNext)?.id, st.id);

  // Strict PS1 save slot validation accepts valid storylets and rejects malformed ones
  assert.equal(
    validateSaveSlot("portsim-city-1-0", { c: c1, area: 0, muted: false, undo: null }),
    true,
  );
  const bad = structuredClone(c1);
  bad.storylets = { resolved: "corrupt", moodBonus: NaN, rightsBonus: 0, lastSummary: "" };
  assert.equal(
    validateSaveSlot("portsim-city-1-0", { c: bad, area: 0, muted: false, undo: null }),
    false,
  );
});

test("v2.0 四城战役专属章节法令（4 章各异、每周限一次、标准局零干扰）", () => {
  assert.equal(CHAPTER_DECREES.length, 4);
  const std = newCity(0, 42);
  assert.equal(chapterDecreeFor(std), null);
  assert.equal(renderChapterDecreeCard(std), "");

  for (let ch = 0; ch < 4; ch++) {
    const camp = newCity(3, 42, ch);
    const spec = chapterDecreeFor(camp);
    assert.ok(spec && spec.chapter === ch);
    assert.match(renderChapterDecreeCard(camp), new RegExp(spec.name));
    const after = triggerChapterDecree(camp);
    assert.equal(after.cash, camp.cash - spec.cost);
    // Double trigger same week is a no-op
    assert.equal(triggerChapterDecree(after).cash, after.cash);
    const d = evaluateCampaignCarryoverDelta(after);
    if (ch === 0) assert.equal(d.cargo, 4);
    if (ch === 1) assert.equal(d.watts, 6);
    if (ch === 2) assert.equal(d.rights, 8);
    if (ch === 3) assert.equal(d.wages, 10);
    // Next week automatically expires
    after.day += 1;
    assert.equal(evaluateCampaignCarryoverDelta(after).cargo, 0);
  }
});

import {
  PROLOGUE_VOICE_CLIPS,
  PETITION_VOICE_CLIPS,
  CLASH_VOICE_CLIPS,
  STORY_VOICE_CLIPS,
  EPILOGUE_VOICE_CLIPS,
  findVoiceClip,
  renderDialogueVoiceButton,
  resolveVoiceUrls,
} from "./voices.ts";
import { clashVoiceIds } from "./civic-clash.ts";
import { epilogueVoiceId } from "./epilogues.ts";
import { AUTO_VOICE_STORAGE_KEY } from "./audio.ts";

test("v2.1 中文全程语音对白（58 段离线 Qwen3-TTS、序章 19 分支、请愿/对质/危机/公投/六尾声与零多语言残留）", () => {
  // 1. Complete 58-clip Chinese voice pack with unique IDs & indices and live subtitles
  assert.equal(ALL_VOICE_CLIPS.length, 58);
  assert.equal(PROLOGUE_VOICE_CLIPS.length, 19);
  assert.equal(PETITION_VOICE_CLIPS.length, 3);
  assert.equal(CLASH_VOICE_CLIPS.length, 8);
  assert.equal(STORY_VOICE_CLIPS.length, 3);
  assert.equal(EPILOGUE_VOICE_CLIPS.length, 6);
  const idxSet = new Set(ALL_VOICE_CLIPS.map((c) => c.index));
  const idSet = new Set(ALL_VOICE_CLIPS.map((c) => c.id));
  assert.equal(idxSet.size, 58);
  assert.equal(idSet.size, 58);
  for (const clip of ALL_VOICE_CLIPS) {
    assert.deepEqual(resolveVoiceUrls(clip.index), [`./voices/${clip.id}.mp3`]);
    assert.ok(clip.dataUri.startsWith("data:audio/mpeg;base64,"), `${clip.id} missing inline fallback`);
    const sub = voiceSubtitleAt(clip.index, 0.5);
    assert.ok(sub && sub.speaker.length > 0 && sub.text.length > 0, `Missing subtitle for ${clip.id}`);
  }
  assert.deepEqual(resolveVoiceUrls(99999), []);

  // 2. Prologue stories.ts voiceId maps 1:1 to PROLOGUE_VOICE_CLIPS with exact transcript match
  const pDay1 = start();
  const v1 = voice(pDay1);
  assert.equal(v1.voiceId, 201);
  assert.equal(findVoiceClip(v1.voiceId)?.transcript, v1.words);
  const q1 = quotation(pDay1, 201);
  assert.match(q1, /data-id="playClip201"/);
  assert.match(q1, /⏹ 停止阿棠清晨揭笼/);

  const pShift = { ...start(), day: 2, sites: [6, -1, 10, -1], off: [false, false, false] };
  const vShift = voice(pShift);
  assert.equal(vShift.voiceId, 200);
  assert.equal(findVoiceClip(200)?.transcript, vShift.words);

  // 3. Petitions, Double-Citizen Clashes & 6 Street Epilogues all expose playClip voice chips
  for (const sp of CLASH_SPECS) {
    const pair = clashVoiceIds(sp.id);
    assert.ok(pair && findVoiceClip(pair[0]) && findVoiceClip(pair[1]), `Missing clash voice for ${sp.id}`);
  }
  const clashCity = newCity(0, 42);
  clashCity.civic.activeClash = "night_compute_vs_clinic";
  const clashHtml = renderCivicClashCards(clashCity, false, 230);
  assert.match(clashHtml, /data-cmd="playClip230".*⏹ 停止小满陈述/);
  assert.match(clashHtml, /data-cmd="playClip231".*▶ 听林伯陈述/);

  for (const epId of [
    "costly_freedom",
    "brave_new_zoo",
    "glass_panopticon",
    "cyber_kowloon",
    "lotus_in_glass",
    "digital_vassal",
  ]) {
    const vid = epilogueVoiceId(epId);
    assert.ok(vid >= 250 && vid <= 255 && findVoiceClip(vid), `Missing epilogue voice for ${epId}`);
    assert.match(renderDialogueVoiceButton(vid, "cmd", -1), new RegExp(`data-cmd="playClip${vid}"`));
  }

  // 4. Pure Chinese UI: zero i18n language buttons & auto-voice storage key present
  const hdr = renderHomeHeader(false, false);
  assert.doesNotMatch(hdr, /cycleLang|lang-toggle-btn|🌐/);
  assert.equal(AUTO_VOICE_STORAGE_KEY, "portsim-autovoice-v1");
  assert.equal(fs.existsSync(path.resolve("i18n.ts")), false);
  assert.equal(fs.existsSync(path.resolve("i18n-dict.ts")), false);
});

import {
  isDemoEdition,
  renderDemoHomeBanner,
  renderDemoLockedModesCard,
  renderDemoResultWishlistCard,
  demoReleaseUrl,
} from "./demo.ts";
import { coastalStreetProps } from "./architecture.ts";

test("v2.0 免费试玩序章 Demo 双轨、愿望单 CTA 与单语中文配音 URL 链路", () => {
  // Default full edition vs ?demo=1 query
  assert.equal(isDemoEdition(""), false);
  assert.equal(isDemoEdition("?mode=0"), false);
  assert.equal(isDemoEdition("?demo=1"), true);

  const banner = renderDemoHomeBanner();
  assert.match(banner, /免费试玩序章 · DEMO/);
  assert.ok(banner.includes(demoReleaseUrl()));

  const locked = renderDemoLockedModesCard();
  assert.match(locked, /data-demo-wishlist="1"/);
  assert.match(locked, /24 条晨报副刊/);

  const resWin = renderDemoResultWishlistCard(78, 4, true);
  assert.match(resWin, /data-demo-result-cta="1"/);
  assert.match(resWin, /78 箱货运与 4 家亮灯老店/);

  // Direct Chinese HQ voice URL resolution
  assert.deepEqual(resolveVoiceUrls(WELCOME_VOICE_ID), ["./voices/welcome_harbor.mp3"]);
  assert.deepEqual(resolveVoiceUrls(201), ["./voices/pro_w1_tang.mp3"]);
  assert.deepEqual(resolveVoiceUrls(250), ["./voices/ep_costly_freedom.mp3"]);
  assert.deepEqual(resolveVoiceUrls(99999), []);
});

test("v2.0 3D 全设施精模（harbor_craft.glb 零贴图 25 根）与海港街头生活微景（零 PRNG 扰动）", () => {
  const glbPath = path.join(process.cwd(), "art", "runtime", "harbor_craft.glb");
  const buf = fs.readFileSync(glbPath);
  assert.ok(buf.length <= 500_000, `harbor_craft.glb exceeds 500 KB budget: ${buf.length}`);
  assert.equal(buf.subarray(0, 4).toString("ascii"), "glTF");
  const jsonLen = buf.readUInt32LE(12);
  const gltf = JSON.parse(buf.subarray(20, 20 + jsonLen).toString("utf8"));
  assert.equal((gltf.images ?? []).length, 0, "harbor_craft.glb must carry 0 raster images (+0 VRAM)");
  assert.equal(gltf.scenes[0].nodes.length, 25, "harbor_craft.glb must keep exact 25 root empties");
  assert.equal(gltf.nodes.length, 144, "harbor_craft.glb must keep exact 144 nodes");

  // coastalStreetProps must not touch m.rand() and must differentiate all 4 districts
  const sigs = [0, 1, 2, 3].map((area) => {
    const parts = [];
    const mock = {
      rand() {
        throw new Error("coastalStreetProps must not advance PRNG");
      },
      part(...args) {
        parts.push(args);
      },
    };
    coastalStreetProps(mock, area);
    assert.ok(parts.length >= 30, `Expected rich street props for ward ${area}`);
    return JSON.stringify(parts);
  });
  assert.equal(new Set(sigs).size, 4, "4 districts must have distinct street-prop palettes");
});

import { incident as societyIncident } from "./society.ts";

test("v2.1.1 动态潮汐避让第 4/13 周热浪与早期台风双网封顶不变量", () => {
  for (let seed = 1; seed <= 200; seed++) {
    const dyn = applyOrigin(newCity(0, seed), "standard", true);
    const cal = getActiveHazardCalendar(dyn);
    assert.equal(cal.length, 5);
    for (let i = 0; i < cal.length; i++) {
      assert.notEqual(cal[i].day, 4, `seed ${seed} overlapped W4 heatwave`);
      assert.notEqual(cal[i].day, 13, `seed ${seed} overlapped W13 heatwave`);
      if (i > 0) assert.ok(cal[i].day > cal[i - 1].day);
    }
  }
  // Early dynamic storm (day <= 10) caps microgrid offset at 2 (8W/2cargo), late storm (> 10) caps at 3 (12W/3cargo)
  const early = newCity(0, 42);
  early.tide = { origin: "standard", dynamic: true };
  const earlyStormDay = getActiveHazardCalendar(early).find((e) => e.kind === "storm" && e.day <= 10);
  if (earlyStormDay) {
    assert.equal(forecast(early, earlyStormDay.day).grid, 8);
  }
  // Synthetic early storm test on day 5 vs classic day 6 vs late day 19
  let seedEarlyStorm = -1;
  for (let s = 1; s <= 100; s++) {
    const c = applyOrigin(newCity(0, s), "standard", true);
    if (getActiveHazardCalendar(c).some((e) => e.kind === "storm" && e.day <= 10 && e.day !== 6)) {
      seedEarlyStorm = s;
      break;
    }
  }
  assert.ok(seedEarlyStorm > 0, "Expected at least one dynamic seed with early non-day-6 storm");
  const esCity = applyOrigin(newCity(0, seedEarlyStorm), "standard", true);
  const esEntry = getActiveHazardCalendar(esCity).find((e) => e.kind === "storm" && e.day <= 10);
  assert.ok(esEntry);
  assert.equal(forecast(esCity, esEntry.day).grid, 8);
  assert.equal(forecast(newCity(0, 1), 6).grid, 8);
  assert.equal(forecast(newCity(0, 1), 19).grid, 12);
});

test("v2.1.1 六项海湾变局词缀全量数值闭环（含北辰/创客/航运寒冬完单/+4 算力/银发撤班）", () => {
  const base = newCity(0, 42);
  const baseEco = economy(base);

  // 1. beichen_triage: contract fee +6 vs hospital adjacent compute (+8 budget, +4 rights per hospital)
  const bc = newCity(0, 42);
  bc.tide = { origin: "standard", dynamic: false, mutators: ["beichen_triage"] };
  bc.contracts[0] = 1;
  assert.equal(economy(bc).budget, baseEco.budget - 6 - 6);
  bc.grid[6] = 0;
  bc.grid[7] = 5; // hospital adjacent to compute
  const bcNoMut = structuredClone(bc);
  bcNoMut.tide = { origin: "standard", dynamic: false, mutators: [] };
  assert.equal(economy(bc).budget, economy(bcNoMut).budget - 6 + 8);
  assert.equal(economy(bc).rights, economy(bcNoMut).rights + 4);

  // 2. maker_wave: >=2 active makers add +14 output & +8 wages; day >= 8 without law[5] adds +6 youth/tech vote bias
  const mw = newCity(0, 42);
  mw.day = 8;
  mw.grid[6] = 4; // university
  mw.grid[7] = 6; // workshop
  const mwBase = structuredClone(mw);
  mw.tide = { origin: "standard", dynamic: false, mutators: ["maker_wave"] };
  assert.equal(economy(mw).output, economy(mwBase).output + 14);
  assert.equal(economy(mw).wages, economy(mwBase).wages + 8);
  assert.equal(economy(mw).votes[2], Math.min(100, economy(mwBase).votes[2] + 6));
  assert.equal(economy(mw).votes[3], Math.min(100, economy(mwBase).votes[3] + 6));

  // 3. shipping_winter: active charter adds +15 output & completion adds +45 cash
  const sw = newCity(0, 42);
  sw.tide = { origin: "standard", dynamic: false, mutators: ["shipping_winter"] };
  sw.grid[6] = 0;
  sw.grid[10] = 2;
  sw.levels[0] = 8;
  const swCh = acceptCharter(sw, "coastal_fast").city;
  const swNoCh = structuredClone(sw);
  assert.equal(economy(swCh).output, economy(swNoCh).output + 15);
  swCh.apex.activeCharter.progress = 1;
  const swDone = settle(swCh);
  assert.equal(swDone.apex?.completedCharters.includes("coastal_fast"), true);
  // coastal_fast reward 55 + shipping_winter bonus 45 = 100
  assert.equal(swDone.cash, swCh.cash + economy(swCh).budget + 100);

  // 4. silicon_embargo: riverbank compute node grants +4 capacity
  const si = newCity(0, 42);
  si.grid[12] = 0; // Academy Bay lot 0 (riverbank)
  const siBase = structuredClone(si);
  si.tide = { origin: "standard", dynamic: false, mutators: ["silicon_embargo"] };
  assert.equal(economy(si).capacity, economy(siBase).capacity + 4);

  // 5. silver_ferry: retired ward incurs -5 mood & +5 elder vote bias
  const sf = newCity(0, 42);
  sf.lost = [true, false, false, false];
  const sfBase = structuredClone(sf);
  sf.tide = { origin: "standard", dynamic: false, mutators: ["silver_ferry"] };
  assert.equal(economy(sf).mood, Math.max(0, economy(sfBase).mood - 5));
  assert.equal(economy(sf).votes[4], Math.min(100, economy(sfBase).votes[4] + 5));
});

test("v2.1.1 24 项晨报副刊微事件全可达性（含第 10 周洪水调粮）与累计加成钳位", () => {
  // flood_flour_coop must trigger cleanly on non-crisis Week 10
  const w10 = newCity(0, 42);
  w10.day = 10;
  assert.equal(societyIncident(w10), -1);
  assert.equal(activeStoryletForWeek(w10)?.id, "flood_flour_coop");

  // Every single one of the 24 storylets must have at least one reachable non-crisis day 2..19
  for (const spec of STORYLETS) {
    const rich = newCity(0, 42);
    rich.grid = Array(48).fill(-1);
    rich.grid[0] = 0;
    rich.grid[1] = 0;
    rich.grid[6] = 2;
    rich.grid[7] = 3;
    rich.grid[8] = 5;
    rich.grid[9] = 7;
    rich.grid[16] = 4;
    rich.grid[36] = 1;
    rich.ai = 3;
    rich.laws = Array(10).fill(true);
    rich.contracts = [1, 0, 0];
    rich.lost = [spec.id === "xiaoman_code_class", false, false, false];
    rich.log = [
      {
        day: 1,
        cargo: 12,
        income: 60,
        output: 120,
        stores: 3,
        rights: 65,
        mood: 60,
        science: 0,
        votes: [50, 50, 50, 50, 50, 50],
        route: [0, 0, 0, 0, 0, 0],
        story: "",
        action: "",
        decision: "",
      },
    ];
    let ok = false;
    for (let d = 2; d <= 19; d++) {
      rich.day = d;
      if (societyIncident(rich) < 0 && spec.condition(rich)) {
        ok = true;
        break;
      }
    }
    assert.ok(ok, `Storylet ${spec.id} must be reachable on at least one non-crisis week`);
  }

  // Clamp check: moodBonus / rightsBonus strictly clamped to [-8, 12]
  const clamped = newCity(0, 42);
  clamped.storylets = { resolved: {}, moodBonus: 30, rightsBonus: -25, lastSummary: "", lastResolvedDay: 0 };
  assert.deepEqual(evaluateStoryletDelta(clamped), { mood: 12, rights: -8 });
});

test("v2.1.1 四组双人对质折中、家庭合租往返与出身目标感知矩阵巡检", () => {
  // 1. All 4 double-citizen clashes support synthesis option 2 when preconditions are met
  for (const sp of CLASH_SPECS) {
    const c = newCity(0, 42);
    c.cash = 100;
    c.grid[6] = 5; // hospital
    c.grid[7] = 6; // workshop
    c.grid[8] = 7; // park
    c.laws[6] = true;
    c.laws[7] = true;
    c.civic.activeClash = sp.id;
    const res = resolveClash(c, 2);
    assert.equal(res.ok, true, `Synthesis failed for clash ${sp.id}`);
    assert.equal(res.city.cash, 85);
    assert.equal(res.city.civic.youthTrust, 60 + (sp.id === "berth_expansion_vs_mentor" ? 5 : 6));
  }

  // 2. Family relocation to temporary shared housing when balance < 0, and return when >= 12 with homes
  let fc = newCity(0, 42);
  fc.grid[6] = 0;
  fc.grid[10] = 2;
  fc.levels[0] = 8;
  fc = settle(fc); // Old Zhou loses night shift -> 待业, wage=0, initial=24 -> balance = 24 - 7 - 4 = 13
  assert.equal(fc.log[0].families[0].address, "旧港 · 灯塔巷");
  // Drain balance below 0 over 2 more weeks (handle Week 3 breakthrough & Week 4 incident)
  fc = settle(fc); // W2: 13 - 11 = 2
  if (breakthrough(fc)) fc = { ...fc, tech: [...fc.tech, offers(fc)[0]] };
  fc = settle(fc); // W3: 2 - 11 = -9 -> moves to 渡口合租房!
  assert.equal(fc.log[2].families[0].address, temporary);
  // Now provide housing + dividend + training so balance climbs back >= 12 -> moves back home
  fc.grid[12] = 8; // new home
  fc.laws[1] = true; // dividend +6
  fc.laws[9] = true; // training -> 15 wage
  while (fc.day <= 8 && fc.log.at(-1).families[0].address === temporary) {
    if (breakthrough(fc)) fc = { ...fc, tech: [...fc.tech, offers(fc)[0]] };
    const q = issue(fc);
    if (q && fc.decisions[q.e] < 0) fc = decide(fc, q.available ? 2 : 1);
    fc = settle(fc);
  }
  assert.equal(fc.log.at(-1).families[0].address, "旧港 · 灯塔巷");

  // 3. plan(c) uses mandateGoals(c).cargo for syndicate (380) / austerity (360)
  const synPlanCity = applyOrigin(newCity(0, 42), "syndicate");
  synPlanCity.day = 18;
  synPlanCity.log = Array.from({ length: 17 }, (_, i) => ({
    day: i + 1,
    cargo: 19,
    income: 75,
    output: 190,
    stores: 4,
    rights: 65,
    mood: 65,
    science: 4,
    votes: [50, 50, 50, 50, 50, 50],
    route: [10, 10, 10, 10, 10, 10],
    story: "",
    action: "",
    decision: "",
  }));
  // 17*19 = 323 (< 380 syndicate goal!). 323 + 10*3 = 353 < 385 => plan() builds cargo, not university/institute
  const synNext = plan(synPlanCity);
  assert.ok(synNext && synNext.used >= 0);
  assert.notEqual(synNext.grid[synNext.used], 10);

  // 4. Deterministic 20-run Origin x Dynamic Tide subsystem matrix audit (0 crashes/NaN/deadlocks)
  const matrix = runSubsystemMatrixAudit({ seedsPerOrigin: 2 });
  assert.equal(matrix.runs, 20);
  assert.equal(matrix.dynamicCalendarChecks, 10);
});

import { stormAtmosphereMix } from "./daylight.ts";
import { resolveApexCinemaBeat } from "./apex.ts";

test("昼夜暴雨氛围混合曲线、Apex 电影镜头节拍映射与日报氛围条稳定生效", () => {
  // 1. Storm atmosphere mix clamps safely and prioritizes typhoon closure
  assert.equal(stormAtmosphereMix(0, false), 0);
  assert.equal(stormAtmosphereMix(-1, false), 0);
  assert.ok(stormAtmosphereMix(1, false) > 0.6 && stormAtmosphereMix(1, false) < 0.8);
  assert.equal(stormAtmosphereMix(0, true), 1);
  assert.equal(stormAtmosphereMix(Number.NaN, false), 0);

  // 2. Apex cinema beats map cleanly without mutating city state
  assert.equal(resolveApexCinemaBeat("combo"), "triumph");
  assert.equal(resolveApexCinemaBeat("charter"), "triumph");
  assert.equal(resolveApexCinemaBeat("unplug_clean"), "triumph");
  assert.equal(resolveApexCinemaBeat("unplug_pain"), "crisis");
  assert.equal(resolveApexCinemaBeat("edict", 0), "triumph");
  assert.equal(resolveApexCinemaBeat("edict", 3), "crisis");
  assert.equal(resolveApexCinemaBeat("pact"), "crisis");
  assert.equal(resolveApexCinemaBeat("ratchet_block"), "crisis");
  assert.equal(resolveApexCinemaBeat("crisis"), "crisis");

  // 3. Theatre compact report renders custody meter & weather/strike spotlight mood classes
  let tc = newCity(0, 42);
  tc.grid[6] = 0;
  tc = settle(tc);
  const wCity = structuredClone(tc);
  wCity.log[wCity.log.length - 1].weather = "台风封桥 · 供电 −4";
  const htmlWeather = renderCompactDailyReport({
    c: wCity,
    canFollow: true,
    activeProtests: [false, false, false],
    news: "",
    cases: 0,
    protestCount: 0,
    budget: 18,
    heat: false,
    hasTech: false,
    activeVoiceId: -1,
  });
  assert.match(htmlWeather, /class="custody-meter/);
  assert.match(htmlWeather, /class="report-spotlight is-weather"/);
  const htmlStrike = renderCompactDailyReport({
    c: wCity,
    canFollow: true,
    activeProtests: [true, false, false],
    news: "",
    cases: 0,
    protestCount: 1,
    budget: 18,
    heat: false,
    hasTech: false,
    activeVoiceId: -1,
  });
  assert.match(htmlStrike, /class="report-spotlight is-strike"/);
});




