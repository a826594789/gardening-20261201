// EMBERGARDEN — boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the renderer paints
// what is there. Screens: title, play, report (the night's "what happened"), shop, game
// over (the Frost Fair), paused.
//
// ?seed=N fixes the weather, the market and the crows. ?shot=start|play|rain|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice at a fixed
// time and sets window.__shotReady for a screenshot.
import { BEST_KEY, FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_COIN, EVENT_CROW, EVENT_ERROR, EVENT_HARVEST, EVENT_OVER, EVENT_PLANT,
  EVENT_SLEEP, EVENT_WATER, createWorld, seasonOfDay,
} from './world.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_REPORT, SCREEN_SHOP, SCREEN_TITLE,
  createRenderer, tileRect,
} from './render.js';
import { stageShot } from './shots.js';
import { CROPS, SEASONS } from './config.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
canvas.width = FIELD.width;
canvas.height = FIELD.height;
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const input = createInput(canvas);
const audio = createAudio();
// Test hook (also handy for a player poking at the game): the live world and UI.
window.__game = { world, ui: null };

const ui = {
  screen: SCREEN_TITLE,
  best: 0,
  muted: false,
  hover: null,
  placing: null, // 'sprinkler' | 'scarecrow' | null — bought in the shop, waiting for a bed
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

ui.best = readBest();
window.__game.ui = ui;

function statusText() {
  const s = world.state;
  return `Day ${s.day}, ${SEASONS[seasonOfDay(s.day)].name}, Gold ${s.gold}, Earned ${s.earned}, Energy ${s.energy}, Water ${s.water}, Screen ${ui.screen}`;
}

let lastStatus = '';
function updateStatus() {
  const t = statusText();
  if (t !== lastStatus) {
    lastStatus = t;
    status.textContent = t;
  }
}

function playSound(events) {
  if (events & EVENT_PLANT) audio.plant();
  if (events & EVENT_WATER) audio.water();
  if (events & EVENT_HARVEST) audio.harvest();
  if (events & EVENT_COIN) audio.coin();
  if (events & EVENT_ERROR) audio.error();
  if (events & EVENT_CROW) audio.shoo();
}

function doSleep() {
  const events = world.sleep();
  playSound(events);
  if (events & EVENT_OVER) {
    audio.fair();
    ui.screen = SCREEN_OVER;
    if (world.state.score > ui.best) {
      ui.best = world.state.score;
      saveBest(ui.best);
    }
  } else {
    audio.sleep();
    ui.screen = SCREEN_REPORT;
  }
  ui.placing = null;
}

function cycleSeed() {
  const stock = world.seasonCrops();
  const i = stock.indexOf(world.state.selectedSeed);
  world.state.selectedSeed = stock[(i + 1) % stock.length];
  world.state.tool = 'seeds';
}

function handleAction(action, click) {
  const s = world.state;
  if (action === 'title-start') {
    audio.unlock();
    audio.click();
    ui.screen = SCREEN_PLAY;
    return;
  }
  if (action === 'over-restart') {
    audio.click();
    world.reset();
    ui.screen = SCREEN_TITLE;
    return;
  }
  if (action === 'report-next') {
    audio.click();
    ui.screen = SCREEN_PLAY;
    return;
  }
  if (action === 'shop-close') {
    audio.click();
    ui.screen = SCREEN_PLAY;
    return;
  }
  if (action.startsWith('shop-seed:')) {
    const [, id, qty] = action.split(':');
    playSound(world.buySeed(id, Number(qty)));
    return;
  }
  if (action === 'shop-compost5') {
    playSound(world.buyCompost(5));
    return;
  }
  if (action === 'shop-sprinkler') {
    if (s.gold < 60) { playSound(EVENT_ERROR); world.toast('Not enough gold for a sprinkler (60g).'); return; }
    ui.placing = 'sprinkler';
    ui.screen = SCREEN_PLAY;
    world.toast('Click a bed to place the sprinkler (60g). Esc to cancel.');
    return;
  }
  if (action === 'shop-scarecrow') {
    if (s.gold < 30) { playSound(EVENT_ERROR); world.toast('Not enough gold for a scarecrow (30g).'); return; }
    ui.placing = 'scarecrow';
    ui.screen = SCREEN_PLAY;
    world.toast('Click a bed to place the scarecrow (30g). Esc to cancel.');
    return;
  }
  if (action.startsWith('tile:')) {
    const [, bed, row, col] = action.split(':').map(Number);
    const r = tileRect(bed, row, col);
    const gx = r.x + r.w / 2;
    const gy = r.y + r.h / 2;
    s.gardener.tx = gx;
    s.gardener.ty = r.y + r.h - 4;
    if (ui.placing === 'sprinkler') {
      playSound(world.buySprinkler(bed));
      ui.placing = null;
      return;
    }
    if (ui.placing === 'scarecrow') {
      playSound(world.buyScarecrow(bed));
      ui.placing = null;
      return;
    }
    const tile = world.tileAt(bed, row, col);
    playSound(world.useToolOn(tile, gx, gy));
    return;
  }
  if (action.startsWith('crow:')) {
    const i = Number(action.split(':')[1]);
    const crow = s.crows[i];
    if (crow) {
      const r = tileRect(crow.bed, crow.row, crow.col);
      world.burst(r.x + r.w / 2, r.y + r.h / 2, 'puff', 8);
    }
    playSound(world.shooCrow(i));
    return;
  }
  if (action.startsWith('seed:')) {
    s.selectedSeed = action.split(':')[1];
    s.tool = 'seeds';
    audio.click();
    return;
  }
  if (action.startsWith('order:')) {
    playSound(world.deliverOrder(Number(action.split(':')[1])));
    return;
  }
  if (action === 'well') {
    playSound(world.refill());
    return;
  }
  if (action === 'sell') {
    playSound(world.sellAll());
    return;
  }
  if (action.startsWith('tool:')) {
    s.tool = action.split(':')[1];
    audio.click();
    return;
  }
  if (action === 'shop') {
    audio.click();
    ui.screen = SCREEN_SHOP;
    return;
  }
  if (action === 'sleep') {
    doSleep();
    return;
  }
  if (action === 'pause') {
    audio.click();
    ui.screen = SCREEN_PAUSED;
    return;
  }
  if (action === 'mute') {
    ui.muted = audio.toggleMute();
    return;
  }
}

function handleKeys(codes) {
  for (const code of codes) {
    if (ui.screen === SCREEN_TITLE) {
      if (code === 'Enter' || code === 'Space') handleAction('title-start');
      continue;
    }
    if (ui.screen === SCREEN_OVER) {
      if (code === 'KeyR' || code === 'Enter') handleAction('over-restart');
      continue;
    }
    if (ui.screen === SCREEN_REPORT) {
      if (code === 'Enter' || code === 'Space' || code === 'KeyN') handleAction('report-next');
      continue;
    }
    if (ui.screen === SCREEN_SHOP) {
      if (code === 'KeyB' || code === 'Escape') handleAction('shop-close');
      continue;
    }
    if (ui.screen === SCREEN_PAUSED) {
      if (code === 'KeyP' || code === 'Escape' || code === 'Enter') ui.screen = SCREEN_PLAY;
      continue;
    }
    // play screen
    if (code === 'Digit1') world.state.tool = 'hoe';
    else if (code === 'Digit2') world.state.tool = 'seeds';
    else if (code === 'Digit3') world.state.tool = 'can';
    else if (code === 'Digit4') world.state.tool = 'harvest';
    else if (code === 'Digit5') world.state.tool = 'compost';
    else if (code === 'KeyQ') cycleSeed();
    else if (code === 'KeyB') ui.screen = SCREEN_SHOP;
    else if (code === 'KeyN') doSleep();
    else if (code === 'KeyS') playSound(world.sellAll());
    else if (code === 'KeyM') ui.muted = audio.toggleMute();
    else if (code === 'KeyP' || code === 'Escape') {
      if (ui.placing) { ui.placing = null; world.toast('Placement cancelled.'); }
      else ui.screen = SCREEN_PAUSED;
    }
  }
}

function handleClick(click) {
  if (!click) return;
  audio.unlock();
  const rects = renderer.hitRects(world.state, world, ui.screen);
  for (let i = rects.length - 1; i >= 0; i -= 1) {
    const { rect, action } = rects[i];
    if (click.x >= rect.x && click.x < rect.x + rect.w && click.y >= rect.y && click.y < rect.y + rect.h) {
      handleAction(action, click);
      return;
    }
  }
  // clicked nothing clickable: just walk the gardener there if it is garden ground
  if (ui.screen === SCREEN_PLAY) {
    const hover = renderer.hoverTile(world.state, click.x, click.y);
    if (hover) {
      const r = tileRect(hover.bed, hover.row, hover.col);
      world.state.gardener.tx = r.x + r.w / 2;
      world.state.gardener.ty = r.y + r.h - 4;
    }
  }
}

// ---- shot mode: stage, paint twice at a fixed time, signal readiness, stop ----
if (shot) {
  const staged = stageShot(shot, world);
  ui.screen = staged.screen;
  ui.best = staged.best || ui.best;
  renderer.render(world.state, world, ui, 1.0);
  renderer.render(world.state, world, ui, 1.0);
  updateStatus();
  window.__shotReady = true;
} else {
  // ---- live mode ----
  let last = performance.now();
  let acc = 0;
  let time = 0;
  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    handleKeys(input.takePresses());
    handleClick(input.takeClick());
    if (ui.screen === SCREEN_PLAY) {
      acc += dt;
      while (acc >= STEP) {
        acc -= STEP;
        time += STEP;
        const events = world.step(STEP);
        playSound(events);
        if (events & EVENT_SLEEP) {
          if (events & EVENT_OVER) {
            audio.fair();
            ui.screen = SCREEN_OVER;
            if (world.state.score > ui.best) {
              ui.best = world.state.score;
              saveBest(ui.best);
            }
          } else {
            audio.sleep();
            ui.screen = SCREEN_REPORT;
          }
          ui.placing = null;
          break;
        }
      }
      ui.hover = renderer.hoverTile(world.state, input.mouse.x, input.mouse.y);
    } else {
      ui.hover = null;
    }
    renderer.render(world.state, world, ui, time);
    updateStatus();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
