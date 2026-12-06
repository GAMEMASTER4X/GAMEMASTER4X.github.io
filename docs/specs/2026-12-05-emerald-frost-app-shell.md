# Emerald Frost App Shell — Frontend Rebuild

## Goals
Rebuild the website as a compact, responsive creator portfolio while preserving Modrinth as the live data source and retaining the real GAMEMASTER4X logo and emerald identity.

## Routes
- `#home`: hero, dynamic stats, featured projects, official platforms and latest release.
- `#projects`: all published projects with search and sorting.
- `#fonts`: filtered typography/UI projects.
- `#updates`: projects ordered by Modrinth update time.
- `#pack/<slug>`: dedicated overview, gallery, versions, changelog and download experience.
- `#profile`: live creator profile and aggregated project impact.

## Responsive shell
Desktop uses a fixed 250px frosted sidebar and a static top header with search, a single theme toggle and Official Modrinth link. Mobile uses a static top bar with the brand and theme toggle plus a fixed four-item bottom dock. No hamburger menu is permitted.

## Themes
Light: #f3f6f5 canvas, white frosted cards, #e2e8f0 borders, #059669 accent, #0f172a / #475569 text and #d1fae5 high-contrast tags.
Dark: #0b0f14 canvas, translucent #121821 cards, subtle white borders, #10b981 accent, #f1f5f9 / #94a3b8 text and translucent emerald tags.
Theme choice is persisted in localStorage.

## Data safety
Use browser `fetch(url)` without a custom User-Agent. Keep live Modrinth user project, profile, project detail and version endpoints as fallback sources. Prefer the generated multi-creator snapshot for immediate loading. Preserve real `avatar_url` and `icon_url` images. Sanitize Markdown before inserting it into the page.

## SEO
Keep root Open Graph/Twitter metadata, canonical URL, existing description/keywords/robots metadata, and the existing /about/ Person JSON-LD. Keep sitemap.xml and robots.txt unchanged. The current repository scan did not find a Google Search Console verification meta tag; do not invent a verification token.
