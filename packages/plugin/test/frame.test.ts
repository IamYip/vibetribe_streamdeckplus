import { FRAME_PRIORITY } from "@vibetribe/core";
import type { SlotTile } from "@vibetribe/render";
import { describe, expect, it } from "vitest";
import { contentSignature, framePriority } from "../src/deck/frame";

const tile: SlotTile = { kind: "slot", title: "atlas", state: "idle", badge: "WSL" };
const working: SlotTile = { ...tile, state: "working" };
const none = { changed: false, breathes: false, pipeline: false, scrollOnly: false };

describe("contentSignature", () => {
  it("ignores a scrolling title's step", () => {
    expect(contentSignature({ ...tile, marquee: 7 })).toBe(contentSignature(tile));
  });
});

describe("framePriority", () => {
  it("orders state, breath, clock and working frames", () => {
    expect(framePriority(tile, { ...none, changed: true })).toBe(FRAME_PRIORITY.state);
    expect(framePriority(tile, { ...none, breathes: true })).toBe(FRAME_PRIORITY.breathe);
    expect(framePriority(tile, none)).toBe(FRAME_PRIORITY.clock);
    expect(framePriority(working, none)).toBe(FRAME_PRIORITY.working);
  });

  it("a pipeline key's new content goes as a clock frame, everything else of it last", () => {
    const p = { ...none, pipeline: true };
    expect(framePriority(tile, { ...p, changed: true })).toBe(FRAME_PRIORITY.clock);
    expect(framePriority(tile, { ...p, breathes: true })).toBe(FRAME_PRIORITY.pipeline);
  });

  it("a frame that only moves a scrolling title is a marquee frame", () => {
    const s = { ...none, scrollOnly: true };
    expect(framePriority(tile, s)).toBe(FRAME_PRIORITY.marquee);
    expect(framePriority(working, s)).toBe(FRAME_PRIORITY.marquee);
    // a state change or a breath step carries the step with it
    expect(framePriority(tile, { ...s, changed: true })).toBe(FRAME_PRIORITY.state);
    expect(framePriority(tile, { ...s, breathes: true })).toBe(FRAME_PRIORITY.breathe);
  });
});
