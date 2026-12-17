import { VARIANTS } from "../src/model";
import { boxOf } from "../src/png";
import { render } from "../src/render";
import { renderStrip, STRIP } from "../src/strip";
import { S, SAFE } from "../src/theme";
import { layoutIssues, place, STRIP_RULES } from "./measure-lib";
import { GALLERY_SAMPLES } from "./samples";
import { STRIP_SAMPLES } from "./strip-samples";

/**
 * Renders every gallery sample in both variants and every touch strip sample, measures each text
 * and symbol with resvg and fails when one leaves its safe area, a text is below the minimum
 * (18 px on keys, 12 px on strips) or two elements overlap.
 * Boxes depend on the installed DejaVu Sans: a local check (`pnpm tiles:measure`), not a CI test.
 */
let issues = 0;
for (const variant of VARIANTS) {
  for (const [name, tile] of GALLERY_SAMPLES) {
    const found = layoutIssues(place(render(tile, { variant }), boxOf));
    for (const issue of found) console.log(`FAIL ${variant} ${name}: ${issue}`);
    issues += found.length;
  }
}
const stripBox = (fragment: string) => boxOf(fragment, STRIP.width, STRIP.height);
for (const [name, strip] of STRIP_SAMPLES) {
  const found = layoutIssues(place(renderStrip(strip), stripBox), STRIP_RULES);
  for (const issue of found) console.log(`FAIL strip ${name}: ${issue}`);
  issues += found.length;
}
const tiles = GALLERY_SAMPLES.length;
const { safe, minSize } = STRIP_RULES;
console.log(
  issues === 0
    ? `tiles:measure: ${tiles} tiles x ${VARIANTS.length} variants, all texts inside [${SAFE.min}, ${SAFE.max}], none below ${S.min} px; ${STRIP_SAMPLES.length} strips inside x [${safe.minX}, ${safe.maxX}] y [${safe.minY}, ${safe.maxY}], none below ${minSize} px; no overlaps`
    : `tiles:measure: ${issues} issue(s)`,
);
process.exit(issues === 0 ? 0 : 1);
