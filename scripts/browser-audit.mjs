import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";
import { collectAxeContrastViolations, formatContrastReport } from "./contrast-audit.mjs";

const root = resolve(process.cwd());
const snapshot = JSON.parse(await readFile(resolve(root, "data/modrinth-sync.json"), "utf8"));
const fallbackCreator = snapshot.creators.find(creator => String(creator.id) === "JwjdPKYA");
const fallbackProject = fallbackCreator?.projects?.find(project => /inter-glyphs/i.test(project.title || ""));
if (fallbackProject) fallbackProject.versions = [];
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jS9sAAAAASUVORK5CYII=", "base64");
const mime = { ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".webp":"image/webp", ".png":"image/png", ".svg":"image/svg+xml" };
const server = createServer(async (req, res) => {
  try {
    const pathname = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    const file = resolve(root, pathname === "/" ? "index.html" : "." + pathname);
    if (file !== root && !file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const body = pathname === "/data/modrinth-sync.json" ? Buffer.from(JSON.stringify(snapshot)) : await readFile(file);
    res.writeHead(200, { "content-type": mime[extname(file)] || "application/octet-stream", "cache-control":"no-store" });
    res.end(body);
  } catch { res.writeHead(404).end("Not found"); }
});
await new Promise(resolve => server.listen(4173, "127.0.0.1", resolve));
const base = "http://127.0.0.1:4173";
const creators = new Map(snapshot.creators.map(c => [String(c.id), c]));
const projects = new Map(snapshot.creators.flatMap(c => (c.projects || []).map(p => [String(p.id), String(c.id) === "JwjdPKYA" && /inter-glyphs/i.test(p.title || "") ? { ...p, versions: [] } : p])));
const secondaryPack = [...projects.values()].find(project => /inter-glyphs/i.test(project.title || ""));
const errors = [];
const contrastViolations = [];
const coverageIssues = [];
let checks = 0;
let overlayChecks = 0;

function contrastRatio(foreground, background) {
  const channels = value => value.match(/[\d.]+/g).slice(0, 3).map(Number).map(channel => {
    const normalized = channel / 255;
    return normalized <= 0.04045 ? normalized / 12.92 : ((normalized + 0.055) / 1.055) ** 2.4;
  });
  const luminance = value => {
    const [r, g, b] = channels(value);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const a = luminance(foreground), b = luminance(background);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}


async function collectContrast(page, theme, width, view, scope) {
  let builder = new AxeBuilder({ page }).withRules(["color-contrast"]);
  if (scope) builder = builder.include(scope);
  const result = await builder.analyze();
  contrastViolations.push(...collectAxeContrastViolations(result, {
    theme,
    viewport: width + "x900",
    view
  }));
}

async function auditOpenDropdowns(page, theme, width, view) {
  const dropdowns = page.locator("[data-dropdown]");
  const count = await dropdowns.count();
  for (let index = 0; index < count; index++) {
    const dropdown = dropdowns.nth(index);
    const trigger = dropdown.locator("[data-dropdown-trigger]");
    const label = (await trigger.locator(".dropdown-label").textContent().catch(() => ""))?.trim() || "Dropdown " + (index + 1);
    await trigger.click();
    const menu = dropdown.locator(".dropdown-menu");
    if (!await menu.isVisible().catch(() => false)) continue;
    await collectContrast(page, theme, width, view + " / Custom Dropdown: " + label, "[data-dropdown].open .dropdown-menu");
    const option = menu.locator("[data-dropdown-option]").first();
    if (await option.count()) {
      await option.hover();
      await collectContrast(page, theme, width, view + " / Dropdown Hover: " + label, "[data-dropdown].open .dropdown-option:hover");
      await page.mouse.move(0, 890);
      await option.focus();
      await collectContrast(page, theme, width, view + " / Dropdown Focus: " + label, "[data-dropdown].open .dropdown-option:focus");
    }
    await trigger.click();
    overlayChecks++;
  }
}

async function auditShortcutsModal(page, theme, width, view) {
  if (width < 900) return;
  await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent("keydown", { key:"?", bubbles:true })));
  const modal = page.locator("#shortcuts-modal");
  const opened = await modal.waitFor({ state:"visible", timeout:1500 }).then(() => true).catch(() => false);
  if (!opened) {
    coverageIssues.push(theme + " " + width + " " + view + ": Shortcuts Modal could not be opened for audit");
    return;
  }
  await collectContrast(page, theme, width, view + " / Shortcuts Modal", "#shortcuts-modal");
  const close = modal.locator(".shortcuts-modal-close");
  await close.hover();
  await collectContrast(page, theme, width, view + " / Shortcuts Modal Close Hover", ".shortcuts-modal-close");
  await page.mouse.move(0, 890);
  await close.focus();
  await collectContrast(page, theme, width, view + " / Shortcuts Modal Close Focus", ".shortcuts-modal-close");
  await close.click();
  overlayChecks++;
}

async function auditShareModal(page, theme, width, view) {
  const trigger = page.locator("#share");
  if (!await trigger.count()) {
    coverageIssues.push(theme + " " + width + " " + view + ": Share Modal trigger is missing");
    return;
  }
  await trigger.click();
  const modal = page.locator("#share-modal");
  const opened = await modal.waitFor({ state:"visible", timeout:3000 }).then(() => true).catch(() => false);
  if (!opened) {
    coverageIssues.push(theme + " " + width + " " + view + ": Share Modal could not be opened for audit");
    return;
  }
  await collectContrast(page, theme, width, view + " / Share Modal", "#share-modal");
  const copy = modal.locator("#share-copy");
  if (await copy.count()) {
    await copy.hover();
    await collectContrast(page, theme, width, view + " / Share Modal Copy Hover", "#share-copy");
    await page.mouse.move(0, 890);
    await copy.focus();
    await collectContrast(page, theme, width, view + " / Share Modal Copy Focus", "#share-copy");
    await copy.evaluate(element => element.classList.add("copied"));
    await collectContrast(page, theme, width, view + " / Share Modal Copied State", "#share-copy");
    await copy.evaluate(element => element.classList.remove("copied"));
  }
  const close = modal.locator(".share-modal-close");
  await close.hover();
  await collectContrast(page, theme, width, view + " / Share Modal Close Hover", ".share-modal-close");
  await page.mouse.move(0, 890);
  await close.focus();
  await collectContrast(page, theme, width, view + " / Share Modal Close Focus", ".share-modal-close");
  await close.click();
  overlayChecks++;
}

async function auditVersionPanel(page, theme, width, view) {
  await page.locator('[data-tab="versions"]').click();
  const firstCard = page.locator(".version-card").first();
  const rendered = await firstCard.waitFor({ timeout:7000 }).then(() => true).catch(() => false);
  if (!rendered) {
    coverageIssues.push(theme + " " + width + " " + view + ": Version panel did not render a version card");
    return;
  }
  await collectContrast(page, theme, width, view + " / Versions and Channel Badges");
  await auditOpenDropdowns(page, theme, width, view + " / Versions");
  for (const channel of ["release", "beta", "alpha"]) {
    const button = page.locator(".version-download.channel-" + channel).first();
    if (!await button.count()) continue;
    await button.hover();
    await collectContrast(page, theme, width, view + " / " + channel + " Download Hover", ".version-download.channel-" + channel);
    await page.mouse.move(0, 890);
    await button.focus();
    await collectContrast(page, theme, width, view + " / " + channel + " Download Focus", ".version-download.channel-" + channel);
  }
}

async function auditControlStates(page, theme, width, view, selector, label) {
  const control = page.locator(selector).first();
  if (!await control.count() || !await control.isVisible().catch(() => false)) return;
  await control.hover();
  await collectContrast(page, theme, width, view + " / " + label + " Hover", selector);
  await page.mouse.move(0, 890);
  await control.focus();
  await collectContrast(page, theme, width, view + " / " + label + " Focus", selector);
}

async function auditVersionChannelButtons(page, theme, width) {
  await page.evaluate(() => {
    const host = document.createElement("div");
    host.id = "__version-channel-audit-fixture";
    host.style.cssText = "position:fixed;z-index:2147483647;top:8px;left:8px;width:calc(100vw - 16px);display:flex;gap:4px;padding:4px;background:var(--card)";
    host.innerHTML = ["release", "beta", "alpha"].map(channel => `
      <a class="button primary version-download channel-${channel}" style="flex:1 1 0;width:auto;min-width:0;margin:0;padding:8px 4px" href="#channel-audit">${channel}</a>
    `).join("");
    document.body.appendChild(host);
  });
  await collectContrast(page, theme, width, "Version channel buttons / default", "#__version-channel-audit-fixture");

  const expected = {
    release: { background: "rgb(0, 175, 92)", hover: "rgb(6, 95, 70)", foreground: "rgb(6, 47, 27)", hoverForeground: "rgb(255, 255, 255)" },
    beta: { background: "rgb(180, 83, 9)", hover: "rgb(146, 64, 14)", foreground: "rgb(255, 255, 255)", hoverForeground: "rgb(255, 255, 255)" },
    alpha: { background: "rgb(220, 38, 38)", hover: "rgb(153, 27, 27)", foreground: "rgb(255, 255, 255)", hoverForeground: "rgb(255, 255, 255)" }
  };

  try {
    for (const channel of ["beta", "alpha", "release"]) {
      const button = page.locator("#__version-channel-audit-fixture .channel-" + channel);
      const base = await button.evaluate(element => {
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, foreground: style.color };
      });
      const target = expected[channel];
      if (base.background !== target.background) throw new Error(theme + " " + width + ": " + channel + " default background " + base.background + ", expected " + target.background);
      if (base.foreground !== target.foreground) throw new Error(theme + " " + width + ": " + channel + " default foreground " + base.foreground + ", expected " + target.foreground);

      await button.hover();
      await collectContrast(page, theme, width, "Version channel " + channel + " / hover", "#__version-channel-audit-fixture .channel-" + channel);
      const hovered = await button.evaluate(element => {
        const style = getComputedStyle(element);
        return { background: style.backgroundColor, foreground: style.color };
      });
      if (hovered.background !== target.hover) throw new Error(theme + " " + width + ": " + channel + " hover background " + hovered.background + ", expected " + target.hover);
      if (hovered.foreground !== target.hoverForeground) throw new Error(theme + " " + width + ": " + channel + " hover foreground " + hovered.foreground + ", expected " + target.hoverForeground);
      await button.evaluate(element => element.focus({ focusVisible: true }));
      await collectContrast(page, theme, width, "Version channel " + channel + " / focus", "#__version-channel-audit-fixture .channel-" + channel);
      const focus = await button.evaluate(element => {
        const style = getComputedStyle(element);
        return { outlineStyle: style.outlineStyle, outlineWidth: parseFloat(style.outlineWidth), outlineColor: style.outlineColor,
          surface: getComputedStyle(document.getElementById("__version-channel-audit-fixture")).backgroundColor };
      });
      if (focus.outlineStyle === "none" || focus.outlineWidth < 2) throw new Error(theme + " " + width + ": " + channel + " focus-visible ring is missing or too thin");
      if (contrastRatio(focus.outlineColor, focus.surface) < 3) throw new Error(theme + " " + width + ": " + channel + " focus-visible ring contrast below 3:1");
    }
  } finally {
    await page.locator("#__version-channel-audit-fixture").evaluate(element => element.remove());
    await page.mouse.move(0, 890);
  }
}

const browser = await chromium.launch({ headless: true });
try {
  for (const theme of ["light", "dark"]) {
    const context = await browser.newContext({ colorScheme: theme });
    const page = await context.newPage();
    await page.addInitScript(value => {
      localStorage.setItem("g4x-theme", value);
      const nativeMatchMedia = window.matchMedia.bind(window);
      window.matchMedia = query => query.includes("(hover: hover) and (pointer: fine)")
        ? { matches:true, media:query, onchange:null, addListener(){}, removeListener(){}, addEventListener(){}, removeEventListener(){}, dispatchEvent(){ return false; } }
        : nativeMatchMedia(query);
    }, theme);
    page.on("pageerror", error => errors.push("pageerror: " + error.message));
    page.on("console", message => {
      if (message.type() === "warning" || message.type() === "error") errors.push("console " + message.type() + ": " + message.text());
    });
    await page.route("**/*", async route => {
      const request = route.request(), u = new URL(request.url());
      if (u.origin === base) return route.continue();
      if (u.hostname === "api.modrinth.com") {
        const parts = u.pathname.split("/").filter(Boolean);
        let value = null;
        if (parts[1] === "user") {
          const creator = creators.get(parts[2]);
          value = parts[3] === "projects" ? (creator?.projects || []) : (creator?.profile || null);
        } else if (parts[1] === "project" && parts[3] === "version") {
          value = projects.get(parts[2])?.versions || [];
          if (String(parts[2]) === String(secondaryPack?.id) && !value.length) value = [{
            id: "audit-live-fallback", name: "Audit live fallback", version_number: "1.0.0", version_type: "release",
            downloads: 1, date_published: "2026-12-01T00:00:00Z", game_versions: ["1.21.1"], loaders: ["minecraft"],
            changelog: "Browser audit fallback fixture", files: [{ filename: "audit-pack.zip", size: 1024, url: "https://cdn.example/audit-pack.zip", primary: true }]
          }];
        }
        return route.fulfill({ status: value === null ? 404 : 200, contentType:"application/json", body:JSON.stringify(value ?? {error:"fixture missing"}) });
      }
      if (u.hostname === "cdn.jsdelivr.net" && request.resourceType() === "script")
        return route.fulfill({ status:200, contentType:"application/javascript", body:"" });
      if (u.hostname === "fonts.googleapis.com" && request.resourceType() === "stylesheet")
        return route.fulfill({ status:200, contentType:"text/css", body:"" });
      if (u.hostname === "fonts.gstatic.com")
        return route.fulfill({ status:204, body:"" });
      if (request.resourceType() === "image")
        return route.fulfill({ status:200, contentType:"image/png", body:png });
      return route.continue();
    });

    for (const width of [360, 900, 980, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(base + "/#home", { waitUntil:"domcontentloaded" });
      await page.locator(".home-hero").waitFor({ timeout:15000 });
      await auditVersionChannelButtons(page, theme, width);
      const routes = [
        ["#home", ".home-hero"],
        ["#projects", ".project-grid"],
        ["#updates", ".project-grid"],
        ["#profile", ".creator-hero-card"],
        ["#creator/JwjdPKYA", ".creator-hero-card"]
      ];
      if (secondaryPack) routes.push(["#pack/" + encodeURIComponent(secondaryPack.slug || secondaryPack.id), ".pack-hero"]);
      routes.push(["#pack/fresh-vanilla-plus", ".pack-hero"]);
      for (const [hash, selector] of routes) {
        await page.evaluate(value => { location.hash = value; }, hash);
        await page.locator(selector).first().waitFor({ timeout:15000 });
        await page.waitForTimeout(450);
        const state = await page.evaluate(() => {
          const doc = document.documentElement;
          const duplicateIds = [...document.querySelectorAll("[id]")].map(x => x.id).filter((id, i, all) => all.indexOf(id) !== i);
          const brokenImages = [...document.images].filter(img => img.getAttribute("src")?.trim() && img.complete && img.naturalWidth === 0).map(img => img.currentSrc || img.src);
          const clippedHeadings = [...document.querySelectorAll("h1,h2,h3")].filter(el => {
            const r = el.getBoundingClientRect(), style = getComputedStyle(el);
            return r.width > 0 && style.display !== "none" && !(style.textOverflow === "ellipsis" && style.overflowX === "hidden") && el.scrollWidth > el.clientWidth + 2;
          }).map(el => el.textContent.trim().slice(0,80));
          const textBlocks = [...document.querySelectorAll("h1,h2,h3,h4,p,small,dt,dd,li")].filter(el => {
            const r = el.getBoundingClientRect(), style = getComputedStyle(el);
            return el.textContent.trim() && r.width > 1 && r.height > 1 && style.display !== "none" && style.visibility !== "hidden" && !["absolute","fixed"].includes(style.position);
          });
          const overlappingText = [];
          for (let i=0;i<textBlocks.length;i++) for (let j=i+1;j<textBlocks.length;j++) {
            const a=textBlocks[i], b=textBlocks[j];
            if (a.parentElement!==b.parentElement) continue;
            const x=a.getBoundingClientRect(), y=b.getBoundingClientRect();
            const w=Math.min(x.right,y.right)-Math.max(x.left,y.left), h=Math.min(x.bottom,y.bottom)-Math.max(x.top,y.top);
            if (w>2 && h>2) overlappingText.push(a.textContent.trim().slice(0,35)+" <> "+b.textContent.trim().slice(0,35));
          }
          return {
            width: innerWidth, scrollWidth: Math.max(doc.scrollWidth, document.body.scrollWidth),
            duplicateIds, brokenImages, clippedHeadings, overlappingText,
            cssRules: [...document.styleSheets].filter(s => s.href?.includes("/styles.css")).map(s => { try { return s.cssRules.length; } catch(e) { return -1; } })
          };
        });
        if (state.scrollWidth > width + 1) throw new Error(theme + " " + width + " " + hash + ": horizontal overflow " + state.scrollWidth);
        const shellState = await page.evaluate(() => ({
          dock: getComputedStyle(document.querySelector(".mobile-dock")).display !== "none",
          sidebar: getComputedStyle(document.querySelector(".sidebar")).display !== "none"
        }));
        if (width < 900 && !shellState.dock) throw new Error("mobile dock hidden at " + width + "px");
        if (width >= 900 && !shellState.sidebar) throw new Error("desktop sidebar hidden at " + width + "px");
        if (state.duplicateIds.length) throw new Error(theme + " " + width + " " + hash + ": duplicate IDs " + state.duplicateIds.join(","));
        if (state.brokenImages.length) throw new Error(theme + " " + width + " " + hash + ": broken images " + state.brokenImages.join(","));
        if (state.clippedHeadings.length) throw new Error(theme + " " + width + " " + hash + ": clipped headings " + state.clippedHeadings.join(" | "));
        if (state.overlappingText.length) throw new Error(theme + " " + width + " " + hash + ": overlapping text " + state.overlappingText.join(" | "));
        if (hash.startsWith("#pack/")) {
          const info = await page.evaluate(() => {
            const card = document.querySelector(".info-card"), creator = card?.querySelector(".creator-mini"), grid = card?.querySelector("dl");
            return { tiles:grid?.children.length || 0, columns:grid ? getComputedStyle(grid).gridTemplateColumns.split(" ").length : 0,
              creatorFirst:!!creator && !!grid && !!(creator.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING) };
          });
          const expectedColumns = width < 900 ? 2 : 4;
          if (info.tiles !== 4 || info.columns !== expectedColumns || !info.creatorFirst)
            throw new Error(theme + " " + width + " " + hash + ": invalid Project Information layout " + JSON.stringify(info));
          if (/inter-glyphs/i.test(hash)) {
            await page.locator('[data-tab="versions"]').click();
            await page.locator(".version-card").first().waitFor({ timeout:10000 });
          }
        }
        if (hash === "#profile" || hash.startsWith("#creator/")) {
          const creator = await page.evaluate(() => {
            const strip = document.querySelector(".creator-cover-strip"), label = document.querySelector(".creator-heading>.eyebrow"), callout = document.querySelector(".creator-modrinth-callout");
            const counts = { discord:0, github:0, youtube:0, wiki:0, modrinth:0 };
            for (const link of document.querySelectorAll(".creator-link-pill")) {
              let host = ""; try { host = new URL(link.href).hostname.toLowerCase(); } catch {}
              const text = link.textContent.toLowerCase();
              if (host.includes("discord")) counts.discord++;
              if (host.includes("github")) counts.github++;
              if (host.includes("youtube") || host === "youtu.be") counts.youtube++;
              if (text.includes("wiki")) counts.wiki++;
              if (host.includes("modrinth")) counts.modrinth++;
            }
            const stripBottom = strip?.getBoundingClientRect().bottom ?? 0, labelTop = label?.getBoundingClientRect().top ?? 0;
            return { callout:!!callout, accent:strip?.style.getPropertyValue("--creator-accent-1") || "", stripBottom, labelTop, counts };
          });
          if (!creator.callout) throw new Error(theme + " " + width + " " + hash + ": Modrinth callout missing");
          if (width >= 900 && creator.labelTop < creator.stripBottom - 1) throw new Error(theme + " " + width + " " + hash + ": CREATOR HUB overlaps cover edge");
          for (const [kind,count] of Object.entries(creator.counts)) if (count > 1) throw new Error(theme + " " + width + " " + hash + ": duplicate " + kind + " link");
        }
        if (!state.cssRules.length || state.cssRules[0] < 1) throw new Error("styles.css did not parse in browser");
        await collectContrast(page, theme, width, hash);
        await auditOpenDropdowns(page, theme, width, hash);
        await auditControlStates(page, theme, width, hash, ".official-button", "Official Modrinth Button");
        if (hash === "#profile" || hash.startsWith("#creator/")) {
          await auditControlStates(page, theme, width, hash, ".creator-modrinth-callout", "Creator Profile Callout");
          await auditControlStates(page, theme, width, hash, ".creator-modrinth-button", "View on Modrinth Button");
        }
        if (hash.startsWith("#pack/")) {
          await auditControlStates(page, theme, width, hash, ".download-actions .button.primary", "Download on Modrinth Button");
          await auditControlStates(page, theme, width, hash, "#share", "Share Button");
          await auditVersionPanel(page, theme, width, hash);
          await auditShareModal(page, theme, width, hash);
        }
        await auditShortcutsModal(page, theme, width, hash);
        checks++;
      }
    }
    await context.close();
  }
  if (contrastViolations.length) {
    console.error(formatContrastReport(contrastViolations));
  }
  if (coverageIssues.length) {
    console.error("Overlay coverage issues:\n" + coverageIssues.map((issue, index) => (index + 1) + ". " + issue).join("\n"));
  }
  if (errors.length) {
    console.error("Browser console/page errors:\n" + errors.join("\n"));
  }
  if (contrastViolations.length || coverageIssues.length || errors.length) {
    console.error("Browser audit failed after completing " + checks + " route/theme/viewport combinations and " + overlayChecks + " overlay states.");
    process.exitCode = 1;
  } else {
    console.log("Browser integration audit passed: " + checks + " route/theme/viewport combinations and " + overlayChecks + " overlay states; no overflow, duplicate IDs, broken images, clipped or overlapping text, contrast violations, CSS parse failures or console warnings/errors.");
  }
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
