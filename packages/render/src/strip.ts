import type { StripTile } from "./model";
import { stripStatus } from "./strip-status";
import { stripExtra, stripLimits } from "./strip-usage";

export { STRIP, STRIP_MIN_FONT, STRIP_SAFE } from "./strip-kit";

/**
 * One touch strip segment (Stream Deck +, above one dial) as a complete 200 x 100 SVG string, in
 * the comfortable look of the keys. Pure; knows nothing about dials or the SDK.
 */
export function renderStrip(strip: StripTile): string {
  switch (strip.kind) {
    case "limits":
      return stripLimits(strip);
    case "extra":
      return stripExtra(strip);
    case "status":
      return stripStatus(strip);
  }
}
