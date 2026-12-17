import { marqueeSteps, type SlotTile, type Tile } from "@vibetribe/render";
import { describe, expect, it } from "vitest";
import type { KeyPlacement } from "../src/deck/keys";
import { MARQUEE_PAUSE_MS, MARQUEE_STEP_MS, Marquees, marqueeStep } from "../src/deck/marquee";
import { DEVICE_TYPE } from "../src/ids";
import { T0 } from "./helpers";

const LONG = "Local session for the northwind billing project";
const plus: KeyPlacement = {
  id: "plus:0:2",
  role: "slot",
  device: "plus",
  row: 0,
  column: 2,
  deviceType: DEVICE_TYPE.streamDeckPlus,
};
const slotTile = (title: string, over: Partial<SlotTile> = {}): SlotTile => ({
  kind: "slot",
  title,
  state: "idle",
  badge: "WSL",
  ...over,
});
const stepOf = (t: Tile): number | undefined => (t.kind === "slot" ? t.marquee : undefined);

describe("marqueeStep", () => {
  it("holds the start for the pause, then moves one step per tick and loops", () => {
    const steps = 10;
    const hold = MARQUEE_PAUSE_MS / MARQUEE_STEP_MS;
    for (let i = 0; i < hold; i++) expect(marqueeStep(i * MARQUEE_STEP_MS, steps)).toBe(0);
    expect(marqueeStep(hold * MARQUEE_STEP_MS, steps)).toBe(1);
    expect(marqueeStep((hold + 8) * MARQUEE_STEP_MS, steps)).toBe(9);
    // after the last step the title is back at its start, and pauses again
    expect(marqueeStep((hold + 9) * MARQUEE_STEP_MS, steps)).toBe(0);
    expect(marqueeStep((2 * hold + 9) * MARQUEE_STEP_MS, steps)).toBe(1);
  });

  it("stays at the start for negative times", () => {
    expect(marqueeStep(-5_000, 10)).toBe(0);
  });
});

describe("Marquees", () => {
  it("never touches a key that is not on a Stream Deck +", () => {
    const m = new Marquees("comfortable");
    for (const deviceType of [DEVICE_TYPE.streamDeck, undefined, 99]) {
      const key = { ...plus, deviceType };
      const tile = slotTile(LONG);
      for (let t = T0; t < T0 + 5_000; t += MARQUEE_STEP_MS)
        expect(m.apply(key, tile, t)).toBe(tile);
    }
  });

  it("leaves titles that fit and tiles other than slots alone", () => {
    const m = new Marquees("comfortable");
    const fits = slotTile("atlas");
    expect(m.apply(plus, fits, T0 + 3_000)).toBe(fits);
    const empty: Tile = { kind: "empty" };
    expect(m.apply(plus, empty, T0)).toBe(empty);
  });

  it("steps a long title from the time the key started showing it", () => {
    const m = new Marquees("compact");
    expect(stepOf(m.apply(plus, slotTile(LONG), T0))).toBe(0);
    const later = T0 + MARQUEE_PAUSE_MS + 2 * MARQUEE_STEP_MS;
    expect(stepOf(m.apply(plus, slotTile(LONG), later))).toBe(
      marqueeStep(later - T0, marqueeSteps(LONG, "compact")),
    );
    // a new title starts over, with its pause
    expect(stepOf(m.apply(plus, slotTile(`${LONG} two`), later))).toBe(0);
  });

  it("a clock that jumps back starts the title over", () => {
    const m = new Marquees("comfortable");
    m.apply(plus, slotTile(LONG), T0);
    m.apply(plus, slotTile(LONG), T0 + 4_000);
    expect(stepOf(m.apply(plus, slotTile(LONG), T0 + 1_000))).toBe(0);
  });

  it("scrollOnly: the tile differs from the key's previous one only by its step", () => {
    const m = new Marquees("comfortable");
    const step = (t: number, over: Partial<SlotTile> = {}) => {
      m.apply(plus, slotTile(LONG, over), t);
      return m.scrollOnly(plus.id);
    };
    expect(step(T0)).toBe(false);
    expect(step(T0 + 2_000)).toBe(true);
    expect(step(T0 + 2_250, { wait: 3 })).toBe(false);
    expect(step(T0 + 2_500, { wait: 3 })).toBe(true);
    m.forget(plus.id);
    expect(m.scrollOnly(plus.id)).toBe(false);
    expect(step(T0 + 2_750, { wait: 3 })).toBe(false);
  });
});
