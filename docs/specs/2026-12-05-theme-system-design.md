# GAMEMASTER4X Theme Redesign — White UI First

## Reference set
The user supplied `ui reference.zip` containing:
1. `light_ui_design_reference.jpg` — primary reference. Its visual structure includes a fixed left navigation rail, top utility/search area, a prominent welcome/summary panel, a central listings area, and a right-side quick-actions/supporting rail.
2. `light_ui_design_reference_2.jpg` — secondary reference. It contributes a minimal icon-rail sensibility, translucent/frosted cards, restrained borders, soft shadows, and spacious layout.
3. `theme_change_animation_reference.jpg` — an educational raster-versus-vector graphic. It is not an animation sequence. Keep it as a possible future motion-design reference only; do not animate it or implement a theme transition from it now.

## Current phase: White UI
Recreate the primary reference information architecture as closely as practical, adapted to the real GAMEMASTER4X creator portfolio:
- Persistent desktop left sidebar.
- Hamburger-triggered navigation drawer on mobile.
- Top header/utility region.
- Large welcome panel introducing GAMEMASTER4X.
- Compact quick-navigation cards.
- Main live project listing area.
- Right-side quick links and creator information rail.
- Soft frosted surfaces, gentle depth, rounded cards, clean typography, and deliberate whitespace.

### GAMEMASTER4X color adaptation
Preserve the site's forest/emerald identity rather than copying the reference brand:
- Soft cool-white / pale mint page surfaces.
- Deep forest-green text.
- Emerald active states and selected controls.
- Subtle pale-green gradients.
- Thin low-contrast green borders and restrained shadows.
- Keep external platform marks in their authentic brand colors.

The layout should feel intentionally designed and close to the reference, not merely the previous dark theme with colors inverted.

## Theme behavior
- Supported preferences remain System Default, Light, and Dark.
- First visit follows the operating-system preference.
- Manual Light/Dark choices persist locally.
- System Default follows OS changes while selected.
- Selecting a theme closes the active mobile navigation drawer immediately.
- The theme selector should be a compact, polished segmented control.
- Theme changes are immediate in this phase: no circular reveal, light sweep, overlay, pixel effect, or other theme animation.

## Later phases
1. Review and approve the completed White UI.
2. Redesign the Dark UI with the same level of reference fidelity.
3. Only after both themes are approved, design and implement a separate theme-transition animation.

## Out of scope now
- Dark UI redesign.
- Any theme-change animation.
- Using the raster/vector explainer as animated content.
- Changes to Modrinth API behavior, project metadata, filters, sorting, or project detail functionality.
- Unverified project stats, announcements, or external links.

## Acceptance criteria
- Desktop navigation remains visible as a permanent sidebar.
- Mobile navigation remains drawer-based and closes after theme selection.
- White UI layout follows the supplied reference hierarchy.
- GAMEMASTER4X colors and identity are retained.
- Homepage, project detail view, and creator profile are legible and coherent in Light mode.
- Theme changes contain no animation.
- README and implementation plan accurately describe the current phase.
