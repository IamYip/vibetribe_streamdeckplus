# 0017: Stream Deck + as a second device, touch strip drawn by `render`

- Status: proposed (2026-12-17)

## Context
- The owner of this fork uses a Stream Deck + (8 keys, 4 dials, an 800 × 100 touch strip) and can only test on it. The MK.2 must keep working unchanged.
- Today the plugin only knows keys (`setImage`) and ships one profile for `DeviceType` 0; the live key refuses every other device.
- Eight keys hold Back, Inbox and six slots only if limits, extra usage and status move somewhere else.

## Decision
- Ship a second bundled profile, `profiles/VibeTribe Plus`, for `DeviceType` 7. One table maps device type to profile; no other code asks for the device.
- Keys: Back, Inbox, six slots. Dials: a session browser (rotate selects, press jumps), limits (5h and week), extra usage, status.
- Each dial segment is one 200 × 100 pixmap in a custom layout. `render` draws it as SVG, like a key, and the scheduler counts it against the same image budget.
- `extra` and `status` become `Keypad` and `Encoder` actions; the session browser and the combined limits are new encoder actions.

## Alternatives
- **Elgato's built-in layouts (text and bar items):** less code, but no state symbol, badge or colours of our own; the strip would look foreign. Rejected.
- **Page through the keys with a dial (`switchToProfile` with a page):** keeps more slots, but every page change makes all actions disappear and reappear. Left for later.
- **Show only keys on the Stream Deck + and leave the dials empty:** wastes half the device. Rejected.

## Consequences
- `DeckSurface` gets a second kind of image (strip) next to keys.
- The strip has its own minimum font size (12 px, 1 : 1 on the device, checked on the owner's Stream Deck +) that `tiles:measure` checks.
- The Stream Deck app shows SVG data URLs in a pixmap (probe on the device), so no PNG step is needed.
