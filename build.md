# Sproutstead Build Guide: Animated Farm Map

## Branch

`feature/map-scene`

## Goal

Turn Sproutstead from a panel-first farm app into a scene-first cozy CSS farm map while preserving all current gameplay. The map should make progression visible, like a small diorama: fields, paths, bakery, locked foundations, feed mill, coop, market stand, trees, fences, and small animated details.

## Primary Deliverable

Implement a central `FarmMap` experience in the Vite React app. The game must remain playable locally with `npm run dev` and build with `npm run build`.

## Feature Scope

- Add a CSS-built map area near the main farm grid.
- Create map objects with JSX/CSS only: no external images, no asset URLs, no paid libraries.
- Add visible buildings/areas:
  - Crop field
  - Bakery
  - Locked feed mill foundation
  - Locked chicken coop site
  - Market stand/order board marker
  - Decorative paths, fence pieces, trees, flowers, signposts
- Add animations:
  - bakery smoke puffs
  - subtle tree sway
  - unlock signs bobbing
  - ready crop shimmer or bounce
  - building hover scale/brightness
- Clicking map buildings should focus or scroll to the related panel where practical.
- Keep the existing farm grid controls functional.
- Use clear React state/props, not DOM mutation.

## Design Direction

The sample Clark provided works because it is scene-first: a compact framed world with spatially placed objects, game-like overlays, animated attention cues, and visible progression. Recreate that spirit in original CSS art, not copied sprites or layouts.

## Constraints

- Preserve user progress/localStorage compatibility where possible.
- Do not introduce external assets or APIs.
- Do not rely on jQuery, SCSS, or direct DOM mutation.
- Keep the UI responsive on desktop and mobile.
- Avoid a text-only or static mockup; the map must be interactive and animated.

## Verification

Run:

```bash
npm install
npm run build
npm run dev -- --port 5181
```

Manually verify:

- App loads with no console errors.
- Crop planting/harvesting still works.
- Map buildings render and animate.
- Map remains usable on a mobile-sized viewport.

## Final Agent Report

Include:

- Files changed.
- What map elements and animations were added.
- Any intentional limitations.
- Build/test results.
