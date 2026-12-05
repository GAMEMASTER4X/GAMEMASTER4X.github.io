# Implementation Plan: Theme System & Emerald Transition

Design: docs/specs/2026-12-05-theme-system-design.md

## Task 1 — Shared theme controller and tokens
- Add `theme.js` as a dependency-free shared controller.
- Resolve system/light/dark before normal page scripts; persist explicit choices; safely handle storage and matchMedia failures.
- Add semantic tokens for Emerald Night and Emerald Frost, plus circular reveal + light-sweep transition and reduced-motion behavior.
- Keep the controller page-agnostic and update the theme-color meta tag when present.

## Task 2 — Homepage theme controls and visual tokens
- Add theme.js before app.js in the homepage.
- Add Appearance controls to the homepage drawer, with System Default / Light / Dark buttons and accessible pressed state.
- Add shared styles for theme controls and convert homepage surfaces that are currently hard-coded dark to semantic tokens using appended theme overrides.
- Preserve official platform brand colors and existing project behavior.

## Task 3 — About/Profile theme integration
- Load the same theme controller before About inline scripts.
- Add the same Appearance controls to the profile drawer.
- Append About-specific token overrides so hero, cards, drawers, stats, project cards, social links, footer and back-to-top work in both themes.
- Keep Modrinth API and profile interactions unchanged.

## Task 4 — Verification and review
- Run JavaScript syntax checks on theme.js, app.js, and all About inline scripts.
- Validate HTML tag balance, duplicate IDs, CSS brace balance, theme-control presence, and reduced-motion rules.
- Review the final diff and create a pull request; do not merge without explicit user permission.
- Report static checks separately from browser/device visual QA.
