/**
 * Writes the `.streamDeckProfile` the plugin ships (`pnpm plugin:build`), in the structure of a
 * profile exported by Stream Deck 7: a ZIP with package.json and
 * Profiles/<ID>.sdProfile/{manifest.json,Profiles/<PAGE>/manifest.json,…/Images/}. The file is
 * generated from the declarations below and only ever read by Stream Deck, never by the plugin.
 */
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { crc32, deflateRawSync } from "node:zlib";
import type { KeyRole } from "../src/deck/keys";
import {
  ACTION_UUIDS,
  BUNDLED_PROFILE,
  PIPELINES_PROFILE,
  PLUGIN_UUID,
  PLUS_PROFILE,
} from "../src/ids";
import { MK2_MODEL, PLUS_MODEL } from "./profile-layout";

/** Keys by row; `back` is a home key with the instance setting that leads back. */
type Layout = readonly (readonly (KeyRole | "back")[])[];
const LAYOUT: Layout = [
  ["back", "inbox", "limit5h", "limitWeek", "extra"],
  ["status", "slot", "slot", "slot", "slot"],
  ["slot", "slot", "slot", "slot", "slot"],
];
/** The pipelines profile (spec §4.3): back and status as above, 13 pipeline keys. */
export const PIPELINES_LAYOUT: Layout = [
  ["back", "pipeline", "pipeline", "pipeline", "pipeline"],
  ["status", "pipeline", "pipeline", "pipeline", "pipeline"],
  ["pipeline", "pipeline", "pipeline", "pipeline", "pipeline"],
];

/** The Stream Deck + keys (spec Stream Deck + §4). */
export const PLUS_LAYOUT: Layout = [
  ["back", "inbox", "slot", "slot"],
  ["slot", "slot", "slot", "slot"],
];

/** The Stream Deck + dials from the left; null leaves a dial free. */
export const PLUS_DIALS: readonly (KeyRole | null)[] = [null, "limitsDial", "extra", "status"];

/** A device a profile is made for: its model, the controllers each page lists, its dials. */
interface Device {
  model: string;
  controllers: readonly ("Keypad" | "Encoder")[];
  keys: number;
  dials: readonly (KeyRole | null)[];
}
const MK2: Device = { model: MK2_MODEL, controllers: ["Keypad"], keys: 15, dials: [] };
const PLUS: Device = {
  model: PLUS_MODEL,
  controllers: ["Keypad", "Encoder"],
  keys: 8,
  dials: PLUS_DIALS,
};

/** The manifest `Profiles` entries the build writes; `seed` keeps each profile's ids apart. */
export const BUNDLED_PROFILES: readonly {
  entry: string;
  layout: Layout;
  seed: string;
  device: Device;
}[] = [
  { entry: BUNDLED_PROFILE, layout: LAYOUT, seed: "", device: MK2 },
  { entry: PIPELINES_PROFILE, layout: PIPELINES_LAYOUT, seed: "pipelines-", device: MK2 },
  { entry: PLUS_PROFILE, layout: PLUS_LAYOUT, seed: "plus-", device: PLUS },
];
const NO_PAGE = "00000000-0000-0000-0000-000000000000";
/** The oldest app the manifest allows (`Software.MinimumVersion`). */
const APP_VERSION = "7.1.0.0";
const OS_VERSION = "10.0.19045";

export interface PluginManifest {
  Version: string;
  Name: string;
  Actions: { UUID: string; Name: string }[];
}

/** A file, or a folder when `data` is absent. */
export interface ZipEntry {
  name: string;
  data?: Buffer;
}

/** Stable ids: the same declarations always give the same file. */
function idOf(seed: string, prefix = ""): string {
  const h = createHash("sha1").update(`vibetribe-profile-${prefix}${seed}`).digest("hex");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-5${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

type Actions = Record<string, unknown>;

/** A page manifest: the keypad and the dials hold their actions; null on an empty page. */
const page = (device: Device, content: { keys: Actions; dials: Actions } | null) => ({
  Controllers: device.controllers.map((Type) => ({
    Actions: content === null ? null : Type === "Keypad" ? content.keys : content.dials,
    Type,
  })),
  Icon: "",
  Name: "",
});

/** One action entry as Stream Deck exports it; `seed` keeps its id stable. */
function entry(manifest: PluginManifest, key: KeyRole | "back", seed: string): unknown {
  const uuid = ACTION_UUIDS[key === "back" ? "home" : key];
  const name = manifest.Actions.find((a) => a.UUID === uuid)?.Name;
  if (!name) throw new Error(`${uuid} is not in the manifest`);
  return {
    ActionID: seed,
    LinkedTitle: true,
    Name: name,
    Plugin: { Name: manifest.Name, UUID: PLUGIN_UUID, Version: manifest.Version },
    Resources: null,
    Settings: key === "back" ? { back: true } : {},
    State: 0,
    States: [{}],
    UUID: uuid,
  };
}

function actions(manifest: PluginManifest, layout: Layout, prefix: string): Actions {
  const out: Actions = {};
  for (const [row, keys] of layout.entries())
    for (const [column, key] of keys.entries()) {
      const place = `${column},${row}`;
      out[place] = entry(manifest, key, idOf(`key-${place}`, prefix));
    }
  return out;
}

/** Dials sit in row 0, the column is the dial's index; a free dial has no entry. */
function dialActions(manifest: PluginManifest, dials: Device["dials"], prefix: string): Actions {
  const out: Actions = {};
  for (const [column, role] of dials.entries()) {
    if (role === null) continue;
    const place = `${column},0`;
    out[place] = entry(manifest, role, idOf(`dial-${place}`, prefix));
  }
  return out;
}

const json = (value: unknown): Buffer => Buffer.from(JSON.stringify(value), "utf8");

/** The zip entries of the profile for the manifest `Profiles` entry `entry`. */
export function bundledProfileEntries(
  manifest: PluginManifest,
  entry: string = BUNDLED_PROFILE,
): ZipEntry[] {
  const spec = BUNDLED_PROFILES.find((p) => p.entry === entry);
  if (!spec) throw new Error(`${entry} is not a bundled profile`);
  const { seed, layout, device } = spec;
  // The first profile keeps the plugin's name; the others append what follows "VibeTribe" in the entry.
  const suffix = entry.slice(BUNDLED_PROFILE.length);
  const name = `${manifest.Name}${suffix}`;
  const root = `Profiles/${idOf("profile", seed).toUpperCase()}.sdProfile`;
  const defaultPage = idOf("default-page", seed);
  const contentPage = idOf("content-page", seed);
  const pageEntries = (id: string, content: Parameters<typeof page>[1]): ZipEntry[] => {
    const dir = `${root}/Profiles/${id.toUpperCase()}`;
    return [
      { name: `${dir}/` },
      { name: `${dir}/Images/` },
      { name: `${dir}/manifest.json`, data: json(page(device, content)) },
    ];
  };
  return [
    {
      name: "package.json",
      data: json({
        AppVersion: APP_VERSION,
        DeviceModel: device.model,
        DeviceSettings: null,
        FormatVersion: 1,
        OSType: "Windows",
        OSVersion: OS_VERSION,
        RequiredPlugins: [PLUGIN_UUID],
      }),
    },
    { name: "Profiles/" },
    { name: `${root}/` },
    {
      name: `${root}/manifest.json`,
      data: json({
        Device: { Model: device.model, UUID: idOf("device", seed) },
        Name: name,
        Pages: { Current: NO_PAGE, Default: defaultPage, Pages: [contentPage] },
        Version: "3.0",
      }),
    },
    { name: `${root}/Profiles/` },
    ...pageEntries(defaultPage, null),
    ...pageEntries(contentPage, {
      keys: actions(manifest, layout, seed),
      dials: dialActions(manifest, device.dials, seed),
    }),
  ];
}

/** A plain ZIP with fixed timestamps: deflated files, stored folders, no extras. */
export function zip(entries: readonly ZipEntry[]): Buffer {
  const DOS_DATE_1980 = 0x21;
  const locals: Buffer[] = [];
  const centrals: Buffer[] = [];
  let offset = 0;
  for (const e of entries) {
    const name = Buffer.from(e.name, "utf8");
    const data = e.data ?? Buffer.alloc(0);
    const packed = e.data ? deflateRawSync(data) : data;
    const common = Buffer.alloc(26);
    common.writeUInt16LE(20, 0);
    common.writeUInt16LE(0x0800, 2);
    common.writeUInt16LE(e.data ? 8 : 0, 4);
    common.writeUInt16LE(DOS_DATE_1980, 8);
    common.writeUInt32LE(crc32(data) >>> 0, 10);
    common.writeUInt32LE(packed.length, 14);
    common.writeUInt32LE(data.length, 18);
    common.writeUInt16LE(name.length, 22);
    const local = Buffer.concat([Buffer.from("PK\x03\x04", "latin1"), common, name, packed]);
    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    centrals.push(
      Buffer.concat([
        Buffer.from("PK\x01\x02", "latin1"),
        Buffer.from([20, 0]),
        common,
        tail,
        name,
      ]),
    );
    locals.push(local);
    offset += local.length;
  }
  const directory = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, directory, end]);
}

/** Writes `<pluginDir>/<manifest entry name>.streamDeckProfile` for each bundled profile; returns the paths. */
export function writeBundledProfile(pluginDir: string, manifest: PluginManifest): string[] {
  return BUNDLED_PROFILES.map(({ entry }) => {
    const path = join(pluginDir, `${entry}.streamDeckProfile`);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, zip(bundledProfileEntries(manifest, entry)));
    return path;
  });
}

/** Throws unless the entries read as a profile for `device` with one full content page. */
function validate(entries: readonly ZipEntry[], device: Device): void {
  const json = (n: string) => JSON.parse(entries.find((e) => e.name === n)?.data?.toString() ?? "");
  const manifestName = entries.find((e) =>
    /^Profiles\/[^/]+\.sdProfile\/manifest\.json$/.test(e.name),
  );
  if (!manifestName) throw new Error("profile manifest missing");
  const profile = json(manifestName.name);
  if (profile.Device?.Model !== device.model)
    throw new Error(`profile is for ${profile.Device?.Model}, not ${device.model}`);
  const root = manifestName.name.replace("/manifest.json", "");
  const content = json(
    `${root}/Profiles/${String(profile.Pages?.Pages?.[0]).toUpperCase()}/manifest.json`,
  );
  const types = content.Controllers.map((c: { Type: string }) => c.Type);
  if (types.join() !== device.controllers.join())
    throw new Error(
      `content page has controllers ${types.join()}, not ${device.controllers.join()}`,
    );
  const count = Object.keys(content.Controllers[0]?.Actions ?? {}).length;
  if (count !== device.keys) throw new Error(`profile has ${count} keys, not ${device.keys}`);
  const dials = Object.keys(content.Controllers[1]?.Actions ?? {}).length;
  const wanted = device.dials.filter((d) => d !== null).length;
  if (dials !== wanted) throw new Error(`profile has ${dials} dials, not ${wanted}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const dir = fileURLToPath(new URL(`../${PLUGIN_UUID}.sdPlugin`, import.meta.url));
  const manifest = JSON.parse(
    readFileSync(join(dir, "manifest.json"), "utf8"),
  ) as PluginManifest & {
    Profiles: { Name: string }[];
  };
  for (const { entry } of BUNDLED_PROFILES)
    if (!manifest.Profiles.some((p) => p.Name === entry))
      throw new Error(`manifest.json has no Profiles entry ${entry}`);
  for (const { entry, device } of BUNDLED_PROFILES)
    validate(bundledProfileEntries(manifest, entry), device);
  for (const path of writeBundledProfile(dir, manifest)) process.stdout.write(`${path}\n`);
  process.stdout.write(`validated ${BUNDLED_PROFILES.length} bundled profiles\n`);
}
