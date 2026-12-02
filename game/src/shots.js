// EMBERGARDEN — the screenshot scenes behind ?shot=start|play|rain|end.
// Each one builds a genuine world state through the real rules (tiles are
// planted, watered and harvested by the same fields the live game uses),
// then the renderer paints it. The main loop freezes the game after staging
// and paints twice at a fixed time, so the same seed always gives the same
// frame — the screenshots are real renders of the game's own code.
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, tileRect } from './render.js';

function plant(world, bed, row, col, cropId, growth, watered) {
  const t = world.tileAt(bed, row, col);
  t.tilled = true;
  t.crop = cropId;
  t.growth = growth;
  t.watered = !!watered;
  t.fert = false;
  t.withered = false;
}

function till(world, bed, row, col) {
  const t = world.tileAt(bed, row, col);
  t.tilled = true;
}

function gardenerAt(world, bed, row, col, tool) {
  const r = tileRect(bed, row, col);
  const g = world.state.gardener;
  g.x = r.x + r.w / 2;
  g.y = r.y + r.h - 4;
  g.tx = g.x;
  g.ty = g.y;
  g.facing = 1;
  if (tool) world.state.tool = tool;
}

/** Set `world` to the named scene and return the screen to draw over it. */
export function stageShot(name, world) {
  world.reset();
  const s = world.state;

  if (name === 'play') {
    // Summer, Day 12: beds at every stage, can in hand, full inventories, calendar up.
    s.day = 12;
    s.weather = 'sunny';
    s.forecast[11] = 'sunny';
    s.dayTime = 34;
    s.gold = 214;
    s.earned = 320;
    s.energy = 62;
    s.water = 7;
    s.selectedSeed = 'tomato';
    s.seeds = { tomato: 6, corn: 4, sunflower: 8, mint: 5 };
    s.harvest = { tomato: 6, corn: 2, mint: 3 };
    s.orders = [
      { crop: 'tomato', qty: 3, reward: 73, due: 14, delivered: false },
      { crop: 'corn', qty: 2, reward: 64, due: 13, delivered: false },
    ];
    s.sprinklers = new Set([0]);
    s.scarecrows = new Set([3]);
    // bed 0: tomatoes at sprout / growing / flowering / ripe
    plant(world, 0, 0, 0, 'tomato', 0, true);
    plant(world, 0, 0, 1, 'tomato', 1, true);
    plant(world, 0, 0, 2, 'tomato', 2, true);
    plant(world, 0, 0, 3, 'tomato', 4, true);
    plant(world, 0, 1, 0, 'tomato', 3, true);
    plant(world, 0, 1, 1, 'tomato', 4, false);
    plant(world, 0, 1, 2, 'tomato', 1, true);
    plant(world, 0, 2, 0, 'tomato', 2, false);
    // bed 1: corn growing, sunflower ripe
    plant(world, 1, 0, 0, 'corn', 2, true);
    plant(world, 1, 0, 1, 'corn', 4, true);
    plant(world, 1, 0, 2, 'corn', 5, true);
    plant(world, 1, 1, 0, 'sunflower', 3, true);
    plant(world, 1, 1, 1, 'sunflower', 1, true);
    plant(world, 1, 1, 2, 'sunflower', 3, false);
    plant(world, 1, 2, 1, 'corn', 3, true);
    // bed 2: mint regrowing + fresh sprouts
    plant(world, 2, 0, 0, 'mint', 1, true);
    plant(world, 2, 0, 1, 'mint', 2, true);
    plant(world, 2, 1, 0, 'mint', 0, true);
    plant(world, 2, 1, 1, 'mint', 1, false);
    // bed 3: ripe tomatoes under the scarecrow — and one crow anyway
    plant(world, 3, 0, 0, 'tomato', 4, true);
    plant(world, 3, 0, 1, 'tomato', 4, true);
    plant(world, 3, 1, 0, 'tomato', 4, false);
    plant(world, 3, 1, 2, 'tomato', 3, true);
    s.crows = [{ bed: 3, row: 0, col: 2, ttl: 8 }];
    // bed 4: half tilled, half wild grass
    till(world, 4, 0, 0);
    till(world, 4, 0, 1);
    till(world, 4, 1, 0);
    plant(world, 4, 0, 0, 'tomato', 1, true);
    // bed 5: corn almost ripe
    plant(world, 5, 0, 0, 'corn', 4, true);
    plant(world, 5, 0, 1, 'corn', 3, true);
    plant(world, 5, 1, 0, 'corn', 5, true);
    plant(world, 5, 1, 1, 'corn', 2, false);
    gardenerAt(world, 1, 1, 2, 'can');
    s.gardener.watering = 0.5;
    s.floaters.length = 0;
    s.floaters.push({ x: 620, y: 320, text: '+1 Tomato', color: '#2e7d32', ttl: 1.2 });
    s.toasts.length = 0;
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'rain') {
    // Autumn, Day 19: rain over ripe pumpkins and carrots, can full, soil dark.
    s.day = 19;
    s.weather = 'rain';
    s.forecast[18] = 'rain';
    s.dayTime = 52;
    s.gold = 486;
    s.earned = 812;
    s.energy = 40;
    s.water = 10;
    s.selectedSeed = 'carrot';
    s.seeds = { pumpkin: 3, carrot: 6, mint: 4 };
    s.harvest = { pumpkin: 2, carrot: 8 };
    s.orders = [
      { crop: 'pumpkin', qty: 2, reward: 85, due: 21, delivered: false },
      { crop: 'carrot', qty: 4, reward: 64, due: 20, delivered: true },
    ];
    s.sprinklers = new Set([0, 3]);
    s.scarecrows = new Set([0]);
    plant(world, 0, 0, 0, 'pumpkin', 4, true);
    plant(world, 0, 0, 1, 'pumpkin', 6, true);
    plant(world, 0, 0, 2, 'pumpkin', 2, true);
    plant(world, 0, 1, 0, 'pumpkin', 6, true);
    plant(world, 0, 1, 1, 'pumpkin', 5, true);
    plant(world, 0, 2, 0, 'pumpkin', 3, true);
    plant(world, 1, 0, 0, 'carrot', 3, true);
    plant(world, 1, 0, 1, 'carrot', 2, true);
    plant(world, 1, 0, 2, 'carrot', 3, true);
    plant(world, 1, 1, 0, 'carrot', 1, true);
    plant(world, 1, 1, 1, 'carrot', 3, true);
    plant(world, 2, 0, 0, 'mint', 2, true);
    plant(world, 2, 0, 1, 'mint', 1, true);
    plant(world, 3, 0, 0, 'pumpkin', 6, true);
    plant(world, 3, 0, 1, 'pumpkin', 4, true);
    plant(world, 3, 1, 0, 'carrot', 3, true);
    gardenerAt(world, 0, 1, 2, 'can');
    s.toasts.push({ text: 'Rain today — every bed is watered free, and your can is full!', ttl: 3 });
    return { screen: SCREEN_PLAY, best: 0 };
  }

  if (name === 'end') {
    // The Frost Fair: a won game, full totals, champion tier.
    s.day = 22;
    s.over = true;
    s.earned = 1140;
    s.gold = 380;
    s.tier = 'Fair Champion';
    s.score = 1140 + 61 * 5 + 9 * 20 + 14 * 2;
    s.stats = { harvested: 61, wilted: 3, heat: 2, ordersDone: 9, crowsShooed: 5, crowsAte: 1, sunflowers: 14, spent: 420 };
    s.orders = [
      { crop: 'pumpkin', qty: 2, reward: 85, due: 21, delivered: true },
      { crop: 'carrot', qty: 4, reward: 64, due: 20, delivered: true },
    ];
    s.seeds = { pumpkin: 0, carrot: 2, mint: 3 };
    s.harvest = { carrot: 4, mint: 2 };
    s.report = {
      day: 21, earned: 96, spent: 12, grew: 4, wilted: 0, heat: 0, orders: 1, ate: 0,
      gold: 380, totalEarned: 1140,
    };
    return { screen: SCREEN_OVER, best: s.score };
  }

  // start (default): Spring Day 1, title over a young garden.
  s.day = 1;
  s.dayTime = 8;
  s.tool = 'seeds';
  s.selectedSeed = 'pea';
  plant(world, 0, 0, 0, 'pea', 1, false);
  plant(world, 0, 0, 1, 'pea', 0, false);
  plant(world, 0, 0, 2, 'radish', 1, false);
  plant(world, 0, 1, 0, 'pea', 0, false);
  plant(world, 0, 1, 1, 'radish', 0, false);
  plant(world, 1, 0, 0, 'pea', 0, false);
  gardenerAt(world, 0, 1, 2, 'seeds');
  return { screen: SCREEN_TITLE, best: 0 };
}
