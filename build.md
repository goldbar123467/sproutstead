# Sproutstead Build Guide: Progression, Orders, And Economy

## Branch

`feature/orders-economy`

## Goal

Make Sproutstead's progression deeper and better balanced so the expanded feed/animal/recipe game has reasons to exist. Improve orders, daily goals, unlocks, and long-term purchases.

## Primary Deliverable

Implement progression features that can later integrate with the map and animals branches. The game must remain playable locally with `npm run dev` and build with `npm run build`.

## Feature Scope

- Add daily goals or session goals:
  - 3 active goals at a time.
  - Examples: harvest crops, bake bread, buy seeds, complete orders.
  - Rewards: coins, XP, maybe bonus seeds.
  - Persist progress in localStorage.
- Improve order board:
  - Orders should scale by player level.
  - Higher levels can request finished goods if present in inventory/product data.
  - Add clearer order difficulty/reward presentation.
- Add farm upgrades:
  - More plot capacity or visual expansion purchase.
  - Faster watering or better watering can.
  - Bigger seed starter bundle or market discount.
- Add unlock messaging:
  - When level increases, show what unlocked.
  - Shop and panels should communicate locked/unlocked states clearly.
- Add balancing constants in one clear section so future agents can tune easily.

## Constraints

- Do not introduce external assets or APIs.
- Keep existing save data readable.
- Avoid making the economy too slow; wheat should remain quick.
- Do not require the map/animals branches to be present, but design data structures so they can integrate cleanly later.

## Verification

Run:

```bash
npm install
npm run build
npm run dev -- --port 5183
```

Manually verify:

- Goals update from normal play.
- Completing a goal gives rewards once.
- Orders can still be completed and regenerate.
- Level-up unlock messaging works.
- Reset clears new progression state.

## Final Agent Report

Include:

- Files changed.
- Economy/progression systems added.
- Any balance assumptions.
- Build/test results.
