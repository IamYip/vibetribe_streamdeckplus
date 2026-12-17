import { describe, expect, it } from "vitest";
import type { KeyPlacement } from "../src/deck/keys";
import { MARQUEE_MAX_FRAMES } from "../src/deck/marquee";
import { DEVICE_TYPE } from "../src/ids";
import { deckHarness, hubState, session, slot, svgFromDataUrl, T0 } from "./helpers";

const LONG = "Local session for the northwind billing project";

/** The bundled Stream Deck + layout: back, inbox and six slots, reported with their device type. */
function plusKeys(deviceType: number | undefined = DEVICE_TYPE.streamDeckPlus): KeyPlacement[] {
  const keys: KeyPlacement[] = [
    { id: "plus:0:1", role: "inbox", device: "plus", row: 0, column: 1 },
  ];
  for (const [row, column] of [
    [0, 2],
    [0, 3],
    [1, 0],
    [1, 1],
    [1, 2],
    [1, 3],
  ] as const)
    keys.push({
      id: `plus:${row}:${column}`,
      role: "slot",
      device: "plus",
      row,
      column,
      deviceType,
    });
  return keys;
}
const PLUS_SLOTS = plusKeys()
  .filter((k) => k.role === "slot")
  .map((k) => k.id);
const sessions = (n: number) =>
  Array.from({ length: n }, (_, i) => session(`s${i}`, { title: `${LONG} ${i}` }));
const titleLine = (svg: string) => /<text id="vt-title-1"[^>]*>([^<]*)</.exec(svg)?.[1] ?? "";

describe("Deck scrolling titles", () => {
  it("a long title on a Stream Deck + slot key moves one step per tick after its pause", () => {
    const { d, svgOf } = deckHarness({ keys: plusKeys() });
    d.update(hubState({ sessions: sessions(1) }), [], T0);
    const lines: string[] = [];
    for (let t = T0; t <= T0 + 3_000; t += 250) {
      d.tick(t);
      lines.push(titleLine(svgOf(PLUS_SLOTS[0] ?? "")));
    }
    expect(lines.slice(0, 4).every((l) => l === lines[0])).toBe(true);
    expect(new Set(lines.slice(4)).size).toBe(lines.length - 4);
    expect(lines.join("")).not.toContain("…");
  });

  it("all scrolling keys move at once, beyond the budget of 10 per second", () => {
    const { d, sentTo } = deckHarness({ keys: plusKeys() });
    d.update(hubState({ sessions: sessions(6) }), [], T0);
    for (let t = T0; t < T0 + 2_000; t += 250) d.tick(t);
    const before = PLUS_SLOTS.map(sentTo);
    for (let t = T0 + 2_000; t < T0 + 3_000; t += 250) d.tick(t);
    const perKey = PLUS_SLOTS.map((id, i) => sentTo(id) - (before[i] ?? 0));
    expect(perKey).toEqual([4, 4, 4, 4, 4, 4]);
    expect(perKey.reduce((a, b) => a + b)).toBe(MARQUEE_MAX_FRAMES);
  });

  it("a state change still comes at once while every key scrolls", () => {
    const { d, svgOf } = deckHarness({ keys: plusKeys(), max: 10 });
    const calm = sessions(6);
    d.update(hubState({ sessions: calm }), [], T0);
    for (let t = T0; t < T0 + 2_000; t += 250) d.tick(t);
    const asking = calm.map((v, i) =>
      i === 3
        ? { ...v, state: "needs_input" as const, episodeSince: T0 + 2_000, episodeSeen: false }
        : v,
    );
    d.update(hubState({ sessions: asking }), [], T0 + 2_000);
    d.tick(T0 + 2_000);
    expect(svgOf(PLUS_SLOTS[3] ?? "")).toContain(">Input<");
  });

  it("a breathing key's title moves with its breath frames", () => {
    const { d, sends } = deckHarness({ keys: plusKeys(), max: 10 });
    const asking = sessions(6).map((v, i) =>
      i === 0 ? { ...v, state: "needs_input" as const, episodeSince: T0, episodeSeen: false } : v,
    );
    d.update(hubState({ sessions: asking }), [], T0);
    for (let t = T0; t < T0 + 2_000; t += 250) d.tick(t);
    const id = PLUS_SLOTS[0] ?? "";
    const from = sends.length;
    for (let t = T0 + 2_000; t < T0 + 4_000; t += 250) d.tick(t);
    const lines = sends
      .slice(from)
      .filter((s) => s.id === id)
      .map((s) => titleLine(svgFromDataUrl(s.image) ?? ""));
    expect(lines.length).toBeGreaterThanOrEqual(8);
    expect(new Set(lines).size).toBe(lines.length);
  });

  it("titles that fit stand still on a Stream Deck +", () => {
    const { d, sentTo } = deckHarness({ keys: plusKeys() });
    d.update(hubState({ sessions: [session("a", { title: "atlas" })] }), [], T0);
    d.tick(T0);
    const first = sentTo(PLUS_SLOTS[0] ?? "");
    for (let t = T0 + 250; t <= T0 + 5_000; t += 250) d.tick(t);
    expect(sentTo(PLUS_SLOTS[0] ?? "")).toBe(first);
  });

  it.each([
    ["the MK.2 layout", undefined],
    ["keys reporting the MK.2 device type", DEVICE_TYPE.streamDeck],
  ])("never scrolls on %s", (_, deviceType) => {
    const keys = deviceType === undefined ? undefined : plusKeys(deviceType);
    const { d, svgOf, sentTo } = deckHarness(keys ? { keys } : {});
    const ids = keys ? PLUS_SLOTS : [1, 2, 3, 4, 5, 6].map(slot);
    d.update(hubState({ sessions: sessions(6) }), [], T0);
    // the budget draws all fifteen MK.2 keys within two seconds
    for (let t = T0; t <= T0 + 2_000; t += 250) d.tick(t);
    const first = ids.map(sentTo);
    const images = ids.map(svgOf);
    for (let t = T0 + 2_250; t <= T0 + 8_000; t += 250) d.tick(t);
    expect(ids.map(sentTo)).toEqual(first);
    expect(ids.map(svgOf)).toEqual(images);
    for (const svg of images) {
      expect(svg).toContain("…");
      expect(svg).toContain('id="vt-title-2"');
    }
  });
});
