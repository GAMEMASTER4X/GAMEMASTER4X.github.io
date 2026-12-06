import test from "node:test";
import assert from "node:assert/strict";
import { collectAxeContrastViolations, formatContrastReport } from "../scripts/contrast-audit.mjs";

test("collects every axe color-contrast node with its exact audit context and colors", () => {
  const result = {
    violations: [
      {
        id: "color-contrast",
        impact: "serious",
        nodes: [
          {
            target: [".share-copy-row .button.copied"],
            failureSummary: "Element has insufficient color contrast of 2.88",
            any: [{ data: { fgColor: "#FFFFFF", bgColor: "#00AF5C", contrastRatio: 2.88, expectedContrastRatio: "4.5:1" } }]
          },
          {
            target: ["#share-modal .share-modal-hint"],
            failureSummary: "Element has insufficient color contrast of 4.1",
            any: [{ data: { fgColor: "#667788", bgColor: "#FFFFFF", contrastRatio: 4.1, expectedContrastRatio: "4.5:1" } }]
          }
        ]
      },
      { id: "landmark-one-main", impact: "moderate", nodes: [{ target: ["body"] }] }
    ]
  };
  const records = collectAxeContrastViolations(result, {
    theme: "light",
    viewport: "360x900",
    view: "#pack/fresh-vanilla-plus / Share Modal"
  });
  assert.equal(records.length, 2);
  assert.deepEqual(records.map(record => record.selector), [
    ".share-copy-row .button.copied",
    "#share-modal .share-modal-hint"
  ]);
  assert.deepEqual(records[0], {
    theme: "light",
    viewport: "360x900",
    view: "#pack/fresh-vanilla-plus / Share Modal",
    rule: "color-contrast",
    impact: "serious",
    selector: ".share-copy-row .button.copied",
    foregroundColor: "#FFFFFF",
    backgroundColor: "#00AF5C",
    contrastRatio: 2.88,
    requiredRatio: "4.5:1",
    failureSummary: "Element has insufficient color contrast of 2.88"
  });
});

test("formats all collected violations as a complete diagnostic report", () => {
  const records = collectAxeContrastViolations({
    violations: [{
      id: "color-contrast",
      nodes: [{
        target: [".creator-modrinth-callout"],
        any: [{ data: { fgColor: "#FFFFFF", bgColor: "#05120F", contrastRatio: 18.4, expectedContrastRatio: "4.5:1" } }]
      }]
    }]
  }, { theme: "dark", viewport: "1440x900", view: "#profile / Creator Profile Callout" });
  const report = formatContrastReport(records);
  assert.match(report, /Axe color-contrast violations: 1/);
  assert.match(report, /dark \| 1440x900 \| #profile \/ Creator Profile Callout/);
  assert.match(report, /foreground=#FFFFFF/);
  assert.match(report, /background=#05120F/);
  assert.match(report, /contrast=18\.4/);
  assert.match(report, /required=4\.5:1/);
});

test("returns an empty report when axe finds no color-contrast violations", () => {
  const records = collectAxeContrastViolations({
    violations: [{ id: "aria-valid-attr-value", nodes: [{ target: ["button"] }] }]
  }, { theme: "light", viewport: "900x900", view: "#home" });
  assert.deepEqual(records, []);
  assert.equal(formatContrastReport(records), "Axe color-contrast violations: 0");
});

import { readFile } from "node:fs/promises";

test("light-theme Modrinth and Share actions use AA-safe labels on reference emerald", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /:root\[data-theme=light\] \.official-button,[\s\S]*?color:#062F1B/);
  assert.match(css, /:root\[data-theme=light\] \.share-copy-row \.button\.primary,[\s\S]*?\.share-copy-row \.button\.copied\{color:#062F1B\}/);
  const luminance = hex => {
    const values = hex.slice(1).match(/../g).map(value => parseInt(value, 16) / 255);
    const linear = values.map(value => value <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  };
  const foreground = luminance("#062F1B"), background = luminance("#00AF5C");
  const ratio = (Math.max(foreground, background) + .05) / (Math.min(foreground, background) + .05);
  assert.ok(ratio >= 4.6, "dark label on reference emerald must exceed the 4.6:1 safety margin; got " + ratio.toFixed(2));
});

test("shortcuts modal audit dispatches keyboard input from a real Element target", async () => {
  const script = await readFile(new URL("../scripts/browser-audit.mjs", import.meta.url), "utf8");
  assert.match(script, /document\.body\.dispatchEvent\(new KeyboardEvent\("keydown", \{ key:"\?", bubbles:true \}\)\)/);
  assert.doesNotMatch(script, /document\.dispatchEvent\(new KeyboardEvent\("keydown"/);
});
