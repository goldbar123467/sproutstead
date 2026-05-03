# Sproutstead Build Guide

This file tracks the feature branches that were built in parallel with GPT-5.5 workers and merged into the main Sproutstead game.

## Branch Guides

- `feature/polish-qa`: tile inspector, responsive polish, accessible plot states, and manual QA notes.
- `feature/orders-economy`: session goals, level-scaled orders, farm upgrades, unlock messaging, and centralized economy balance.
- `feature/feed-animals`: feed mill, animals, animal products, and expanded bakery recipes.
- `feature/map-scene`: CSS-built animated farm map, clickable buildings, paths, decorations, and visible progression markers.

## Local Development

Run:

```bash
npm install
npm run build
npm run dev -- --port 5173
```

## Manual Verification

- Plant, water, harvest, clear, sell, and buy seeds.
- Complete orders and claim session goals.
- Buy upgrades and confirm locked plots unlock correctly.
- Use production loops: bakery, feed mill, and animals.
- Verify recipes consume ingredients and produce goods.
- Verify the animated map renders, animates, and scrolls to panels when buildings are clicked.
- Refresh and confirm progress persists through `localStorage`.
- Reset the farm and confirm new progression state is cleared.

## Integration Notes

- Preserve the save key `sproutstead-save-v1`.
- Keep new state migrations compatible with older saves.
- Use JSX/CSS only for visual assets; no external images or APIs.
- Keep the app playable from a standard Vite React setup.
