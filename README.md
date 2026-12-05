# GAMEMASTER4X Website

Official website and creator portfolio for GAMEMASTER4X.

**Live website:** https://gamemaster4x.github.io/

## Design direction — White UI first

The current redesign is being built in phases using the supplied visual references.

The primary reference guides the page structure:
- Permanent left navigation sidebar on desktop.
- Hamburger navigation drawer on mobile.
- Top header and utility area.
- Large welcome panel.
- Compact quick-navigation cards.
- Main live project listings.
- Supporting right-side quick-links and creator-information rail.

The secondary reference guides the visual treatment: restrained frosted-glass surfaces, compact controls, rounded cards, gentle shadows, and spacious alignment.

The design is adapted to GAMEMASTER4X: cool-white and pale mint surfaces, forest-green typography, emerald active states, and subtle green accents. External platform marks retain their official brand colors.

## Theme preferences

The selector provides:
- **System Default** — follows the device appearance.
- **Light** — the current White UI design.
- **Dark** — the existing dark appearance, pending a separate redesign phase.

Manual Light/Dark choices are stored locally. System Default follows operating-system changes. Selecting a theme closes the active mobile navigation drawer.

## Animation status

Theme changes are immediate. No circular reveal, light sweep, overlay, pixel animation, or other theme transition is active. Motion design is deferred until both White and Dark UI designs have been reviewed and approved.

The supplied raster/vector graphic is a future visual reference only; it is not an animation asset.

## Project data and external links

Published project information is loaded from the public Modrinth API. Existing project data remains the source of truth. Quick links must point only to verified project or creator pages; do not invent statistics or announcements.

## Development files

- Shared theme controller: `theme.js`
- Shared theme styles: `theme.css`
- Homepage: `index.html`, `styles.css`, `app.js`
- Creator profile: `about/index.html`
- Current plan: `docs/plans/2026-12-05-white-ui-plan.md`
- Design specification: `docs/specs/2026-12-05-theme-system-design.md`

No production merge should occur without explicit approval.
