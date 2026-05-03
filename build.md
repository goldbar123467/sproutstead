# Sproutstead Build Guide: Feed, Animals, And Recipes

## Branch

`feature/feed-animals`

## Goal

Add the next gameplay loop discussed with Clark: crops turn into feed, feed supports animals, animals produce ingredients, and ingredients unlock more recipes.

## Primary Deliverable

Implement a complete feed/animal/recipe loop in the Vite React app. The game must remain playable locally with `npm run dev` and build with `npm run build`.

## Feature Scope

- Add a Feed Mill production feature:
  - Wheat -> Basic Feed
  - Wheat + Corn -> Grain Feed
  - Corn + Carrot -> Hearty Feed
  - Include timers, inventory output, and localStorage persistence.
- Add animals:
  - Chickens unlock first, can be bought, eat Basic Feed, produce Eggs.
  - Cows unlock later, can be bought, eat Grain Feed, produce Milk.
  - Optional if time: Goats eat Hearty Feed and produce Cream or Cheese.
- Add recipe upgrades to Bakery:
  - existing bread remains
  - Wheat + Egg -> Muffin
  - Wheat + Milk -> Pancakes
  - Strawberry + Milk -> Strawberry Tart
  - Tomato + Cheese/Cream -> Farm Pizza if goat/dairy output exists
- Add inventory entries for feed, animal products, and recipes.
- Add sell values and XP rewards for finished goods.
- Persist all new state in localStorage.

## Balance Guidance

- Keep early loops fast and fun:
  - Basic Feed: around 15 seconds.
  - Chicken Egg: around 30 seconds.
  - Muffin/Pancake: around 30-45 seconds.
- Keep costs reachable from the current starter economy.
- Avoid making level 1 feel blocked; chickens should unlock around level 2 or after a small coin purchase.

## Constraints

- No external assets, APIs, backend, or paid libraries.
- Use functional React state and hooks.
- Timers must clean up properly.
- Timestamp-based persistence should continue after refresh.
- Existing crop/order/shop loops must keep working.

## Verification

Run:

```bash
npm install
npm run build
npm run dev -- --port 5182
```

Manually verify:

- Feed can be crafted.
- Animal can be bought/fed.
- Animal product can be collected.
- Bakery recipe can consume product and create output.
- Refresh preserves production state.

## Final Agent Report

Include:

- Files changed.
- New data models and localStorage keys/fields.
- Gameplay loop implemented.
- Build/test results.
