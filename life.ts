import { cycle, ease } from "./motion.ts";
import { breakfastStreet, home, near, read, type State } from "./game.ts";

// The same 24-hour curve drives the street, steam and traffic, including frozen photo time.
export function rhythm(hour: number) {
  const h = cycle(hour, 24);
  const peak = (at: number, width: number) =>
    1 - ease(Math.abs(h - at), 0.35, width);
  const morning = peak(8, 3.4),
    evening = peak(17.9, 3.5);
  const day = ease(h, 4.6, 7.2) * (1 - ease(h, 19, 23.7));
  return {
    morning,
    evening,
    day,
    meal: Math.max(morning, 0.64 * peak(12.2, 2), 0.45 * evening),
    rush: Math.max(morning, evening),
  };
}
export function streetLife(s: State, hour: number) {
  const { lost, stores, tangOpen, crowd: crowdKind } = breakfastStreet(s),
    { queue } = read(s),
    r = rhythm(hour);
  const demand = s.city?.demand ?? 1;
  const activity = Math.min(1, (0.16 + 0.42 * r.day + 0.43 * r.rush) * demand);
  // Keep mixed queues behind the workers, but after the shift is cancelled
  // only show the customer source that actually sustains the third counter.
  const marketOn = crowdKind === "market" || (!lost && (s.city
    ? s.city.grid.some((k, idx) => !s.city!.paused[idx] && (k === 1 || k === 9 || k === 13))
    : s.sites[1] >= 0 && !s.off[1]));
  const groupBuyOn = crowdKind === "group" || (!lost && !s.city && s.tech === 1 && !s.off[3]);
  const homeHubOn = s.city
    ? s.city.grid.some((k, idx) => !s.city!.paused[idx] && k === 0 && near(idx, home))
    : s.sites[0] >= 0 && !s.off[0] && near(s.sites[0], home);
  return {
    ...r,
    activity,
    lost,
    stores,
    marketOn,
    groupBuyOn,
    homeHubOn,
    tangOpen,
    prologue: !s.city,
    crowdKind,
    cars: Math.min(12, Math.round(3 + 9 * activity)),
    customers: crowdKind === "quiet"
      ? 0
      : Math.min(
          8,
          Math.round((queue + Math.max(0, stores - 4)) * r.meal * demand),
        ),
    workers: lost ? 0 : Math.round(1 + 2 * Math.max(r.morning, 1 - r.day)),
    steam: (0.14 + 0.86 * r.meal) * Math.min(1, demand),
    commute: Math.round(r.rush * (lost ? 2 : 4) * Math.min(1, demand)),
  };
}
// Use a fixed pavement on each side of the signal. Direction changes between peaks
// while no commuters are on this route. Distance drives the walk cycle.
export function commutePose(t: number, i: number, returning: boolean) {
  const d = cycle(t * 0.42 + i * 0.83, 3.32);
  return {
    x: -0.36 + 0.72 * (i % 2),
    z: (returning ? 1 : -1) * (d - 1.66),
    angle: ((returning ? 1 : -1) * Math.PI) / 2,
    d,
    scale: Math.min(ease(d, 0, 0.22), 1 - ease(d, 3.1, 3.32)),
  };
}
