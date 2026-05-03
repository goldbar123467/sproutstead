import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BALANCE,
  CROPS,
  FARM_GRID_SIZE,
  PRODUCTS,
  SAVE_KEY,
  applyGoalProgress,
  getGoalReward,
  getPlotCapacity,
  getSeedCost,
  getUnlocksBetween,
  getWateringGrowthMultiplier,
  levelFromXp,
  makeOrder,
  migrateProgressionState,
  replaceGoal,
  xpToReachLevel,
} from "./economy.js";
import {
  ANIMALS,
  BAKERY_RECIPES,
  FEED_RECIPES,
  addInventory,
  canAffordIngredients,
  emptyAnimals,
  getProductionRemaining,
  idleBakery,
  idleFeedMill,
  isProductionReady,
  spendIngredients,
} from "./gameLoop.js";

const ACTIONS = [
  { id: "plant", label: "Plant", icon: "🌱" },
  { id: "water", label: "Water", icon: "💧" },
  { id: "harvest", label: "Harvest", icon: "🧺" },
  { id: "clear", label: "Clear", icon: "🧹" },
];

function initialState() {
  return {
    ...migrateProgressionState(),
    feedMill: idleFeedMill(),
    animals: emptyAnimals(),
    bakery: idleBakery(),
  };
}

function normalizeBakery(savedBakery) {
  if (!savedBakery) return idleBakery();
  if (savedBakery.status === "baking" && BAKERY_RECIPES[savedBakery.recipeId || "bread"]) {
    return {
      status: "baking",
      recipeId: savedBakery.recipeId || "bread",
      startedAt: savedBakery.startedAt || null,
    };
  }
  return idleBakery();
}

function normalizeFeedMill(savedFeedMill) {
  if (!savedFeedMill || savedFeedMill.status !== "crafting") return idleFeedMill();
  if (!FEED_RECIPES[savedFeedMill.recipeId]) return idleFeedMill();
  return {
    status: "crafting",
    recipeId: savedFeedMill.recipeId || null,
    startedAt: savedFeedMill.startedAt || null,
  };
}

function normalizeAnimals(savedAnimals) {
  const base = emptyAnimals();
  if (!savedAnimals || typeof savedAnimals !== "object") return base;
  return Object.fromEntries(
    Object.keys(ANIMALS).map((animalId) => [
      animalId,
      {
        count: Math.max(0, Number(savedAnimals[animalId]?.count || 0)),
        fedAt: savedAnimals[animalId]?.fedAt || null,
      },
    ])
  );
}

function loadGame() {
  try {
    const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!saved) return initialState();

    const migrated = migrateProgressionState(saved);
    return {
      ...migrated,
      feedMill: normalizeFeedMill(saved.feedMill),
      animals: normalizeAnimals(saved.animals),
      bakery: normalizeBakery(saved.bakery),
    };
  } catch {
    return initialState();
  }
}

function formatTime(ms) {
  const safe = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return minutes ? `${minutes}m ${seconds}s` : `${seconds}s`;
}

function formatPercent(value) {
  return `${Math.round(Math.min(1, Math.max(0, value)) * 100)}%`;
}

function getActionPreview({ mode, tile, status, crop, selectedCrop, seeds, level }) {
  const selectedSeed = CROPS[selectedCrop];

  if (!tile) return "Select a plot to preview the next action.";

  if (mode === "plant") {
    if (tile.crop) return "This plot is occupied. Pick an empty plot to plant.";
    if (!selectedSeed) return "Choose a seed before planting.";
    if (selectedSeed.unlockLevel > level) {
      return `${selectedSeed.name} unlocks at level ${selectedSeed.unlockLevel}.`;
    }
    if ((seeds[selectedCrop] || 0) <= 0) return `Buy more ${selectedSeed.name} seeds first.`;
    return `Plant 1 ${selectedSeed.name} seed. Expected harvest: 1 ${selectedSeed.name}, +${selectedSeed.xp} XP.`;
  }

  if (!tile.crop || !crop) return "This plot is empty. Switch to Plant to use it.";

  if (mode === "water") {
    if (status.stage === "ready") return `${crop.name} is already ready to harvest.`;
    if (tile.watered) return `${crop.name} has already been watered.`;
    return `Water ${crop.name} to shorten the remaining grow time.`;
  }

  if (mode === "harvest") {
    if (status.stage !== "ready") return `${crop.name} needs ${formatTime(status.remaining)} more.`;
    return `Harvest 1 ${crop.name}. Reward: +${crop.xp} XP and inventory worth ${crop.sellValue} coins.`;
  }

  if (mode === "clear") return `Clear ${crop.name}. The crop and seed will be lost.`;

  return "Choose a tool to preview its action.";
}

function TileInspector({ tileIndex, tile, status, crop, actionPreview }) {
  const hasSelection = tileIndex !== null && tile;
  const cropName = crop?.name || (hasSelection ? "Empty Plot" : "No Plot Selected");
  const growth = crop ? formatPercent(status.progress) : "0%";
  const timeRemaining = crop
    ? status.stage === "ready"
      ? "Ready now"
      : formatTime(status.remaining)
    : hasSelection
      ? "Ready for seed"
      : "Select a plot";
  const watered = crop ? (tile.watered ? "Watered" : "Dry") : "Not planted";
  const reward = crop ? `1 ${crop.name}, +${crop.xp} XP, ${crop.sellValue} coin value` : "None yet";

  return (
    <section className="inspector panel" aria-live="polite">
      <div className="inspectorTop">
        <div>
          <h2>Tile Inspector</h2>
          <p>{hasSelection ? `Plot ${tileIndex + 1}` : "Pick any plot on the field"}</p>
        </div>
        <span className={`statusBadge ${status.stage}`}>{status.stage}</span>
      </div>

      <div className="inspectorGrid">
        <div>
          <small>Crop</small>
          <strong>{cropName}</strong>
        </div>
        <div>
          <small>Growth</small>
          <strong>{growth}</strong>
        </div>
        <div>
          <small>Time Left</small>
          <strong>{timeRemaining}</strong>
        </div>
        <div>
          <small>Water</small>
          <strong>{watered}</strong>
        </div>
      </div>

      <div className="rewardLine">
        <small>Expected Harvest</small>
        <strong>{reward}</strong>
      </div>

      <div className="actionPreview">
        <small>Action Preview</small>
        <strong>{actionPreview}</strong>
      </div>
    </section>
  );
}

function FarmTile({ index, tile, status, crop, selected, locked, onClick }) {
  const title = locked
    ? "Locked field row"
    : crop
    ? `${crop.name}: ${status.stage === "ready" ? "Ready" : `${formatPercent(status.progress)} grown`}`
    : "Empty soil";

  return (
    <button
      className={`tile ${status.stage} ${tile.watered ? "watered" : ""} ${selected ? "selected" : ""} ${
        locked ? "lockedPlot" : ""
      }`}
      onClick={onClick}
      title={title}
      aria-label={`Plot ${index + 1}. ${title}${tile.watered ? ". Watered" : ""}.`}
      aria-pressed={selected}
    >
      <span className="soilGrain" />
      {crop && (
        <>
          <span className="cropArt" style={{ "--crop-color": crop.color }}>
            {status.stage === "sprout" ? "🌱" : crop.icon}
          </span>
          {tile.watered && <span className="waterDrop">💧</span>}
          <span className="growthBar">
            <i style={{ width: `${status.progress * 100}%` }} />
          </span>
        </>
      )}
      {locked && <span className="plotLock">🔒</span>}
    </button>
  );
}

function formatIngredients(inputs) {
  return Object.entries(inputs)
    .map(([itemId, qty]) => {
      const item = CROPS[itemId] || PRODUCTS[itemId];
      return `${qty} ${item?.name || itemId}`;
    })
    .join(" + ");
}

function FarmMap({
  level,
  readyCropCount,
  bakeryStatus,
  bakeryReady,
  feedMillActive,
  feedReady,
  animalReadyCount,
  completableOrderCount,
  onFocus,
}) {
  const feedMillLocked = level < 2;
  const coopLocked = level < 2;
  const bakeryActive = bakeryStatus === "baking";

  return (
    <section className="farmMap" aria-label="Animated farm map">
      <div className="mapSky" />
      <div className="mapBackFence">
        {Array.from({ length: 12 }, (_, index) => (
          <span key={index} />
        ))}
      </div>

      <button
        className={`mapObject cropField ${readyCropCount > 0 ? "hasReady" : ""}`}
        type="button"
        onClick={() => onFocus("field")}
        aria-label="Go to crop field"
      >
        <span className="fieldRows">
          {Array.from({ length: 12 }, (_, index) => (
            <i key={index} />
          ))}
        </span>
        <span className="mapBadge">{readyCropCount > 0 ? `${readyCropCount} ready` : "Field"}</span>
      </button>

      <button
        className={`mapObject bakeryHouse ${bakeryActive ? "isBaking" : ""} ${
          bakeryReady ? "hasReady" : ""
        }`}
        type="button"
        onClick={() => onFocus("bakery")}
        aria-label="Go to bakery"
      >
        <span className="bakerySmoke smokeOne" />
        <span className="bakerySmoke smokeTwo" />
        <span className="buildingRoof" />
        <span className="buildingBody">
          <i className="door" />
          <i className="window" />
        </span>
        <span className="mapBadge">{bakeryReady ? "Recipe ready" : "Bakery"}</span>
      </button>

      <button
        className={`mapObject marketStand ${completableOrderCount > 0 ? "hasReady" : ""}`}
        type="button"
        onClick={() => onFocus("orders")}
        aria-label="Go to order board"
      >
        <span className="awning" />
        <span className="counter" />
        <span className="orderMarker">{completableOrderCount || "!"}</span>
        <span className="mapBadge">Market</span>
      </button>

      <button
        className={`mapObject foundation feedMill ${feedMillLocked ? "lockedSite" : ""} ${
          feedMillActive ? "isBaking" : ""
        } ${feedReady ? "hasReady" : ""}`}
        type="button"
        onClick={() => onFocus("feed")}
        aria-label="Go to feed mill"
      >
        <span className="foundationPad" />
        {feedMillLocked && <span className="lockSign">Lvl 2</span>}
        <span className="mapBadge">{feedReady ? "Feed ready" : "Feed Mill"}</span>
      </button>

      <button
        className={`mapObject foundation coopSite ${coopLocked ? "lockedSite" : ""} ${
          animalReadyCount > 0 ? "hasReady" : ""
        }`}
        type="button"
        onClick={() => onFocus("animals")}
        aria-label="Go to animals"
      >
        <span className="foundationPad coopPad" />
        {coopLocked && <span className="lockSign">Lvl 2</span>}
        <span className="mapBadge">{animalReadyCount > 0 ? `${animalReadyCount} ready` : "Animals"}</span>
      </button>

      <span className="mapPath pathMain" />
      <span className="mapPath pathLeft" />
      <span className="mapPath pathRight" />
      <span className="pond" />
      <span className="signpost">Sproutstead</span>

      {["one", "two", "three", "four", "five"].map((tree) => (
        <span key={tree} className={`mapTree tree-${tree}`}>
          <i />
        </span>
      ))}

      {Array.from({ length: 14 }, (_, index) => (
        <span key={index} className={`flower flower-${index + 1}`} />
      ))}

      {Array.from({ length: 8 }, (_, index) => (
        <span key={index} className={`fencePost fence-${index + 1}`} />
      ))}
    </section>
  );
}

export default function App() {
  const [game, setGame] = useState(loadGame);
  const [mode, setMode] = useState("plant");
  const [selectedCrop, setSelectedCrop] = useState("wheat");
  const [selectedTileIndex, setSelectedTileIndex] = useState(null);
  const [now, setNow] = useState(Date.now());
  const [toasts, setToasts] = useState([]);
  const fieldRef = useRef(null);
  const shopRef = useRef(null);
  const feedRef = useRef(null);
  const animalsRef = useRef(null);
  const bakeryRef = useRef(null);
  const ordersRef = useRef(null);

  const level = levelFromXp(game.xp);
  const levelStart = xpToReachLevel(level);
  const levelNext = xpToReachLevel(level + 1);
  const xpIntoLevel = game.xp - levelStart;
  const xpNeeded = levelNext - levelStart;
  const xpPercent = Math.min(100, (xpIntoLevel / xpNeeded) * 100);
  const upgrades = game.progression?.upgrades || {};
  const plotCapacity = getPlotCapacity(upgrades);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (game.level !== level) {
      const unlocks = getUnlocksBetween(game.level, level);
      setGame((prev) => ({ ...prev, level }));
      notify(
        unlocks.length
          ? `Level ${level} reached! Unlocked: ${unlocks.join(", ")}.`
          : `Level ${level} reached!`
      );
    }
  }, [game.level, level]);

  useEffect(() => {
    localStorage.setItem(SAVE_KEY, JSON.stringify({ ...game, level }));
  }, [game, level]);

  useEffect(() => {
    const id = setInterval(() => {
      setToasts((prev) => prev.filter((toast) => Date.now() - toast.time < 2800));
    }, 500);
    return () => clearInterval(id);
  }, []);

  const activeFeedRecipe = game.feedMill.recipeId ? FEED_RECIPES[game.feedMill.recipeId] : null;
  const feedReady = useMemo(() => {
    return (
      game.feedMill.status === "crafting" &&
      activeFeedRecipe &&
      isProductionReady(game.feedMill.startedAt, activeFeedRecipe.durationMs, now)
    );
  }, [activeFeedRecipe, game.feedMill, now]);

  const activeBakeryRecipe = game.bakery.recipeId ? BAKERY_RECIPES[game.bakery.recipeId] : null;
  const bakeryReady = useMemo(() => {
    return (
      game.bakery.status === "baking" &&
      activeBakeryRecipe &&
      isProductionReady(game.bakery.startedAt, activeBakeryRecipe.durationMs, now)
    );
  }, [activeBakeryRecipe, game.bakery, now]);

  const readyCropCount = useMemo(() => {
    return game.farm.filter((tile) => tile.crop && getTileStatus(tile).stage === "ready").length;
  }, [game.farm, now]);

  const completableOrderCount = useMemo(() => {
    return game.orders.filter((order) => canCompleteOrder(order)).length;
  }, [game.orders, game.inventory]);

  const animalReadyCount = useMemo(() => {
    return Object.keys(ANIMALS).filter((animalId) => animalIsReady(animalId)).length;
  }, [game.animals, now]);

  function notify(message) {
    setToasts((prev) => [
      ...prev.slice(-3),
      { id: `${Date.now()}-${Math.random()}`, message, time: Date.now() },
    ]);
  }

  function progressGoals(prev, event, amount = 1) {
    return {
      ...prev,
      progression: {
        ...prev.progression,
        goals: applyGoalProgress(prev.progression.goals, event, amount),
      },
    };
  }

  function getItemData(itemId) {
    return CROPS[itemId] || PRODUCTS[itemId];
  }

  function notifyLevelProgress(previousLevel, nextXp) {
    const nextLevel = levelFromXp(nextXp);
    if (nextLevel <= previousLevel) return;
    const unlocks = getUnlocksBetween(previousLevel, nextLevel);
    notify(
      unlocks.length
        ? `Level ${nextLevel} reached! Unlocked: ${unlocks.join(", ")}.`
        : `Level ${nextLevel} reached!`
    );
  }

  function focusPanel(target) {
    const refs = {
      field: fieldRef,
      shop: shopRef,
      feed: feedRef,
      animals: animalsRef,
      bakery: bakeryRef,
      orders: ordersRef,
    };
    refs[target]?.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function getTileStatus(tile) {
    if (!tile.crop) return { stage: "empty", progress: 0, remaining: 0 };
    const elapsed = now - tile.plantedAt;
    const progress = Math.min(1, elapsed / tile.growthMs);
    const remaining = Math.max(0, tile.growthMs - elapsed);
    if (progress >= 1) return { stage: "ready", progress, remaining };
    if (progress >= 0.48) return { stage: "growing", progress, remaining };
    return { stage: "sprout", progress, remaining };
  }

  const selectedTile =
    selectedTileIndex !== null && game.farm[selectedTileIndex]
      ? game.farm[selectedTileIndex]
      : null;
  const selectedTileStatus = selectedTile
    ? getTileStatus(selectedTile)
    : { stage: "empty", progress: 0, remaining: 0 };
  const selectedTileCrop = selectedTile?.crop ? CROPS[selectedTile.crop] : null;
  const actionPreview = getActionPreview({
    mode,
    tile: selectedTile,
    status: selectedTileStatus,
    crop: selectedTileCrop,
    selectedCrop,
    seeds: game.seeds,
    level,
  });

  function handleTileClick(index) {
    setSelectedTileIndex(index);
    const tile = game.farm[index];
    if (index >= plotCapacity) return notify("Purchase field rows to unlock this plot.");

    if (mode === "plant") {
      if (tile.crop) return notify("That plot is already planted.");
      const crop = CROPS[selectedCrop];
      if (!crop || crop.unlockLevel > level) return notify("That crop is still locked.");
      if ((game.seeds[selectedCrop] || 0) <= 0) return notify(`Not enough ${crop.name} seeds.`);

      setGame((prev) => {
        const farm = [...prev.farm];
        farm[index] = {
          crop: selectedCrop,
          plantedAt: Date.now(),
          growthMs: crop.growthMs,
          watered: false,
        };
        return {
          ...prev,
          farm,
          seeds: { ...prev.seeds, [selectedCrop]: prev.seeds[selectedCrop] - 1 },
        };
      });
      notify(`Planted ${crop.name}.`);
      return;
    }

    if (!tile.crop) {
      notify("This plot is empty.");
      return;
    }

    if (mode === "water") {
      const status = getTileStatus(tile);
      if (status.stage === "ready") return notify("This crop is already ready.");
      if (tile.watered) return notify("This crop has already been watered.");

      setGame((prev) => {
        const farm = [...prev.farm];
        const current = farm[index];
        const elapsed = Date.now() - current.plantedAt;
        const remaining = Math.max(4000, current.growthMs - elapsed);
        const reducedGrowth =
          elapsed +
          Math.max(
            3500,
            Math.round(remaining * getWateringGrowthMultiplier(prev.progression.upgrades))
          );
        farm[index] = { ...current, growthMs: reducedGrowth, watered: true };
        return progressGoals({ ...prev, farm }, "water");
      });
      notify("Watered crop. Growth sped up!");
      return;
    }

    if (mode === "harvest") {
      const status = getTileStatus(tile);
      if (status.stage !== "ready") {
        notify(`Still growing: ${formatTime(status.remaining)} left.`);
        return;
      }

      const crop = CROPS[tile.crop];
      setGame((prev) => {
        const farm = [...prev.farm];
        farm[index] = { crop: null, plantedAt: null, growthMs: null, watered: false };
        return progressGoals(
          {
            ...prev,
            farm,
            xp: prev.xp + crop.xp,
            level: levelFromXp(prev.xp + crop.xp),
            inventory: { ...prev.inventory, [tile.crop]: (prev.inventory[tile.crop] || 0) + 1 },
          },
          "harvest"
        );
      });
      notify(`Harvested 1 ${crop.name}. +${crop.xp} XP`);
      notifyLevelProgress(level, game.xp + crop.xp);
      return;
    }

    if (mode === "clear") {
      const crop = CROPS[tile.crop];
      if (!window.confirm(`Clear this ${crop.name} crop? The seed will be lost.`)) return;
      setGame((prev) => {
        const farm = [...prev.farm];
        farm[index] = { crop: null, plantedAt: null, growthMs: null, watered: false };
        return { ...prev, farm };
      });
      notify(`Cleared ${crop.name}.`);
    }
  }

  function buySeed(cropId, amount = 1) {
    const crop = CROPS[cropId];
    const cost = getSeedCost(cropId, upgrades) * amount;
    if (crop.unlockLevel > level) return notify(`${crop.name} unlocks at level ${crop.unlockLevel}.`);
    if (game.coins < cost) return notify("Not enough coins.");

    setGame((prev) =>
      progressGoals(
        {
          ...prev,
          coins: prev.coins - cost,
          seeds: { ...prev.seeds, [cropId]: (prev.seeds[cropId] || 0) + amount },
        },
        "buySeeds",
        amount
      )
    );
    notify(`Bought ${amount} ${crop.name} seed${amount > 1 ? "s" : ""}.`);
  }

  function sellItem(itemId, amount = 1) {
    const count = game.inventory[itemId] || 0;
    if (count < amount) return notify("Not enough inventory.");
    const item = getItemData(itemId);
    setGame((prev) => ({
      ...prev,
      coins: prev.coins + item.sellValue * amount,
      inventory: { ...prev.inventory, [itemId]: prev.inventory[itemId] - amount },
    }));
    notify(`Sold ${amount} ${item.name}. +${item.sellValue * amount} coins`);
  }

  function canCompleteOrder(order) {
    return order.items.every((item) => (game.inventory[item.itemId || item.cropId] || 0) >= item.qty);
  }

  function completeOrder(orderId) {
    const order = game.orders.find((o) => o.id === orderId);
    if (!order) return;
    if (!canCompleteOrder(order)) return notify("You need more crops for this order.");

    setGame((prev) => {
      const inventory = { ...prev.inventory };
      order.items.forEach((item) => {
        const itemId = item.itemId || item.cropId;
        inventory[itemId] = (inventory[itemId] || 0) - item.qty;
      });
      const nextXp = prev.xp + order.xp;
      return progressGoals(
        {
          ...prev,
          inventory,
          coins: prev.coins + order.coins,
          xp: nextXp,
          level: levelFromXp(nextXp),
          orders: prev.orders.map((o) =>
            o.id === orderId ? makeOrder(levelFromXp(nextXp)) : o
          ),
        },
        "completeOrder"
      );
    });
    notify(`Order complete! +${order.coins} coins, +${order.xp} XP`);
    notifyLevelProgress(level, game.xp + order.xp);
  }

  function startFeed(recipeId) {
    const recipe = FEED_RECIPES[recipeId];
    if (!recipe) return;
    if (game.feedMill.status === "crafting") {
      return notify(
        feedReady
          ? "Collect the finished feed first."
          : `${activeFeedRecipe?.name || "Feed"} is still milling.`
      );
    }
    if (!canAffordIngredients(recipe.inputs, game.inventory)) {
      return notify(`Feed mill needs ${formatIngredients(recipe.inputs)}.`);
    }

    setGame((prev) => ({
      ...prev,
      inventory: spendIngredients(prev.inventory, recipe.inputs),
      feedMill: { status: "crafting", recipeId, startedAt: Date.now() },
    }));
    notify(`${recipe.name} started in the feed mill.`);
  }

  function claimGoal(goalId) {
    const goal = game.progression.goals.find((entry) => entry.id === goalId);
    if (!goal || goal.rewarded || goal.progress < goal.target) return;
    const reward = getGoalReward(goal);
    setGame((prev) => {
      const nextXp = prev.xp + reward.xp;
      return {
        ...prev,
        coins: prev.coins + reward.coins,
        xp: nextXp,
        level: levelFromXp(nextXp),
        progression: {
          ...prev.progression,
          goals: replaceGoal(prev.progression.goals, goalId, levelFromXp(nextXp)),
        },
      };
    });
    notify(`Goal complete! +${reward.coins} coins, +${reward.xp} XP`);
    notifyLevelProgress(level, game.xp + reward.xp);
  }

  function buyUpgrade(upgradeId) {
    const upgrade = BALANCE.upgrades[upgradeId];
    const currentLevel = upgrades[upgradeId]?.level || 0;
    const cost = upgrade.costs[currentLevel];
    if (upgrade.unlockLevel > level) return notify(`${upgrade.name} unlocks at level ${upgrade.unlockLevel}.`);
    if (currentLevel >= upgrade.maxLevel) return notify(`${upgrade.name} is fully upgraded.`);
    if (game.coins < cost) return notify("Not enough coins.");

    setGame((prev) => {
      const nextLevel = currentLevel + 1;
      const nextSeeds = { ...prev.seeds };
      if (upgradeId === "marketStand") {
        Object.keys(CROPS).forEach((cropId) => {
          if (CROPS[cropId].unlockLevel <= level) {
            nextSeeds[cropId] =
              (nextSeeds[cropId] || 0) + BALANCE.upgrades.marketStand.starterBundleSize;
          }
        });
      }
      return {
        ...prev,
        coins: prev.coins - cost,
        seeds: nextSeeds,
        progression: {
          ...prev.progression,
          upgrades: {
            ...prev.progression.upgrades,
            [upgradeId]: { level: nextLevel },
          },
        },
      };
    });
    notify(`Purchased ${upgrade.name} level ${currentLevel + 1}.`);
  }

  function collectFeed() {
    if (!feedReady || !activeFeedRecipe) return notify("Feed is not ready yet.");
    const product = PRODUCTS[activeFeedRecipe.output];
    setGame((prev) => {
      const nextXp = prev.xp + activeFeedRecipe.xp;
      return {
        ...prev,
        inventory: addInventory(prev.inventory, activeFeedRecipe.output, activeFeedRecipe.outputQty),
        xp: nextXp,
        level: levelFromXp(nextXp),
        feedMill: idleFeedMill(),
      };
    });
    notify(`Collected ${activeFeedRecipe.outputQty} ${product.name}. +${activeFeedRecipe.xp} XP`);
    notifyLevelProgress(level, game.xp + activeFeedRecipe.xp);
  }

  function buyAnimal(animalId) {
    const animal = ANIMALS[animalId];
    if (!animal) return;
    if (animal.unlockLevel > level) {
      return notify(`${animal.name}s unlock at level ${animal.unlockLevel}.`);
    }
    if (game.coins < animal.cost) return notify("Not enough coins.");

    setGame((prev) => ({
      ...prev,
      coins: prev.coins - animal.cost,
      animals: {
        ...prev.animals,
        [animalId]: {
          ...prev.animals[animalId],
          count: (prev.animals[animalId]?.count || 0) + 1,
        },
      },
    }));
    notify(`Bought 1 ${animal.name}.`);
  }

  function animalIsReady(animalId) {
    const animal = ANIMALS[animalId];
    const state = game.animals[animalId];
    return (
      state?.count > 0 &&
      state.fedAt &&
      isProductionReady(state.fedAt, animal.durationMs, now)
    );
  }

  function feedAnimal(animalId) {
    const animal = ANIMALS[animalId];
    const state = game.animals[animalId];
    if (!animal || !state?.count) return notify(`Buy a ${animal?.name || "animal"} first.`);
    if (state.fedAt && !animalIsReady(animalId)) return notify(`${animal.name}s are already fed.`);
    if ((game.inventory[animal.feed] || 0) < 1) {
      return notify(`${animal.name}s need ${PRODUCTS[animal.feed].name}.`);
    }

    setGame((prev) => ({
      ...prev,
      inventory: { ...prev.inventory, [animal.feed]: (prev.inventory[animal.feed] || 0) - 1 },
      animals: {
        ...prev.animals,
        [animalId]: { ...prev.animals[animalId], fedAt: Date.now() },
      },
    }));
    notify(`${animal.name}s are fed.`);
  }

  function collectAnimalProduct(animalId) {
    const animal = ANIMALS[animalId];
    if (!animalIsReady(animalId)) return notify(`${animal.name}s are not ready yet.`);
    const product = PRODUCTS[animal.product];
    const count = game.animals[animalId]?.count || 0;

    setGame((prev) => {
      const nextXp = prev.xp + animal.xp * count;
      return {
        ...prev,
        inventory: addInventory(prev.inventory, animal.product, count),
        xp: nextXp,
        level: levelFromXp(nextXp),
        animals: {
          ...prev.animals,
          [animalId]: { ...prev.animals[animalId], fedAt: null },
        },
      };
    });
    notify(`Collected ${count} ${product.name}. +${animal.xp * count} XP`);
    notifyLevelProgress(level, game.xp + animal.xp * count);
  }

  function startBakery(recipeId) {
    const recipe = BAKERY_RECIPES[recipeId];
    if (!recipe) return;
    if (game.bakery.status === "baking") {
      return notify(
        bakeryReady
          ? "Collect the finished bakery recipe first."
          : `${activeBakeryRecipe?.name || "Recipe"} is still baking.`
      );
    }
    if (!canAffordIngredients(recipe.inputs, game.inventory)) {
      return notify(`Bakery needs ${formatIngredients(recipe.inputs)}.`);
    }

    setGame((prev) => ({
      ...prev,
      inventory: spendIngredients(prev.inventory, recipe.inputs),
      bakery: { status: "baking", recipeId, startedAt: Date.now() },
    }));
    notify(`${recipe.name} started in the bakery.`);
  }

  function collectBakery() {
    if (!bakeryReady || !activeBakeryRecipe) return notify("Bakery recipe is not ready yet.");
    const product = PRODUCTS[activeBakeryRecipe.output];
    setGame((prev) => {
      const nextXp = prev.xp + activeBakeryRecipe.xp;
      return progressGoals(
        {
          ...prev,
          inventory: addInventory(
            prev.inventory,
            activeBakeryRecipe.output,
            activeBakeryRecipe.outputQty
          ),
          xp: nextXp,
          level: levelFromXp(nextXp),
          bakery: idleBakery(),
        },
        "bakeBread"
      );
    });
    notify(`Collected ${product.name}. +${activeBakeryRecipe.xp} XP`);
    notifyLevelProgress(level, game.xp + activeBakeryRecipe.xp);
  }

  function resetFarm() {
    if (!window.confirm("Reset Sproutstead and clear all saved progress?")) return;
    localStorage.removeItem(SAVE_KEY);
    setGame(initialState());
    setSelectedCrop("wheat");
    setMode("plant");
    setSelectedTileIndex(null);
    notify("Farm reset.");
  }

  return (
    <div className="app">
      <style>{styles}</style>

      <header className="topbar">
        <div>
          <h1>Sproutstead</h1>
          <p>A cozy patch of soil, sun, and steady little harvests.</p>
        </div>

        <div className="stats">
          <div className="stat coin">🪙 {game.coins}</div>
          <div className="stat">🌱 {plotCapacity}/{FARM_GRID_SIZE} plots</div>
          <div className="levelBox">
            <strong>Level {level}</strong>
            <div className="xpTrack">
              <span style={{ width: `${xpPercent}%` }} />
            </div>
            <small>
              {xpIntoLevel} / {xpNeeded} XP
            </small>
          </div>
        </div>
      </header>

      <main className="layout">
        <aside className="toolbar panel">
          <h2>Tools</h2>
          <div className="toolGrid">
            {ACTIONS.map((action) => (
              <button
                key={action.id}
                className={`toolButton ${mode === action.id ? "selected" : ""}`}
                onClick={() => setMode(action.id)}
              >
                <span>{action.icon}</span>
                {action.label}
              </button>
            ))}
          </div>

          <div className="divider" />

          <h2>Seeds</h2>
          <div className="seedPicker">
            {Object.entries(CROPS).map(([id, crop]) => {
              const locked = crop.unlockLevel > level;
              return (
                <button
                  key={id}
                  className={`seedButton ${selectedCrop === id ? "selected" : ""}`}
                  disabled={locked}
                  onClick={() => setSelectedCrop(id)}
                >
                  <span className="seedIcon">{locked ? "🔒" : crop.icon}</span>
                  <span>{crop.name}</span>
                  <small>
                    {locked ? `Level ${crop.unlockLevel}` : `${game.seeds[id] || 0} seeds`}
                  </small>
                </button>
              );
            })}
          </div>
        </aside>

        <section className="farmWrap" ref={fieldRef}>
          <div className="farmHeader">
            <div>
              <h2>Home Field</h2>
              <p>
                Tool: {ACTIONS.find((a) => a.id === mode)?.label} · Seed:{" "}
                {CROPS[selectedCrop]?.name}
              </p>
            </div>
            <button className="danger ghost" onClick={resetFarm}>
              Reset Farm
            </button>
          </div>

          <FarmMap
            level={level}
            readyCropCount={readyCropCount}
            bakeryStatus={game.bakery.status}
            bakeryReady={bakeryReady}
            feedMillActive={game.feedMill.status === "crafting"}
            feedReady={feedReady}
            animalReadyCount={animalReadyCount}
            completableOrderCount={completableOrderCount}
            onFocus={focusPanel}
          />

          <div className="farmGrid" aria-label="Farm grid">
            {game.farm.map((tile, index) => {
              const status = getTileStatus(tile);
              const crop = tile.crop ? CROPS[tile.crop] : null;

              return (
                <FarmTile
                  key={index}
                  index={index}
                  tile={tile}
                  status={status}
                  crop={crop}
                  selected={selectedTileIndex === index}
                  locked={index >= plotCapacity}
                  onClick={() => handleTileClick(index)}
                />
              );
            })}
          </div>

          <TileInspector
            tileIndex={selectedTileIndex}
            tile={selectedTile}
            status={selectedTileStatus}
            crop={selectedTileCrop}
            actionPreview={actionPreview}
          />
        </section>

        <aside className="sidePanel">
          <section className="panel">
            <h2>Session Goals</h2>
            <div className="goalList">
              {game.progression.goals.map((goal) => {
                const ready = goal.progress >= goal.target;
                return (
                  <article key={goal.id} className={`goalRow ${ready ? "readyGoal" : ""}`}>
                    <div>
                      <strong>{goal.label}</strong>
                      <small>
                        {goal.progress} / {goal.target} · +{goal.rewards.coins} coins · +
                        {goal.rewards.xp} XP
                      </small>
                    </div>
                    <button disabled={!ready} onClick={() => claimGoal(goal.id)}>
                      {ready ? "Claim" : "Working"}
                    </button>
                  </article>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <h2>Inventory</h2>
            <div className="inventoryGrid">
              {[...Object.entries(CROPS), ...Object.entries(PRODUCTS)].map(([id, item]) => (
                <div key={id} className="miniItem">
                  <span>{item.icon}</span>
                  <strong>{game.inventory[id] || 0}</strong>
                  <small>{item.name}</small>
                </div>
              ))}
            </div>
          </section>

          <section className="panel" ref={shopRef}>
            <h2>Shop</h2>
            <div className="list">
              {Object.entries(CROPS).map(([id, crop]) => {
                const locked = crop.unlockLevel > level;
                return (
                  <div key={id} className={`shopRow ${locked ? "locked" : ""}`}>
                    <div>
                      <strong>
                        {crop.icon} {crop.name}
                      </strong>
                      <small>
                        Seed {getSeedCost(id, upgrades)} coins · Sells {crop.sellValue}
                        {locked ? ` · Unlocks level ${crop.unlockLevel}` : ""}
                      </small>
                    </div>
                    <button disabled={locked} onClick={() => buySeed(id, 3)}>
                      {locked ? `Lvl ${crop.unlockLevel}` : "Buy 3"}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <h2>Farm Upgrades</h2>
            <div className="list">
              {Object.entries(BALANCE.upgrades).map(([id, upgrade]) => {
                const currentLevel = upgrades[id]?.level || 0;
                const locked = upgrade.unlockLevel > level;
                const complete = currentLevel >= upgrade.maxLevel;
                const cost = upgrade.costs[currentLevel];
                return (
                  <div key={id} className={`shopRow ${locked ? "locked" : ""}`}>
                    <div>
                      <strong>{upgrade.name}</strong>
                      <small>
                        Level {currentLevel}/{upgrade.maxLevel} · {upgrade.description}
                        {locked ? ` Unlocks level ${upgrade.unlockLevel}.` : ""}
                      </small>
                    </div>
                    <button disabled={locked || complete} onClick={() => buyUpgrade(id)}>
                      {complete ? "Max" : locked ? `Lvl ${upgrade.unlockLevel}` : `${cost} 🪙`}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel">
            <h2>Sell Goods</h2>
            <div className="list">
              {[...Object.entries(CROPS), ...Object.entries(PRODUCTS)].map(([id, item]) => {
                const count = game.inventory[id] || 0;
                return (
                  <div key={id} className="shopRow">
                    <div>
                      <strong>
                        {item.icon} {item.name}
                      </strong>
                      <small>{item.sellValue} coins each</small>
                    </div>
                    <button disabled={count <= 0} onClick={() => sellItem(id, 1)}>
                      Sell
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel production" ref={feedRef}>
            <h2>Feed Mill</h2>
            {game.feedMill.status === "crafting" && activeFeedRecipe && (
              <div className="activeJob">
                <strong>{PRODUCTS[activeFeedRecipe.output].icon} {activeFeedRecipe.name}</strong>
                <small>
                  {feedReady
                    ? "Ready to collect!"
                    : `${formatTime(
                        getProductionRemaining(
                          game.feedMill.startedAt,
                          activeFeedRecipe.durationMs,
                          now
                        )
                      )} left`}
                </small>
                <button className="wide" disabled={!feedReady} onClick={collectFeed}>
                  Collect Feed
                </button>
              </div>
            )}
            <div className="recipeList">
              {Object.entries(FEED_RECIPES).map(([id, recipe]) => {
                const busy = game.feedMill.status === "crafting";
                const canCraft = canAffordIngredients(recipe.inputs, game.inventory);
                return (
                  <div key={id} className="recipeRow">
                    <div>
                      <strong>
                        {PRODUCTS[recipe.output].icon} {recipe.name}
                      </strong>
                      <small>
                        {formatIngredients(recipe.inputs)} → {recipe.outputQty}{" "}
                        {PRODUCTS[recipe.output].name} · {formatTime(recipe.durationMs)}
                      </small>
                    </div>
                    <button disabled={busy || !canCraft} onClick={() => startFeed(id)}>
                      Mill
                    </button>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel animals" ref={animalsRef}>
            <h2>Animals</h2>
            <div className="recipeList">
              {Object.entries(ANIMALS).map(([id, animal]) => {
                const state = game.animals[id] || { count: 0, fedAt: null };
                const locked = animal.unlockLevel > level;
                const ready = animalIsReady(id);
                const fed = state.fedAt && !ready;
                return (
                  <div key={id} className={`animalRow ${locked ? "locked" : ""}`}>
                    <div className="animalTop">
                      <strong>
                        {locked ? "🔒" : animal.icon} {animal.name}s
                      </strong>
                      <span>Owned {state.count}</span>
                    </div>
                    <small>
                      Eats {PRODUCTS[animal.feed].name} → {PRODUCTS[animal.product].name} ·{" "}
                      {formatTime(animal.durationMs)}
                    </small>
                    {fed && (
                      <small>
                        Ready in{" "}
                        {formatTime(getProductionRemaining(state.fedAt, animal.durationMs, now))}
                      </small>
                    )}
                    <div className="animalActions">
                      <button disabled={locked || game.coins < animal.cost} onClick={() => buyAnimal(id)}>
                        {locked ? `Lvl ${animal.unlockLevel}` : `Buy ${animal.cost}`}
                      </button>
                      <button
                        disabled={state.count <= 0 || Boolean(fed) || (game.inventory[animal.feed] || 0) <= 0}
                        onClick={() => feedAnimal(id)}
                      >
                        Feed
                      </button>
                      <button disabled={!ready} onClick={() => collectAnimalProduct(id)}>
                        Collect
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <section className="panel bakery" ref={bakeryRef}>
            <h2>Bakery</h2>
            {game.bakery.status === "baking" && activeBakeryRecipe && (
              <div className="bakeryScene">
                <div className={bakeryReady ? "oven readyOven" : "oven"}>🔥</div>
                <div>
                  <strong>{activeBakeryRecipe.name}</strong>
                  <p>
                    {bakeryReady
                      ? "Fresh from the oven."
                      : `${formatTime(
                          getProductionRemaining(
                            game.bakery.startedAt,
                            activeBakeryRecipe.durationMs,
                            now
                          )
                        )} left`}
                  </p>
                </div>
              </div>
            )}
            {bakeryReady && (
              <button className="wide collectButton" onClick={collectBakery}>
                Collect {activeBakeryRecipe.name}
              </button>
            )}
            <div className="recipeList">
              {Object.entries(BAKERY_RECIPES).map(([id, recipe]) => {
                const busy = game.bakery.status === "baking";
                const canBake = canAffordIngredients(recipe.inputs, game.inventory);
                return (
                  <div key={id} className="recipeRow">
                    <div>
                      <strong>
                        {PRODUCTS[recipe.output].icon} {recipe.name}
                      </strong>
                      <small>
                        {formatIngredients(recipe.inputs)} → {PRODUCTS[recipe.output].name} ·{" "}
                        {formatTime(recipe.durationMs)}
                      </small>
                    </div>
                    <button disabled={busy || !canBake} onClick={() => startBakery(id)}>
                      Bake
                    </button>
                  </div>
                );
              })}
            </div>
            <div className="bakeryScene idleBakeryScene">
              <div className={bakeryReady ? "oven readyOven" : "oven"}>🔥</div>
              <div>
                <strong>Sunny Loaf Oven</strong>
                <p>Turns farm goods into breads, sweets, and dairy recipes.</p>
              </div>
            </div>
          </section>

          <section className="panel orders" ref={ordersRef}>
            <h2>Order Board</h2>
            <div className="orderList">
              {game.orders.map((order) => (
                <article key={order.id} className="orderCard">
                  <div className="orderTop">
                    <strong>{order.title}</strong>
                    <span>
                      +{order.coins} 🪙 · +{order.xp} XP
                    </span>
                  </div>
                  <small className="orderMeta">
                    {order.difficulty} · {Math.round((order.multiplier || 1) * 100)}% reward
                  </small>
                  <div className="orderItems">
                    {order.items.map((item) => {
                      const itemId = item.itemId || item.cropId;
                      const itemData = getItemData(itemId);
                      return (
                        <span key={itemId}>
                          {itemData.icon} {item.qty} {itemData.name}
                        </span>
                      );
                    })}
                  </div>
                  <button
                    className="wide"
                    disabled={!canCompleteOrder(order)}
                    onClick={() => completeOrder(order.id)}
                  >
                    Complete Order
                  </button>
                </article>
              ))}
            </div>
          </section>
        </aside>
      </main>

      <div className="toastStack">
        {toasts.map((toast) => (
          <div key={toast.id} className="toast">
            {toast.message}
          </div>
        ))}
      </div>
    </div>
  );
}

const styles = `
* {
  box-sizing: border-box;
}

body {
  margin: 0;
  min-width: 320px;
  background:
    radial-gradient(circle at top left, rgba(255,255,255,.84), transparent 28rem),
    radial-gradient(circle at bottom right, rgba(255, 221, 137, .28), transparent 32rem),
    linear-gradient(135deg, #d9efbd 0%, #a8dc94 45%, #83caa4 100%);
  color: #2e3426;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

button {
  border: 0;
  font: inherit;
  cursor: pointer;
  min-width: 0;
}

button:disabled {
  cursor: not-allowed;
  opacity: .55;
}

.app {
  min-height: 100vh;
  padding: 20px;
}

.topbar {
  max-width: 1380px;
  margin: 0 auto 18px;
  display: flex;
  justify-content: space-between;
  gap: 18px;
  align-items: center;
  padding: 18px 20px;
  background: rgba(255, 252, 232, .92);
  border: 2px solid rgba(90, 122, 54, .18);
  border-radius: 20px;
  box-shadow: 0 18px 40px rgba(60, 84, 42, .16);
}

h1, h2, p {
  margin: 0;
}

h1 {
  font-size: clamp(2rem, 5vw, 4rem);
  line-height: .95;
  color: #315b35;
  text-shadow: 0 2px 0 #fff2a6;
}

h2 {
  font-size: 1rem;
  color: #315b35;
  margin-bottom: 10px;
}

.topbar p,
.farmHeader p,
.bakery p,
small {
  color: #6c7157;
  font-size: .82rem;
}

.stats {
  display: flex;
  gap: 12px;
  align-items: center;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.stat,
.levelBox {
  background: #fff9d6;
  border: 1px solid rgba(109, 116, 63, .18);
  border-radius: 14px;
  padding: 10px 12px;
  box-shadow: inset 0 -2px rgba(104, 77, 28, .08);
}

.coin {
  font-size: 1.15rem;
  font-weight: 800;
}

.levelBox {
  min-width: 190px;
}

.xpTrack {
  height: 10px;
  margin: 6px 0 3px;
  overflow: hidden;
  border-radius: 999px;
  background: #d8ddb1;
}

.xpTrack span {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #65bd58, #ffd75d);
  transition: width .35s ease;
}

.layout {
  max-width: 1380px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 210px minmax(420px, 1fr) 350px;
  gap: 18px;
  align-items: start;
}

.panel,
.farmWrap {
  background: rgba(255, 252, 232, .9);
  border: 2px solid rgba(90, 122, 54, .16);
  border-radius: 20px;
  box-shadow: 0 14px 32px rgba(60, 84, 42, .14);
}

.panel {
  padding: 16px;
}

.toolbar {
  position: sticky;
  top: 18px;
}

.toolGrid,
.seedPicker,
.list,
.goalList,
.orderList {
  display: grid;
  gap: 10px;
}

.toolButton,
.seedButton,
.shopRow button,
.recipeRow button,
.animalActions button,
.activeJob button,
.orderCard button,
.bakery button,
.ghost {
  min-height: 42px;
  border-radius: 12px;
  padding: 10px 12px;
  background: #f6e2a0;
  color: #3f3b25;
  font-weight: 800;
  line-height: 1.1;
  box-shadow: inset 0 -3px rgba(117, 83, 28, .14), 0 4px 0 rgba(99, 87, 43, .1);
  transition: transform .15s ease, background .15s ease, box-shadow .15s ease;
}

.toolButton:hover,
.seedButton:hover,
.shopRow button:hover:not(:disabled),
.recipeRow button:hover:not(:disabled),
.animalActions button:hover:not(:disabled),
.activeJob button:hover:not(:disabled),
.orderCard button:hover:not(:disabled),
.bakery button:hover:not(:disabled),
.ghost:hover {
  transform: translateY(-1px);
  background: #ffedb3;
}

.toolButton.selected,
.seedButton.selected {
  background: #72c96a;
  color: #17391f;
  outline: 3px solid rgba(49, 91, 53, .18);
  box-shadow: inset 0 -3px rgba(25, 78, 38, .16), 0 0 0 2px rgba(255, 255, 255, .72);
}

.toolButton {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolButton span {
  font-size: 1.25rem;
}

.seedButton {
  display: grid;
  grid-template-columns: 32px 1fr;
  gap: 2px 8px;
  text-align: left;
  align-items: center;
}

.seedButton small {
  grid-column: 2;
}

.seedIcon {
  grid-row: span 2;
  font-size: 1.4rem;
}

.divider {
  height: 1px;
  margin: 16px 0;
  background: rgba(74, 93, 45, .16);
}

.farmWrap {
  padding: 18px;
}

.farmHeader {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: center;
  margin-bottom: 14px;
}

.danger {
  background: #ffd6bf;
  color: #7b311f;
}

.farmMap {
  position: relative;
  min-height: clamp(340px, 42vw, 520px);
  margin-bottom: 16px;
  overflow: hidden;
  border-radius: 26px;
  border: 3px solid rgba(80, 113, 48, .24);
  background:
    radial-gradient(circle at 22% 16%, rgba(255, 248, 180, .86) 0 7%, transparent 12%),
    radial-gradient(ellipse at 77% 20%, rgba(255,255,255,.45) 0 12%, transparent 28%),
    linear-gradient(#bde7e0 0 28%, #9bd47d 28% 100%);
  box-shadow: inset 0 0 0 6px rgba(255, 255, 255, .28), 0 12px 0 rgba(66, 93, 40, .1);
  isolation: isolate;
}

.farmMap::before {
  content: "";
  position: absolute;
  inset: 24% -7% -14%;
  z-index: -1;
  background:
    radial-gradient(ellipse at 16% 44%, rgba(92, 144, 69, .36) 0 18%, transparent 30%),
    radial-gradient(ellipse at 76% 68%, rgba(76, 126, 70, .3) 0 18%, transparent 32%),
    linear-gradient(155deg, #8bc56a 0 58%, #78b45f 58% 100%);
  transform: rotate(-2deg);
}

.farmMap::after {
  content: "";
  position: absolute;
  inset: 34% 4% 5%;
  pointer-events: none;
  background-image:
    radial-gradient(circle, rgba(255,255,255,.3) 0 1px, transparent 1.5px),
    radial-gradient(circle, rgba(57, 104, 55, .18) 0 1px, transparent 1.5px);
  background-position: 0 0, 12px 10px;
  background-size: 28px 28px;
  opacity: .55;
}

.mapSky {
  position: absolute;
  left: 8%;
  top: 8%;
  width: 76%;
  height: 18%;
  border-radius: 999px;
  background:
    radial-gradient(ellipse at 15% 52%, rgba(255,255,255,.8) 0 12%, transparent 13%),
    radial-gradient(ellipse at 32% 45%, rgba(255,255,255,.65) 0 9%, transparent 10%),
    radial-gradient(ellipse at 85% 34%, rgba(255,255,255,.5) 0 8%, transparent 9%);
  opacity: .7;
  animation: cloudDrift 18s infinite alternate ease-in-out;
}

.mapBackFence {
  position: absolute;
  left: 6%;
  right: 6%;
  top: 31%;
  display: grid;
  grid-template-columns: repeat(12, 1fr);
  gap: 3%;
  opacity: .76;
}

.mapBackFence::before,
.mapBackFence::after {
  content: "";
  position: absolute;
  left: 0;
  right: 0;
  height: 7px;
  border-radius: 999px;
  background: #d5a867;
  box-shadow: inset 0 -2px rgba(105, 68, 28, .18);
}

.mapBackFence::before {
  top: 10px;
}

.mapBackFence::after {
  top: 31px;
}

.mapBackFence span,
.fencePost {
  display: block;
  width: 9px;
  height: 52px;
  border-radius: 7px 7px 3px 3px;
  background: linear-gradient(#ebc27c, #b97b45);
  box-shadow: inset -2px 0 rgba(82, 48, 22, .14), 0 3px 0 rgba(69, 80, 40, .12);
}

.mapObject {
  position: absolute;
  z-index: 3;
  border: 0;
  padding: 0;
  color: inherit;
  background: transparent;
  outline-offset: 5px;
  transform-origin: bottom center;
  transition: transform .18s ease, filter .18s ease;
}

.mapObject:hover,
.mapObject:focus-visible {
  transform: translateY(-4px) scale(1.035);
  filter: brightness(1.08) saturate(1.08);
}

.mapBadge {
  position: absolute;
  left: 50%;
  bottom: -18px;
  z-index: 5;
  padding: 4px 8px;
  border-radius: 999px;
  background: rgba(255, 250, 218, .96);
  border: 1px solid rgba(103, 109, 54, .2);
  color: #40512c;
  font-size: .7rem;
  font-weight: 900;
  white-space: nowrap;
  box-shadow: 0 5px 12px rgba(48, 67, 36, .16);
  transform: translateX(-50%);
}

.cropField {
  left: 8%;
  top: 47%;
  width: 34%;
  height: 28%;
  border-radius: 18px;
  background:
    linear-gradient(90deg, transparent 0 18%, rgba(72, 49, 25, .24) 18% 22%, transparent 22% 40%, rgba(72, 49, 25, .24) 40% 44%, transparent 44% 62%, rgba(72, 49, 25, .24) 62% 66%, transparent 66%),
    linear-gradient(145deg, #9c6138, #6e3f25);
  border: 3px solid rgba(65, 45, 24, .24);
  box-shadow: inset 0 7px rgba(255,255,255,.1), inset 0 -8px rgba(48,28,15,.18), 0 9px 0 rgba(53, 89, 42, .18);
  transform: rotate(-3deg);
}

.cropField:hover,
.cropField:focus-visible {
  transform: rotate(-3deg) translateY(-4px) scale(1.035);
}

.fieldRows {
  position: absolute;
  inset: 12% 8%;
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 6%;
  transform: skewY(-7deg);
}

.fieldRows i {
  display: block;
  border-radius: 999px;
  background:
    radial-gradient(circle at 50% 18%, #f9dc59 0 10%, transparent 11%),
    radial-gradient(circle at 50% 48%, #79cc52 0 10%, transparent 11%),
    radial-gradient(circle at 50% 77%, #f9dc59 0 10%, transparent 11%);
}

.cropField.hasReady .fieldRows i {
  animation: cropShimmer 1.2s infinite ease-in-out;
}

.cropField.hasReady .mapBadge,
.bakeryHouse.hasReady .mapBadge,
.marketStand.hasReady .mapBadge {
  background: #fff0a9;
  animation: badgeBob 1.1s infinite ease-in-out;
}

.bakeryHouse {
  right: 12%;
  top: 34%;
  width: 20%;
  min-width: 118px;
  height: 27%;
}

.buildingRoof {
  position: absolute;
  left: 4%;
  right: 4%;
  top: 0;
  height: 42%;
  clip-path: polygon(50% 0, 100% 82%, 86% 100%, 14% 100%, 0 82%);
  background: linear-gradient(135deg, #c95f41, #8e372f);
  box-shadow: inset 0 -8px rgba(75, 30, 24, .2);
}

.buildingBody {
  position: absolute;
  left: 13%;
  right: 13%;
  bottom: 3%;
  height: 66%;
  border-radius: 16px 16px 10px 10px;
  background:
    linear-gradient(90deg, rgba(122, 78, 43, .12) 1px, transparent 1px),
    linear-gradient(#ffe0a8, #d99b63);
  background-size: 16px 100%, auto;
  border: 3px solid rgba(98, 65, 34, .2);
  box-shadow: inset 0 -8px rgba(95, 52, 27, .14), 0 10px 0 rgba(50, 79, 39, .14);
}

.buildingBody .door {
  position: absolute;
  left: 18%;
  bottom: -2px;
  width: 24%;
  height: 46%;
  border-radius: 9px 9px 3px 3px;
  background: linear-gradient(#8f5133, #51311f);
}

.buildingBody .window {
  position: absolute;
  right: 16%;
  top: 28%;
  width: 24%;
  aspect-ratio: 1;
  border-radius: 7px;
  background: #ffe67c;
  border: 3px solid rgba(87, 55, 31, .32);
  box-shadow: inset 0 -6px rgba(212, 127, 47, .22);
}

.bakerySmoke {
  position: absolute;
  top: -10%;
  width: 18px;
  height: 18px;
  z-index: -1;
  border-radius: 50%;
  background: rgba(255,255,255,.78);
  opacity: 0;
  filter: blur(.2px);
}

.smokeOne {
  left: 34%;
}

.smokeTwo {
  left: 45%;
  animation-delay: .75s;
}

.bakeryHouse.isBaking .bakerySmoke {
  animation: smokePuff 2.4s infinite ease-out;
}

.marketStand {
  right: 23%;
  bottom: 15%;
  width: 18%;
  min-width: 104px;
  height: 18%;
}

.awning {
  position: absolute;
  left: 4%;
  right: 4%;
  top: 4%;
  height: 36%;
  border-radius: 13px 13px 5px 5px;
  background:
    repeating-linear-gradient(90deg, #db5844 0 18%, #fff3bd 18% 36%);
  border: 3px solid rgba(95, 60, 35, .2);
  box-shadow: 0 5px 0 rgba(80, 53, 32, .12);
}

.counter {
  position: absolute;
  left: 11%;
  right: 11%;
  bottom: 9%;
  height: 53%;
  border-radius: 10px;
  background: linear-gradient(#ca8d49, #875433);
  box-shadow: inset 0 -7px rgba(59,31,18,.18), 0 8px 0 rgba(54, 79, 40, .14);
}

.orderMarker {
  position: absolute;
  right: 1%;
  top: -8%;
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: #ffed79;
  border: 3px solid #82583a;
  color: #53351f;
  font-weight: 900;
  box-shadow: 0 5px 0 rgba(49, 65, 35, .16);
  animation: badgeBob 1.4s infinite ease-in-out;
}

.foundation {
  width: 18%;
  min-width: 104px;
  height: 16%;
}

.feedMill {
  left: 44%;
  top: 41%;
}

.coopSite {
  left: 49%;
  bottom: 13%;
}

.foundationPad {
  position: absolute;
  inset: 20% 5% 12%;
  border-radius: 14px;
  background:
    linear-gradient(45deg, rgba(255,255,255,.18) 25%, transparent 25% 50%, rgba(255,255,255,.18) 50% 75%, transparent 75%),
    linear-gradient(#cabd9a, #95856f);
  background-size: 24px 24px, auto;
  border: 3px dashed rgba(82, 67, 52, .5);
  box-shadow: 0 8px 0 rgba(58, 82, 43, .13);
}

.coopPad {
  border-radius: 28px 18px 16px 16px;
  background:
    linear-gradient(45deg, rgba(255,255,255,.16) 25%, transparent 25% 50%, rgba(255,255,255,.16) 50% 75%, transparent 75%),
    linear-gradient(#d6bea2, #a1876d);
  background-size: 22px 22px, auto;
}

.lockSign {
  position: absolute;
  left: 50%;
  top: -12%;
  z-index: 2;
  padding: 5px 8px;
  border-radius: 8px;
  background: #6d5642;
  color: #fff5cf;
  font-size: .72rem;
  font-weight: 900;
  white-space: nowrap;
  box-shadow: 0 5px 0 rgba(50, 53, 35, .18);
  transform: translateX(-50%) rotate(-3deg);
}

.lockedSite .lockSign {
  animation: unlockBob 1.6s infinite ease-in-out;
}

.mapPath {
  position: absolute;
  z-index: 1;
  height: 14%;
  border-radius: 999px;
  background:
    radial-gradient(circle, rgba(104, 73, 38, .18) 0 2px, transparent 3px),
    linear-gradient(90deg, #d6b575, #e9ce8f);
  background-size: 18px 18px, auto;
  box-shadow: inset 0 4px rgba(255,255,255,.16), inset 0 -5px rgba(115, 78, 35, .13);
}

.pathMain {
  left: 34%;
  right: 16%;
  bottom: 28%;
  transform: rotate(-12deg);
}

.pathLeft {
  left: 21%;
  width: 28%;
  top: 63%;
  transform: rotate(23deg);
}

.pathRight {
  right: 21%;
  width: 25%;
  top: 55%;
  transform: rotate(38deg);
}

.pond {
  position: absolute;
  left: 5%;
  bottom: 9%;
  z-index: 1;
  width: 18%;
  height: 14%;
  border-radius: 58% 42% 55% 45%;
  background:
    radial-gradient(ellipse at 30% 28%, rgba(255,255,255,.7) 0 10%, transparent 12%),
    linear-gradient(145deg, #80d3cc, #4aafa8);
  border: 3px solid rgba(56, 122, 91, .24);
  box-shadow: inset 0 -7px rgba(34, 102, 94, .16), 0 7px 0 rgba(57, 90, 45, .13);
  animation: pondGlint 3.4s infinite ease-in-out;
}

.signpost {
  position: absolute;
  left: 41%;
  top: 32%;
  z-index: 4;
  padding: 6px 10px;
  border-radius: 9px;
  background: #b57742;
  color: #fff4ce;
  font-size: .7rem;
  font-weight: 900;
  box-shadow: 0 5px 0 rgba(64, 51, 29, .16);
  transform: rotate(-4deg);
}

.signpost::after {
  content: "";
  position: absolute;
  left: 50%;
  top: 100%;
  width: 7px;
  height: 33px;
  border-radius: 999px;
  background: #7f5131;
  transform: translateX(-50%);
}

.mapTree {
  position: absolute;
  z-index: 2;
  width: clamp(42px, 8vw, 78px);
  aspect-ratio: .8;
  transform-origin: bottom center;
  animation: treeSway 3.8s infinite ease-in-out;
}

.mapTree::before {
  content: "";
  position: absolute;
  left: 44%;
  bottom: 0;
  width: 14%;
  height: 42%;
  border-radius: 999px;
  background: linear-gradient(#8a5434, #5c3927);
}

.mapTree::after {
  content: "";
  position: absolute;
  inset: 0 0 24%;
  border-radius: 52% 48% 45% 55%;
  background:
    radial-gradient(circle at 32% 32%, rgba(255,255,255,.18) 0 11%, transparent 12%),
    linear-gradient(145deg, #5fbf58, #2f7d47);
  box-shadow: inset -8px -10px rgba(23, 80, 40, .18), 0 7px 0 rgba(47, 81, 38, .12);
}

.mapTree i {
  position: absolute;
  right: 2%;
  top: 31%;
  z-index: 1;
  width: 38%;
  aspect-ratio: 1;
  border-radius: 50%;
  background: #73cf63;
}

.tree-one {
  left: 4%;
  top: 30%;
}

.tree-two {
  left: 24%;
  top: 30%;
  animation-delay: -.9s;
}

.tree-three {
  right: 4%;
  top: 27%;
  animation-delay: -1.6s;
}

.tree-four {
  right: 5%;
  bottom: 7%;
  animation-delay: -.45s;
}

.tree-five {
  left: 28%;
  bottom: 6%;
  animation-delay: -2.1s;
}

.flower {
  position: absolute;
  z-index: 2;
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #f6d95b;
  box-shadow: 8px 0 #f28fbc, 4px 6px #fff5b2, 4px 13px #3d8d49;
}

.flower-1 { left: 15%; top: 39%; }
.flower-2 { left: 19%; bottom: 25%; }
.flower-3 { left: 39%; bottom: 15%; }
.flower-4 { left: 61%; top: 35%; }
.flower-5 { right: 18%; top: 58%; }
.flower-6 { right: 12%; bottom: 31%; }
.flower-7 { left: 7%; bottom: 30%; }
.flower-8 { left: 48%; top: 63%; }
.flower-9 { right: 39%; bottom: 9%; }
.flower-10 { right: 7%; top: 46%; }
.flower-11 { left: 34%; top: 41%; }
.flower-12 { left: 55%; bottom: 35%; }
.flower-13 { right: 30%; top: 28%; }
.flower-14 { left: 11%; top: 73%; }

.fencePost {
  position: absolute;
  z-index: 2;
  height: 36px;
  width: 8px;
}

.fence-1 { left: 4%; bottom: 3%; }
.fence-2 { left: 9%; bottom: 4%; }
.fence-3 { left: 14%; bottom: 4%; }
.fence-4 { left: 19%; bottom: 5%; }
.fence-5 { right: 4%; bottom: 3%; }
.fence-6 { right: 9%; bottom: 4%; }
.fence-7 { right: 14%; bottom: 4%; }
.fence-8 { right: 19%; bottom: 5%; }

.farmGrid {
  display: grid;
  grid-template-columns: repeat(6, minmax(44px, 1fr));
  gap: clamp(7px, 1.2vw, 12px);
  padding: clamp(10px, 1.6vw, 18px);
  border-radius: 18px;
  background:
    linear-gradient(90deg, rgba(255,255,255,.14) 1px, transparent 1px),
    linear-gradient(#92c56f, #73b664);
  background-size: 24px 24px, auto;
  border: 2px solid rgba(56, 102, 46, .22);
}

.tile {
  position: relative;
  aspect-ratio: 1;
  min-width: 0;
  overflow: hidden;
  border-radius: 16px;
  background:
    radial-gradient(circle at 30% 22%, rgba(255,255,255,.18), transparent 28%),
    linear-gradient(145deg, #9b6139, #704025);
  border: 3px solid rgba(73, 47, 25, .2);
  box-shadow: inset 0 6px rgba(255,255,255,.08), inset 0 -8px rgba(59, 35, 17, .18), 0 5px 0 rgba(65, 82, 43, .18);
  transition: transform .15s ease, filter .15s ease, outline-color .15s ease;
}

.tile:hover,
.tile:focus-visible {
  transform: translateY(-3px) scale(1.02);
  filter: brightness(1.06);
}

.tile:focus-visible {
  outline: 3px solid #fff9d6;
  outline-offset: 2px;
}

.tile.selected {
  outline: 4px solid #fff4a8;
  outline-offset: 2px;
  filter: brightness(1.08) saturate(1.05);
}

.tile.sprout,
.tile.growing,
.tile.ready {
  background:
    radial-gradient(circle at 30% 22%, rgba(255,255,255,.2), transparent 28%),
    linear-gradient(145deg, #8e5a35, #63371f);
}

.tile.ready {
  animation: readyPulse 1.25s infinite alternate ease-in-out;
  border-color: rgba(255, 231, 102, .9);
  box-shadow: inset 0 6px rgba(255,255,255,.12), inset 0 -8px rgba(59, 35, 17, .16), 0 0 0 3px rgba(255, 245, 160, .45), 0 6px 0 rgba(65, 82, 43, .18);
}

.tile.watered {
  box-shadow: inset 0 6px rgba(190,230,255,.22), inset 0 -8px rgba(59,35,17,.18), 0 5px 0 rgba(65,82,43,.18);
}

.tile.lockedPlot {
  background:
    repeating-linear-gradient(45deg, rgba(60, 51, 33, .18) 0 8px, rgba(255,255,255,.08) 8px 16px),
    linear-gradient(145deg, #8c8060, #62563e);
  filter: grayscale(.35);
}

.plotLock {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  z-index: 3;
  font-size: 1.35rem;
  background: rgba(37, 36, 25, .24);
}

.soilGrain,
.soilGrain::before,
.soilGrain::after {
  position: absolute;
  width: 36%;
  height: 5px;
  border-radius: 99px;
  background: rgba(52, 30, 15, .18);
  content: "";
}

.soilGrain {
  left: 16%;
  top: 24%;
  transform: rotate(-12deg);
}

.soilGrain::before {
  left: 96%;
  top: 22px;
  width: 90%;
  transform: rotate(25deg);
}

.soilGrain::after {
  left: 34%;
  top: 42px;
  width: 70%;
  transform: rotate(12deg);
}

.cropArt {
  position: absolute;
  inset: 12% 0 auto;
  z-index: 1;
  display: grid;
  place-items: center;
  font-size: clamp(1.5rem, 5vw, 3rem);
  filter: drop-shadow(0 5px 0 rgba(44, 35, 13, .15));
}

.growing .cropArt {
  font-size: clamp(1.9rem, 6vw, 3.5rem);
}

.ready .cropArt {
  animation: bob 1.4s infinite ease-in-out;
}

.waterDrop {
  position: absolute;
  right: 8px;
  top: 7px;
  z-index: 2;
  font-size: 1rem;
}

.growthBar {
  position: absolute;
  left: 10px;
  right: 10px;
  bottom: 8px;
  height: 8px;
  overflow: hidden;
  border-radius: 999px;
  background: rgba(45, 29, 15, .28);
}

.growthBar i {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, #8be36f, #ffe36a);
}

.inspector {
  margin-top: 14px;
  background: rgba(255, 249, 214, .92);
}

.inspectorTop {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  align-items: start;
  margin-bottom: 12px;
}

.inspectorTop h2 {
  margin-bottom: 3px;
}

.statusBadge {
  border-radius: 999px;
  padding: 5px 9px;
  background: #e8dfb0;
  color: #4b5034;
  font-size: .72rem;
  font-weight: 900;
  line-height: 1;
  text-transform: uppercase;
  letter-spacing: 0;
}

.statusBadge.ready {
  background: #ffe36a;
  color: #5d4813;
}

.statusBadge.growing,
.statusBadge.sprout {
  background: #cdeca0;
  color: #315b35;
}

.inspectorGrid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 9px;
}

.inspectorGrid div,
.rewardLine,
.actionPreview {
  display: grid;
  gap: 3px;
  min-width: 0;
  padding: 10px;
  border-radius: 12px;
  background: rgba(255,255,255,.48);
  border: 1px solid rgba(111, 126, 65, .12);
}

.inspectorGrid strong,
.rewardLine strong,
.actionPreview strong {
  color: #315b35;
  font-size: .9rem;
  line-height: 1.2;
  overflow-wrap: anywhere;
}

.rewardLine,
.actionPreview {
  margin-top: 9px;
}

.actionPreview {
  background: #eef6c5;
}

.sidePanel {
  display: grid;
  gap: 14px;
}

.inventoryGrid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 9px;
}

.miniItem {
  display: grid;
  place-items: center;
  gap: 1px;
  padding: 9px 6px;
  border-radius: 12px;
  background: #fff6c8;
  border: 1px solid rgba(114, 104, 54, .14);
}

.miniItem span {
  font-size: 1.5rem;
}

.miniItem strong {
  color: #315b35;
}

.shopRow {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: center;
  padding: 10px;
  border-radius: 12px;
  background: rgba(255,255,255,.42);
  border: 1px solid rgba(111, 126, 65, .12);
}

.shopRow div {
  display: grid;
  gap: 2px;
}

.shopRow.locked {
  filter: grayscale(.3);
}

.shopRow button {
  padding: 8px 10px;
  white-space: nowrap;
}

.recipeList,
.activeJob {
  display: grid;
  gap: 10px;
}

.activeJob {
  margin-bottom: 12px;
  padding: 11px;
  border-radius: 16px;
  background: #eef6c5;
  border: 1px solid rgba(111, 126, 65, .16);
}

.recipeRow {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: center;
  padding: 10px;
  border-radius: 15px;
  background: rgba(255,255,255,.42);
  border: 1px solid rgba(111, 126, 65, .12);
}

.recipeRow div,
.animalRow {
  display: grid;
  gap: 3px;
}

.recipeRow button,
.animalActions button {
  padding: 8px 10px;
  white-space: nowrap;
}

.animalRow {
  padding: 11px;
  border-radius: 16px;
  background: #fff7d2;
  border: 1px solid rgba(118, 103, 55, .18);
}

.goalRow {
  display: grid;
  grid-template-columns: 1fr auto;
  gap: 10px;
  align-items: center;
  padding: 10px;
  border-radius: 15px;
  background: #fff7d2;
  border: 1px solid rgba(118, 103, 55, .18);
}

.goalRow div {
  display: grid;
  gap: 2px;
}

.goalRow button {
  border-radius: 12px;
  padding: 8px 10px;
  background: #72c96a;
  color: #17391f;
  font-weight: 800;
  box-shadow: inset 0 -3px rgba(37, 95, 34, .14);
}

.readyGoal {
  outline: 3px solid rgba(114, 201, 106, .35);
}

.animalRow.locked {
  filter: grayscale(.35);
}

.animalTop,
.animalActions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.animalTop {
  justify-content: space-between;
}

.animalTop span {
  color: #47733e;
  font-size: .78rem;
  font-weight: 800;
}

.animalActions {
  flex-wrap: wrap;
}

.animalActions button {
  flex: 1;
}

.bakeryScene {
  display: grid;
  grid-template-columns: 58px 1fr;
  gap: 12px;
  align-items: center;
  margin-bottom: 12px;
}

.idleBakeryScene {
  margin: 12px 0 0;
}

.collectButton {
  margin-bottom: 12px;
}

.oven {
  width: 58px;
  height: 58px;
  display: grid;
  place-items: center;
  border-radius: 18px;
  font-size: 1.75rem;
  background: linear-gradient(#c27344, #743c2a);
  box-shadow: inset 0 -7px rgba(48,24,18,.2), 0 7px 0 rgba(74,64,38,.12);
}

.readyOven {
  animation: readyPulse 1s infinite alternate;
}

.wide {
  width: 100%;
}

.orderCard {
  padding: 12px;
  border-radius: 14px;
  background: #fff7d2;
  border: 1px solid rgba(118, 103, 55, .18);
}

.orderTop {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.orderTop span {
  color: #47733e;
  font-size: .78rem;
  font-weight: 800;
  white-space: nowrap;
}

.orderMeta {
  display: block;
  margin: -3px 0 9px;
  color: #8a6a32;
  font-weight: 800;
}

.orderItems {
  display: flex;
  gap: 7px;
  flex-wrap: wrap;
  margin-bottom: 10px;
}

.orderItems span {
  border-radius: 999px;
  padding: 5px 8px;
  background: #eef6c5;
  color: #47522e;
  font-size: .78rem;
  font-weight: 800;
}

.toastStack {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 10;
  display: grid;
  gap: 10px;
}

.toast {
  max-width: 320px;
  padding: 12px 14px;
  border-radius: 16px;
  background: #315b35;
  color: #fffbe8;
  font-weight: 800;
  box-shadow: 0 14px 35px rgba(30, 48, 30, .28);
  animation: toastIn .22s ease-out;
}

@keyframes readyPulse {
  from { filter: brightness(1); }
  to { filter: brightness(1.18) saturate(1.15); }
}

@keyframes bob {
  0%, 100% { transform: translateY(0) rotate(-2deg); }
  50% { transform: translateY(-6px) rotate(2deg); }
}

@keyframes cloudDrift {
  from { transform: translateX(-2%); }
  to { transform: translateX(3%); }
}

@keyframes treeSway {
  0%, 100% { transform: rotate(-1.5deg); }
  50% { transform: rotate(2deg); }
}

@keyframes smokePuff {
  0% { transform: translate(0, 18px) scale(.6); opacity: 0; }
  20% { opacity: .8; }
  100% { transform: translate(12px, -44px) scale(1.8); opacity: 0; }
}

@keyframes unlockBob {
  0%, 100% { transform: translateX(-50%) translateY(0) rotate(-3deg); }
  50% { transform: translateX(-50%) translateY(-6px) rotate(2deg); }
}

@keyframes badgeBob {
  0%, 100% { transform: translateX(-50%) translateY(0); }
  50% { transform: translateX(-50%) translateY(-5px); }
}

@keyframes cropShimmer {
  0%, 100% { filter: brightness(1); transform: translateY(0); }
  50% { filter: brightness(1.22); transform: translateY(-4px); }
}

@keyframes pondGlint {
  0%, 100% { filter: brightness(1); }
  50% { filter: brightness(1.16); }
}

@keyframes toastIn {
  from { transform: translateY(8px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}

@media (max-width: 1100px) {
  .layout {
    grid-template-columns: 180px 1fr;
  }

  .sidePanel {
    grid-column: 1 / -1;
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }

  .inspectorGrid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (max-width: 760px) {
  .app {
    padding: 12px;
  }

  .topbar {
    align-items: flex-start;
  }

  .topbar,
  .farmHeader {
    flex-direction: column;
  }

  .stats {
    width: 100%;
    justify-content: stretch;
  }

  .stat {
    flex: 0 0 auto;
  }

  .levelBox {
    flex: 1;
    min-width: min(210px, 100%);
  }

  .layout,
  .sidePanel {
    grid-template-columns: 1fr;
  }

  .toolbar {
    position: static;
  }

  .toolGrid {
    grid-template-columns: repeat(4, 1fr);
  }

  .toolButton {
    justify-content: center;
    display: grid;
    gap: 3px;
    padding: 9px 4px;
    font-size: .78rem;
  }

  .toolButton span {
    font-size: 1.15rem;
  }

  .seedPicker {
    grid-template-columns: repeat(2, 1fr);
  }

  .farmGrid {
    gap: 7px;
    padding: 10px;
  }

  .farmMap {
    min-height: 410px;
  }

  .cropField {
    left: 8%;
    top: 48%;
    width: 38%;
  }

  .bakeryHouse {
    right: 7%;
    width: 28%;
  }

  .marketStand {
    right: 12%;
    bottom: 17%;
    width: 27%;
  }

  .feedMill {
    left: 44%;
    top: 45%;
  }

  .coopSite {
    left: 42%;
    bottom: 11%;
  }

  .mapBadge,
  .lockSign,
  .signpost {
    font-size: .64rem;
  }

  .tile {
    border-radius: 12px;
    border-width: 2px;
  }

  .waterDrop {
    right: 4px;
    top: 3px;
    font-size: .86rem;
  }

  .growthBar {
    left: 6px;
    right: 6px;
    bottom: 5px;
    height: 6px;
  }

  .inventoryGrid {
    grid-template-columns: repeat(3, 1fr);
  }

  .toastStack {
    left: 12px;
    right: 12px;
    bottom: 12px;
  }

  .toast {
    max-width: none;
  }
}

@media (max-width: 430px) {
  h1 {
    font-size: 2.35rem;
  }

  .topbar,
  .farmWrap,
  .panel {
    border-radius: 16px;
  }

  .stats {
    display: grid;
    grid-template-columns: 1fr;
  }

  .farmGrid {
    grid-template-columns: repeat(6, minmax(0, 1fr));
    gap: 5px;
    padding: 8px;
  }

  .cropArt {
    font-size: 1.2rem;
  }

  .growing .cropArt {
    font-size: 1.38rem;
  }

  .toolGrid {
    grid-template-columns: repeat(2, 1fr);
  }

  .seedPicker,
  .inventoryGrid,
  .inspectorGrid {
    grid-template-columns: 1fr;
  }

  .farmMap {
    min-height: 390px;
  }

  .mapTree {
    width: 42px;
  }

  .tree-two,
  .tree-five {
    display: none;
  }

  .cropField {
    width: 43%;
    height: 24%;
  }

  .bakeryHouse {
    min-width: 98px;
  }

  .marketStand,
  .foundation {
    min-width: 88px;
  }

  .signpost {
    left: 36%;
  }

  .shopRow,
  .goalRow,
  .orderTop {
    grid-template-columns: 1fr;
    display: grid;
  }

  .shopRow button,
  .goalRow button {
    width: 100%;
  }
}
`;
