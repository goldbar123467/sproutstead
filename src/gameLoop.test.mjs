import test from "node:test";
import assert from "node:assert/strict";

import {
  ANIMALS,
  BAKERY_RECIPES,
  FEED_RECIPES,
  canAffordIngredients,
  getProductionRemaining,
  isProductionReady,
} from "./gameLoop.js";

test("feed, animal, and bakery data describe the full ingredient loop", () => {
  assert.deepEqual(FEED_RECIPES.basicFeed.inputs, { wheat: 1 });
  assert.deepEqual(FEED_RECIPES.grainFeed.inputs, { wheat: 1, corn: 1 });
  assert.deepEqual(FEED_RECIPES.heartyFeed.inputs, { corn: 1, carrot: 1 });

  assert.equal(ANIMALS.chicken.feed, "basicFeed");
  assert.equal(ANIMALS.chicken.product, "egg");
  assert.equal(ANIMALS.cow.feed, "grainFeed");
  assert.equal(ANIMALS.cow.product, "milk");
  assert.equal(ANIMALS.goat.feed, "heartyFeed");
  assert.equal(ANIMALS.goat.product, "cheese");

  assert.deepEqual(BAKERY_RECIPES.muffin.inputs, { wheat: 1, egg: 1 });
  assert.deepEqual(BAKERY_RECIPES.pancakes.inputs, { wheat: 1, milk: 1 });
  assert.deepEqual(BAKERY_RECIPES.strawberryTart.inputs, { strawberry: 1, milk: 1 });
  assert.deepEqual(BAKERY_RECIPES.farmPizza.inputs, { tomato: 1, cheese: 1 });
});

test("ingredient affordability checks inventory quantities", () => {
  assert.equal(canAffordIngredients({ wheat: 2, egg: 1 }, { wheat: 2, egg: 1 }), true);
  assert.equal(canAffordIngredients({ wheat: 2, egg: 1 }, { wheat: 1, egg: 1 }), false);
  assert.equal(canAffordIngredients({ wheat: 2, egg: 1 }, { wheat: 2 }), false);
});

test("timestamp production helpers survive refresh-friendly state", () => {
  const startedAt = 1_000;
  const now = 16_000;
  const durationMs = 15_000;

  assert.equal(isProductionReady(startedAt, durationMs, now), true);
  assert.equal(getProductionRemaining(startedAt, durationMs, now), 0);
  assert.equal(getProductionRemaining(startedAt, durationMs, 10_000), 6_000);
});
