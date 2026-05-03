# Sproutstead Build Guide: UI Polish, Responsiveness, And QA Harness

## Branch

`feature/polish-qa`

## Goal

Raise Sproutstead's usability and maintainability so the expanded game feels polished and is easier for future agents to extend.

## Primary Deliverable

Improve the current app structure, visual polish, mobile responsiveness, accessibility, and verification workflow without changing the core gameplay loop. The game must remain playable locally with `npm run dev` and build with `npm run build`.

## Feature Scope

- Refactor the large `App.jsx` into clearer local component/helper sections or additional files if useful.
- Add a tile inspector/action preview:
  - crop name
  - growth percent
  - time remaining
  - watered state
  - expected harvest reward
- Improve buttons and panels for mobile:
  - no clipped text
  - stable tile sizes
  - usable toolbar
  - side panels flow cleanly below the map/grid
- Improve visual polish:
  - consistent spacing
  - clearer selected states
  - richer but restrained cozy palette
  - better empty/locked/ready states
- Add a lightweight QA checklist or script in `docs/qa.md` or `build.md` notes.
- Optional: add Playwright only if it is already available or can be added cleanly; otherwise keep manual QA docs.

## Constraints

- Do not add external images or APIs.
- Avoid broad rewrites that make integration difficult.
- Preserve all existing gameplay and localStorage behavior.
- Keep code readable for future agents.

## Verification

Run:

```bash
npm install
npm run build
npm run dev -- --port 5184
```

Manually verify:

- Desktop and mobile layouts are usable.
- Tile inspector accurately reflects crop state.
- Existing plant/water/harvest/clear/shop/orders/bakery flows still work.
- Reset still clears saved progress.

## Final Agent Report

Include:

- Files changed.
- UI and code-structure improvements.
- QA notes or checklist added.
- Build/test results.
