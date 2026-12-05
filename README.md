# GAMEMASTER4X Website

Official Minecraft creator portfolio for GAMEMASTER4X.

**Live website:** https://gamemaster4x.github.io/

## Current UI direction

The homepage uses a compact Emerald Green glass-bento layout:
- Floating frosted header with the original green GAMEMASTER4X logo and Modrinth / CurseForge links.
- Compact creator hero with live project count and combined download statistics from Modrinth.
- Search and sorting directly below the hero.
- Responsive project cards: three columns on wide screens, two on medium screens, and one full-width card on mobile.
- High-contrast emerald tags and restrained hover, press, fade-up, and project-detail transitions.

The visual system uses a cool misty slate/emerald background, translucent white glass surfaces, deep slate text, and emerald accents. The real creator logo and official platform brand marks are retained.

## Live data integrity

Modrinth remains the source of truth for published projects, project details, downloads, followers, versions, gallery images, and pack information. The redesign changes presentation only; the existing Modrinth API requests, project parsing, search, sorting, version browser, gallery, and detail interactions are preserved.

## Motion and accessibility

Motion uses lightweight transform and opacity transitions, with reduced-motion preferences respected. No theme-switch transition animation is used. Mobile layouts keep project cards full width.

## Main files

- `index.html` — homepage structure
- `styles.css` — shared layout, responsive styles, and glass UI
- `app.js` — Modrinth data loading, filtering, sorting, project details, versions, and gallery
- `theme.js`, `theme.css` — System / Light / Dark preference controller and theme tokens
- `about/index.html` — creator profile
- `docs/` — design and implementation notes

The visual refresh does not authorize changing live project data or external account information.
