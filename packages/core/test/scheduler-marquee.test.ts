import { describe, expect, it } from "vitest";
import { FRAME_PRIORITY, FrameScheduler } from "../src/scheduler";

function setup(max: number, marquee: number) {
  const sent: string[] = [];
  const s = new FrameScheduler((ctx, img) => sent.push(`${ctx}=${img}`), max, marquee);
  return { s, sent };
}

describe("FrameScheduler marquee frames", () => {
  it("have their own allowance per rolling second on top of the budget", () => {
    const { s, sent } = setup(2, 3);
    s.submit("a", "1", FRAME_PRIORITY.state);
    s.submit("b", "1", FRAME_PRIORITY.clock);
    for (let i = 0; i < 4; i++) s.submit(`m${i}`, "1", FRAME_PRIORITY.marquee);
    expect(s.flush(0)).toBe(5);
    expect(sent).toEqual(["a=1", "b=1", "m0=1", "m1=1", "m2=1"]);
    expect(s.flush(500)).toBe(0);
    expect(s.flush(1_000)).toBe(1);
    expect(sent.at(-1)).toBe("m3=1");
  });

  it("are still sent when the budget of this second is used up", () => {
    const { s, sent } = setup(1, 2);
    s.submit("a", "1", FRAME_PRIORITY.state);
    s.flush(0);
    s.submit("m", "1", FRAME_PRIORITY.marquee);
    expect(s.flush(250)).toBe(1);
    expect(sent).toEqual(["a=1", "m=1"]);
  });

  it("are never sent without an allowance (the default)", () => {
    const sent: string[] = [];
    const s = new FrameScheduler((ctx, img) => sent.push(`${ctx}=${img}`), 10);
    s.submit("m", "1", FRAME_PRIORITY.marquee);
    expect(s.flush(0)).toBe(0);
    expect(sent).toEqual([]);
  });

  it("are dropped while a state or breath frame waits for the budget", () => {
    const { s, sent } = setup(1, 5);
    s.submit("a", "1", FRAME_PRIORITY.state);
    s.submit("b", "1", FRAME_PRIORITY.breathe);
    s.submit("m", "1", FRAME_PRIORITY.marquee);
    s.flush(0);
    expect(sent).toEqual(["a=1"]);
    expect(s.pendingCount).toBe(1);
    s.flush(1_000);
    expect(sent).toEqual(["a=1", "b=1"]);
    expect(s.pendingCount).toBe(0);
  });

  it("are not held back by clock frames that wait behind the reserve", () => {
    const { s, sent } = setup(10, 5);
    s.setReserve(9);
    for (let i = 0; i < 3; i++) s.submit(`c${i}`, "1", FRAME_PRIORITY.clock);
    s.submit("m", "1", FRAME_PRIORITY.marquee);
    s.flush(0);
    expect(sent).toEqual(["c0=1", "m=1"]);
  });

  it("a key's pending clock frame keeps its priority when a marquee step replaces the image", () => {
    const { s, sent } = setup(1, 5);
    s.submit("a", "1", FRAME_PRIORITY.state);
    s.flush(0);
    s.submit("k", "clock", FRAME_PRIORITY.clock);
    s.submit("k", "step", FRAME_PRIORITY.marquee);
    s.flush(250);
    expect(sent).toEqual(["a=1"]);
    s.flush(1_000);
    expect(sent).toEqual(["a=1", "k=step"]);
  });

  it("ignores send timestamps from the future after the clock jumped backwards", () => {
    const { s, sent } = setup(10, 1);
    s.submit("m", "1", FRAME_PRIORITY.marquee);
    s.flush(5_000);
    s.submit("m", "2", FRAME_PRIORITY.marquee);
    expect(s.flush(1_000)).toBe(1);
    expect(sent).toEqual(["m=1", "m=2"]);
  });
});
