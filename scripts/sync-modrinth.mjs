#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const API = "https://api.modrinth.com/v2";
export const USER_AGENT = "GAMEMASTER4X-Site-Sync/1.1 (+https://gamemaster4x.github.io/)";
export const IDS = ["2as4YvSu", "JwjdPKYA", "aiGzqKMW"];
export const PROFILE_FIELDS = ["id", "username", "name", "avatar_url", "bio", "followers", "created", "role"];
export const PROJECT_FIELDS = ["id", "slug", "title", "description", "body", "icon_url", "gallery", "downloads", "updated", "published", "categories", "additional_categories", "game_versions", "loaders", "project_type", "license", "discord_url", "source_url", "wiki_url", "issues_url"];
const OUT = resolve("data/modrinth-sync.json");
const REQUEST_GAP_MS = 250;
const MAX_ATTEMPTS = 4;

function wait(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }
function retryDelay(response, attempt) {
  const raw = response?.headers?.get?.("retry-after");
  if (raw) {
    const seconds = Number(raw);
    if (Number.isFinite(seconds)) return Math.min(30_000, Math.max(0, seconds * 1000));
    const date = Date.parse(raw);
    if (Number.isFinite(date)) return Math.min(30_000, Math.max(0, date - Date.now()));
  }
  return Math.min(8_000, 500 * (2 ** attempt));
}
function sortStrings(values) {
  return [...new Set((Array.isArray(values) ? values : []).filter(v => typeof v === "string" && v))].sort((a, b) => a.localeCompare(b));
}
function normalizeGallery(value) {
  return (Array.isArray(value) ? value : []).map(item => ({
    url: item?.url ?? null,
    raw_url: item?.raw_url ?? null,
    featured: !!item?.featured,
    title: item?.title ?? null,
    description: item?.description ?? null,
    created: item?.created ?? null,
    ordering: Number.isFinite(Number(item?.ordering)) ? Number(item.ordering) : 0
  })).sort((a, b) => a.ordering - b.ordering || String(a.url || "").localeCompare(String(b.url || "")));
}
function normalizeVersion(version) {
  const files = (Array.isArray(version?.files) ? version.files : []).map(file => ({
    filename: file?.filename ?? null,
    size: file?.size ?? null,
    url: file?.url ?? null,
    primary: !!file?.primary
  })).sort((a, b) => Number(b.primary) - Number(a.primary) || String(a.filename || "").localeCompare(String(b.filename || "")));
  const primary = files.find(file => file.primary) || files[0] || null;
  return {
    id: version?.id ?? null,
    name: version?.name ?? null,
    version_number: version?.version_number ?? null,
    version_type: version?.version_type ?? null,
    downloads: version?.downloads ?? 0,
    date_published: version?.date_published ?? null,
    game_versions: sortStrings(version?.game_versions),
    loaders: sortStrings(version?.loaders),
    changelog: version?.changelog ?? "",
    primary_file: primary ? { filename: primary.filename, size: primary.size, url: primary.url } : null,
    files
  };
}
function normalizeProject(project, ownerId, versions) {
  const picked = {};
  for (const key of PROJECT_FIELDS) {
    if (key === "gallery") picked[key] = normalizeGallery(project?.gallery);
    else if (key === "categories" || key === "additional_categories" || key === "game_versions" || key === "loaders") picked[key] = sortStrings(project?.[key]);
    else picked[key] = project?.[key] ?? null;
  }
  return {
    ...picked,
    owner_id: ownerId,
    versions: (Array.isArray(versions) ? versions : []).map(normalizeVersion)
      .sort((a, b) => String(b.date_published || "").localeCompare(String(a.date_published || "")) || String(a.id || "").localeCompare(String(b.id || "")))
  };
}

async function api(path, { fetchImpl = fetch, sleepImpl = wait, throttle } = {}) {
  for (let attempt = 0; attempt < MAX_ATTEMPTS; attempt++) {
    if (throttle) await throttle();
    let response;
    try {
      response = await fetchImpl(API + path, {
        headers: { "User-Agent": USER_AGENT, "Accept": "application/json" },
        signal: AbortSignal.timeout(20_000)
      });
    } catch (error) {
      if (attempt === MAX_ATTEMPTS - 1) throw new Error("Modrinth request failed at " + path + ": " + error.message);
      await sleepImpl(Math.min(8_000, 500 * (2 ** attempt)));
      continue;
    }
    if (response.ok) return response.json();
    const error = new Error("Modrinth API " + response.status + " at " + path);
    if (![408, 429].includes(response.status) && response.status < 500) throw error;
    if (attempt === MAX_ATTEMPTS - 1) throw error;
    await sleepImpl(retryDelay(response, attempt));
  }
  throw new Error("Modrinth request exhausted retries at " + path);
}

function pick(object, keys) {
  const result = {};
  for (const key of keys) result[key] = object?.[key] ?? null;
  return result;
}

function link(raw) {
  if (typeof raw !== "string") return null;
  let url;
  try {
    url = new URL(raw.trim().replace(/[),.;!?]+$/, ""));
    if (!["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) return null;
  } catch { return null; }
  const host = url.hostname.toLowerCase();
  const kind = (
    host === "discord.gg" || host.endsWith(".discord.com") || host === "discord.com" ? "discord" :
    host === "github.com" || host.endsWith(".github.com") ? "github" :
    host === "youtube.com" || host.endsWith(".youtube.com") || host === "youtu.be" ? "youtube" :
    host === "modrinth.com" || host.endsWith(".modrinth.com") ? "modrinth" : "website"
  );
  const labels = { discord: "Discord", github: "GitHub", wiki: "Wiki", youtube: "YouTube", modrinth: "Modrinth", website: "Website" };
  return { url: url.href, label: labels[kind] || "Website", kind };
}

function links(profile,projects) {
  const result = new Map();
  const seenKinds = new Set();
  const platformKinds = new Set(["discord", "github", "youtube", "wiki", "modrinth"]);
  const add = (raw, forcedKind = null) => {
    const item = link(raw);
    if (!item) return;
    if (forcedKind) {
      item.kind = forcedKind;
      item.label = ({ discord: "Discord", github: "GitHub", wiki: "Wiki" })[forcedKind] || item.label;
    }
    if (platformKinds.has(item.kind) && seenKinds.has(item.kind)) return;
    const parsed = new URL(item.url);
    const key = (parsed.hostname.toLowerCase() + parsed.pathname.replace(/\/+$/, "")).toLowerCase();
    if (result.has(key)) return;
    result.set(key, item);
    if (platformKinds.has(item.kind)) seenKinds.add(item.kind);
  };
  for (const part of String(profile?.bio || "").split(/\s+/)) {
    const candidate = part.replace(/^[([<{]+|[)\]}>.,;!?]+$/g, "");
    if (/^https?:\/\//i.test(candidate)) add(candidate);
  }
  for (const project of projects) {
    add(project.discord_url, "discord");
    add(project.source_url);
    add(project.wiki_url, "wiki");
    add(project.issues_url);
  }
  return [...result.values()].sort((a, b) => a.kind.localeCompare(b.kind) || a.url.localeCompare(b.url));
}

async function creator(id, { fetchImpl, sleepImpl, throttle, previous, logger }) {
  const rawProfile = await api("/user/" + encodeURIComponent(id), { fetchImpl, sleepImpl, throttle });
  if (!rawProfile || String(rawProfile.id || id) !== id) throw new Error("Invalid Modrinth profile for " + id);
  const rawProjects = await api("/user/" + encodeURIComponent(id) + "/projects", { fetchImpl, sleepImpl, throttle });
  if (!Array.isArray(rawProjects)) throw new Error("Invalid Modrinth project list for " + id);
  const previousProjects = new Map((previous?.projects || []).map(project => [project.id, project]));
  const projects = await Promise.all(rawProjects.map(async project => {
    // Fetch the version endpoint for every project, regardless of its creator ID.
    // Empty responses are saved as empty arrays; the frontend retries those live on demand.
    let versions;
    try {
      versions = await api("/project/" + encodeURIComponent(project.id) + "/version", { fetchImpl, sleepImpl, throttle });
      if (!Array.isArray(versions)) throw new Error("Invalid versions response for " + project.id);
    } catch (error) {
      versions = previousProjects.get(project.id)?.versions || [];
      logger.warn("Keeping cached versions for " + project.id + " after API failure: " + error.message);
    }
    return normalizeProject(project, id, versions);
  }));
  projects.sort((a, b) => String(a.id).localeCompare(String(b.id)));
  const profile = pick(rawProfile, PROFILE_FIELDS);
  return { id, profile, projects, links: links(rawProfile, projects) };
}

export async function buildSnapshot({ fetchImpl = fetch, sleepImpl = wait, oldData = null, logger = console, requestGapMs = REQUEST_GAP_MS } = {}) {
  let nextRequestAt = 0;
  const throttle = async () => {
    const now = Date.now();
    const waitFor = Math.max(0, nextRequestAt - now);
    nextRequestAt = Math.max(now, nextRequestAt) + requestGapMs;
    if (waitFor) await sleepImpl(waitFor);
  };
  const previous = new Map((Array.isArray(oldData?.creators) ? oldData.creators : []).map(item => [String(item.id), item]));
  const results = await Promise.allSettled(IDS.map(id => creator(id, {
    fetchImpl, sleepImpl, throttle, previous: previous.get(id), logger
  })));
  const creators = [];
  for (let index = 0; index < IDS.length; index++) {
    const id = IDS[index], result = results[index];
    if (result.status === "fulfilled") creators.push(result.value);
    else if (id === IDS[0]) throw new Error("Primary Modrinth creator " + id + " failed; refusing to overwrite valid data: " + result.reason.message);
    else if (previous.has(id)) {
      creators.push(previous.get(id));
      logger.warn("Keeping previous data for secondary creator " + id + ": " + result.reason.message);
    } else {
      logger.warn("Skipping unavailable secondary creator " + id + " (no previous snapshot): " + result.reason.message);
    }
  }
  return { schema_version: 1, creators };
}

export async function runSync({ fetchImpl = fetch, sleepImpl = wait, outPath = OUT, logger = console, requestGapMs = REQUEST_GAP_MS } = {}) {
  let oldText = "";
  try { oldText = await readFile(outPath, "utf8"); } catch (error) { if (error.code !== "ENOENT") throw error; }
  let oldData = null;
  if (oldText) {
    try { oldData = JSON.parse(oldText); }
    catch { throw new Error("Existing Modrinth snapshot is invalid JSON; refusing to overwrite it."); }
  }
  const payload = await buildSnapshot({ fetchImpl, sleepImpl, oldData, logger, requestGapMs });
  const data = JSON.stringify(payload, null, 2) + "\n";
  if (oldText === data) {
    logger.log("No Modrinth changes; skip write.");
    return { changed: false, payload };
  }
  await mkdir(dirname(outPath), { recursive: true });
  await writeFile(outPath, data, "utf8");
  logger.log("Updated Modrinth snapshot.");
  return { changed: true, payload };
}

const invokedPath = process.argv[1] ? resolve(process.argv[1]) : "";
if (invokedPath && pathToFileURL(invokedPath).href === import.meta.url) {
  runSync().catch(error => { console.error(error); process.exitCode = 1; });
}

export { links };
