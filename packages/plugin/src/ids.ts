import type { KeyRole } from "./deck/keys";

/** Plugin UUID (spec §13, domain h2k.dev); the .sdPlugin directory carries the same name. */
export const PLUGIN_UUID = "dev.h2k.vibetribe";

/** One Stream Deck action per role; the manifest lists exactly these. */
export const ACTION_UUIDS: Record<KeyRole, string> = {
  slot: `${PLUGIN_UUID}.slot`,
  inbox: `${PLUGIN_UUID}.inbox`,
  limit5h: `${PLUGIN_UUID}.limit-5h`,
  limitWeek: `${PLUGIN_UUID}.limit-week`,
  extra: `${PLUGIN_UUID}.extra`,
  status: `${PLUGIN_UUID}.status`,
  home: `${PLUGIN_UUID}.home`,
  pipelines: `${PLUGIN_UUID}.pipelines`,
  pipeline: `${PLUGIN_UUID}.pipeline`,
  credits: `${PLUGIN_UUID}.credits`,
  limitsDial: `${PLUGIN_UUID}.limits-dial`,
};

/** `Name` of the manifest's profile entry; `switchToProfile` takes exactly this string. */
export const BUNDLED_PROFILE = "profiles/VibeTribe";

/** `Name` of the second bundled profile (spec §4.3), where the pipeline live key leads. */
export const PIPELINES_PROFILE = "profiles/VibeTribe Pipelines";

/** `Name` of the bundled profile for the Stream Deck + (8 keys, 4 dials). */
export const PLUS_PROFILE = "profiles/VibeTribe Plus";

/** The SDK's `DeviceType` of the devices that have bundled profiles. */
export const DEVICE_TYPE = { streamDeck: 0, streamDeckPlus: 7 } as const;

/** Which bundled profile a key leads into: the VibeTribe view, or the pipelines view. */
export type ProfileKind = "main" | "pipelines";

/**
 * The bundled profiles of each device type; the only place that ties a profile to a device.
 * A device type or kind missing here has no profile: its key shows the alert instead.
 */
export const PROFILES_BY_DEVICE: Readonly<
  Record<number, Readonly<Partial<Record<ProfileKind, string>>>>
> = {
  [DEVICE_TYPE.streamDeck]: { main: BUNDLED_PROFILE, pipelines: PIPELINES_PROFILE },
  [DEVICE_TYPE.streamDeckPlus]: { main: PLUS_PROFILE },
};
