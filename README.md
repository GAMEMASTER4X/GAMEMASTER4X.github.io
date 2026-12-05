# GAMEMASTER4X Website

Official Minecraft creator portfolio and project hub.

**Live website:** https://gamemaster4x.github.io/

## Frontend architecture

The site is a responsive hash-routed frontend served by GitHub Pages.

- `#home` — creator hero, live aggregate stats, featured packs, official platforms and latest release.
- `#projects` — searchable and sortable published project feed.
- `#fonts` — font, typography and UI-focused project feed.
- `#updates` — projects ordered by their latest Modrinth update.
- `#pack/<slug>` — dedicated project page with overview, gallery/lightbox, version/channel/game-version filters, downloadable files and changelog.
- `#profile` — live creator profile, avatar, followers, project statistics and official platforms.

The legacy `/about/` URL shares the same app shell and opens the creator page while preserving its canonical metadata.

## Design and performance

- Desktop layout starts at **900px**, with a fixed 240px sidebar and a static main-column header.
- Mobile uses a static top bar, always-accessible search fields and a four-item Home / Packs / Search / Creator dock.
- Solid Light and Dark surfaces; no backdrop blur on cards, navigation, panels or the gallery overlay.
- Neutral slate project tags, restrained emerald primary actions and active navigation.
- Lucide icons are loaded from the official Lucide distribution.
- Motion is limited to short transform, opacity, border-color and background-color transitions.
- Theme defaults to the operating-system preference; a saved manual choice overrides it.

## Modrinth data integrity

The **main creator account ID is `2as4YvSu`**.

- Profile: `https://api.modrinth.com/v2/user/2as4YvSu`
- Projects: `https://api.modrinth.com/v2/user/2as4YvSu/projects`
- Profile link: `https://modrinth.com/user/2as4YvSu`

Browser requests use plain `fetch(url)` with no custom `User-Agent`. The site does not aggregate secondary Modrinth accounts. Project card version labels are loaded on demand, and the full version history is available only on each pack detail page.

Official platforms: Modrinth, CurseForge, GitHub and YouTube. Edit the `SOCIAL_LINKS` object at the top of `app.js` to change any of the four official platform links. CurseForge project actions appear only where a verified project mapping exists in `CONFIG.curseforgeLinks`.

## Main files

- `index.html` — app shell, SEO metadata and Lucide distribution
- `app.js` — routing, Modrinth data, project cards, pack detail and creator profile
- `styles.css` — responsive solid-surface design system
- `theme.js` — system-default and persisted Light/Dark theme logic
- `about/index.html` — creator route with its own canonical metadata
- `sitemap.xml`, `robots.txt` — search indexing files

## Verification

Static syntax and source checks can be run without a browser. Real browser rendering, live API behavior and Android touch/scroll QA must still be checked on target devices; no device-level 60 FPS result is claimed by static checks alone.
