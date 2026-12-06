#!/usr/bin/env node
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const API = "https://api.modrinth.com/v2";
const UA = "GAMEMASTER4X-Site-Sync/1.1";
const IDS = ["2as4YvSu", "JwjdPKYA", "aiGzqKMW"];
const OUT = resolve("data/modrinth-sync.json");
const PROFILE_FIELDS = ["id", "username", "name", "avatar_url", "bio", "followers", "created", "role"];
const PROJECT_FIELDS = ["id", "slug", "title", "description", "body", "icon_url", "gallery", "downloads", "updated", "published", "categories", "additional_categories", "game_versions", "loaders", "project_type", "license", "discord_url", "source_url", "wiki_url", "issues_url"];
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

async function api(path) {
  let lastError;
  for (let attempt = 0; attempt < 4; attempt++) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);
    try {
      const response = await fetch(API + path, {
        headers: { "User-Agent": UA, "Accept": "application/json" },
        signal: controller.signal
      });
      if (response.ok) return await response.json();
      const retryable = response.status === 429 || response.status >= 500;
      if (!retryable || attempt === 3) throw Error("Modrinth API " + response.status + " at " + path);
      const retryAfter = Number(response.headers.get("retry-after"));
      await sleep(Number.isFinite(retryAfter) && retryAfter > 0
        ? Math.min(retryAfter * 1000, 30000)
        : 700 * (2 ** attempt));
    } catch (error) {
      lastError = error;
      if (attempt === 3 || (error.name !== "AbortError" && error.name !== "TypeError")) throw error;
      await sleep(700 * (2 ** attempt));
    } finally {
      clearTimeout(timeout);
    }
  }
  throw lastError || Error("Modrinth API request failed at " + path);
}

function pick(object, keys) {
  const output = {};
  for (const key of keys) output[key] = object?.[key] ?? null;
  return output;
}

function link(raw) {
  if (typeof raw !== "string" || !raw.startsWith("http")) return null;
  let parsed;
  try { parsed = new URL(raw.trim().replace(/[),.;!?]+$/, "")); } catch { return null; }
  const host = parsed.hostname.toLowerCase();
  const kind = host.includes("discord") ? "discord"
    : host.includes("github") ? "github"
    : host.includes("youtube") || host.includes("youtu.be") ? "youtube"
    : host.includes("modrinth") ? "modrinth" : "website";
  return { url: parsed.href, label: ({ discord: "Discord", github: "GitHub", youtube: "YouTube", modrinth: "Modrinth", website: "Website" })[kind], kind };
}

function links(profile, projects) {
  const output = [];
  const seenKinds = new Set();
  const seenUrls = new Set();
  const add = raw => {
    const item = link(raw);
    if (!item) return;
    const parsed = new URL(item.url);
    const key = ["github", "discord", "youtube", "modrinth"].includes(item.kind)
      ? item.kind
      : parsed.hostname.toLowerCase() + parsed.pathname.replace(/\/+$/, "").toLowerCase();
    if (seenKinds.has(key) || seenUrls.has(item.url)) return;
    seenKinds.add(key);
    seenUrls.add(item.url);
    output.push(item);
  };
  for (const raw of String(profile?.bio || "").match(/https?:\/\/[^\s<>"')\]]+/gi) || []) add(raw);
  for (const project of projects) {
    add(project.discord_url);
    add(project.source_url);
    add(project.wiki_url);
    add(project.issues_url);
  }
  return output;
}

async function creator(id) {
  const rawProfile = await api("/user/" + id);
  const profile = pick(rawProfile, PROFILE_FIELDS);
  const listedProjects = await api("/user/" + id + "/projects");
  if (id === IDS[0] && (!Array.isArray(listedProjects) || listedProjects.length === 0)) {
    throw Error("Primary creator returned no published projects; refusing to write an empty snapshot.");
  }
  const projects = [];
  for (const project of Array.isArray(listedProjects) ? listedProjects : []) {
    const versions = await api("/project/" + encodeURIComponent(project.id) + "/version");
    projects.push({
      ...pick(project, PROJECT_FIELDS),
      owner_id: id,
      versions: (Array.isArray(versions) ? versions : []).map(version => {
        const primary = (version.files || []).find(file => file.primary) || (version.files || [])[0] || null;
        return {
          id: version.id ?? null,
          name: version.name ?? null,
          version_number: version.version_number ?? null,
          version_type: version.version_type ?? null,
          downloads: version.downloads ?? 0,
          date_published: version.date_published ?? null,
          game_versions: version.game_versions ?? [],
          loaders: version.loaders ?? [],
          changelog: version.changelog ?? "",
          primary_file: primary ? { filename: primary.filename ?? null, size: primary.size ?? null, url: primary.url ?? null } : null,
          files: (version.files || []).map(file => ({ filename: file.filename ?? null, size: file.size ?? null, url: file.url ?? null, primary: !!file.primary }))
        };
      })
    });
  }
  return { id, profile, projects, links: links(rawProfile, projects) };
}

let previous = null;
try { previous = JSON.parse(await readFile(OUT, "utf8")); } catch {}
const creators = [];
for (const id of IDS) {
  try {
    creators.push(await creator(id));
  } catch (error) {
    const stale = previous?.creators?.find(item => String(item.id) === id);
    if (stale?.profile?.avatar_url || (stale?.projects || []).length) {
      console.warn("Keeping last known good data for creator " + id + ": " + error.message);
      creators.push(stale);
    } else {
      throw error;
    }
  }
}
if (!creators.some(item => item.id === IDS[0] && item.projects?.length)) {
  throw Error("No valid primary creator projects were fetched; snapshot was not changed.");
}

const payload = { schema_version: 1, creators };
const data = JSON.stringify(payload, null, 2) + "\n";
let old = "";
try { old = await readFile(OUT, "utf8"); } catch {}
const projectCount = creators.reduce((count, item) => count + item.projects.length, 0);
const dryRun = process.argv.includes("--dry-run");
if (old === data) {
  console.log("No Modrinth changes; skip write.");
} else if (dryRun) {
  console.log("Dry run complete: fetched " + projectCount + " published projects; snapshot was not changed.");
} else {
  await mkdir(dirname(OUT), { recursive: true });
  await writeFile(OUT, data, "utf8");
  console.log("Updated Modrinth snapshot with " + projectCount + " published projects.");
}
