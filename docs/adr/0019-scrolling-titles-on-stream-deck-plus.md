# 0019: Scrolling titles on Stream Deck + slot keys, with their own image allowance

- Status: accepted (2026-12-17)

## Context
- A session title too long for two lines on a slot key is cut with an ellipsis in the middle ("Local se…a project"). On the Stream Deck + the owner wants the whole title to scroll.
- Elgato's guideline is 10 `setImage` per second for the whole plugin (spec §5); the deck spends it on state changes, breathing, clocks and working dots. Six scrolling keys at 4 frames per second need 24 more.
- The owner can test only the Stream Deck +; the MK.2 must not change at all.

## Decision
- Only on keys of a Stream Deck + (`DeviceType` 7) a slot title that does not fit without "…" scrolls as one line, one character per 250 ms tick, 1 s pause at the start of each loop, a gap of no-break spaces around a middle dot. All such keys scroll at the same time (the owner's choice over taking turns).
- The renderer draws only the characters that fit the title width (no `clipPath`); the tile model carries the step (`SlotTile.marquee`), the plugin derives it from the time the key started showing the title.
- Frames that differ from the key's previous frame only by the step get the lowest priority, `marquee`, and their own allowance of 24 per rolling second (`MARQUEE_MAX_FRAMES`) on top of the 10/s budget. While a state or breath frame waits, marquee frames are dropped.

## Alternatives
- **Keys take turns scrolling:** stays inside 10/s but most titles stand still most of the time. Rejected by the owner.
- **Scroll by pixels inside a `clipPath`:** smoother, but it is unknown whether the Stream Deck app's SVG renderer honours `clipPath`, and `tiles:measure` would see text outside the safe area. Rejected.
- **Count marquee frames against the 10/s budget:** they would starve clocks and working dots, and change the MK.2's budget logic. Rejected.

## Consequences
- A Stream Deck + with scrolling titles can send up to 34 images per second; untested on the device. If it stutters, `MARQUEE_MAX_FRAMES` goes down.
- The MK.2 sends exactly the images it sent before; a test proves its keys never scroll.
- A scrolling title shows on one line in the first title size; the second line is free for the detail line.
