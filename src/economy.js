export const SAVE_KEY = "sproutstead-save-v1";
export const FARM_GRID_SIZE = 48;

export const BALANCE = {
  farm: {
    startingCoins: 100,
    startingSeeds: { wheat: 5 },
    basePlotCapacity: 36,
  },
  goals: {
    activeCount: 3,
    rewardCoinMultiplier: 1,
    rewardXpMultiplier: 1,
  },
  orders: {
    baseCount: 3,
    productOrderLevel: 4,
    baseRewardBonus: 12,
    easyMultiplier: 1.25,
    standardMultiplier: 1.45,
    premiumMultiplier: 1.7,
    xpMultiplier: 0.42,
  },
  upgrades: {
    extraPlots: {
      name: "East Field Rows",
      description: "Unlocks 6 more plantable plots per level.",
      maxLevel: 2,
      costs: [150, 320],
      plotBonus: 6,
      unlockLevel: 2,
    },
    wateringCan: {
      name: "Brass Watering Can",
      description: "Watering removes more remaining grow time.",
      maxLevel: 2,
      costs: [120, 280],
      remainingGrowthMultipliers: [0.55, 0.48, 0.4],
      unlockLevel: 2,
    },
    marketStand: {
      name: "Market Friends",
      description: "Seed prices drop and each upgrade grants starter seeds.",
      maxLevel: 2,
      costs: [180, 360],
      seedDiscounts: [0, 0.1, 0.18],
      starterBundleSize: 2,
      unlockLevel: 3,
    },
  },
};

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
    unlockLevel: 2,
  },
  grainFeed: {
    name: "Grain Feed",
    icon: "🌽",
    sellValue: 22,
    category: "feed",
    unlockLevel: 2,
  },
  heartyFeed: {
    name: "Hearty Feed",
    icon: "🥗",
    sellValue: 32,
    category: "feed",
    unlockLevel: 3,
  },
  egg: {
    name: "Egg",
    icon: "🥚",
    sellValue: 18,
    category: "animal",
    unlockLevel: 2,
  },
  milk: {
    name: "Milk",
    icon: "🥛",
    sellValue: 34,
    category: "animal",
    unlockLevel: 4,
  },
  cheese: {
    name: "Cheese",
    icon: "🧀",
    sellValue: 55,
    category: "animal",
    unlockLevel: 5,
  },
  bread: {
    name: "Bread",
    icon: "🍞",
    sellValue: 32,
    category: "bakery",
    unlockLevel: 2,
  },
  muffin: {
    name: "Muffin",
    icon: "🧁",
    sellValue: 48,
    category: "bakery",
    unlockLevel: 2,
  },
  pancakes: {
    name: "Pancakes",
    icon: "🥞",
    sellValue: 72,
    category: "bakery",
    unlockLevel: 4,
  },
  strawberryTart: {
    name: "Strawberry Tart",
    icon: "🥧",
    sellValue: 115,
    category: "bakery",
    unlockLevel: 5,
  },
  farmPizza: {
    name: "Farm Pizza",
    icon: "🍕",
    sellValue: 145,
    category: "bakery",
    unlockLevel: 5,
  },
};

export const GOAL_DEFINITIONS = [
  {
    id: "harvest",
    label: "Harvest crops",
    event: "harvest",
    target: (level) => Math.min(12, 3 + level),
    rewards: (level) => ({ coins: 18 + level * 4, xp: 10 + level * 3 }),
  },
  {
    id: "bread",
    label: "Bake bread",
    event: "bakeBread",
    target: (level) => (level >= 4 ? 2 : 1),
    rewards: (level) => ({ coins: 24 + level * 5, xp: 12 + level * 2 }),
    unlockLevel: 2,
  },
  {
    id: "buySeeds",
    label: "Buy seeds",
    event: "buySeeds",
    target: (level) => Math.min(10, 3 + level),
    rewards: (level) => ({ coins: 12 + level * 3, xp: 8 + level * 2 }),
  },
  {
    id: "orders",
    label: "Complete orders",
    event: "completeOrder",
    target: (level) => (level >= 4 ? 2 : 1),
    rewards: (level) => ({ coins: 30 + level * 6, xp: 16 + level * 3 }),
  },
  {
    id: "water",
    label: "Water crops",
    event: "water",
    target: (level) => Math.min(9, 2 + level),
    rewards: (level) => ({ coins: 10 + level * 3, xp: 8 + level * 2 }),
  },
];

export function emptyFarm() {
  return Array.from({ length: FARM_GRID_SIZE }, () => ({
    crop: null,
    plantedAt: null,
    growthMs: null,
    watered: false,
  }));
}

export function xpToReachLevel(level) {
  return Math.round(90 * Math.pow(level - 1, 1.22));
}

export function levelFromXp(xp) {
  let level = 1;
  while (xp >= xpToReachLevel(level + 1)) level += 1;
  return level;
}

export function unlockedCropIds(level) {
  return Object.keys(CROPS).filter((id) => CROPS[id].unlockLevel <= level);
}

export function getUnlocksBetween(previousLevel, nextLevel) {
  if (nextLevel <= previousLevel) return [];
  const cropUnlocks = Object.values(CROPS)
    .filter((crop) => crop.unlockLevel > previousLevel && crop.unlockLevel <= nextLevel)
    .map((crop) => `${crop.name} seeds`);
  const productUnlocks = Object.values(PRODUCTS)
    .filter((product) => product.unlockLevel > previousLevel && product.unlockLevel <= nextLevel)
    .map((product) => product.name);
  const upgradeUnlocks = Object.values(BALANCE.upgrades)
    .filter((upgrade) => upgrade.unlockLevel > previousLevel && upgrade.unlockLevel <= nextLevel)
    .map((upgrade) => upgrade.name);
  return [...cropUnlocks, ...productUnlocks, ...upgradeUnlocks];
}

export function createSessionGoals(game = {}, level = 1) {
  const existingIds = new Set(game.progression?.goals?.map((goal) => goal.definitionId));
  const available = GOAL_DEFINITIONS.filter(
    (definition) => (definition.unlockLevel || 1) <= level && !existingIds.has(definition.id)
  );
  const fallback = GOAL_DEFINITIONS.filter((definition) => (definition.unlockLevel || 1) <= level);
  const source = [...available, ...fallback].slice(0, BALANCE.goals.activeCount);

  return source.map((definition) => makeGoal(definition, level));
}

export function makeGoal(definition, level) {
  return {
    id: `${definition.id}-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    definitionId: definition.id,
    label: definition.label,
    event: definition.event,
    progress: 0,
    target: definition.target(level),
    rewards: definition.rewards(level),
    rewarded: false,
  };
}

export function replaceGoal(goals, completedGoalId, level) {
  const remaining = goals.filter((goal) => goal.id !== completedGoalId);
  const usedIds = new Set(remaining.map((goal) => goal.definitionId));
  const nextDefinition =
    GOAL_DEFINITIONS.find(
      (definition) => (definition.unlockLevel || 1) <= level && !usedIds.has(definition.id)
    ) ||
    GOAL_DEFINITIONS.find((definition) => (definition.unlockLevel || 1) <= level) ||
    GOAL_DEFINITIONS[0];
  return [...remaining, makeGoal(nextDefinition, level)].slice(-BALANCE.goals.activeCount);
}

export function applyGoalProgress(goals, event, amount = 1) {
  return goals.map((goal) => {
    if (goal.event !== event || goal.rewarded) return goal;
    return { ...goal, progress: Math.min(goal.target, goal.progress + amount) };
  });
}

export function getGoalReward(goal) {
  return {
    coins: Math.round(goal.rewards.coins * BALANCE.goals.rewardCoinMultiplier),
    xp: Math.round(goal.rewards.xp * BALANCE.goals.rewardXpMultiplier),
  };
}

export function getPlotCapacity(upgrades = defaultUpgrades()) {
  const extraLevel = upgrades.extraPlots?.level || 0;
  return Math.min(
    FARM_GRID_SIZE,
    BALANCE.farm.basePlotCapacity + extraLevel * BALANCE.upgrades.extraPlots.plotBonus
  );
}

export function getSeedCost(cropId, upgrades = defaultUpgrades()) {
  const crop = CROPS[cropId];
  const level = upgrades.marketStand?.level || 0;
  const discount = BALANCE.upgrades.marketStand.seedDiscounts[level] || 0;
  return Math.max(1, Math.ceil(crop.seedCost * (1 - discount)));
}

export function getWateringGrowthMultiplier(upgrades = defaultUpgrades()) {
  const level = upgrades.wateringCan?.level || 0;
  return BALANCE.upgrades.wateringCan.remainingGrowthMultipliers[level] || 0.55;
}

export function defaultUpgrades() {
  return Object.fromEntries(
    Object.keys(BALANCE.upgrades).map((id) => [id, { level: 0 }])
  );
}

export function makeOrder(level, randomValue = Math.random()) {
  const cropIds = unlockedCropIds(level);
  const productIds =
    level >= BALANCE.orders.productOrderLevel
      ? Object.keys(PRODUCTS).filter((id) => PRODUCTS[id].unlockLevel <= level)
      : [];
  const pool = [...cropIds, ...productIds];
  const itemCount = Math.min(pool.length, level >= 4 && randomValue > 0.65 ? 3 : randomValue > 0.35 ? 2 : 1);
  const rotated = [...pool.slice(Math.floor(randomValue * pool.length)), ...pool.slice(0, Math.floor(randomValue * pool.length))];
  const items = rotated.slice(0, itemCount).map((itemId, index) => {
    const isProduct = Boolean(PRODUCTS[itemId]);
    const base = itemId === "wheat" ? 2 : isProduct ? 1 : 1;
    const levelBonus = Math.floor(level / (isProduct ? 4 : 3));
    const qty = base + levelBonus + ((index + level) % 2);
    return { itemId, qty };
  });
  const difficulty =
    items.length >= 3 || items.some((item) => PRODUCTS[item.itemId])
      ? "Premium"
      : level >= 3 && items.length > 1
        ? "Standard"
        : "Easy";
  const multiplier =
    difficulty === "Premium"
      ? BALANCE.orders.premiumMultiplier
      : difficulty === "Standard"
        ? BALANCE.orders.standardMultiplier
        : BALANCE.orders.easyMultiplier;
  const value = items.reduce((sum, item) => {
    const itemData = CROPS[item.itemId] || PRODUCTS[item.itemId];
    return sum + itemData.sellValue * item.qty;
  }, 0);

  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: ["Market Cart", "Cafe Basket", "Neighbor Note", "Picnic Crate"][
      Math.floor(Math.random() * 4)
    ],
    difficulty,
    multiplier,
    items,
    coins: Math.round(value * multiplier + BALANCE.orders.baseRewardBonus + level * 4),
    xp: Math.round(value * BALANCE.orders.xpMultiplier + 8 + level * 2),
  };
}

export function initialOrders(level = 1) {
  return Array.from({ length: BALANCE.orders.baseCount }, () => makeOrder(level));
}

export function migrateOrder(order) {
  return {
    ...order,
    difficulty: order.difficulty || "Easy",
    multiplier: order.multiplier || BALANCE.orders.easyMultiplier,
    items: (order.items || []).map((item) => ({
      itemId: item.itemId || item.cropId,
      qty: item.qty,
    })),
  };
}

export function migrateProgressionState(saved = {}) {
  const xp = Number(saved.xp || 0);
  const level = levelFromXp(xp);
  const migratedFarm =
    Array.isArray(saved.farm) && saved.farm.length > 0
      ? [...saved.farm.slice(0, FARM_GRID_SIZE), ...emptyFarm()].slice(0, FARM_GRID_SIZE)
      : emptyFarm();
  const upgrades = { ...defaultUpgrades(), ...(saved.progression?.upgrades || saved.upgrades || {}) };
  const baseProgression = {
    goals: [],
    upgrades,
  };
  const progression = {
    ...baseProgression,
    ...(saved.progression || {}),
    upgrades,
  };
  if (!Array.isArray(progression.goals) || progression.goals.length !== BALANCE.goals.activeCount) {
    progression.goals = createSessionGoals({ progression: { goals: [] } }, level);
  }

  return {
    coins: BALANCE.farm.startingCoins,
    xp: 0,
    level: 1,
    farm: emptyFarm(),
    inventory: {},
    seeds: { ...BALANCE.farm.startingSeeds },
    orders: initialOrders(1),
    bakery: { status: "idle", startedAt: null },
    progression: baseProgression,
    ...saved,
    xp,
    level,
    farm: migratedFarm,
    inventory: saved.inventory || {},
    seeds: saved.seeds || { ...BALANCE.farm.startingSeeds },
    orders:
      Array.isArray(saved.orders) && saved.orders.length === BALANCE.orders.baseCount
        ? saved.orders.map(migrateOrder)
        : initialOrders(level),
    bakery: saved.bakery || { status: "idle", startedAt: null },
    progression,
  };
}
