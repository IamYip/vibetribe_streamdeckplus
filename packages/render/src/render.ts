import * as comfortable from "./comfortable";
import * as compact from "./compact";
import { back, credits, home } from "./home";
import { MARQUEE_GAP, stepsIn } from "./marquee";
import type { RenderOptions, Tile, Variant } from "./model";
import { pipelines } from "./pipelines";
import { empty } from "./shared";
import { STROKE } from "./theme";

export const DEFAULT_VARIANT: Variant = "comfortable";

const RENDERERS = { comfortable, compact } as const;

export { MARQUEE_GAP };

/**
 * Steps of one loop of a scrolling slot title in this variant (`SlotTile.marquee`); 0 when the
 * title fits without "…" and never scrolls.
 */
export const marqueeSteps = (title: string, variant: Variant = DEFAULT_VARIANT): number =>
  stepsIn(title, RENDERERS[variant].SLOT_TITLE);

/**
 * One tile as a complete 144 x 144 SVG string, like `VibeTribe.render(model, { variant })` of the
 * Claude Design reference renderer. Pure; throws only on malformed input.
 */
export function render(tile: Tile, options: RenderOptions = {}): string {
  const variant = options.variant ?? DEFAULT_VARIANT;
  const v = RENDERERS[variant];
  const thickFrame = variant === "compact" ? STROKE.frameThick : STROKE.frameThickCalm;
  switch (tile.kind) {
    case "slot":
      return v.slot(tile);
    case "empty":
      return empty();
    case "inbox":
      return v.inbox(tile);
    case "limit":
      return v.limit(tile);
    case "extra":
      return v.extra(tile);
    case "status":
      return v.status(tile);
    case "home":
      return home(tile, thickFrame);
    case "back":
      return back();
    case "credits":
      return credits(variant === "compact" ? 0 : STROKE.text);
    case "pipelines":
      return pipelines(tile, thickFrame, variant === "compact" ? 0 : STROKE.text);
    case "pipeline":
      return v.pipeline(tile);
  }
}
