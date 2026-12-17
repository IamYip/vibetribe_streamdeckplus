import { glyph } from "./glyphs";
import { textWidth } from "./metrics";
import type { StatusRow, StatusTile } from "./model";
import { SS, STRIP, sized, stripDoc, stripFrame, text } from "./strip-kit";
import { escapeXml } from "./svg";
import { C, HEALTH } from "./theme";

/**
 * Source health in a touch strip segment, read like the status key: all ok is one summary; else
 * the faulty sources (all of them after a tap) as a list on the left, the alert or "Others ok" on
 * the right. An alert adds the thick error frame.
 */

const LABEL_X = STRIP.m + 18;
/** Centre of the right-hand block; it spans 113–189 and the list (at most 108) ends left of it. */
const RIGHT = { cx: 151, w: 76 } as const;

function row(r: StatusRow, y: number): string {
  const h = HEALTH[r.health];
  const src = escapeXml(r.source);
  const wordFill = r.health === "off" ? C.faint : r.health === "ok" ? C.muted : C.ink;
  const wordX = LABEL_X + textWidth(r.source, SS.detail, 700) + 5;
  return (
    `<g id="vt-status-${src}" data-health="${r.health}">` +
    glyph(h.glyph, C[h.color], { id: `vt-status-glyph-${src}`, x: STRIP.m, y: y - 12, size: 14 }) +
    text(`vt-status-label-${src}`, LABEL_X, y, r.source, SS.detail, 700, C[h.label]) +
    text(`vt-status-word-${src}`, wordX, y, h.word, SS.detail, 400, wordFill) +
    "</g>"
  );
}

/** Up to five rows, centred; five rows take a 16 px pitch, fewer 20 px. */
function list(rows: StatusRow[]): string {
  const shown = rows.slice(0, 5);
  const pitch = shown.length >= 5 ? 16 : 20;
  const first = 55 - ((shown.length - 1) * pitch) / 2;
  return shown.map((r, i) => row(r, first + i * pitch)).join("");
}

function alertBlock(alert: string): string {
  const t = sized(alert, RIGHT.w, [SS.word, SS.detail, SS.side], 700);
  return (
    glyph("octagon", C.error, {
      id: "vt-alert-glyph",
      x: RIGHT.cx - 12,
      y: 22,
      size: 24,
      filled: true,
    }) + text("vt-alert", RIGHT.cx, 70, t.s, t.size, 700, C.error, "middle")
  );
}

/** Big symbol on the left, a title and a detail line beside it. */
function summary(
  mark: string,
  title: { id: string; s: string; size: number },
  detail: { id: string; s: string },
): string {
  const x = 76;
  const t = sized(title.s, STRIP.max - x, [title.size, SS.detail, SS.side], 700);
  return (
    mark +
    text(title.id, x, 47, t.s, t.size, 700, C.ink) +
    text(detail.id, x, 70, detail.s, SS.detail, 400, C.muted)
  );
}

export function stripStatus(m: StatusTile): string {
  const bad = m.rows.filter((r) => r.health === "stale" || r.health === "missing");
  const okCount = m.rows.filter((r) => r.health === "ok").length;
  let out = m.alert ? stripFrame("thick", C.error) : "";
  if (m.expanded || bad.length) {
    out += list(m.expanded ? m.rows : bad);
    if (m.alert) out += alertBlock(m.alert);
    else if (!m.expanded && okCount)
      out += text("vt-status-rest", RIGHT.cx, 55, "Others ok", SS.detail, 400, C.muted, "middle");
    return stripDoc(out);
  }
  if (m.alert)
    return stripDoc(
      out +
        summary(
          glyph("octagon", C.error, { id: "vt-alert-glyph", x: 20, y: 30, size: 40, filled: true }),
          { id: "vt-alert", s: m.alert, size: SS.word },
          { id: "vt-status-count", s: "Sources ok" },
        ),
    );
  return stripDoc(
    summary(
      glyph("check", C.done, { id: "vt-status-ok-glyph", x: 20, y: 30, size: 40 }),
      { id: "vt-status-summary", s: "Sources ok", size: SS.title },
      { id: "vt-status-count", s: `${okCount} active` },
    ),
  );
}
