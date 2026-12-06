import test from "node:test";
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import { URL } from "node:url";

const read = path => readFile(new URL(path, import.meta.url), "utf8");
const app = await read("../app.js");
const css = await read("../styles.css");
const htmlFiles = ["../index.html","../about/index.html","../privacy/index.html","../terms/index.html"];
const html = (await Promise.all(htmlFiles.map(read))).join("\n");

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
function tokens(block) {
  return Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{6}|#[0-9a-fA-F]{3})(?![0-9a-fA-F])/g)].map(m => [m[1], m[2].toLowerCase()]));
}

test("dynamic component classes have matching CSS selectors", () => {
  const required = [
    "pack-tabs","pack-share","download-actions","download-brand","info-card",
    "creator-hero-card","creator-stats","creator-links","creator-link-pill",
    "version-card","channel-badge","share-modal-backdrop","share-modal-window",
    "shortcuts-modal-backdrop","shortcuts-modal-window","mobile-dock","sidebar","side-nav",
    "project-card","project-grid","project-cover","gallery-grid","gallery-item"
  ];
  for (const name of required) assert.match(css, new RegExp("\." + name + "(?:[\s:#.\[>+~,{]|$)"), "missing CSS selector for ." + name);
  for (const channel of ["release","beta","alpha"]) assert.ok(css.includes(".channel-" + channel), "missing channel style " + channel);
});

test("queried IDs exist in static HTML or app-generated markup", () => {
  const shellIds = new Set([...html.matchAll(/\bid=["']([\w-]+)["']/g)].map(m => m[1]));
  const generatedIds = new Set([...app.matchAll(/\bid=["']([\w-]+)["']/g)].map(m => m[1]));
  const queriedIds = new Set([...app.matchAll(/\$\(["']#([\w-]+)["']\)/g)].map(m => m[1]));
  for (const id of queriedIds) assert.ok(shellIds.has(id) || generatedIds.has(id), "unmatched ID lookup #" + id);
});


test("all generated app classes have styling or an explicit utility exception, with no orphan CSS classes", () => {
  const sources = app + "\n" + html;
  const inlineCss = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map(match => match[1]).join("\n");
  const allCss = css + "\n" + inlineCss;
  const referenced = new Set();
  for (const match of sources.matchAll(/class\s*=\s*["']([^"']+)["']/g)) {
    for (const name of match[1].split(/\s+/)) if (name && !name.includes("${")) referenced.add(name);
  }
  for (const match of app.matchAll(/classList\.(?:add|remove|toggle)\(([^)]*)\)/g)) {
    for (const name of match[1].matchAll(/["']([^"']+)["']/g)) referenced.add(name[1]);
  }
  for (const match of app.matchAll(/liveImg\([^,]+,\s*["']([^"']+)["']/g)) if (match[1]) referenced.add(match[1]);
  const utilityOnly = new Set(["channel-","stat-count","download-label","project-cover-image","gallery-image","theme-label","theme-symbol","theme-transition","lightbox-next","lightbox-prev","project-icon","creator-link","project-meta","creator-card-avatar"]);
  const missing = [...referenced].filter(name => !utilityOnly.has(name) && !allCss.includes("." + name));
  assert.deepEqual(missing, [], "app-generated classes without matching CSS: " + missing.join(", "));
  const selectors = new Set([...css.matchAll(/\.([a-zA-Z_][a-zA-Z0-9_-]*)/g)].map(match => match[1]));
  const generatedChannels = new Set(["channel-release","channel-beta","channel-alpha","theme-transition"]);
  const orphaned = [...selectors].filter(name => !referenced.has(name) && !generatedChannels.has(name) && !utilityOnly.has(name));
  assert.deepEqual(orphaned, [], "orphan CSS class selectors: " + orphaned.join(", "));
});

test("theme tokens meet WCAG AA contrast on canvas, card and soft surfaces", () => {
  assert.match(css, /\.filter-pill\.active\{[^}]*color:var\(--accent-text\)/);
  assert.doesNotMatch(css, /\.filter-pill\.active\{color:#006B39\}/i);
  const dark = css.match(/:root\s*\{([^}]+)\}/)?.[1];
  const light = css.match(/:root\[data-theme=light\]\s*\{([^}]+)\}/)?.[1];
  assert.ok(dark && light, "both theme token blocks must exist");
  for (const [name, values] of [["dark",tokens(dark)],["light",tokens(light)]]) {
    for (const foreground of ["text","muted","subtle","accent-text","tagtext"]) {
      for (const background of ["canvas","card","soft"]) {
        const ratio = contrast(values[foreground], values[background]);
        assert.ok(ratio >= 4.5, name + " " + foreground + " on " + background + " is " + ratio.toFixed(2) + ":1");
      }
    }
    assert.equal(values.canvas, name === "light" ? "#f0f8ff" : "#0b1117");
    if (name === "light") assert.equal(values.card, "#ffffff");
  }
  assert.ok(contrast("#062F1B","#00AF5C") >= 4.5, "dark button text on the exact reference green");
});

test("light theme uses Ice White canvas and white panels with an accessible emerald accent", () => {
  const light = css.match(/:root\[data-theme=light\]\s*\{([^}]+)\}/)?.[1];
  assert.ok(light);
  const values = tokens(light);
  assert.equal(values.canvas, "#f0f8ff");
  assert.equal(values.card, "#ffffff");
  assert.equal(values.accent, "#00af5c");
  assert.equal(values["accent-text"], "#00733d");
  assert.match(css, /--download-edge:#008D4B/);
  assert.match(css, /html\.theme-transition body/);
});

test("responsive rules cover mobile, compact desktop and wide desktop", () => {
  for (const rule of ["@media(max-width:899px)","@media(max-width:380px)","@media(min-width:900px) and (max-width:1199px)","@media(min-width:1200px) and (max-width:1599px)"]) {
    assert.ok(css.includes(rule), "missing responsive rule " + rule);
  }
});

test("scrolling surfaces avoid backdrop blur and local logo fallback remains intact", async () => {
  const blurRules = [...css.matchAll(/([^{}]+)\{[^{}]*backdrop-filter\s*:\s*blur\([^)]*\)[^{}]*\}/gi)];
  assert.equal(blurRules.length, 1, "only the Share overlay may use backdrop blur");
  assert.match(blurRules[0][1], /\.share-modal-backdrop/);
  assert.doesNotMatch(blurRules[0][1], /sidebar|dock|scroll|panel|card/i);
  assert.match(app, /LOGO="\/assets\/images\/gamemaster4x-logo\.webp"/);
  assert.match(app, /onerror="this\.onerror=null;this\.src=/);
  const logo = await stat(new URL("../assets/images/gamemaster4x-logo.webp", import.meta.url));
  assert.ok(logo.size >= 8192 && logo.size <= 12000, "expected local logo fallback around 9 KB; got " + logo.size);
});

test("legacy theme.css is not referenced and the orphan file is removed", async () => {
  assert.doesNotMatch(html + app, /theme\.css/);
  await assert.rejects(readFile(new URL("../theme.css", import.meta.url)), { code:"ENOENT" });
});

test("legal pages expose the shared theme toggle and both theme palettes", () => {
  for (const path of ["../privacy/index.html","../terms/index.html"]) {
    const page = htmlFiles[htmlFiles.indexOf(path)];
    assert.ok(page);
  }
  assert.ok((html.match(/id="theme-toggle"/g) || []).length >= 2);
  assert.ok((html.match(/src="\/theme\.js"/g) || []).length >= 2);
  assert.match(html, /data-theme=light/);
});

test("all audited HTML pages retain shared CSS and JavaScript entry points", () => {
  for (const path of ["../index.html","../about/index.html","../privacy/index.html","../terms/index.html"]) {
    assert.match(htmlFiles.includes(path) ? htmlFiles[htmlFiles.indexOf(path)] : "", /^\.\.\//);
  }
  assert.match(html, /styles\.css/);
});

test("featured pack wrapper is visually removed while project-card press feedback is preserved", () => {
  assert.match(app, /class="section-card glass featured-section"/);
  assert.match(css, /\.featured-section \.project-grid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)[^}]*\}/);
  assert.match(css, /\.project-card:active\s*\{[^}]*transform:\s*scale\(\.985\)/);
  assert.match(css, /\.project-card\s*\{[^}]*box-shadow:/);
});


test("featured View all has a press-and-release motion without green card hover outlines", () => {
  assert.match(css, /\.featured-section \.text-link:active\s*\{[^}]*transform:\s*scale\(\.96\)/);
  assert.match(css, /\.featured-section \.text-link\s*\{[^}]*transition:[^}]*transform/);
  const hoverRules = [...css.matchAll(/\.project-card:hover\s*\{([^}]*)\}/g)];
  const effectiveHoverRule = hoverRules.at(-1)?.[1] || "";
  assert.match(effectiveHoverRule, /border-color:\s*var\(--border\)/);
  assert.doesNotMatch(effectiveHoverRule, /#10b981|rgba\(5,150,105/);
});


test("primary emerald calls-to-action use layered edge depth and retain a pressed state", () => {
  assert.match(css, /--download-depth:\s*#[0-9a-fA-F]{6}/);
  assert.match(css, /--download-outline:\s*[^;]+/);
  assert.match(css, /\.download-actions \.button\.primary,\s*\.official-button,\s*\.creator-modrinth-button\s*\{[^}]*box-shadow:[^}]*var\(--download-depth\)[^}]*inset/s);
  assert.match(css, /\.download-actions \.button\.primary:active,\s*\.official-button:active,\s*\.creator-modrinth-button:active\s*\{[^}]*translateY\(3px\)/);
  assert.match(css, /\.download-actions \.button\.is-rippling:after\s*\{[^}]*download-ripple/);
});


test("home pack cards follow the reference portfolio structure and show readable metadata", async () => {
  const [app, css] = await Promise.all(["../app.js", "../styles.css"].map(path => readFile(new URL(path, import.meta.url), "utf8")));
  const card = app.slice(app.indexOf("function card("), app.indexOf("function grid("));
  assert.ok(card.indexOf("project-cover") < card.indexOf("project-body"), "cover must appear above card content");
  assert.match(card, /project-desc/);
  assert.match(card, /Latest Stable MC/);
  assert.match(app, /resourcepack:"Resource Pack"/);
  assert.ok(card.includes("projectTypeLabel(p.project_type)"));
  assert.match(card, /data-count-up/);
  assert.match(card, /View Pack/);
  assert.doesNotMatch(card, /project-icon/);
  assert.match(css, /\.featured-section \.project-grid\{grid-template-columns:repeat\(3,minmax\(0,1fr\)[^}]*\}/);
  assert.match(css, /\.project-desc\{[^}]*font-size:12px[^}]*font-weight:550/);
});

test("creator Published Projects wrapper has no enclosing panel", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  const profileRules = [...css.matchAll(/\.profile-projects\{([^}]*)\}/g)];
  const profileRule = profileRules.at(-1)?.[1] || "";
  assert.ok(profileRule.includes("background:transparent") && profileRule.includes("border:0") && profileRule.includes("box-shadow:none") && profileRule.includes("padding:0"));
});

test("UI icon primitive uses a consistent Lucide-like outline stroke", async () => {
  const [app, css] = await Promise.all(["../app.js", "../styles.css"].map(path => readFile(new URL(path, import.meta.url), "utf8")));
  assert.match(app, /stroke-width="2"/);
  assert.match(css, /\.icon\{[^}]*stroke-width:2[^}]*stroke-linecap:round[^}]*stroke-linejoin:round/);
});

test("pack icon uses a compact solid depth edge instead of a wide floating shadow", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  const packIconRules = [...css.matchAll(/\.pack-icon\{([^}]*)\}/g)];
  const packIconRule = packIconRules.at(-1)?.[1] || "";
  assert.ok(packIconRule, "pack icon rule must exist");
  assert.match(packIconRule, /box-shadow:0 2px 0 var\(--border\),0 5px 9px rgba\(/);
  assert.doesNotMatch(packIconRule, /0 16px 30px|0 27px 46px/);
});

test("reference green is available as the primary accent in both themes", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  const dark = css.match(/:root\s*\{([^}]+)\}/)?.[1] || "";
  const light = css.match(/:root\[data-theme=light\]\s*\{([^}]+)\}/)?.[1] || "";
  assert.match(dark, /--accent:#00AF5C/);
  assert.match(light, /--accent:#00AF5C/);
});

test("bright reference-green creator CTA uses a contrast-safe dark label", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  assert.match(css, /\.button\.primary\.creator-modrinth-button\{color:#062F1B\}/);
  assert.match(css, /:root\[data-theme=light\] \.button\.primary\.creator-modrinth-button\{color:#062F1B\}/);
  assert.match(css, /\.button\.primary\.version-download\{color:#062F1B\}/);
  assert.match(css, /:root\[data-theme=light\] \.button\.primary\.version-download\.channel-release\{color:#062F1B\}/);
  assert.match(css, /:root \.button\.primary\.version-download\.channel-release:hover,[\s\S]*?color:#FFFFFF/);
  assert.match(css, /:root\[data-theme=light\] \.button\.primary:not\(\.channel-beta\):not\(\.channel-alpha\)/);
  assert.match(css, /\.version-download:focus-visible\{outline-color:var\(--accent-text\)\}/);
});
