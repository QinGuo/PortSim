// Distances are world units, time is the shared simulation clock in seconds.
export const cycle = (n: number, length: number) =>
  ((n % length) + length) % length;
export const ease = (t: number, a: number, b: number) => {
  const s = Math.max(0, Math.min(1, (t - a) / (b - a)));
  return s * s * (3 - 2 * s);
};
export const perimeter = (a: number, b: number, r: number) =>
  4 * (a + b - 2 * r) + Math.PI * 2 * r;

// Arc length parametrization keeps speed continuous at tangent points.
export function circuit(meters: number, a: number, b: number, r: number) {
  let rest = cycle(meters, perimeter(a, b, r));
  for (let side = 0; side < 4; side++) {
    const length = 2 * ((side % 2 ? b : a) - r),
      angle = (side * Math.PI) / 2;
    const dx = Math.cos(angle),
      dz = Math.sin(angle);
    const x = [-a + r, a, a - r, -a][side],
      z = [-b, -b + r, b, b - r][side];
    if (rest < length)
      return { x: x + rest * dx, z: z + rest * dz, angle, turn: 0 };
    rest -= length;
    if (rest <= (Math.PI * r) / 2) {
      const theta = angle + rest / r;
      return {
        x: x + length * dx + r * (Math.sin(theta) - dz),
        z: z + length * dz - r * (Math.cos(theta) - dx),
        angle: theta,
        turn: 1,
      };
    }
    rest -= (Math.PI * r) / 2;
  }
  return { x: -a + r, z: -b, angle: 0, turn: 0 };
}
export const redTime = 3;
export function traffic(t: number, index: number) {
  const inner = index < 4,
    a = inner ? 4 : 7.99,
    b = inner ? 2 : 5.89,
    r = inner ? 0.38 : 0.42;
  const length = perimeter(a, b, r),
    sec = cycle(t, 13);
  // A one-second acceleration and braking ramp around the crossing.
  const u = Math.max(0, sec - redTime);
  const fraction =
    (u < 1 ? u * u * 0.5 : u < 9 ? u - 0.5 : 9 - (10 - u) ** 2 * 0.5) / 9;
  const distance = inner
    ? a -
      r -
      0.28 +
      length * ((Math.floor(t / 13) + fraction) * 0.5 + index / 4)
    : length * ((index - 4) / 8 + t / 34);
  return {
    ...circuit(distance, a, b, r),
    distance,
    braking: inner && (sec < redTime || sec > 12),
  };
}
export function shipMotion(t: number) {
  const phase = cycle(t, 38);
  const delta =
    phase < 10
      ? -23 * (1 - phase / 10) ** 2
      : phase > 26
        ? 23 * ((phase - 26) / 12) ** 2
        : 0;
  const speed =
    phase < 10 ? 1 - phase / 10 : phase > 26 ? (phase - 26) / 12 : 0;
  return {
    phase,
    x: 1.84 + delta,
    z: 7.28 + 0.94 * ease(Math.abs(delta), 0, 5),
    y: -0.62 + 0.026 * Math.sin(t * 1.83),
    speed,
  };
}
export function lift(phase: number, shipY: number) {
  // Unload onto the near apron, then collect an outbound container one row behind.
  const load = phase >= 18;
  const start = load ? 4.57 : 7.025,
    end = load ? 7.025 : 5.21;
  const deck = shipY + 0.93,
    quay = 0.185;
  const from = load ? quay : deck,
    to = load ? deck : quay;
  const time = phase - (load ? 18 : 10);
  const travel = ease(time, 2.3, 4.8);
  const bottom =
    1.04 +
    (from - 1.04) * (ease(time, 0.12, 0.99) - ease(time, 1.3, 2.24)) +
    (to - 1.04) * (ease(time, 4.8, 5.88) - ease(time, 6.15, 7.12));
  const z =
    start +
    (end - start) * travel +
    (load ? 0 : (4.57 - end) * ease(time, 7.13, 7.98));
  return {
    z,
    bottom,
    load,
    attached: time >= 1 && time <= 6.15,
    landed: time > 6.15,
  };
}
