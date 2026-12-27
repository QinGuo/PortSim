export type TangFilmVariant = "nightshift" | "shuttered" | "market" | "xiaoman";

export interface TangFilmHandle {
  close(): void;
}

export const TANG_FILM_META: Record<TangFilmVariant, { ariaLabel: string; badge: string }> = {
  nightshift: { ariaLabel: "阿棠早点 · 那年早班", badge: "那年早班 · 老周接单" },
  shuttered: { ariaLabel: "阿棠早点 · 撤班落闸", badge: "撤班次日 · 半落卷帘" },
  market: { ariaLabel: "阿棠早点 · 第三扇门", badge: "街坊赶集 · 第三扇门" },
  xiaoman: { ariaLabel: "阿棠早点 · 小满归港", badge: "多年之后 · 小满归港" },
};

export function parseTangHash(hash: string): TangFilmVariant | null {
  if (hash === "#atang" || hash === "#atang=nightshift") return "nightshift";
  if (hash === "#atang=shuttered") return "shuttered";
  if (hash === "#atang=market") return "market";
  if (hash === "#atang=xiaoman") return "xiaoman";
  return null;
}

export function resolveTangFilmVariant(opts: {
  lost: boolean;
  stores: number;
  xiaoman?: boolean;
}): TangFilmVariant {
  if (opts.xiaoman) return "xiaoman";
  if (!opts.lost) return "nightshift";
  return opts.stores >= 3 ? "market" : "shuttered";
}
