export function computePinchZoom(
  initialZoom: number,
  initialDist: number,
  currentDist: number,
  minZoom = 1,
  maxZoom = 4.8,
): number {
  const base = Math.max(8, Number.isFinite(initialDist) ? initialDist : 0);
  const curr = Math.max(8, Number.isFinite(currentDist) ? currentDist : 0);
  const z = (Number.isFinite(initialZoom) ? initialZoom : 1) * (curr / base);
  return Math.max(minZoom, Math.min(maxZoom, z));
}
