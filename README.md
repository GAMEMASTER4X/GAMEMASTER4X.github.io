# GAMEMASTER4X Website

Official Minecraft creator portfolio and project hub.

**Live website:** https://gamemaster4x.github.io/

## Frontend architecture

The site is a responsive hash-routed frontend served by GitHub Pages.

- `#home` — creator hero, live aggregate stats, featured projects, official platforms and latest updated release.
- `#projects` — searchable and sortable published project feed.
- `#fonts` — font, typography and UI-focused project feed.
- `#updates` — projects ordered by their latest Modrinth update.
- `#pack/<slug>` — dedicated project page with overview, gallery/lightbox, versions, changelog and download actions.
- `#profile` — live creator profile, impact stats, skills, platform links and all published projects.

The legacy `/about/` URL is retained and serves the same creator hub while preserving its existing profile metadata and Person JSON-LD.

## Design system

- Emerald Frost Light and Dark themes, persisted in `localStorage`.
- Desktop app shell with a 250px fixed left sidebar and one theme toggle in the top header.
- Mobile static top bar and fixed four-item bottom dock; no hamburger navigation.
- Frosted bento cards, high-contrast emerald tags, responsive project cards and reduced-motion support.
- Lightweight transform/opacity interactions and gallery lightbox.

## Modrinth data integrity

Modrinth is the source of truth for creator profile information, published projects, project icons, gallery images, downloads, followers, versions and changelogs. Browser requests use plain `fetch(url)` with no custom `User-Agent` header. The frontend only formats API data for display.

The creator project feed checks the public username and the previously used account IDs, then deduplicates projects by Modrinth project ID. CurseForge links are configured in `CONFIG.curseforgeLinks`; the action is hidden when a project has no mapping.

## Main files

- `index.html` — app shell and homepage SEO metadata
- `app.js` — routing, Modrinth data, project cards, pack detail and creator profile
- `styles.css` — responsive Emerald Frost design system
- `theme.js` — persisted Light/Dark switch
- `about/index.html` — legacy profile URL with preserved SEO metadata and JSON-LD
- `sitemap.xml`, `robots.txt` — existing search indexing files (retained)

## Notes

No real browser or Android device QA is claimed by static checks alone. Validate live API availability and touch/visual behavior on target devices before considering a release fully production-verified.
