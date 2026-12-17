// Builds the probe into dev.h2k.vibetribe-probe.sdPlugin; run with node from the repo root.
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(join(here, "../../packages/plugin/package.json"));
const { build } = require("esbuild");
const { Resvg } = require("@resvg/resvg-js");
const OUT = join(here, "dev.h2k.vibetribe-probe.sdPlugin");

const pngSvg =
  '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#0E1116"/>' +
  '<rect x="3" y="3" width="194" height="94" rx="10" fill="none" stroke="#009E73" stroke-width="5"/>' +
  '<text x="10" y="34" font-family="DejaVu Sans" font-size="18" fill="#E6EDF3">PNG · title 18 px</text>' +
  '<text x="10" y="58" font-family="DejaVu Sans" font-size="16" fill="#E6EDF3">state word 16 px</text>' +
  '<text x="10" y="80" font-family="DejaVu Sans" font-size="14" fill="#E6EDF3">detail 14 px · 3/7</text></svg>';
const png = new Resvg(pngSvg, { font: { loadSystemFonts: true } }).render().asPng();

mkdirSync(join(OUT, "bin"), { recursive: true });
mkdirSync(join(OUT, "layouts"), { recursive: true });
mkdirSync(join(OUT, "imgs"), { recursive: true });
const icon = '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="40"><rect width="40" height="40" rx="8" fill="#E69F00"/></svg>';
for (const [name, size] of [["icon", 20], ["icon@2x", 40]]) {
  writeFileSync(join(OUT, `imgs/${name}.png`), new Resvg(icon, { fitTo: { mode: "width", value: size } }).render().asPng());
}
await build({
  entryPoints: [join(here, "plugin.ts")],
  outfile: join(OUT, "bin/plugin.js"),
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node24",
  nodePaths: [join(here, "../../packages/plugin/node_modules")],
  external: ["bufferutil", "utf-8-validate"],
  define: { __PNG_URL__: JSON.stringify(`data:image/png;base64,${png.toString("base64")}`) },
  banner: {
    js: 'import { createRequire as __createRequire } from "node:module"; const require = __createRequire(import.meta.url);',
  },
});
writeFileSync(
  join(OUT, "layouts/canvas.json"),
  JSON.stringify({ id: "canvas", items: [{ key: "canvas", type: "pixmap", rect: [0, 0, 200, 100] }] }, null, 2),
);
writeFileSync(
  join(OUT, "manifest.json"),
  JSON.stringify(
    {
      $schema: "https://schemas.elgato.com/streamdeck/plugins/manifest.json",
      UUID: "dev.h2k.vibetribe-probe",
      Name: "VibeTribe Strip Probe",
      Category: "VibeTribe Strip Probe",
      CategoryIcon: "imgs/icon",
      Version: "0.0.1.0",
      Author: "h2k.dev",
      Description: "Throwaway probe for the Stream Deck + touch strip.",
      Icon: "imgs/icon",
      CodePath: "bin/plugin.js",
      SDKVersion: 3,
      Nodejs: { Version: "24" },
      Software: { MinimumVersion: "7.1" },
      OS: [
        { Platform: "mac", MinimumVersion: "13" },
        { Platform: "windows", MinimumVersion: "10" },
      ],
      Actions: [
        {
          UUID: "dev.h2k.vibetribe-probe.strip",
          Name: "Strip probe",
          Icon: "imgs/icon",
          Controllers: ["Encoder"],
          Encoder: { layout: "layouts/canvas.json", TriggerDescription: { Rotate: "Next variant" } },
          States: [{ Image: "imgs/icon" }],
        },
      ],
    },
    null,
    2,
  ),
);
