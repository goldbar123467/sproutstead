export const GRID_SIZE = 36;

export const CROPS = {
  wheat: {
    name: "Wheat",
    icon: "🌾",
    seedCost: 4,
    sellValue: 8,
    growthMs: 22000,
    xp: 6,
    unlockLevel: 1,
    color: "#f7cf58",
  },
  corn: {
    name: "Corn",
    icon: "🌽",
    seedCost: 9,
    sellValue: 18,
    growthMs: 45000,
    xp: 10,
    unlockLevel: 2,
    color: "#ffd84a",
  },
  carrot: {
    name: "Carrot",
    icon: "🥕",
    seedCost: 12,
    sellValue: 25,
    growthMs: 65000,
    xp: 14,
    unlockLevel: 3,
    color: "#f28b35",
  },
  tomato: {
    name: "Tomato",
    icon: "🍅",
    seedCost: 18,
    sellValue: 38,
    growthMs: 85000,
    xp: 18,
    unlockLevel: 4,
    color: "#e94d45",
  },
  strawberry: {
    name: "Strawberry",
    icon: "🍓",
    seedCost: 25,
    sellValue: 55,
    growthMs: 110000,
    xp: 25,
    unlockLevel: 5,
    color: "#dd3e64",
  },
};

export const PRODUCTS = {
  basicFeed: {
    name: "Basic Feed",
    icon: "🥣",
    sellValue: 10,
    category: "feed",
  },
  grainFeed: {
    name: "Grain Feed",
    icon: "🌽",
    sellValue: 22,
    category: "feed",
  },
  heartyFeed: {
    name: "Hearty Feed",
    icon: "🥗",
    sellValue: 32,
    category: "feed",
  },
  egg: {
    name: "Egg",
    icon: "🥚",
    sellValue: 18,
    category: "animal",
  },
  milk: {
    name: "Milk",
    icon: "🥛",
    sellValue: 34,
    category: "animal",
  },
  cheese: {
    name: "Cheese",
    icon: "🧀",
    sellValue: 55,
    category: "animal",
  },
  bread: {
    name: "Bread",
    icon: "🍞",
    sellValue: 32,
    category: "bakery",
  },
  muffin: {
    name: "Muffin",
    icon: "🧁",
    sellValue: 48,
    category: "bakery",
  },
  pancakes: {
    name: "Pancakes",
    icon: "🥞",
    sellValue: 72,
    category: "bakery",
  },
  strawberryTart: {
    name: "Strawberry Tart",
    icon: "🥧",
    sellValue: 115,
    category: "bakery",
  },
  farmPizza: {
    name: "Farm Pizza",
    icon: "🍕",
    sellValue: 145,
    category: "bakery",
  },
};

export const FEED_RECIPES = {
  basicFeed: {
    name: "Basic Feed",
    inputs: { wheat: 1 },
    output: "basicFeed",
    outputQty: 2,
    durationMs: 15000,
    xp: 2,
  },
  grainFeed: {
    name: "Grain Feed",
    inputs: { wheat: 1, corn: 1 },
    output: "grainFeed",
    outputQty: 2,
    durationMs: 25000,
    xp: 4,
  },
  heartyFeed: {
    name: "Hearty Feed",
    inputs: { corn: 1, carrot: 1 },
    output: "heartyFeed",
    outputQty: 2,
    durationMs: 35000,
    xp: 6,
  },
};

export const ANIMALS = {
  chicken: {
    name: "Chicken",
    icon: "🐔",
    cost: 45,
    unlockLevel: 2,
    feed: "basicFeed",
    product: "egg",
    durationMs: 30000,
    xp: 8,
  },
  cow: {
    name: "Cow",
    icon: "🐄",
    cost: 140,
    unlockLevel: 4,
    feed: "grainFeed",
    product: "milk",
    durationMs: 60000,
    xp: 14,
  },
  goat: {
    name: "Goat",
    icon: "🐐",
    cost: 220,
    unlockLevel: 5,
    feed: "heartyFeed",
    product: "cheese",
    durationMs: 75000,
    xp: 18,
  },
};

export const BAKERY_RECIPES = {
  bread: {
    name: "Bread",
    inputs: { wheat: 2 },
    output: "bread",
    outputQty: 1,
    durationMs: 30000,
    xp: 8,
  },
  muffin: {
    name: "Muffin",
    inputs: { wheat: 1, egg: 1 },
    output: "muffin",
    outputQty: 1,
    durationMs: 35000,
    xp: 12,
  },
  pancakes: {
    name: "Pancakes",
    inputs: { wheat: 1, milk: 1 },
    output: "pancakes",
    outputQty: 1,
    durationMs: 40000,
    xp: 16,
  },
  strawberryTart: {
    name: "Strawberry Tart",
    inputs: { strawberry: 1, milk: 1 },
    output: "strawberryTart",
    outputQty: 1,
    durationMs: 45000,
    xp: 24,
  },
  farmPizza: {
    name: "Farm Pizza",
    inputs: { tomato: 1, cheese: 1 },
    output: "farmPizza",
    outputQty: 1,
    durationMs: 55000,
    xp: 30,
  },
};

export function emptyFarm() {
  return Array.from({ length: GRID_SIZE }, () => ({
    crop: null,
    plantedAt: null,
    growthMs: null,
    watered: false,
  }));
}

export function emptyAnimals() {
  return Object.fromEntries(
    Object.keys(ANIMALS).map((animalId) => [
      animalId,
      { count: 0, fedAt: null },
    ])
  );
}

export function idleFeedMill() {
  return { status: "idle", recipeId: null, startedAt: null };
}

export function idleBakery() {
  return { status: "idle", recipeId: null, startedAt: null };
}

export function canAffordIngredients(inputs, inventory) {
  return Object.entries(inputs).every(
    ([itemId, qty]) => (inventory[itemId] || 0) >= qty
  );
}

export function spendIngredients(inventory, inputs) {
  const next = { ...inventory };
  Object.entries(inputs).forEach(([itemId, qty]) => {
    next[itemId] = (next[itemId] || 0) - qty;
  });
  return next;
}

export function addInventory(inventory, itemId, amount) {
  return { ...inventory, [itemId]: (inventory[itemId] || 0) + amount };
}

export function getProductionRemaining(startedAt, durationMs, now) {
  if (!startedAt) return durationMs;
  return Math.max(0, durationMs - (now - startedAt));
}

export function isProductionReady(startedAt, durationMs, now) {
  return getProductionRemaining(startedAt, durationMs, now) <= 0;
}
