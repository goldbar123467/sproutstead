# Sproutstead QA Checklist

Use this checklist after UI or gameplay changes.

## Setup

- Run `npm install` if dependencies are missing.
- Run `npm run build`.
- Run `npm run dev -- --port 5184`.
- Test with a fresh save and with an existing `sproutstead-save-v1` localStorage save.

## Layout

- Desktop: header, toolbar, field, inspector, and side panels are visible without clipped text.
- Tablet: side panels wrap below the field in two clean columns.
- Mobile: toolbar buttons are tappable, seed cards wrap cleanly, tiles stay square, and panels stack below the field.
- Toasts do not cover core controls for more than a moment.

## Tile Inspector

- Selecting an empty plot shows `Empty Plot`, `0%`, `Ready for seed`, `Not planted`, and a plant preview.
- Selecting a growing crop shows crop name, growth percent, time remaining, watered state, and expected harvest reward.
- Watering a crop updates the watered state and action preview.
- Ready crops show `Ready now` and the harvest reward.
- Switching tools updates the action preview without changing the selected tile.

## Gameplay

- Plant consumes one seed and creates a crop tile.
- Water can only be used once on a growing crop and shortens remaining time.
- Harvest only works when ready, adds inventory and XP, and clears the tile.
- Clear asks for confirmation and removes the crop without refunding the seed.
- Shop buy buttons respect level locks and coin balance.
- Sell Crops updates coins and inventory.
- Order Board only completes when inventory requirements are met and replaces completed orders.
- Bakery consumes 2 Wheat, waits 30 seconds, then collects 1 Bread and XP.
- Reset clears saved progress and restores the initial farm.

## Accessibility

- Tile buttons have useful labels and visible selected/focus states.
- Disabled buttons are visually distinct.
- Interactive controls remain reachable with keyboard tab navigation.
