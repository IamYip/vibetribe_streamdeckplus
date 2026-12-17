import type { SessionRecord } from "./session";

export function basenameAny(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? "";
}

const desktopTitleOf = (rec: SessionRecord): string | null =>
  rec.desktopTitle !== null && rec.desktopTitle.desktopId === rec.file?.hostSessionId
    ? rec.desktopTitle.title
    : null;

/**
 * A name the user gave, then Claude Desktop's title, the title from events, the name Claude Code
 * derived from the folder, the folder, the agent. Blank values count as missing.
 */
export function titleOf(rec: SessionRecord): string {
  const name = rec.file?.name?.trim() || null;
  const given = rec.file?.nameSource === "derived" ? null : name;
  return (
    given ||
    desktopTitleOf(rec)?.trim() ||
    rec.title?.trim() ||
    name ||
    basenameAny(rec.cwd) ||
    rec.agent
  );
}
