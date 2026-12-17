import { fit, textWidth, type Weight } from "./metrics";
import { type FrameKind, frame } from "./shared";
import { type Anchor, svgDoc, text as svgText } from "./svg";
import { STROKE } from "./theme";

/**
 * Geometry and type scale of a touch strip segment (Stream Deck +): 200 x 100 px, shown 1 : 1, so
 * smaller type than on a key reads well. Texts and symbols stay inside `STRIP_SAFE`.
 */
export const STRIP = { width: 200, height: 100, m: 12, max: 188 } as const;

export const STRIP_SAFE = { minX: 10, maxX: 190, minY: 10, maxY: 90 } as const;

/** Titles 18 px, state words 16, detail lines 14; 12 only for side texts such as "As of". */
export const SS = { title: 18, word: 16, detail: 14, side: 12 } as const;

export const STRIP_MIN_FONT = SS.side;

/** Comfortable text: regular weight gets the `stroke-text` outline, as on the keys. */
export function text(
  id: string,
  x: number,
  y: number,
  s: string,
  size: number,
  weight: Weight,
  fill: string,
  anchor: Anchor = "start",
): string {
  return svgText(id, x, y, s, size, weight, fill, anchor, STROKE.text);
}

export const stripDoc = (body: string): string => svgDoc(body, STRIP.width, STRIP.height);

/** `vt-frame` around the segment, its outer edge 2 px inside so neighbouring frames stay apart. */
export const stripFrame = (kind: FrameKind, color: string): string =>
  frame(kind, color, STROKE.frameThickCalm, 1, STRIP.width, STRIP.height);

/**
 * The first of `sizes` (largest first) at which `s` fits `maxW`; at the last size the text is
 * elided with "…" when even that does not fit.
 */
export function sized(
  s: string,
  maxW: number,
  sizes: readonly number[],
  weight: Weight,
): { s: string; size: number } {
  for (const size of sizes) if (textWidth(s, size, weight) <= maxW) return { s, size };
  const last = sizes[sizes.length - 1] ?? STRIP_MIN_FONT;
  return { s: fit(s, maxW, last, weight), size: last };
}
