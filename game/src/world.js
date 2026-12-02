// EMBERGARDEN — the game's rules and state, with no drawing and no browser in it.
// Six systems bite into each other: till/plant/water/harvest, gold and the seed shop,
// weather and seasons, energy and the watering can, crows and scarecrows, daily orders.
// step() advances one fixed step and returns what happened as bit flags, so the caller
// can react (sound, toasts) without the world knowing about screens or sound.
import {
  BED_COLS, BED_ROWS, BEDS, COMPOST_PRICE, CROPS, CROP_IDS, DAYS_PER_SEASON, DAYS_TOTAL,
  DAY_SECONDS, ENERGY_MAX, FAIR_GOAL, SCARECROW_PRICE, SEASONS, SHOP_STOCK, SPRINKLER_PRICE,
  TOOLS, WATER_MAX, WEATHER, WEATHER_IDS,
} from './config.js';

export const EVENT_PLANT = 1;
export const EVENT_WATER = 2;
export const EVENT_HARVEST = 4;
export const EVENT_COIN = 8;
export const EVENT_ERROR = 16;
export const EVENT_CROW = 32;
export const EVENT_SLEEP = 64;
export const EVENT_OVER = 128;

export function seasonOfDay(day) {
  return Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON));
}

export function dayInSeason(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

/** Days left before the Harvest Fair, counting today. */
export function daysLeft(day) {
  return DAYS_TOTAL - day + 1;
}

function pickWeather(random, season) {
  let total = 0;
  for (const id of WEATHER_IDS) total += WEATHER[id].weight;
  let roll = random() * total;
  for (const id of WEATHER_IDS) {
    roll -= WEATHER[id].weight;
    if (roll <= 0) {
      if (id === 'heatwave' && season === 0) return 'cloudy';
      return id;
    }
  }
  return 'sunny';
}

export function createWorld(random) {
  // The forecast is rolled once, up front, so the calendar can show the
  // next days honestly and the same seed always plays the same weather.
  const forecast = [];
  for (let day = 1; day <= DAYS_TOTAL; day += 1) forecast.push(pickWeather(random, seasonOfDay(day)));

  const tiles = [];
  for (let bed = 0; bed < BEDS; bed += 1) {
    for (let row = 0; row < BED_ROWS; row += 1) {
      for (let col = 0; col < BED_COLS; col += 1) {
        tiles.push({ bed, row, col, tilled: bed < 2, crop: null, growth: 0, watered: false, fert: false, withered: false });
      }
    }
  }

  const state = {
    day: 1,
    weather: 'sunny',
    forecast,
    gold: 40,
    earned: 0,
    energy: ENERGY_MAX,
    water: WATER_MAX,
    tiles,
    seeds: { pea: 12, radish: 8 },
    harvest: {},
    orders: [],
    sprinklers: new Set(),
    scarecrows: new Set(),
    compost: 0,
    crows: [],
    marketMult: 1,
    dayTime: 0,
    tool: 'seeds',
    selectedSeed: 'pea',
    gardener: { x: 0, y: 0, tx: 0, ty: 0, facing: 1, watering: 0 },
    floaters: [],
    particles: [],
    toasts: [],
    report: null,
    over: false,
    tier: null,
    score: 0,
    stats: { harvested: 0, wilted: 0, heat: 0, ordersDone: 0, crowsShooed: 0, crowsAte: 0, sunflowers: 0, spent: 0 },
    today: { earned: 0, spent: 0, grew: 0, wilted: 0, heat: 0, orders: 0, ate: 0 },
  };

  function tileAt(bed, row, col) {
    return tiles[bed * BED_COLS * BED_ROWS + row * BED_COLS + col];
  }

  function toast(text) {
    state.toasts.push({ text, ttl: 3 });
    if (state.toasts.length > 3) state.toasts.shift();
  }

  function floater(x, y, text, color) {
    state.floaters.push({ x, y, text, color: color || '#b8860b', ttl: 1.2 });
  }

  function burst(x, y, kind, n) {
    for (let i = 0; i < n; i += 1) {
      state.particles.push({
        x, y,
        vx: (random() - 0.5) * 90,
        vy: kind === 'drop' ? 60 + random() * 60 : -30 - random() * 60,
        ttl: 0.5 + random() * 0.4,
        kind,
      });
    }
  }

  function seasonCrops() {
    return SHOP_STOCK[seasonOfDay(state.day)];
  }

  function makeOrder() {
    const stock = seasonCrops();
    const id = stock[Math.floor(random() * stock.length)];
    const crop = CROPS[id];
    const qty = 2 + Math.floor(random() * 3);
    return {
      crop: id,
      qty,
      reward: Math.round(crop.price * qty * 1.5 + 10),
      due: Math.min(DAYS_TOTAL, state.day + 2),
      delivered: false,
    };
  }

  function spawnCrows() {
    if (state.day < 4) return;
    const mature = tiles.filter((t) => t.crop && t.growth >= CROPS[t.crop].days && !t.withered && !state.scarecrows.has(t.bed));
    const n = Math.floor(random() * 3); // 0, 1 or 2 crows
    for (let i = 0; i < n && mature.length > 0; i += 1) {
      const pick = mature.splice(Math.floor(random() * mature.length), 1)[0];
      state.crows.push({ bed: pick.bed, row: pick.row, col: pick.col, ttl: 12 });
    }
    if (state.crows.length > 0) toast('Crows! Click them to shoo them away!');
  }

  /** Morning setup for the current day: weather, market, orders, sprinklers, crows. */
  function startDay() {
    state.weather = forecast[state.day - 1];
    state.marketMult = 0.8 + random() * 0.4;
    state.energy = ENERGY_MAX;
    state.dayTime = 0;
    state.today = { earned: 0, spent: 0, grew: 0, wilted: 0, heat: 0, orders: 0, ate: 0 };
    state.orders = state.orders.filter((o) => !o.delivered && o.due >= state.day);
    while (state.orders.length < 2) state.orders.push(makeOrder());
    if (state.weather === 'rain') {
      for (const t of tiles) if (t.tilled) t.watered = true;
      state.water = WATER_MAX;
      toast('Rain today — every bed is watered free, and your can is full!');
    }
    for (const bed of state.sprinklers) {
      for (const t of tiles) if (t.bed === bed && t.tilled) t.watered = true;
    }
    spawnCrows();
  }

  function spendEnergy(cost) {
    if (state.energy < cost) {
      toast('Too tired — sleep (N) to end the day and rest.');
      return false;
    }
    state.energy -= cost;
    return true;
  }

  function spendGold(amount) {
    if (state.gold < amount) {
      toast(`Not enough gold — you need ${amount}g.`);
      return false;
    }
    state.gold -= amount;
    state.stats.spent += amount;
    state.today.spent += amount;
    return true;
  }

  function useToolOn(tile, gx, gy) {
    const tool = state.tool;
    // Every branch checks first and spends energy last: a refused action
    // (wrong tile, wrong season, empty can) costs nothing.
    if (tool === 'hoe') {
      if (tile.withered) {
        if (!spendEnergy(TOOLS.hoe.energy)) return EVENT_ERROR;
        tile.withered = false; tile.crop = null; tile.growth = 0;
        burst(gx, gy, 'puff', 6);
        toast('Cleared the withered plant.');
        return 0;
      }
      if (tile.tilled) { toast('Already tilled.'); return EVENT_ERROR; }
      if (tile.crop) { toast('Something grows here already.'); return EVENT_ERROR; }
      if (!spendEnergy(TOOLS.hoe.energy)) return EVENT_ERROR;
      tile.tilled = true;
      burst(gx, gy, 'puff', 4);
      return 0;
    }
    if (tool === 'seeds') {
      const id = state.selectedSeed;
      const crop = CROPS[id];
      if (!tile.tilled) { toast('Till the soil first (Hoe, key 1).'); return EVENT_ERROR; }
      if (tile.crop) { toast('Something grows here already.'); return EVENT_ERROR; }
      if (tile.withered) { toast('Clear the withered plant with the hoe first.'); return EVENT_ERROR; }
      if ((state.seeds[id] || 0) <= 0) { toast(`Out of ${crop.name} seeds — buy more at the shop.`); return EVENT_ERROR; }
      if (crop.season !== 3 && crop.season !== seasonOfDay(state.day)) {
        toast(`${crop.name} only grows in ${SEASONS[crop.season].name}.`);
        return EVENT_ERROR;
      }
      // A crop planted today is first ripe on the morning of day + days.
      // Season-locked crops wither when the season turns, so one that
      // cannot ripen before the season ends is a wasted seed — say so now.
      if (crop.season !== 3 && state.day + crop.days > (seasonOfDay(state.day) + 1) * DAYS_PER_SEASON) {
        const lastDay = (seasonOfDay(state.day) + 1) * DAYS_PER_SEASON;
        toast(`${crop.name} needs ${crop.days} days — it would not be ripe before ${SEASONS[seasonOfDay(state.day)].name} ends on Day ${lastDay}.`);
        return EVENT_ERROR;
      }
      // A crop planted today is first harvestable on the morning of
      // day + days; the fair opens the morning after day 21, so later than
      // that it can never be picked.
      if (state.day + crop.days > DAYS_TOTAL) {
        toast(`${crop.name} needs ${crop.days} days — it would not be ripe before the fair!`);
        return EVENT_ERROR;
      }
      if (!spendEnergy(TOOLS.seeds.energy)) return EVENT_ERROR;
      state.seeds[id] -= 1;
      tile.crop = id; tile.growth = 0; tile.watered = false; tile.fert = false;
      burst(gx, gy - 6, 'sprout', 5);
      return EVENT_PLANT;
    }
    if (tool === 'can') {
      if (!tile.tilled || !tile.crop || tile.withered) { toast('Nothing to water here.'); return EVENT_ERROR; }
      if (tile.watered) { toast('Already watered today.'); return EVENT_ERROR; }
      if (state.water <= 0) { toast('Can is empty — click the well to refill.'); return EVENT_ERROR; }
      if (!spendEnergy(TOOLS.can.energy)) return EVENT_ERROR;
      state.water -= 1;
      tile.watered = true;
      state.gardener.watering = 0.5;
      burst(gx, gy - 10, 'drop', 10);
      return EVENT_WATER;
    }
    if (tool === 'harvest') {
      if (!tile.crop || tile.withered) { toast('Nothing ripe here.'); return EVENT_ERROR; }
      const crop = CROPS[tile.crop];
      if (tile.growth < crop.days) {
        toast(`${crop.name} is not ripe yet — ${Math.ceil(crop.days - tile.growth)} day(s) to go.`);
        return EVENT_ERROR;
      }
      if (!spendEnergy(TOOLS.harvest.energy)) return EVENT_ERROR;
      const id = tile.crop;
      state.harvest[id] = (state.harvest[id] || 0) + 1;
      state.stats.harvested += 1;
      if (crop.beauty) state.stats.sunflowers += 1;
      floater(gx, gy - 14, `+1 ${crop.name}`, '#2e7d32');
      burst(gx, gy - 8, 'spark', 8);
      if (crop.regrow > 0) {
        tile.growth = crop.days - crop.regrow;
        tile.watered = false;
      } else {
        tile.crop = null; tile.growth = 0; tile.watered = false; tile.fert = false;
      }
      return EVENT_HARVEST;
    }
    if (tool === 'compost') {
      if (state.compost <= 0) { toast('No compost — buy some at the shop (4g).'); return EVENT_ERROR; }
      if (!tile.crop || tile.withered) { toast('Compost feeds a growing plant.'); return EVENT_ERROR; }
      const crop = CROPS[tile.crop];
      if (tile.growth >= crop.days) { toast('Already ripe — harvest it instead.'); return EVENT_ERROR; }
      if (!spendEnergy(TOOLS.compost.energy)) return EVENT_ERROR;
      state.compost -= 1;
      tile.growth = Math.min(crop.days, tile.growth + 1);
      tile.fert = true;
      burst(gx, gy - 6, 'sprout', 6);
      floater(gx, gy - 14, 'Grew faster!', '#7b5e2e');
      return EVENT_PLANT;
    }
    return 0;
  }

  function buySeed(id, qty) {
    const crop = CROPS[id];
    const cost = crop.seed * qty;
    if (!spendGold(cost)) return EVENT_ERROR;
    state.seeds[id] = (state.seeds[id] || 0) + qty;
    toast(`Bought ${qty}× ${crop.name} seed${qty > 1 ? 's' : ''} for ${cost}g.`);
    return EVENT_COIN;
  }

  function buyCompost(qty) {
    const cost = COMPOST_PRICE * qty;
    if (!spendGold(cost)) return EVENT_ERROR;
    state.compost += qty;
    toast(`Bought ${qty} compost for ${cost}g.`);
    return EVENT_COIN;
  }

  function buySprinkler(bed) {
    if (state.sprinklers.has(bed)) { toast('This bed already has a sprinkler.'); return EVENT_ERROR; }
    if (!spendGold(SPRINKLER_PRICE)) return EVENT_ERROR;
    state.sprinklers.add(bed);
    toast(`Sprinkler installed on bed ${bed + 1} — it waters itself every morning!`);
    return EVENT_COIN;
  }

  function buyScarecrow(bed) {
    if (state.scarecrows.has(bed)) { toast('This bed already has a scarecrow.'); return EVENT_ERROR; }
    if (!spendGold(SCARECROW_PRICE)) return EVENT_ERROR;
    state.scarecrows.add(bed);
    toast(`Scarecrow up on bed ${bed + 1} — crows keep away.`);
    return EVENT_COIN;
  }

  function sellAll() {
    let gain = 0;
    let count = 0;
    for (const id of Object.keys(state.harvest)) {
      const n = state.harvest[id];
      if (n <= 0) continue;
      gain += Math.round(CROPS[id].price * state.marketMult * n);
      count += n;
      state.harvest[id] = 0;
    }
    if (count === 0) { toast('Nothing harvested to sell yet.'); return EVENT_ERROR; }
    state.gold += gain;
    state.earned += gain;
    state.today.earned += gain;
    toast(`Sold ${count} crops for ${gain}g (market ×${state.marketMult.toFixed(2)}).`);
    return EVENT_COIN;
  }

  function deliverOrder(index) {
    const order = state.orders[index];
    if (!order || order.delivered) return EVENT_ERROR;
    if ((state.harvest[order.crop] || 0) < order.qty) {
      toast(`Need ${order.qty} ${CROPS[order.crop].name} — you have ${state.harvest[order.crop] || 0}.`);
      return EVENT_ERROR;
    }
    state.harvest[order.crop] -= order.qty;
    state.gold += order.reward;
    state.earned += order.reward;
    state.today.earned += order.reward;
    state.today.orders += 1;
    state.stats.ordersDone += 1;
    order.delivered = true;
    toast(`Order delivered! +${order.reward}g.`);
    return EVENT_COIN;
  }

  function refill() {
    if (state.water >= WATER_MAX) { toast('The can is already full.'); return EVENT_ERROR; }
    state.water = WATER_MAX;
    toast('Can refilled at the well.');
    return EVENT_WATER;
  }

  function shooCrow(index) {
    const crow = state.crows[index];
    if (!crow) return 0;
    state.crows.splice(index, 1);
    state.stats.crowsShooed += 1;
    return EVENT_CROW;
  }

  /** Night falls: crops grow, the season may turn, and the day's report is written. */
  function sleep() {
    const oldSeason = seasonOfDay(state.day);
    let grew = 0;
    let wilted = 0;
    let heat = 0;
    for (const t of tiles) {
      if (!t.crop || t.withered) continue;
      const crop = CROPS[t.crop];
      if (state.weather === 'heatwave' && !t.watered) {
        t.growth = Math.max(0, t.growth - 1);
        heat += 1;
      } else if (t.watered || state.weather === 'rain') {
        if (t.growth < crop.days) { t.growth += 1; grew += 1; }
      }
      t.watered = false;
    }
    state.day += 1;
    if (state.day <= DAYS_TOTAL) {
      const newSeason = seasonOfDay(state.day);
      if (newSeason !== oldSeason) {
        for (const t of tiles) {
          if (!t.crop || t.withered) continue;
          const crop = CROPS[t.crop];
          if (crop.season !== 3 && crop.season !== newSeason) {
            t.withered = true;
            wilted += 1;
          }
        }
        if (wilted > 0) toast(`${wilted} plant(s) withered as ${SEASONS[newSeason].name} arrived — clear them with the hoe.`);
      }
    }
    state.stats.wilted += wilted;
    state.stats.heat += heat;
    state.today.wilted = wilted;
    state.today.grew = grew;
    state.today.heat = heat;
    state.report = {
      day: state.day - 1,
      earned: state.today.earned,
      spent: state.today.spent,
      grew,
      wilted,
      heat,
      orders: state.today.orders,
      ate: state.today.ate,
      gold: state.gold,
      totalEarned: state.earned,
    };
    if (state.day > DAYS_TOTAL) {
      state.over = true;
      const score = state.earned + state.stats.harvested * 5 + state.stats.ordersDone * 20 + state.stats.sunflowers * 2;
      state.score = score;
      state.tier = state.earned >= FAIR_GOAL ? 'Fair Champion'
        : state.earned >= 700 ? 'Master Gardener'
        : state.earned >= 400 ? 'Green Thumb'
        : 'Sprout';
      return EVENT_SLEEP | EVENT_OVER;
    }
    startDay();
    return EVENT_SLEEP;
  }

  /** One fixed step: the day clock, the gardener's walk, crows, particles. */
  function step(dt) {
    let events = 0;
    state.dayTime += dt;
    const g = state.gardener;
    const dx = g.tx - g.x;
    const dy = g.ty - g.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 1) {
      const speed = 260 * dt;
      const move = Math.min(dist, speed);
      g.x += (dx / dist) * move;
      g.y += (dy / dist) * move;
      if (Math.abs(dx) > 2) g.facing = dx > 0 ? 1 : -1;
    }
    if (g.watering > 0) g.watering = Math.max(0, g.watering - dt);
    for (let i = state.crows.length - 1; i >= 0; i -= 1) {
      const crow = state.crows[i];
      crow.ttl -= dt;
      if (crow.ttl <= 0) {
        const t = tileAt(crow.bed, crow.row, crow.col);
        if (t.crop && !t.withered) {
          t.crop = null; t.growth = 0; t.watered = false;
          state.stats.crowsAte += 1;
          state.today.ate += 1;
          toast('A crow ate a ripe crop! Shoo them faster next time.');
        }
        state.crows.splice(i, 1);
      }
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.ttl -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.ttl <= 0) state.particles.splice(i, 1);
    }
    for (let i = state.floaters.length - 1; i >= 0; i -= 1) {
      const f = state.floaters[i];
      f.ttl -= dt;
      f.y -= 24 * dt;
      if (f.ttl <= 0) state.floaters.splice(i, 1);
    }
    for (let i = state.toasts.length - 1; i >= 0; i -= 1) {
      state.toasts[i].ttl -= dt;
      if (state.toasts[i].ttl <= 0) state.toasts.splice(i, 1);
    }
    if (!state.over && state.dayTime >= DAY_SECONDS) {
      events |= sleep();
    }
    return events;
  }

  function reset() {
    // A fresh game: rebuild the same way createWorld did, minus the forecast.
    state.day = 1;
    state.gold = 40;
    state.earned = 0;
    state.energy = ENERGY_MAX;
    state.water = WATER_MAX;
    state.seeds = { pea: 12, radish: 8 };
    state.harvest = {};
    state.orders = [];
    state.sprinklers = new Set();
    state.scarecrows = new Set();
    state.compost = 0;
    state.crows = [];
    state.dayTime = 0;
    state.tool = 'seeds';
    state.selectedSeed = 'pea';
    state.report = null;
    state.over = false;
    state.tier = null;
    state.score = 0;
    state.stats = { harvested: 0, wilted: 0, heat: 0, ordersDone: 0, crowsShooed: 0, crowsAte: 0, sunflowers: 0, spent: 0 };
    for (const t of tiles) {
      t.tilled = t.bed < 2;
      t.crop = null; t.growth = 0; t.watered = false; t.fert = false; t.withered = false;
    }
    state.floaters.length = 0;
    state.particles.length = 0;
    state.toasts.length = 0;
    state.gardener.x = 0; state.gardener.y = 0; state.gardener.tx = 0; state.gardener.ty = 0;
    startDay();
  }

  startDay();
  return {
    state, reset, step, tileAt, useToolOn, buySeed, buyCompost, buySprinkler, buyScarecrow,
    sellAll, deliverOrder, refill, shooCrow, sleep, toast, floater, burst, seasonCrops, forecast,
  };
}
