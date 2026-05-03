import React, { useEffect, useMemo, useState } from "react";
import {
  ANIMALS,
  BAKERY_RECIPES,
  CROPS,
  FEED_RECIPES,
  GRID_SIZE,
  PRODUCTS,
  addInventory,
  canAffordIngredients,
  emptyAnimals,
  emptyFarm,
  getProductionRemaining,
  idleBakery,
  idleFeedMill,
  isProductionReady,
  spendIngredients,
} from "./gameLoop.js";

const SAVE_KEY = "sproutstead-save-v1";

const ACTIONS = [
  { id: "plant", label: "Plant", icon: "🌱" },
  { id: "water", label: "Water", icon: "💧" },
  { id: "harvest", label: "Harvest", icon: "🧺" },
  { id: "clear", label: "Clear", icon: "🧹" },
];

function xpToReachLevel(level) {
  return Math.round(90 * Math.pow(level - 1, 1.22));
}

function levelFromXp(xp) {
  let level = 1;
  while (xp >= xpToReachLevel(level + 1)) level += 1;
  return level;
}

function unlockedCropIds(level) {
  return Object.keys(CROPS).filter((id) => CROPS[id].unlockLevel <= level);
}

function makeOrder(level) {
  const available = unlockedCropIds(level);
  const itemCount = Math.min(available.length, Math.random() > 0.55 ? 2 : 1);
  const shuffled = [...available].sort(() => Math.random() - 0.5);
  const items = shuffled.slice(0, itemCount).map((cropId) => {
    const base = cropId === "wheat" ? 2 : 1;
    const qty = base + Math.floor(Math.random() * Math.min(3, level + 1));
    return { cropId, qty };
  });

  const value = items.reduce(
    (sum, item) => sum + CROPS[item.cropId].sellValue * item.qty,
    0
  );

  return {
    id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: ["Market Cart", "Cafe Basket", "Neighbor Note", "Picnic Crate"][
      Math.floor(Math.random() * 4)
    ],
    items,
    coins: Math.round(value * 1.35 + 10),
    xp: Math.round(value * 0.45 + 8),
  };
}

function initialOrders(level = 1) {
  return Array.from({ length: 3 }, () => makeOrder(level));
}

function initialState() {
  return {
    coins: 100,
    xp: 0,
    level: 1,
    farm: emptyFarm(),
    inventory: {},
    seeds: { wheat: 5 },
    orders: initialOrders(1),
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

    const xp = Number(saved.xp || 0);
    return {
      ...initialState(),
      ...saved,
      xp,
      level: levelFromXp(xp),
      farm:
        Array.isArray(saved.farm) && saved.farm.length === GRID_SIZE
          ? saved.farm
          : emptyFarm(),
      inventory: saved.inventory || {},
      seeds: saved.seeds || { wheat: 5 },
      orders:
        Array.isArray(saved.orders) && saved.orders.length === 3
          ? saved.orders
          : initialOrders(levelFromXp(xp)),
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

function formatIngredients(inputs) {
  return Object.entries(inputs)
    .map(([itemId, qty]) => {
      const item = CROPS[itemId] || PRODUCTS[itemId];
      return `${qty} ${item?.name || itemId}`;
    })
    .join(" + ");
}

export default function App() {
  const [game, setGame] = useState(loadGame);
  const [mode, setMode] = useState("plant");
  const [selectedCrop, setSelectedCrop] = useState("wheat");
  const [now, setNow] = useState(Date.now());
  const [toasts, setToasts] = useState([]);

  const level = levelFromXp(game.xp);
  const levelStart = xpToReachLevel(level);
  const levelNext = xpToReachLevel(level + 1);
  const xpIntoLevel = game.xp - levelStart;
  const xpNeeded = levelNext - levelStart;
  const xpPercent = Math.min(100, (xpIntoLevel / xpNeeded) * 100);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (game.level !== level) {
      setGame((prev) => ({ ...prev, level }));
      notify(`Level ${level} reached! New seeds may be available.`);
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

  function notify(message) {
    setToasts((prev) => [
      ...prev.slice(-3),
      { id: `${Date.now()}-${Math.random()}`, message, time: Date.now() },
    ]);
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

  function handleTileClick(index) {
    const tile = game.farm[index];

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
        const reducedGrowth = elapsed + Math.max(3500, Math.round(remaining * 0.55));
        farm[index] = { ...current, growthMs: reducedGrowth, watered: true };
        return { ...prev, farm };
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
        return {
          ...prev,
          farm,
          xp: prev.xp + crop.xp,
          level: levelFromXp(prev.xp + crop.xp),
          inventory: { ...prev.inventory, [tile.crop]: (prev.inventory[tile.crop] || 0) + 1 },
        };
      });
      notify(`Harvested 1 ${crop.name}. +${crop.xp} XP`);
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
    const cost = crop.seedCost * amount;
    if (crop.unlockLevel > level) return notify(`${crop.name} unlocks at level ${crop.unlockLevel}.`);
    if (game.coins < cost) return notify("Not enough coins.");

    setGame((prev) => ({
      ...prev,
      coins: prev.coins - cost,
      seeds: { ...prev.seeds, [cropId]: (prev.seeds[cropId] || 0) + amount },
    }));
    notify(`Bought ${amount} ${crop.name} seed${amount > 1 ? "s" : ""}.`);
  }

  function sellItem(itemId, amount = 1) {
    const count = game.inventory[itemId] || 0;
    if (count < amount) return notify("Not enough inventory.");
    const item = CROPS[itemId] || PRODUCTS[itemId];
    setGame((prev) => ({
      ...prev,
      coins: prev.coins + item.sellValue * amount,
      inventory: { ...prev.inventory, [itemId]: prev.inventory[itemId] - amount },
    }));
    notify(`Sold ${amount} ${item.name}. +${item.sellValue * amount} coins`);
  }

  function canCompleteOrder(order) {
    return order.items.every((item) => (game.inventory[item.cropId] || 0) >= item.qty);
  }

  function completeOrder(orderId) {
    const order = game.orders.find((o) => o.id === orderId);
    if (!order) return;
    if (!canCompleteOrder(order)) return notify("You need more crops for this order.");

    setGame((prev) => {
      const inventory = { ...prev.inventory };
      order.items.forEach((item) => {
        inventory[item.cropId] = (inventory[item.cropId] || 0) - item.qty;
      });
      const nextXp = prev.xp + order.xp;
      return {
        ...prev,
        inventory,
        coins: prev.coins + order.coins,
        xp: nextXp,
        level: levelFromXp(nextXp),
        orders: prev.orders.map((o) => (o.id === orderId ? makeOrder(levelFromXp(nextXp)) : o)),
      };
    });
    notify(`Order complete! +${order.coins} coins, +${order.xp} XP`);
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

  function collectFeed() {
    if (!feedReady || !activeFeedRecipe) return notify("Feed is not ready yet.");
    const product = PRODUCTS[activeFeedRecipe.output];
    setGame((prev) => ({
      ...prev,
      inventory: addInventory(prev.inventory, activeFeedRecipe.output, activeFeedRecipe.outputQty),
      xp: prev.xp + activeFeedRecipe.xp,
      level: levelFromXp(prev.xp + activeFeedRecipe.xp),
      feedMill: idleFeedMill(),
    }));
    notify(`Collected ${activeFeedRecipe.outputQty} ${product.name}. +${activeFeedRecipe.xp} XP`);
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

    setGame((prev) => ({
      ...prev,
      inventory: addInventory(prev.inventory, animal.product, count),
      xp: prev.xp + animal.xp * count,
      level: levelFromXp(prev.xp + animal.xp * count),
      animals: {
        ...prev.animals,
        [animalId]: { ...prev.animals[animalId], fedAt: null },
      },
    }));
    notify(`Collected ${count} ${product.name}. +${animal.xp * count} XP`);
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
    setGame((prev) => ({
      ...prev,
      inventory: addInventory(
        prev.inventory,
        activeBakeryRecipe.output,
        activeBakeryRecipe.outputQty
      ),
      xp: prev.xp + activeBakeryRecipe.xp,
      level: levelFromXp(prev.xp + activeBakeryRecipe.xp),
      bakery: idleBakery(),
    }));
    notify(`Collected ${product.name}. +${activeBakeryRecipe.xp} XP`);
  }

  function resetFarm() {
    if (!window.confirm("Reset Sproutstead and clear all saved progress?")) return;
    localStorage.removeItem(SAVE_KEY);
    setGame(initialState());
    setSelectedCrop("wheat");
    setMode("plant");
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

        <section className="farmWrap">
          <div className="farmHeader">
            <div>
              <h2>Home Field</h2>
              <p>Selected: {ACTIONS.find((a) => a.id === mode)?.label}</p>
            </div>
            <button className="danger ghost" onClick={resetFarm}>
              Reset Farm
            </button>
          </div>

          <div className="farmGrid" aria-label="Farm grid">
            {game.farm.map((tile, index) => {
              const status = getTileStatus(tile);
              const crop = tile.crop ? CROPS[tile.crop] : null;

              return (
                <button
                  key={index}
                  className={`tile ${status.stage} ${tile.watered ? "watered" : ""}`}
                  onClick={() => handleTileClick(index)}
                  title={
                    crop
                      ? `${crop.name}: ${
                          status.stage === "ready"
                            ? "Ready"
                            : `${Math.round(status.progress * 100)}% grown`
                        }`
                      : "Empty soil"
                  }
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
                </button>
              );
            })}
          </div>
        </section>

        <aside className="sidePanel">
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

          <section className="panel">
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
                        Seed {crop.seedCost} coins · Sells {crop.sellValue}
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

          <section className="panel production">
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

          <section className="panel animals">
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

          <section className="panel bakery">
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

          <section className="panel orders">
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
                  <div className="orderItems">
                    {order.items.map((item) => (
                      <span key={item.cropId}>
                        {CROPS[item.cropId].icon} {item.qty} {CROPS[item.cropId].name}
                      </span>
                    ))}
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
    radial-gradient(circle at top left, rgba(255,255,255,.8), transparent 28rem),
    linear-gradient(135deg, #d7f2bf 0%, #a8df9a 48%, #8bcf9f 100%);
  color: #2e3426;
  font-family: Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
}

button {
  border: 0;
  font: inherit;
  cursor: pointer;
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
  border-radius: 22px;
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
  border-radius: 16px;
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
  border-radius: 22px;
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
  border-radius: 14px;
  padding: 10px 12px;
  background: #f6e2a0;
  color: #3f3b25;
  font-weight: 800;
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
  outline: 3px solid rgba(255, 255, 255, .7);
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

.farmGrid {
  display: grid;
  grid-template-columns: repeat(6, minmax(48px, 1fr));
  gap: clamp(7px, 1.2vw, 12px);
  padding: clamp(10px, 1.6vw, 18px);
  border-radius: 22px;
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
  border-radius: 18px;
  background:
    radial-gradient(circle at 30% 22%, rgba(255,255,255,.18), transparent 28%),
    linear-gradient(145deg, #9b6139, #704025);
  border: 3px solid rgba(73, 47, 25, .2);
  box-shadow: inset 0 6px rgba(255,255,255,.08), inset 0 -8px rgba(59, 35, 17, .18), 0 5px 0 rgba(65, 82, 43, .18);
  transition: transform .15s ease, filter .15s ease;
}

.tile:hover {
  transform: translateY(-3px) scale(1.02);
  filter: brightness(1.06);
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
}

.tile.watered {
  box-shadow: inset 0 6px rgba(190,230,255,.22), inset 0 -8px rgba(59,35,17,.18), 0 5px 0 rgba(65,82,43,.18);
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
  border-radius: 15px;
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
  border-radius: 15px;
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
  border-radius: 17px;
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

  .levelBox {
    flex: 1;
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
    padding: 9px 5px;
    font-size: .78rem;
  }

  .seedPicker {
    grid-template-columns: repeat(2, 1fr);
  }

  .farmGrid {
    gap: 7px;
    padding: 10px;
  }

  .tile {
    border-radius: 13px;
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
  .farmGrid {
    grid-template-columns: repeat(6, minmax(38px, 1fr));
  }

  .cropArt {
    font-size: 1.35rem;
  }

  .growing .cropArt {
    font-size: 1.55rem;
  }

  .shopRow,
  .orderTop {
    grid-template-columns: 1fr;
    display: grid;
  }

  .shopRow button {
    width: 100%;
  }
}
`;
