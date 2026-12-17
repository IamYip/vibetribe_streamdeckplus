# 0018: Session titles from Claude Desktop's session files

- Status: accepted (2026-12-17); extends 0009

## Context
- Desktop sessions showed a name like `<folder>-x7` instead of the title in Desktop's sidebar. Claude Code now writes a `name` into `~/.claude/sessions/<pid>.json` for every session and marks a generated one with `nameSource: "derived"` (measured on a Mac, 2026-12-17). Until now that `name` always won.
- The real title is the `title` field of Desktop's file per Code session (`claude-code-sessions/<ws>/<acct>/local_<uuid>.json`, the file ADR 0009 reads for `lastFocusedAt`); it was filled in all 10 files checked. Desktop retitles sessions later on.
- ADR 0009 reads only the files of sessions that need attention. Titles are needed for every live Desktop session; the files are up to ~250 KB.

## Decision
- Title order: a name the user gave (`name` with `nameSource` absent or not `derived`) → Desktop's `title` → title from events → derived `name` → folder → agent. The rule lives in `core` (`titleOf`); the hub hands it Desktop's titles by Desktop id.
- The desktop loop (5 s) reads `title` from the files of live sessions with a Desktop id (`hostSessionId`): a new session at once, each file again after 30 s. Same file lookup as ADR 0009, read only, fail soft (the last title stays), titles never logged.
- `pnpm drift` and the hourly self-check count files with a text `title` (`desktop session titles`).

## Alternatives
- **Read titles with the focus, only for sessions that need attention:** a calm session would keep its generated name. Rejected.
- **Read every file every 5 s:** six times the reads for a title that rarely changes. Rejected.
- **Watch the files for changes:** cheaper on paper, but Desktop rewrites these files often and watching three folder levels on Windows and in WSL adds a moving part. Rejected for now.
- **Keep the derived name first and only fill in when it is missing:** the derived name is always there. Rejected.

## Consequences
- A Desktop session shows its sidebar title within 5 s of appearing and follows a retitle within about 35 s.
- An absent `nameSource` (older Claude Code) still lets `name` win; a new value of `nameSource` also counts as given by the user.
- If Desktop renames or drops `title`, sessions fall back to the derived name; the drift check reports it.
