import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { chromium } from "playwright";
import AxeBuilder from "@axe-core/playwright";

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
let checks = 0;
const browser = await chromium.launch({ headless: true });
try {
  for (const theme of ["dark", "light"]) {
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
        const contrast = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        if (contrast.violations.length) {
          const details = contrast.violations.map(v => v.nodes.map(n => n.target.join(" ") + " (" + n.failureSummary + ")").join("; ")).join(" || ");
          const styles = await page.evaluate(targets => targets.map(selector => {
            const el = document.querySelector(selector);
            if (!el) return selector + ": element not found";
            const chain = [];
            for (let node = el; node && chain.length < 5; node = node.parentElement) {
              const style = getComputedStyle(node);
              chain.push({ tag:node.tagName, className:node.className, color:style.color, background:style.backgroundColor, opacity:style.opacity, filter:style.filter });
            }
            return { selector, chain };
          }), contrast.violations.flatMap(v => v.nodes.map(n => n.target[0])));
          throw new Error(theme + " " + width + " " + hash + ": color contrast violations: " + details + " | computed styles: " + JSON.stringify(styles));
        }
        checks++;
      }
      await page.locator('[data-tab="versions"]').click();
      await page.locator("#pack-info .info-card").waitFor({ timeout:5000 });
      await page.locator(".version-card").first().waitFor({ timeout:5000 });
      const badgeKinds = await page.locator(".channel-badge").evaluateAll(nodes => nodes.map(node => node.textContent.trim()));
      if (!badgeKinds.includes("release") || !badgeKinds.includes("beta")) throw new Error(theme + " " + width + ": Release/Beta version badges did not render");
      const versionContrast = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      if (versionContrast.violations.length) throw new Error(theme + " " + width + ": version badge contrast violation: " + JSON.stringify(versionContrast.violations.flatMap(v => v.nodes.map(n => ({target:n.target,summary:n.failureSummary})))));
      await page.locator("#share").click();
      await page.locator(".share-modal-window").waitFor({ timeout:5000 });
      const shareContrast = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      if (shareContrast.violations.length) throw new Error(theme + " " + width + ": Share modal contrast violation");
      await page.locator(".share-modal-close").click();

    }
    await context.close();
  }
  if (errors.length) throw new Error("Browser console/page errors:\n" + errors.join("\n"));
  console.log("Browser integration audit passed: " + checks + " route/theme/viewport combinations; no overflow, duplicate IDs, broken images, clipped or overlapping text, contrast violations, CSS parse failures or console warnings/errors.");
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}
