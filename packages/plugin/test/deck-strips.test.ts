import type { WindowView } from "@vibetribe/core";
import { describe, expect, it } from "vitest";
import { contentSignature } from "../src/deck/frame";
import { defaultMk2Layout, type KeyPlacement } from "../src/deck/keys";
import { deckHarness, hubState, T0 } from "./helpers";

/** The Stream Deck + dials 2–4: limits, extra usage and status in the touch strip. */
const dial = (column: number, role: KeyPlacement["role"]): KeyPlacement => ({
  id: `plus:dial:${column}`,
  role,
  device: "plus",
  row: 0,
  column,
  controller: "Encoder",
});
const DIALS = [dial(1, "limitsDial"), dial(2, "extra"), dial(3, "status")];

const window = (id: WindowView["id"], usedPct: number): WindowView => ({
  id,
  usedPct,
  resetsAt: T0 + 3_600_000,
  pacePct: 30,
  aheadOfPlan: false,
  level: "neutral",
  stale: false,
  receivedAt: T0,
  rolledOver: false,
});

const limits = (over: Partial<ReturnType<typeof hubState>["limits"]> = {}) =>
  hubState({
    now: T0,
    limits: {
      ...hubState().limits,
      fiveHour: window("five_hour", 42),
      sevenDay: window("seven_day", 18),
      ...over,
    },
  });

const types = (cmds: { type: string }[]) => cmds.map((c) => c.type);

describe("Deck touch strips", () => {
  it("draws each dial's strip and hands it over as a strip, keys as keys", () => {
    const keys = [
      ...DIALS,
      { id: "plus:0:1", role: "inbox", device: "plus", row: 0, column: 1 } as const,
    ];
    const { d, sends, svgOf } = deckHarness({ keys });
    d.update(limits(), [], T0);
    d.tick(T0);
    const kinds = Object.fromEntries(sends.map((s) => [s.id, s.kind]));
    expect(kinds).toEqual({
      "plus:dial:1": "strip",
      "plus:dial:2": "strip",
      "plus:dial:3": "strip",
      "plus:0:1": "key",
    });
    const limitsSvg = svgOf("plus:dial:1");
    expect(limitsSvg).toContain('width="200" height="100"');
    expect(limitsSvg).toContain(">5h<");
    expect(limitsSvg).toContain(">Week<");
    expect(limitsSvg).toContain(">42<");
    expect(svgOf("plus:dial:2")).toContain(">Extra<");
    expect(svgOf("plus:dial:3")).toContain('width="200" height="100"');
    expect(svgOf("plus:0:1")).toContain('width="144" height="144"');
  });

  it("does not send an unchanged strip again", () => {
    const { d, sentTo } = deckHarness({ keys: DIALS });
    d.update(limits(), [], T0);
    d.tick(T0);
    d.update(limits(), [], T0 + 500);
    d.tick(T0 + 500);
    d.tick(T0 + 1_000);
    for (const k of DIALS) expect(sentTo(k.id)).toBe(1);
  });

  it("counts strips against the same 10 images per second as keys", () => {
    const { d, sends } = deckHarness({ keys: [...defaultMk2Layout(), ...DIALS] });
    d.update(limits(), [], T0);
    d.tick(T0);
    expect(sends).toHaveLength(10);
    d.tick(T0 + 1_000);
    expect(sends).toHaveLength(18);
    expect(sends.filter((s) => s.kind === "strip")).toHaveLength(3);
  });

  it("a dial that disappears gets no more images; when it comes back it is drawn again", () => {
    const { d, sentTo } = deckHarness({ keys: DIALS });
    d.update(limits(), [], T0);
    d.tick(T0);
    d.keyDisappeared("plus:dial:2", T0 + 100);
    d.update(limits({ extra: null, auth: "expired" }), [], T0 + 200);
    d.tick(T0 + 1_200);
    expect(sentTo("plus:dial:2")).toBe(1);
    d.keyAppeared(dial(2, "extra"), T0 + 1_300);
    d.tick(T0 + 2_300);
    expect(sentTo("plus:dial:2")).toBe(2);
  });

  it("limits dial: a press reloads, a long one does nothing; signed out it signs in", () => {
    const { d } = deckHarness({ keys: DIALS });
    d.update(limits(), [], T0);
    expect(types(d.press("plus:dial:1", "short", T0))).toEqual(["refresh_usage"]);
    expect(types(d.press("plus:dial:1", "long", T0))).toEqual([]);
    d.update(limits({ auth: "expired" }), [], T0);
    expect(types(d.press("plus:dial:1", "short", T0))).toEqual(["open_sign_in"]);
  });

  it("extra dial opens the usage page", () => {
    const { d } = deckHarness({ keys: DIALS });
    d.update(
      limits({
        extra: {
          enabled: true,
          usedCredits: 1,
          monthlyLimit: 5,
          currency: "EUR",
          stale: false,
          receivedAt: T0,
        },
      }),
      [],
      T0,
    );
    expect(types(d.press("plus:dial:2", "short", T0))).toEqual(["open_usage"]);
  });

  it("status dial: a tap lists every source for 5 s, a long touch opens the debug page", () => {
    const { d, svgOf } = deckHarness({ keys: DIALS });
    d.update(limits(), [], T0);
    d.tick(T0);
    expect(svgOf("plus:dial:3")).not.toContain("vt-status-label-WIN");
    expect(types(d.press("plus:dial:3", "short", T0 + 100))).toEqual([]);
    d.tick(T0 + 1_100);
    expect(svgOf("plus:dial:3")).toContain("vt-status-label-WIN");
    d.tick(T0 + 6_500);
    expect(svgOf("plus:dial:3")).not.toContain("vt-status-label-WIN");
    expect(types(d.press("plus:dial:3", "long", T0 + 7_000))).toEqual(["open_debug"]);
  });

  it("a new reset countdown or note on the limits strip is a clock frame, a new percentage a state change", () => {
    const row = { kind: "limit", label: "5h", usedPct: 42, resetIn: "2h 15m", note: null } as const;
    const strip = { kind: "limits", fiveHour: row, week: { ...row, label: "Week" } } as const;
    const sig = contentSignature(strip);
    expect(contentSignature({ ...strip, week: { ...strip.week, resetIn: "2h 14m" } })).toBe(sig);
    expect(contentSignature({ ...strip, fiveHour: { ...row, note: "As of 14:32" } })).toBe(sig);
    expect(contentSignature({ ...strip, fiveHour: { ...row, usedPct: 43 } })).not.toBe(sig);
  });
});
