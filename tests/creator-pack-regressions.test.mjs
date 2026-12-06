import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildSnapshot, IDS, links } from "../scripts/sync-modrinth.mjs";

const quiet = { log() {}, warn() {} };
const profile = id => ({ id, username: "creator-" + id, name: null, avatar_url: "https://cdn.example/" + id + ".webp", bio: "", followers: 1, created: "2026-01-01T00:00:00Z", role: "developer" });
const project = (id, owner) => ({
  id, slug: id, title: id, description: "Pack", body: "", icon_url: null, gallery: [],
  downloads: 1, updated: "2026-01-01T00:00:00Z", published: "2026-01-01T00:00:00Z",
  categories: [], additional_categories: [], game_versions: ["1.21.1"], loaders: ["minecraft"],
  project_type: "resourcepack", license: null, discord_url: "https://discord.gg/" + owner,
  source_url: "https://github.com/example/" + owner, wiki_url: "https://docs.example/" + owner,
  issues_url: null
});

test("sync fetches and stores versions for every project owned by all three creators", async () => {
  const projectsByCreator = new Map(IDS.map((id, index) => [id, [project("project-" + index, id)]]));
  const versionCalls = [];
  const fetchImpl = async rawUrl => {
    const path = new URL(rawUrl).pathname.split("/").filter(Boolean);
    if (path[1] === "user" && path.length === 3) return response(profile(path[2]));
    if (path[1] === "user" && path[3] === "projects") return response(projectsByCreator.get(path[2]));
    if (path[1] === "project" && path[3] === "version") {
      versionCalls.push(path[2]);
      return response([{ id: "version-" + path[2], version_number: "1.0", version_type: "release", files: [{ filename: "pack.zip", size: 123, url: "https://cdn.example/pack.zip", primary: true }] }]);
    }
    throw new Error("Unexpected endpoint: " + rawUrl);
  };
  const snapshot = await buildSnapshot({ fetchImpl, sleepImpl: async () => {}, logger: quiet, requestGapMs: 0 });
  assert.deepEqual(versionCalls.sort(), ["project-0", "project-1", "project-2"]);
  for (const creator of snapshot.creators) {
    assert.equal(creator.projects.length, 1);
    assert.equal(creator.projects[0].versions.length, 1);
    assert.equal(creator.projects[0].versions[0].id, "version-" + creator.projects[0].id);
  }
});

test("creator social links are deduplicated by platform category, not only URL", () => {
  const result = links({
    bio: "https://discord.gg/bio https://github.com/example/profile https://youtube.com/@example https://modrinth.com/user/example"
  }, [
    project("a", "one"),
    project("b", "two"),
    { ...project("c", "three"), source_url: "https://github.com/example/another", wiki_url: "https://docs.example/another" }
  ]);
  for (const kind of ["discord", "github", "youtube", "wiki", "modrinth"]) {
    assert.ok(result.filter(item => item.kind === kind).length <= 1, "more than one " + kind + " link");
  }
});

function response(data) {
  return { ok: true, status: 200, headers: { get: () => null }, async json() { return data; } };
}

test("frontend keeps the back-to-top control but removes the reading progress bar and listener", async () => {
  const [app, css, html] = await Promise.all(["../app.js", "../styles.css", "../index.html"].map(path => readFile(new URL(path, import.meta.url), "utf8")));
  assert.doesNotMatch(app + css + html, /reading-progress|setupReadingProgress/);
  assert.match(app, /back-to-top/);
  assert.match(html, /id="back-to-top"/);
});

test("pack detail information puts the creator header above a four-tile responsive grid", async () => {
  const [app, css] = await Promise.all(["../app.js", "../styles.css"].map(path => readFile(new URL(path, import.meta.url), "utf8")));
  const info = app.slice(app.indexOf("function info("), app.indexOf("function bindSupportToggle("));
  assert.ok(info.indexOf("creator-mini") < info.indexOf("<dl>"), "creator row must precede info tiles");
  assert.match(info, /Latest file size/);
  assert.match(info, /License/);
  assert.match(info, /Last updated/);
  assert.match(info, /Supported versions/);
  assert.match(css, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(css, /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/);
});

test("creator profile uses avatar color sampling, animated callout and correct project singular", async () => {
  const [app, css] = await Promise.all(["../app.js", "../styles.css"].map(path => readFile(new URL(path, import.meta.url), "utf8")));
  assert.match(app, /crossorigin="anonymous"/i);
  assert.doesNotMatch(app, /creator-cover-strip" aria-hidden="true"/);
  assert.match(app, /getImageData\(/);
  for (const label of ["Follow on Modrinth", "Live Modrinth Sync", "Support this Creator"]) assert.ok(app.includes(label), "missing callout " + label);
  assert.match(app, /3500/);
  assert.match(app, /sorted\.length\s*===?\s*1|sorted\.length\s*===\s*1/);
  assert.match(css, /--creator-accent-1/);
  assert.match(css, /prefers-reduced-motion/);
  assert.match(css, /creator-modrinth-callout/);
});

test("pack hero icon keeps its raised ring with a compact, restrained depth edge", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  const rules = [...css.matchAll(/\.pack-icon\{([^}]*)\}/g)];
  const finalRule = rules.at(-1)?.[1] || "";
  assert.match(finalRule, /box-shadow:0 2px 0 var\(--border\),0 5px 9px rgba\(/);
  assert.doesNotMatch(finalRule, /0 16px 30px|0 27px 46px/);
});

test("desktop creator hub label is spaced below the cover edge", async () => {
  const css = await readFile(new URL("../styles.css", import.meta.url), "utf8");
  const desktopStart = css.lastIndexOf("@media(min-width:900px){");
  const desktopEnd = css.indexOf("\n}", desktopStart);
  const desktop = css.slice(desktopStart, desktopEnd);
  assert.ok(desktopStart >= 0 && desktopEnd > desktopStart, "desktop creator layout rule must exist");
  assert.match(desktop, /creator-hero-content\{margin-top:-42px\}/);
  assert.match(desktop, /creator-heading\{padding-top:56px\}/);
});

