# White UI Implementation Plan

References:
- `ui reference.zip/light_ui_design_reference.jpg` — primary dashboard structure.
- `ui reference.zip/light_ui_design_reference_2.jpg` — supporting compact glass UI language.
- `ui reference.zip/theme_change_animation_reference.jpg` — deferred; not an animation asset for this phase.

## Task 1 — Theme behavior
- Keep System Default / Light / Dark persistence and OS synchronization.
- Remove all theme-change overlays, wave reveals, light sweeps, and animation timing.
- Close the active mobile navigation drawer immediately after a theme selection.
- Preserve the existing Dark theme appearance until the user reviews the White UI.

## Task 2 — White UI
- Adapt the first reference: permanent desktop left sidebar, top/header area, prominent welcome panel, quick navigation cards, central project list, and right-side supporting rail.
- Adapt the second reference: restrained glass surfaces, compact controls, soft shadows, clear typography, and generous spacing.
- Keep GAMEMASTER4X forest-green and emerald colors; do not copy Amazon branding or blue colors.
- Keep Modrinth as the source of truth for projects and stats; only use verified external links.
- Apply the White UI surfaces to homepage, project details, and creator profile.
- Desktop uses a persistent sidebar; mobile uses the existing hamburger drawer.

## Task 3 — Theme control and documentation
- Use a compact segmented selector for System Default, Light, and Dark.
- Update README and design specification to describe the phased approach.
- Dark theme redesign and all transition animation remain deferred until White UI review.

## Task 4 — Verification
- Check JavaScript syntax, HTML nesting, duplicate IDs, CSS brace balance, and removal of transition code.
- Simulate theme preference selection and drawer close behavior where possible.
- Report static checks separately from real browser and Android visual QA.
- Do not merge without explicit user approval.
