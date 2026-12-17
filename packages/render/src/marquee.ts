import { cleanTitle, type TitleLayout, textWidth, wrap } from "./metrics";
import type { SlotTile } from "./model";

/**
 * Scrolling slot titles (Stream Deck +, ADR 0019). A title the two-line layout would cut with
 * "…" runs as one line instead: each step starts one character later, and the end is followed by
 * this gap before the title starts again. No-break spaces, because SVG collapses plain ones.
 */
export const MARQUEE_GAP = "\u00a0\u00a0·\u00a0\u00a0";

/** Where a variant draws a slot title: its width and the sizes the two-line layout tries. */
export interface TitleBox {
  width: number;
  sizes: readonly [number, ...number[]];
}

const loopChars = (title: string): string[] =>
  [...`${cleanTitle(title)}${MARQUEE_GAP}`].map((ch) => (ch === " " ? "\u00a0" : ch));

/** Steps of one loop: 0 when the title fits on two lines without "…" (it never scrolls). */
export function stepsIn(title: string, box: TitleBox): number {
  return wrap(cleanTitle(title), box.width, box.sizes, 400).cut ? loopChars(title).length : 0;
}

/**
 * The title lines of a slot: as the two-line layout has them, or, when the model carries a
 * `marquee` step and the title does not fit, the one line of the loop that starts at that step,
 * as many whole characters as fit the width at the first size.
 */
export function slotTitle(m: SlotTile, box: TitleBox): TitleLayout {
  const wrapped = wrap(cleanTitle(m.title), box.width, box.sizes, 400);
  if (m.marquee === undefined || !wrapped.cut) return wrapped;
  const chars = loopChars(m.title);
  const start = ((Math.floor(m.marquee) % chars.length) + chars.length) % chars.length;
  const size = box.sizes[0];
  let line = "";
  for (let i = start; ; i++) {
    const next = line + chars[i % chars.length];
    if (textWidth(next, size, 400) > box.width) break;
    line = next;
  }
  return { lines: [line], size, hard: false, cut: false };
}
