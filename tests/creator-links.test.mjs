import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { URL } from "node:url";

const source = await readFile(new URL("../app.js", import.meta.url), "utf8");
const botSource = await readFile(new URL("../scripts/sync-modrinth.mjs", import.meta.url), "utf8");
const start = source.indexOf("function creatorLinks(");
const end = source.indexOf("function creatorLinksMarkup(", start);
assert.ok(start >= 0 && end > start, "creatorLinks production function must exist");
const getCreatorLinks = new Function(
  "SOCIAL_LINKS", "url", "URL",
  source.slice(start, end) + "; return creatorLinks;"
)({
  modrinth: "https://modrinth.com/user/2as4YvSu",
  github: "https://github.com/GAMEMASTER4X",
  youtube: "https://youtube.com/@gamemaster4xofficial"
}, value => {
  try { const parsed = new URL(value, "https://gamemaster4x.github.io/"); return ["http:", "https:"].includes(parsed.protocol) ? parsed.href : ""; }
  catch { return ""; }
}, URL);

test("primary creator profile exposes only one GitHub link", () => {
  const links = getCreatorLinks(
    { bio: "GitHub: https://github.com/GAMEMASTER4X/about" },
    [{ source_url: "https://github.com/GAMEMASTER4X/Fresh-Vanilla-Plus", issues_url: "https://github.com/GAMEMASTER4X/Fresh-Vanilla-Plus/issues" }],
    true
  );
  assert.equal(links.filter(link => link.kind === "github").length, 1);
  assert.equal(links.find(link => link.kind === "github").href, "https://github.com/GAMEMASTER4X");
});

test("secondary creator profile exposes only one GitHub link across projects", () => {
  const links = getCreatorLinks(
    { bio: "https://github.com/another-creator" },
    [{ source_url: "https://github.com/another-creator/pack-a" }, { source_url: "https://github.com/another-creator/pack-b" }],
    false
  );
  assert.equal(links.filter(link => link.kind === "github").length, 1);
});

test("secondary creator avatar uses the site logo as a broken-image fallback", () => {
  assert.match(source, /liveImg\(avatar,"creator-avatar",name\+" avatar","eager",LOGO\)/);
});

test("Modrinth sync bot emits only one GitHub link per creator", () => {
  const linkStart = botSource.indexOf("function link(raw)");
  const linksStart = botSource.indexOf("function links(profile,projects)", linkStart);
  const linksEnd = botSource.indexOf("\nasync function creator", linksStart);
  assert.ok(linkStart >= 0 && linksStart > linkStart && linksEnd > linksStart, "bot link helpers must exist");
  const getBotLinks = new Function("URL", botSource.slice(linkStart, linksEnd) + "; return links;")(URL);
  const links = getBotLinks(
    { bio: "https://github.com/bot-creator" },
    [{ source_url: "https://github.com/bot-creator/pack-a" }, { source_url: "https://github.com/bot-creator/pack-b" }]
  );
  assert.equal(links.filter(link => link.kind === "github").length, 1);
});

test("empty bootstrap snapshot reports a live API failure instead of silently staying blank", () => {
  assert.match(source, /\.catch\(e=>\{if\(gen===s\.generation&&!s\.projects\.length\)offline\(e\)\}\)/);
});
