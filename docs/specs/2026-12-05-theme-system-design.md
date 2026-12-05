# Theme System & Emerald Transition Design

## Goal
Give every public page of GAMEMASTER4X a polished Light and Dark appearance, with System Default as the initial behavior, a persistent manual override, and a short cinematic transition when the resolved theme changes.

## Approved visual direction
- **Dark — Emerald Night:** retain the site's forest-green foundation, with deeper layered surfaces, readable mint text, emerald accents, subtle glass surfaces, and controlled ambient glow.
- **Light — Emerald Frost:** use a soft ivory base rather than stark white, pale green-tinted surfaces, restrained green gradients, clear borders, gentle shadows, and emerald accents. It must feel intentionally designed rather than a recolored Dark theme.
- **Transition — A + B:** a circular emerald reveal expands from the activation point while a soft cinematic light sweep crosses the viewport. Theme colors interpolate beneath the overlay. Keep the effect brief and avoid blocking interaction longer than necessary.

## Theme behavior
1. Supported preferences are `system`, `light`, and `dark`.
2. On a first visit, use the operating-system color scheme.
3. A manual Light or Dark choice takes precedence over the system setting and persists across reloads and page navigation.
4. Choosing System Default removes the manual override and immediately follows the current OS preference; later OS preference changes are reflected while System Default is active.
5. The preference is shared by the homepage, project-detail view, About/profile page, and other first-party pages that use the site's shared visual identity.
6. The drawer exposes a clearly labeled theme section with three accessible choices: System Default, Light, Dark. The current choice is visibly and programmatically selected.
7. Avoid a light/dark flash on load: resolve the stored preference and OS setting before the first visible paint where practical. If storage is unavailable, fall back safely to System Default without breaking the page.

## Architecture
- Define semantic theme tokens for page background, layered surfaces, text, muted text, borders, accent, shadows, and overlays. Dark and Light themes override tokens rather than duplicating entire component styles.
- Keep the theme preference logic in a small shared controller that resolves system preference, reads/writes the manual preference, updates the document theme attributes and color-scheme, and listens to OS preference changes only in System Default mode.
- Add the same theme control to the homepage drawer and About/profile drawer. Project detail content inherits the active document theme.
- Implement the circular reveal and light sweep as a single decorative overlay layer. It must be non-interactive, cleaned up after each transition, and disabled or reduced to a simple immediate theme change when `prefers-reduced-motion: reduce` is active.
- Update hard-coded dark-only colors in shared layouts and page-specific About styles where they affect legibility or theme identity. Preserve brand/platform colors such as the official orange CurseForge mark and green Modrinth mark.

## Accessibility and resilience
- Use native buttons with accessible names and `aria-pressed` or an equivalent selected state.
- Maintain visible focus indicators and sufficient text/control contrast in both themes.
- Do not rely on animation to communicate the selected theme.
- Respect reduced motion, missing local storage, unavailable `matchMedia`, and live system-theme changes.
- Do not alter Modrinth API behavior, project sorting/filtering, navigation, or project-detail functionality.

## Scope
Included: homepage, drawer, project detail overlay, About/profile page, shared theme tokens, preference persistence, system preference synchronization, and the A+B transition.
Excluded: redesigning page content, changing project data/API behavior, adding new pages, and changing external platform branding.

## Verification
- Static checks: JavaScript syntax, inline script parsing, HTML structure, CSS brace balance, duplicate IDs, and theme-control IDs/labels.
- Behavior checks: first visit follows system; manual Light/Dark survives reload; System Default follows OS changes; selected control state matches effective preference; About and project-detail views use the same theme.
- Visual checks: homepage, drawer, project detail, and About page at narrow mobile and desktop widths in both themes; confirm contrast, no horizontal overflow, and no initial flash.
- Motion checks: A+B effect on theme changes; reduced-motion mode switches without the cinematic animation.
- Be transparent about verification limits: static checks do not prove live browser behavior or real-device visual quality.
