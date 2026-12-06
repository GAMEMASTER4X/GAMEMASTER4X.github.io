(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  root.G4XCreatorLinks = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  function buildCreatorLinks(profile, projects, own, defaults) {
    const links = [];
    const seenUrls = new Set();
    const seenKinds = new Set();
    const safeUrl = raw => {
      if (typeof raw !== "string" || !raw.trim()) return null;
      try {
        const parsed = new URL(raw.trim().replace(/[),.;!?]+$/, ""));
        return ["https:", "http:"].includes(parsed.protocol) ? parsed : null;
      } catch { return null; }
    };
    const add = (raw, label, kind) => {
      const parsed = safeUrl(raw);
      if (!parsed) return;
      const href = parsed.href;
      const normalizedKind = kind || "website";
      const key = normalizedKind === "github"
        ? "github"
        : parsed.hostname.toLowerCase() + parsed.pathname.replace(/\\/+$/, "").toLowerCase();
      if (seenKinds.has(key) || seenUrls.has(href)) return;
      seenKinds.add(key);
      seenUrls.add(href);
      links.push({ href, label, kind: normalizedKind });
    };
    if (own && defaults) {
      add(defaults.modrinth, "Modrinth", "modrinth");
      add(defaults.github, "GitHub", "github");
      add(defaults.youtube, "YouTube", "youtube");
    }
    const bioUrls = String(profile?.bio || "").match(/https?:\\/\\/[^\\s<>"')\\]]+/gi) || [];
    for (const raw of bioUrls) {
      const parsed = safeUrl(raw);
      if (!parsed) continue;
      const host = parsed.hostname.toLowerCase();
      const kind = host.includes("discord") ? "discord"
        : host.includes("github") ? "github"
        : host.includes("youtube") || host.includes("youtu.be") ? "youtube"
        : host.includes("modrinth") ? "modrinth" : "website";
      const label = ({ discord: "Discord", github: "GitHub", youtube: "YouTube", modrinth: "Modrinth", website: "Website" })[kind];
      add(parsed.href, label, kind);
    }
    for (const project of Array.isArray(projects) ? projects : []) {
      add(project.discord_url, "Discord", "discord");
      const source = safeUrl(project.source_url);
      if (source) {
        const isGithub = source.hostname.toLowerCase().includes("github");
        add(source.href, isGithub ? "GitHub" : "Source", isGithub ? "github" : "source");
      }
      add(project.wiki_url, "Wiki", "wiki");
      add(project.issues_url, "Issues", "issues");
    }
    return links;
  }
  return { buildCreatorLinks };
});
