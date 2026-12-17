import type { HubState } from "@vibetribe/hub";
import {
  extraTile,
  render,
  renderStrip,
  type StripTile,
  type Tile,
  type Variant,
} from "@vibetribe/render";
import { svgDataUrl } from "../image";
import type { KeyPlacement } from "./keys";
import type { Marquees } from "./marquee";
import { statusTile } from "./status";
import { limitTileOf, type TileContext, tileFor } from "./tiles";

/**
 * What a dial's touch strip segment shows for the given hub state: both limits, extra usage or
 * source health, from the same models as the keys. Null for a role that has no strip. Pure.
 */
export function stripFor(key: KeyPlacement, state: HubState, ctx: TileContext): StripTile | null {
  switch (key.role) {
    case "limitsDial":
      return {
        kind: "limits",
        fiveHour: limitTileOf("5h", state, ctx),
        week: limitTileOf("Week", state, ctx),
      };
    case "extra":
      return extraTile(state.limits.extra, state.limits.auth, ctx.timeZone);
    case "status":
      return statusTile(state, ctx.expanded?.has(key.id) ?? false, ctx.platform);
    default:
      return null;
  }
}

/**
 * The model and data URL one key or dial shows: a dial (`controller` "Encoder") its touch strip
 * segment, a key its tile, with its title's step when `marquees` has it scroll. Null for a dial
 * whose role has no strip.
 */
export function imageFor(
  key: KeyPlacement,
  slotIndex: number,
  state: HubState,
  ctx: TileContext,
  variant: Variant,
  marquees?: Marquees,
): { tile: Tile | StripTile; image: string } | null {
  if (key.controller === "Encoder") {
    const strip = stripFor(key, state, ctx);
    return strip && { tile: strip, image: svgDataUrl(renderStrip(strip)) };
  }
  const model = tileFor(key, slotIndex, state, ctx);
  const tile = marquees ? marquees.apply(key, model, ctx.now) : model;
  return { tile, image: svgDataUrl(render(tile, { variant })) };
}
