import assert from "node:assert/strict";
import {
  BALANCE,
  createSessionGoals,
  makeOrder,
  migrateProgressionState,
} from "./economy.js";

const migrated = migrateProgressionState({ xp: 130, inventory: { wheat: 4 } });

assert.equal(BALANCE.goals.activeCount, 3, "keeps exactly three active goals");
assert.equal(
  createSessionGoals(migrated, 2).length,
  3,
  "creates three session goals"
);
assert.equal(
  migrated.progression.goals.length,
  3,
  "migration adds persisted goals to old saves"
);
assert.equal(
  migrated.progression.upgrades.extraPlots.level,
  0,
  "migration adds upgrade levels to old saves"
);

const order = makeOrder(5, 0.91);
assert.ok(order.difficulty, "orders expose difficulty");
assert.ok(order.multiplier > 1, "orders expose reward scaling");
assert.ok(
  order.items.some((item) => !["wheat", "corn", "carrot", "tomato", "strawberry"].includes(item.itemId)),
  "high-level orders can request finished goods"
);
assert.ok(
  order.items.every((item) => !("cropId" in item)),
  "orders use itemId for product compatibility"
);

console.log("economy tests passed");
