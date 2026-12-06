import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { IDS, PROFILE_FIELDS, PROJECT_FIELDS, USER_AGENT, buildSnapshot, runSync } from "../scripts/sync-modrinth.mjs";

const quiet = { log() {}, warn() {} };
const jsonResponse = (data, status = 200, headers = {}) => ({
  ok: status >= 200 && status < 300,
  status,
  headers: { get: name => headers[name.toLowerCase()] ?? null },
  async json() { return data; }
});
const profile = id => ({ id, username: "user-" + id, name: null, avatar_url: "https://cdn.example/avatar.webp", bio: "", followers: 1, created: "2026-01-01T00:00:00Z", role: "developer" });
const project = (id, extra = {}) => ({
  id, slug: id, title: id, description: "desc", body: "body", icon_url: null, gallery: [],
  downloads: 1, updated: "2026-01-01T00:00:00Z", published: "2026-01-01T00:00:00Z",
  categories: ["vanilla-like"], additional_categories: [], game_versions: ["1.21.1"],
  loaders: ["minecraft"], project_type: "resourcepack", license: null,
  discord_url: "https://discord.gg/example", source_url: "https://github.com/example/" + id,
  wiki_url: "https://example.org/wiki/" + id, issues_url: "https://github.com/example/" + id + "/issues",
  ...extra
});
const oldSecondary = id => ({
  id, profile: profile(id), projects: [project("old-" + id)], links: []
});

function mockFetch({ failSecondary = false, failVersion = false, rateLimitOnce = false } = {}) {
  const calls = [];
  let rateLimited = false;
  const fetchImpl = async (url, options) => {
    calls.push({ url, headers: options.headers });
    assert.equal(options.headers["User-Agent"], USER_AGENT);
    const path = new URL(url).pathname;
    const parts = path.split("/").filter(Boolean);
    if (parts[1] === "user") {
      const id = parts[2];
      if (failSecondary && id === IDS[1]) return jsonResponse({ error: "temporary" }, 503);
      if (rateLimitOnce && id === IDS[0] && !rateLimited) {
        rateLimited = true;
        return jsonResponse({ error: "slow down" }, 429, { "retry-after": "0" });
      }
      return jsonResponse(parts.length === 3 ? profile(id) : (id === IDS[0] ? [project("fresh-project")] : []));
    }
    if (parts[1] === "project") {
      if (failVersion) return jsonResponse({ error: "temporary" }, 503);
      return jsonResponse([{ id: "v1", name: "Version", version_number: "1.0", version_type: "release", downloads: 3,
        date_published: "2026-02-01T00:00:00Z", game_versions: ["1.21.1", "1.20.4"], loaders: ["minecraft"],
        changelog: "", files: [{ filename: "z.zip", size: 20, url: "https://cdn.example/z.zip", primary: false },
          { filename: "a.zip", size: 10, url: "https://cdn.example/a.zip", primary: true }] }]);
    }
    throw new Error("Unexpected API path: " + path);
  };
  return { fetchImpl, calls };
}

test("a failed secondary creator keeps its previous snapshot while healthy IDs refresh", async () => {
  const { fetchImpl, calls } = mockFetch({ failSecondary: true, failVersion: true });
  const previous = { schema_version: 1, creators: [
    { id: IDS[0], profile: profile(IDS[0]), projects: [{ ...project("fresh-project"), versions: [{ id: "old-v", name: "Old", version_number: "1", version_type: "release", downloads: 1, date_published: "2025-01-01T00:00:00Z", game_versions: [], loaders: [], changelog: "", primary_file: null, files: [] }] }], links: [] },
    oldSecondary(IDS[1]), oldSecondary(IDS[2])
  ] };
  const snapshot = await buildSnapshot({ fetchImpl, sleepImpl: async () => {}, oldData: previous, logger: quiet, requestGapMs: 0 });
  assert.deepEqual(snapshot.creators.map(item => item.id), IDS);
  assert.equal(snapshot.creators[1].projects[0].id, "old-" + IDS[1]);
  assert.equal(snapshot.creators[2].projects.length, 0);
  assert.equal(snapshot.creators[0].projects[0].versions.length, 1);
  assert.ok(calls.length > 0);
});

test("primary creator failure refuses to produce a replacement snapshot", async () => {
  const fetchImpl = async (url, options) => {
    assert.equal(options.headers["User-Agent"], USER_AGENT);
    return jsonResponse({}, 503);
  };
  await assert.rejects(
    buildSnapshot({ fetchImpl, sleepImpl: async () => {}, logger: quiet, requestGapMs: 0 }),
    /Primary Modrinth creator/
  );
});

test("429 responses honor Retry-After and retry with the Modrinth User-Agent", async () => {
  const { fetchImpl, calls } = mockFetch({ rateLimitOnce: true });
  const delays = [];
  const snapshot = await buildSnapshot({
    fetchImpl, sleepImpl: async ms => delays.push(ms), logger: quiet, requestGapMs: 0
  });
  assert.ok(snapshot.creators.some(item => item.id === IDS[0]));
  assert.ok(delays.includes(0));
  assert.ok(calls.every(call => call.headers["User-Agent"] === USER_AGENT));
});

test("snapshot serialization is deterministic, overwrite-only and has no generated timestamp", async () => {
  const directory = await mkdtemp(join(tmpdir(), "modrinth-sync-"));
  const outPath = join(directory, "data", "modrinth-sync.json");
  try {
    const { fetchImpl } = mockFetch();
    const options = { fetchImpl, sleepImpl: async () => {}, outPath, logger: quiet, requestGapMs: 0 };
    const first = await runSync(options);
    const firstText = await readFile(outPath, "utf8");
    const second = await runSync(options);
    const secondText = await readFile(outPath, "utf8");
    assert.equal(first.changed, true);
    assert.equal(second.changed, false);
    assert.equal(firstText, secondText);
    assert.equal(firstText.includes("generated_at"), false);
    const parsed = JSON.parse(firstText);
    assert.deepEqual(parsed.creators.map(item => item.id), [IDS[0], IDS[1], IDS[2]]);
    assert.deepEqual(parsed.creators[0].projects.map(item => item.id), ["fresh-project"]);
    assert.deepEqual(parsed.creators[0].projects[0].versions[0].game_versions, ["1.20.4", "1.21.1"]);
    assert.equal(parsed.creators[0].projects[0].versions[0].primary_file.filename, "a.zip");
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});

test("the exported schema fields cover the frontend and committed snapshot contract", async () => {
  const app = await readFile(new URL("../app.js", import.meta.url), "utf8");
  const data = JSON.parse(await readFile(new URL("../data/modrinth-sync.json", import.meta.url), "utf8"));
  const frontendProfile = ["id", "username", "name", "avatar_url", "bio", "followers", "created", "role"];
  const frontendProject = ["id", "slug", "title", "description", "body", "icon_url", "gallery", "downloads", "updated", "published",
    "categories", "additional_categories", "game_versions", "loaders", "project_type", "license", "discord_url", "source_url",
    "wiki_url", "issues_url", "owner_id", "versions"];
  const frontendVersion = ["id", "name", "version_number", "version_type", "downloads", "date_published", "game_versions",
    "loaders", "changelog", "primary_file", "files"];
  assert.deepEqual(frontendProfile.filter(key => !PROFILE_FIELDS.includes(key)), []);
  assert.deepEqual(frontendProject.filter(key => !PROJECT_FIELDS.includes(key) && key !== "owner_id" && key !== "versions"), []);
  for (const creator of data.creators) {
    for (const key of frontendProfile) assert.ok(Object.hasOwn(creator.profile, key), "profile field " + key);
    for (const item of creator.projects) {
      for (const key of frontendProject) assert.ok(Object.hasOwn(item, key), "project field " + key);
      for (const version of item.versions) {
        for (const key of frontendVersion) assert.ok(Object.hasOwn(version, key), "version field " + key);
      }
    }
  }
  assert.match(app, /function applySyncedPayload\(/);
});

test("creator links retain Discord and Wiki while deduplicating GitHub to one", async () => {
  const { links } = await import("../scripts/sync-modrinth.mjs");
  const result = links(
    { bio: "https://github.com/example/about" },
    [project("a"), project("b", { source_url: "https://github.com/example/other", wiki_url: "https://example.org/wiki/a" })]
  );
  assert.equal(result.filter(item => item.kind === "github").length, 1);
  assert.equal(result.filter(item => item.kind === "discord").length, 1);
  assert.equal(result.filter(item => item.kind === "wiki").length, 1);
});
