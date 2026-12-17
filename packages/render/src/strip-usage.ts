import { glyph } from "./glyphs";
import { isInactiveNote, isLoginNote } from "./labels";
import { textWidth, type Weight } from "./metrics";
import type { ExtraTile, LimitsStrip, LimitTile } from "./model";
import { amountOf, amountSize, drawAmount, LEVEL_COLOR } from "./shared";
import { SS, STRIP, sized, stripDoc, text } from "./strip-kit";
import { n } from "./svg";
import { C, STROKE } from "./theme";

/**
 * Limits and extra usage in a touch strip segment. Same colours, notes and dimming as the limit
 * and extra keys; the gauge becomes a bar with the reset time or note to its right.
 */

const BAR = { x: STRIP.m, w: 88, h: 8 } as const;
/** Texts right of the bar start here and end at `STRIP.max`. */
const RIGHT_ROOM = STRIP.max - 108;

interface Foot {
  sizes: readonly number[];
  weight: Weight;
  fill: string;
}

/** How a note or reset time reads: state words 16 px bold, "As of" a 12 px side text. */
function footStyle(note: string): Foot {
  if (isLoginNote(note))
    return { sizes: [SS.word, SS.detail, SS.side], weight: 700, fill: C.permission };
  if (note === "Sign in") return { sizes: [SS.word, SS.detail, SS.side], weight: 700, fill: C.ink };
  if (note.startsWith("As of ")) return { sizes: [SS.side], weight: 400, fill: C.muted };
  return { sizes: [SS.detail, SS.side], weight: 400, fill: C.muted };
}

function rightText(id: string, y: number, s: string, f: Foot): string {
  const t = sized(s, RIGHT_ROOM, f.sizes, f.weight);
  return text(id, STRIP.max, y, t.s, t.size, f.weight, f.fill, "end");
}

function bar(id: string, y: number, ratio: number | null, fill: string): string {
  let out = `<rect id="${id}-track" x="${BAR.x}" y="${y}" width="${BAR.w}" height="${BAR.h}" rx="4" fill="${C.track}"/>`;
  if (ratio != null && ratio > 0)
    out += `<rect id="${id}" x="${BAR.x}" y="${y}" width="${n(Math.max(BAR.h, BAR.w * Math.min(1, ratio)))}" height="${BAR.h}" rx="4" fill="${fill}"/>`;
  return out;
}

/** One window in a 41 px band from `top`: label and percentage, then bar and reset time or note. */
function limitRow(m: LimitTile, top: number, tag: string): string {
  const used = m.usedPct;
  const has = used != null;
  const note = m.note ?? "";
  const dim = m.stale || note === "Sign in";
  const lc = dim ? C.faint : LEVEL_COLOR[m.level ?? "neutral"];
  const base = top + 15;
  let out = text(`vt-label-${tag}`, STRIP.m, base, m.label, SS.title, 700, C.muted);
  const num = has ? String(Math.round(used)) : "–";
  const uw = has ? textWidth("%", SS.detail, 700) + 2 : 0;
  const nw = textWidth(num, SS.title, 700);
  out += text(
    `vt-pct-${tag}`,
    STRIP.max - uw,
    base,
    num,
    SS.title,
    700,
    dim ? C.muted : C.ink,
    "end",
  );
  if (has) out += text(`vt-pct-unit-${tag}`, STRIP.max, base, "%", SS.detail, 700, C.muted, "end");
  if (m.ahead && has && !dim)
    out += glyph("arrowUp", lc, {
      id: `vt-ahead-glyph-${tag}`,
      x: STRIP.max - uw - nw - 4 - 14,
      y: base - 13,
      size: 14,
    });
  const barY = top + 26;
  out += bar(`vt-bar-${tag}`, barY, has ? used / 100 : null, lc);
  if (m.pacePct != null && has && !dim) {
    const x = n(BAR.x + (BAR.w * Math.min(100, Math.max(0, m.pacePct))) / 100);
    const xy = `x1="${x}" y1="${barY - 3}" x2="${x}" y2="${barY + BAR.h + 3}"`;
    out +=
      `<g id="vt-pace-${tag}">` +
      `<line ${xy} stroke="${C.ground}" stroke-width="7"/>` +
      `<line ${xy} stroke="${C.ink}" stroke-width="${STROKE.pace}"/></g>`;
  }
  const foot = m.note ? note : (m.resetIn ?? "");
  if (foot)
    out += rightText(
      m.note ? `vt-note-${tag}` : `vt-reset-${tag}`,
      top + 35,
      foot,
      m.note ? footStyle(note) : footStyle(""),
    );
  return out;
}

export function stripLimits(m: LimitsStrip): string {
  return stripDoc(limitRow(m.fiveHour, 9, "5h") + limitRow(m.week, 50, "week"));
}

export function stripExtra(m: ExtraTile): string {
  const note = m.note ?? "";
  const off = isInactiveNote(note);
  const signIn = note === "Sign in";
  const dim = m.stale || signIn || off;
  const lc = dim ? C.faint : LEVEL_COLOR[m.level ?? "neutral"];
  let out = text("vt-label", STRIP.m, 25, "Extra", SS.title, 700, C.muted);
  if (m.ratio != null && !off)
    out += text(
      "vt-pct",
      STRIP.max,
      25,
      `${Math.round(m.ratio * 100)} %`,
      SS.title,
      700,
      dim ? C.muted : C.ink,
      "end",
    );
  const { size, amount } = amountSize(amountOf(m, off), STRIP.max - STRIP.m);
  out += drawAmount(STRIP.m, 60, amount, size, off ? C.faint : dim ? C.muted : C.ink);
  const footY = 86;
  if (off || signIn || m.used == null) {
    // the state replaces bar and limit, as on the key
    if (m.note) {
      const f: Foot = signIn
        ? { sizes: [SS.word], weight: 700, fill: C.ink }
        : off
          ? { sizes: [SS.word], weight: 400, fill: C.faint }
          : footStyle(note);
      const t = sized(note, STRIP.max - STRIP.m, f.sizes, f.weight);
      out += text("vt-note", STRIP.m, footY, t.s, t.size, f.weight, f.fill);
    }
    return stripDoc(out);
  }
  if (m.limit) out += bar("vt-bar", footY - 9, m.ratio, lc);
  else out += text("vt-limit", STRIP.m, footY, "No limit", SS.detail, 400, C.muted);
  if (m.note) out += rightText("vt-note", footY, note, footStyle(note));
  else if (m.limit) out += rightText("vt-limit", footY, `/ ${m.limit}`, footStyle(""));
  return stripDoc(out);
}
