import { FRAME_PRIORITY, type FramePriority } from "@vibetribe/core";
import type { StripTile, Tile } from "@vibetribe/render";

/**
 * What a tile says apart from its clocks: wait times (slot and inbox top), breathing level, reset
 * countdown and the stale/reset notes change without any event. Only a change of this signature
 * is a state frame. For the GitLab tiles the level goes but whether it breathes stays: only an
 * unseen failure breathes, so "seen" is a change of content.
 */
export function contentSignature(tile: Tile | StripTile): string {
  const copy: Record<string, unknown> = { ...tile };
  const clockless = (m: { resetIn?: string | null; note?: string | null }) => ({
    ...m,
    resetIn: null,
    note: null,
  });
  if (tile.kind === "slot") {
    delete copy.wait;
    delete copy.level;
    delete copy.tick;
    delete copy.marquee;
  } else if (tile.kind === "inbox") {
    if (tile.top) copy.top = { ...tile.top, wait: null };
  } else if (tile.kind === "limit") {
    delete copy.resetIn;
    delete copy.note;
  } else if (tile.kind === "limits") {
    copy.fiveHour = clockless(tile.fiveHour);
    copy.week = clockless(tile.week);
  } else if (tile.kind === "extra") {
    delete copy.note;
  } else if (tile.kind === "home") {
    if (tile.top) copy.top = { state: tile.top.state };
  } else if (tile.kind === "pipelines") {
    if (tile.top) copy.top = { state: tile.top.state, breathes: tile.top.level !== undefined };
  } else if (tile.kind === "pipeline") {
    delete copy.since;
    delete copy.level;
    copy.breathes = tile.level !== undefined;
  }
  return JSON.stringify(copy);
}

/** What the Deck knows about one key's new frame. */
export interface FrameFacts {
  /** the content signature changed */
  changed: boolean;
  breathes: boolean;
  /** a GitLab key (`pipelines` or `pipeline`) */
  pipeline: boolean;
  /** the frame differs from the key's previous one only by its title's marquee step */
  scrollOnly: boolean;
}

/**
 * A changed content signature is a state frame. Otherwise the frame is a breath step of a
 * breathing key, a marquee step, a working-dot step, or a clock: none of them may eat the
 * breathing headroom. Every frame of a pipeline key goes last (`pipeline`), except its new content
 * (its first image, GitLab coming on, a new unit): that goes as a clock frame, past the pipeline
 * cap but after Claude's state and breath frames, so a busy deck never leaves it blank or stale.
 */
export function framePriority(tile: Tile | StripTile, f: FrameFacts): FramePriority {
  if (f.pipeline) return f.changed ? FRAME_PRIORITY.clock : FRAME_PRIORITY.pipeline;
  if (f.changed) return FRAME_PRIORITY.state;
  if (f.breathes) return FRAME_PRIORITY.breathe;
  if (f.scrollOnly) return FRAME_PRIORITY.marquee;
  return tile.kind === "slot" && tile.state === "working"
    ? FRAME_PRIORITY.working
    : FRAME_PRIORITY.clock;
}
