import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { URL } from "node:url";

const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
const shell = await readFile(new URL("../index.html", import.meta.url), "utf8");
const about = await readFile(new URL("../about/index.html", import.meta.url), "utf8");

function contrast(a, b) {
  const luminance = hex => {
    const raw = hex.replace("#", "");
    const normalized = raw.length === 3 ? raw.split("").map(x => x + x).join("") : raw;
    const rgb = normalized.match(/[a-f0-9]{2}/gi).map(x => parseInt(x, 16) / 255);
    const linear = rgb.map(x => x <= .04045 ? x / 12.92 : ((x + .055) / 1.055) ** 2.4);
    return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
  };
  const x = luminance(a), y = luminance(b);
  return (Math.max(x, y) + .05) / (Math.min(x, y) + .05);
}
function vars(block) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6})/g)].map(m => [m[1], m[2].toLowerCase()]));
}

test("Pack Detail, Creator, Share, Shortcuts, Dock and Sidebar classes have matching CSS selectors", () => {
  const required = [
    "pack-tabs", "pack-share", "download-actions", "download-brand", "info-card",
    "creator-hero-card", "creator-stats", "creator-links", "creator-link-pill",
    "version-card", "channel-badge", "channel-release", "channel-beta", "channel-alpha",
    "share-modal-backdrop", "share-modal-window", "shortcuts-modal-backdrop",
    "shortcuts-modal-window", "mobile-dock", "sidebar", "side-nav"
  ];
  for (const name of required) assert.match(css, new RegExp("\\." + name + "(?:[\\s:#.\\[>+~,{]|$)"), "missing CSS selector for ." + name);
});

test("all static app ID lookups exist in the shell or generated app markup", () => {
  const shellIds = new Set([...shell.matchAll(/\bid=["']([\w-]+)["']/g)].map(m => m[1]));
  const generatedIds = new Set([...app.matchAll(/\bid=["']([\w-]+)["']/g)].map(m => m[1]));
  const queriedIds = new Set([...app.matchAll(/\$\(["']#([\w-]+)["']\)/g)].map(m => m[1]));
  for (const id of queriedIds) assert.ok(shellIds.has(id) || generatedIds.has(id), "unmatched app ID lookup #" + id);
});

test("all generated app classes resolve to a CSS selector or a documented parent style", () => {
  const classes = new Set();
  for (const match of app.matchAll(/class\s*=\s*["']([^"']+)["']/g)) {
    for (const name of match[1].split(/\s+/)) if (name && !name.includes("${")) classes.add(name);
  }
  for (const match of app.matchAll(/classList\.(?:add|remove|toggle)\\(([^)]*)\\)/g)) {
    for (const name of match[1].matchAll(/["']([^"']+)["']/g)) classes.add(name[1]);
  }
  for (const match of app.matchAll(/liveImg\([\\s\\S]{0,220}?,\s*["']([^"']+)["']/g)) if (match[1]) classes.add(match[1]);
  const parentStyled = new Set(["lightbox-next", "lightbox-prev"]);
  const missing = [...classes].filter(name => name !== "channel-" && !parentStyled.has(name) && !css.includes("." + name));
  assert.deepEqual(missing, []);
});

test("Release, Beta and Alpha dynamic channel classes all have styling", () => {
  for (const channel of ["release", "beta", "alpha"]) {
    assert.ok(css.includes(".channel-" + channel), "missing channel styling: " + channel);
    assert.ok(app.includes("channel-'+channel(v)"), "dynamic version badge generation changed unexpectedly");
  }
});

test("legacy orphan selectors and the unreferenced theme stylesheet are removed", async () => {
  for (const name of ["brand-g","mobile-g","cover-fallback","creator-nav-avatar","download-brand-svg","hero-copy","hero-monogram","lightbox-open","pack-cover-shade","pack-sidebar","platform-mark","profile-avatar","profile-grid","profile-hero","profile-link","pack-topline-label","snapshot-switch","sort-select","toggle-track","stat-live-label"]) {
    assert.ok(!css.includes("." + name), "orphan CSS selector remains: ." + name);
  }
  for (const path of ["../index.html","../about/index.html","../app.js","../README.md"]) {
    const source = await readFile(new URL(path, import.meta.url), "utf8");
    assert.ok(!source.includes("theme.css"), "unused theme.css is still referenced by " + path);
  }
  await assert.rejects(readFile(new URL("../theme.css", import.meta.url)), { code:"ENOENT" });
});

test("light and dark text tokens meet WCAG AA contrast on their base surfaces", () => {
  const darkBlock = css.match(/:root\s*\{([^}]+)\}/)?.[1];
  const lightBlock = css.match(/:root\[data-theme=light\]\s*\{([^}]+)\}/)?.[1];
  assert.ok(darkBlock && lightBlock, "theme variable blocks must exist");
  const themes = [{ name:"dark", values:vars(darkBlock) }, { name:"light", values:vars(lightBlock) }];
  for (const theme of themes) {
    for (const foreground of ["text","muted","subtle","accent","tagtext"]) {
      for (const background of ["canvas","card","soft"]) {
        const ratio = contrast(theme.values[foreground], theme.values[background]);
        assert.ok(ratio >= 4.5, theme.name + " " + foreground + " on " + background + " contrast " + ratio.toFixed(2));
      }
    }
  }
  assert.ok(contrast("#ffffff", "#047857") >= 4.5, "primary button white text contrast");
});

test("responsive breakpoints cover mobile, compact desktop and wide desktop", () => {
  for (const rule of ["@media(max-width:899px)","@media(max-width:380px)","@media(min-width:900px) and (max-width:1199px)","@media(min-width:1200px) and (max-width:1599px)"]) {
    assert.ok(css.includes(rule), "missing responsive rule " + rule);
  }
});

test("only the fixed Share overlay uses backdrop blur; local logo fallback remains intact", async () => {
  const blurRules = [...css.matchAll(/([^{}]+)\{[^{}]*backdrop-filter\s*:\s*blur\([^)]*\)[^{}]*\}/gi)];
  assert.equal(blurRules.length, 1, "unexpected backdrop blur rules");
  assert.match(blurRules[0][1], /\.share-modal-backdrop/);
  assert.doesNotMatch(blurRules[0][1], /sidebar|dock|scroll|panel|card/i);
  assert.match(app, /const ID=.*LOGO="\/assets\/images\/gamemaster4x-logo\.webp"/);
  assert.match(app, /onerror="this\.onerror=null;this\.src=/);
  const logo = await stat(new URL("../assets/images/gamemaster4x-logo.webp", import.meta.url));
  assert.ok(logo.size >= 8192 && logo.size <= 12000, "repo logo fallback should remain around 9 KB; found " + logo.size);
});
