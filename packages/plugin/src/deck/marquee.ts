import { marqueeSteps, type Tile, type Variant } from "@vibetribe/render";
import { DEVICE_TYPE } from "../ids";
import type { KeyPlacement } from "./keys";

/**
 * Marquee frames per rolling second on top of the image budget (ADR 0019): six slot keys of a
 * Stream Deck + at one step per tick. More scrolling keys share it and step less often.
 */
export const MARQUEE_MAX_FRAMES = 24;

/** One step per deck tick (the composition's `TICK_MS`). */
export const MARQUEE_STEP_MS = 250;

/** The start of a title stands still this long at the beginning of every loop. */
export const MARQUEE_PAUSE_MS = 1_000;

/**
 * The step of a title shown for `elapsedMs` whose loop has `steps` steps: the start for the
 * pause, then one step per tick, then the start again. Pure.
 */
export function marqueeStep(elapsedMs: number, steps: number): number {
  const hold = MARQUEE_PAUSE_MS / MARQUEE_STEP_MS;
  const cycle = hold + steps - 1;
  const tick = Math.floor(Math.max(0, elapsedMs) / MARQUEE_STEP_MS) % cycle;
  return Math.max(0, tick - hold + 1);
}

interface Running {
  title: string;
  since: number;
  at: number;
  /** the tile without its step */
  still: string;
}

/**
 * Which slot tiles scroll and at what step: only slot keys of a Stream Deck + whose title does
 * not fit (`marqueeSteps`), each from the time its key started showing that title. Time is a
 * parameter; a clock that runs backwards starts the title over.
 */
export class Marquees {
  readonly #variant: Variant;
  readonly #running = new Map<string, Running>();
  readonly #scrollOnly = new Set<string>();

  constructor(variant: Variant) {
    this.#variant = variant;
  }

  /** The tile with its `marquee` step, or unchanged when it does not scroll. */
  apply(key: KeyPlacement, tile: Tile, now: number): Tile {
    this.#scrollOnly.delete(key.id);
    const steps =
      tile.kind === "slot" && key.deviceType === DEVICE_TYPE.streamDeckPlus
        ? marqueeSteps(tile.title, this.#variant)
        : 0;
    if (tile.kind !== "slot" || steps === 0) {
      this.#running.delete(key.id);
      return tile;
    }
    const prev = this.#running.get(key.id);
    const restart = !prev || prev.title !== tile.title || now < prev.at;
    const since = restart ? now : prev.since;
    const still = JSON.stringify(tile);
    this.#running.set(key.id, { title: tile.title, since, at: now, still });
    if (prev?.still === still) this.#scrollOnly.add(key.id);
    return { ...tile, marquee: marqueeStep(now - since, steps) };
  }

  /**
   * True when the key's last `apply` gave a tile that differs from the one before only by its
   * step (a marquee frame).
   */
  scrollOnly(keyId: string): boolean {
    return this.#scrollOnly.has(keyId);
  }

  forget(keyId: string): void {
    this.#running.delete(keyId);
    this.#scrollOnly.delete(keyId);
  }
}
