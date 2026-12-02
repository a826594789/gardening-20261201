// EMBERGARDEN — drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Everything is drawn
// with canvas paths (plants, weather, tools, the gardener, the well) — no images, no
// emoji, no network — so the game renders identically on any machine.
// All hit rectangles live here too: hitRects(state, screen) returns every clickable
// rect with its action string, so main.js never duplicates geometry.
import {
  BED_COLS, BED_ROWS, BEDS, COMPOST_PRICE, CROPS, CROP_IDS, DAYS_PER_SEASON, DAYS_TOTAL,
  DAY_SECONDS, ENERGY_MAX, FAIR_GOAL, FIELD, FONT, PALETTE, SCARECROW_PRICE, SEASONS,
  SHOP_STOCK, SPRINKLER_PRICE, TOOLS, TOOL_IDS, WATER_MAX, WEATHER,
} from './config.js';
import { dayInSeason, daysLeft, seasonOfDay } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_REPORT = 'report';
export const SCREEN_SHOP = 'shop';
export const SCREEN_OVER = 'over';
export const SCREEN_PAUSED = 'paused';

// ---- layout (single source of truth for drawing and clicking) ----
const HUD_H = 60;
const PANEL_X = 8;
const PANEL_W = 192;
const GARDEN_X = 208;
const GARDEN_W = 792;
const RIGHT_X = 1008;
const RIGHT_W = 264;
const BED_W = 248;
const BED_H = 186;
const BED_GAP_X = 20;
const BED_GAP_Y = 20;
const BED_ORIGIN_X = 216;
const BED_ORIGIN_Y = 76;
const TILE_W = 58;
const TILE_H = 56;
const FRAME = 8;
const TOOLBAR_Y = 576;
const TOOLBAR_H = 80;

export function bedOrigin(bed) {
  const col = bed % 3;
  const row = Math.floor(bed / 3);
  return { x: BED_ORIGIN_X + col * (BED_W + BED_GAP_X), y: BED_ORIGIN_Y + row * (BED_H + BED_GAP_Y) };
}

export function tileRect(bed, row, col) {
  const o = bedOrigin(bed);
  return { x: o.x + FRAME + col * TILE_W, y: o.y + FRAME + row * TILE_H, w: TILE_W, h: TILE_H };
}

function tileCenter(bed, row, col) {
  const r = tileRect(bed, row, col);
  return { x: r.x + r.w / 2, y: r.y + r.h / 2 };
}

function inRect(x, y, r) {
  return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, str, x, y, size, color, weight, align) {
  ctx.fillStyle = color || PALETTE.text;
  ctx.font = `${weight || ''} ${size}px ${FONT}`.trim();
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(str, x, y);
}

function bar(ctx, x, y, w, h, frac, fill, bg) {
  ctx.fillStyle = bg || '#e0d3b3';
  rr(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    rr(ctx, x, y, Math.max(h, w * Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(61,44,26,0.35)';
  ctx.lineWidth = 1;
  rr(ctx, x, y, w, h, h / 2);
  ctx.stroke();
}

// ---- small vector icons (no emoji, no font glyphs) ----
function drawSun(ctx, x, y, r, color) {
  ctx.fillStyle = color || '#f2b705';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = color || '#f2b705';
  ctx.lineWidth = 2;
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * (r + 2), y + Math.sin(a) * (r + 2));
    ctx.lineTo(x + Math.cos(a) * (r + 6), y + Math.sin(a) * (r + 6));
    ctx.stroke();
  }
}

function drawCloud(ctx, x, y, s, color) {
  ctx.fillStyle = color || '#ffffff';
  ctx.beginPath();
  ctx.arc(x - 0.5 * s, y, 0.42 * s, 0, Math.PI * 2);
  ctx.arc(x + 0.15 * s, y - 0.25 * s, 0.5 * s, 0, Math.PI * 2);
  ctx.arc(x + 0.6 * s, y, 0.38 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillRect(x - 0.9 * s, y - 0.05 * s, 1.85 * s, 0.5 * s);
}

function drawWeatherIcon(ctx, id, x, y, s) {
  if (id === 'sunny') drawSun(ctx, x, y, s * 0.45, '#f2b705');
  else if (id === 'cloudy') drawCloud(ctx, x, y, s * 0.8, '#ffffff');
  else if (id === 'rain') {
    drawCloud(ctx, x, y - s * 0.15, s * 0.7, '#dfe9f2');
    ctx.strokeStyle = '#4aa8dd';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * s * 0.35, y + s * 0.25);
      ctx.lineTo(x + i * s * 0.35 - 2, y + s * 0.55);
      ctx.stroke();
    }
  } else if (id === 'heatwave') {
    drawSun(ctx, x, y - s * 0.1, s * 0.38, '#e2571e');
    ctx.strokeStyle = '#e2571e';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(x + i * s * 0.35, y + s * 0.3);
      ctx.quadraticCurveTo(x + i * s * 0.35 + 4, y + s * 0.45, x + i * s * 0.35, y + s * 0.6);
      ctx.stroke();
    }
  }
}

function drawCoin(ctx, x, y, r) {
  ctx.fillStyle = '#f2c94c';
  ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#b8860b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, 'g', x, y + r * 0.35, Math.round(r * 1.1), '#8a6d00', 'bold', 'center');
}

function drawToolIcon(ctx, id, x, y, s, color) {
  const c = color || PALETTE.text;
  ctx.strokeStyle = c;
  ctx.fillStyle = c;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  if (id === 'hoe') {
    ctx.beginPath(); ctx.moveTo(x - s * 0.4, y + s * 0.4); ctx.lineTo(x + s * 0.3, y - s * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x + s * 0.3, y - s * 0.3); ctx.lineTo(x + s * 0.55, y - s * 0.05); ctx.lineTo(x + s * 0.35, y + s * 0.15); ctx.closePath(); ctx.fill();
  } else if (id === 'seeds') {
    ctx.fillStyle = '#fff8e7';
    ctx.strokeStyle = c;
    rr(ctx, x - s * 0.35, y - s * 0.3, s * 0.7, s * 0.6, 3);
    ctx.fill(); ctx.stroke();
    ctx.strokeStyle = '#4e9a3d';
    ctx.beginPath(); ctx.moveTo(x, y - s * 0.1); ctx.lineTo(x, y - s * 0.45); ctx.stroke();
    ctx.fillStyle = '#4e9a3d';
    ctx.beginPath(); ctx.ellipse(x - s * 0.12, y - s * 0.4, s * 0.14, s * 0.07, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + s * 0.12, y - s * 0.4, s * 0.14, s * 0.07, 0.5, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'can') {
    ctx.fillStyle = '#4aa8dd';
    rr(ctx, x - s * 0.3, y - s * 0.15, s * 0.6, s * 0.45, 4);
    ctx.fill();
    ctx.beginPath(); ctx.moveTo(x + s * 0.3, y); ctx.lineTo(x + s * 0.55, y - s * 0.3); ctx.stroke();
    ctx.beginPath(); ctx.arc(x - s * 0.3, y - s * 0.05, s * 0.22, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    ctx.fillStyle = '#7cc4ec';
    ctx.beginPath(); ctx.arc(x + s * 0.55, y - s * 0.32, s * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'harvest') {
    ctx.beginPath(); ctx.moveTo(x - s * 0.35, y); ctx.lineTo(x + s * 0.35, y); ctx.lineTo(x + s * 0.25, y + s * 0.35); ctx.lineTo(x - s * 0.25, y + s * 0.35); ctx.closePath();
    ctx.fillStyle = '#a9804f'; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, s * 0.3, Math.PI, 0); ctx.stroke();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(x - s * 0.12, y - s * 0.05, s * 0.09, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#7ed957';
    ctx.beginPath(); ctx.arc(x + s * 0.12, y - s * 0.05, s * 0.09, 0, Math.PI * 2); ctx.fill();
  } else if (id === 'compost') {
    ctx.fillStyle = '#7b5e2e';
    ctx.beginPath(); ctx.ellipse(x, y + s * 0.2, s * 0.4, s * 0.22, 0, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#4e9a3d';
    ctx.beginPath(); ctx.moveTo(x, y + s * 0.05); ctx.lineTo(x, y - s * 0.3); ctx.stroke();
    ctx.fillStyle = '#4e9a3d';
    ctx.beginPath(); ctx.ellipse(x - s * 0.1, y - s * 0.25, s * 0.13, s * 0.06, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(x + s * 0.1, y - s * 0.25, s * 0.13, s * 0.06, 0.5, 0, Math.PI * 2); ctx.fill();
  }
}

// ---- plants ----
function drawPlant(ctx, cropId, stage, x, y, w, h, time) {
  const crop = CROPS[cropId];
  const cx = x + w / 2;
  const base = y + h - 6;
  const sway = Math.sin(time * 1.5 + x * 0.05) * 1.5;
  ctx.strokeStyle = crop.leaf;
  ctx.fillStyle = crop.leaf;
  ctx.lineWidth = 2;
  if (stage === 0) {
    // two sprout leaves
    ctx.beginPath(); ctx.ellipse(cx - 5, base - 6, 6, 3.5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(cx + 5, base - 6, 6, 3.5, 0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(cx, base); ctx.lineTo(cx, base - 8); ctx.stroke();
    return;
  }
  const tall = cropId === 'corn' ? 1.5 : cropId === 'sunflower' ? 1.35 : cropId === 'pumpkin' ? 0.9 : 1;
  const stemH = (stage === 1 ? h * 0.35 : stage === 2 ? h * 0.55 : h * 0.7) * tall;
  ctx.beginPath(); ctx.moveTo(cx, base); ctx.quadraticCurveTo(cx + sway, base - stemH * 0.6, cx + sway, base - stemH); ctx.stroke();
  // leaves
  const leafY = base - stemH * 0.45;
  ctx.beginPath(); ctx.ellipse(cx - 7 + sway * 0.5, leafY, 8, 4, -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx + 7 + sway * 0.5, leafY - 4, 8, 4, 0.5, 0, Math.PI * 2); ctx.fill();
  if (stage === 2) {
    // bud / flower
    ctx.fillStyle = cropId === 'sunflower' ? '#ffb300' : '#f7e8c8';
    ctx.beginPath(); ctx.arc(cx + sway, base - stemH - 2, 4.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(cx + sway, base - stemH - 2, 2, 0, Math.PI * 2); ctx.fill();
  }
  if (stage === 3) {
    if (cropId === 'sunflower') {
      ctx.fillStyle = '#ffb300';
      ctx.beginPath(); ctx.arc(cx + sway, base - stemH - 4, 10, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#6d4c1f';
      ctx.beginPath(); ctx.arc(cx + sway, base - stemH - 4, 5.5, 0, Math.PI * 2); ctx.fill();
    } else if (cropId === 'pumpkin') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.ellipse(cx + sway, base - 8, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#d84315';
      ctx.beginPath(); ctx.moveTo(cx + sway, base - 16); ctx.lineTo(cx + sway, base - 12); ctx.stroke();
    } else if (cropId === 'corn') {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.ellipse(cx - 6 + sway, base - stemH * 0.55, 4, 9, -0.2, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + 6 + sway, base - stemH * 0.55, 4, 9, 0.2, 0, Math.PI * 2); ctx.fill();
    } else {
      // fruit dots
      ctx.fillStyle = crop.fruit;
      const spots = [[-8, -stemH * 0.55], [7, -stemH * 0.7], [0, -stemH * 0.4], [-3, -stemH * 0.85]];
      for (const [dx, dy] of spots) {
        ctx.beginPath(); ctx.arc(cx + dx + sway * 0.5, base + dy, 4, 0, Math.PI * 2); ctx.fill();
      }
    }
    // ripe sparkle
    const tw = 0.6 + 0.4 * Math.sin(time * 4 + x);
    ctx.fillStyle = `rgba(242, 201, 76, ${tw})`;
    ctx.beginPath(); ctx.arc(cx + w * 0.28, base - stemH - 6, 2.5, 0, Math.PI * 2); ctx.fill();
  }
}

function drawWithered(ctx, x, y, w, h) {
  const cx = x + w / 2;
  const base = y + h - 6;
  ctx.strokeStyle = '#7a5a33';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(cx - 6, base); ctx.lineTo(cx - 9, base - 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx + 4, base); ctx.lineTo(cx + 8, base - 13); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(cx, base); ctx.lineTo(cx - 2, base - 19); ctx.stroke();
}

function drawCrow(ctx, x, y, time) {
  const bob = Math.sin(time * 6 + x) * 1.5;
  ctx.fillStyle = '#22252b';
  ctx.beginPath(); ctx.ellipse(x, y + bob, 13, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x + 10, y - 6 + bob, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e2571e';
  ctx.beginPath(); ctx.moveTo(x + 15, y - 7 + bob); ctx.lineTo(x + 21, y - 4 + bob); ctx.lineTo(x + 15, y - 3 + bob); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#22252b';
  ctx.beginPath(); ctx.ellipse(x - 4, y - 4 + bob, 8, 4, -0.4, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#c0392b';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(x, y + 2, 18 + Math.sin(time * 5) * 2, 0, Math.PI * 2); ctx.stroke();
}

function drawGardener(ctx, g, tool, time) {
  const x = g.x;
  const y = g.y;
  const dir = g.facing;
  // shadow
  ctx.fillStyle = 'rgba(61,44,26,0.25)';
  ctx.beginPath(); ctx.ellipse(x, y + 2, 16, 4, 0, 0, Math.PI * 2); ctx.fill();
  // legs
  ctx.fillStyle = '#5d4037';
  ctx.fillRect(x - 7, y - 14, 5, 13);
  ctx.fillRect(x + 2, y - 14, 5, 13);
  // body: apron over shirt
  ctx.fillStyle = '#4a7fb5';
  rr(ctx, x - 9, y - 32, 18, 20, 5);
  ctx.fill();
  ctx.fillStyle = '#e8e0c8';
  ctx.fillRect(x - 9, y - 32, 18, 4);
  // arms + tool in hand
  ctx.strokeStyle = '#4a7fb5';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + dir * 6, y - 28); ctx.lineTo(x + dir * 15, y - 20); ctx.stroke();
  const hx = x + dir * 15;
  const hy = y - 20;
  if (tool === 'can') {
    ctx.fillStyle = '#4aa8dd';
    rr(ctx, hx - 7, hy - 8, 15, 11, 3);
    ctx.fill();
    ctx.strokeStyle = '#2f7fb5';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(hx + dir * 7, hy - 4); ctx.lineTo(hx + dir * 15, hy - 10); ctx.stroke();
    ctx.beginPath(); ctx.arc(hx - 7, hy - 3, 4, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
    if (g.watering > 0) {
      ctx.fillStyle = '#7cc4ec';
      for (let i = 0; i < 4; i += 1) {
        const t = ((time * 2 + i * 0.25) % 1);
        ctx.beginPath();
        ctx.arc(hx + dir * (15 + t * 12), hy - 10 + t * 16, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else if (tool === 'hoe') {
    ctx.strokeStyle = '#8a6a3e';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx - dir * 4, hy + 10); ctx.lineTo(hx + dir * 10, hy - 14); ctx.stroke();
    ctx.fillStyle = '#9aa5ad';
    ctx.beginPath(); ctx.moveTo(hx + dir * 10, hy - 14); ctx.lineTo(hx + dir * 16, hy - 8); ctx.lineTo(hx + dir * 12, hy - 4); ctx.closePath(); ctx.fill();
  } else if (tool === 'seeds') {
    ctx.fillStyle = '#fff8e7';
    ctx.strokeStyle = PALETTE.text;
    ctx.lineWidth = 1.5;
    rr(ctx, hx - 6, hy - 8, 13, 11, 2);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4e9a3d';
    ctx.beginPath(); ctx.ellipse(hx, hy - 8, 3, 5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (tool === 'harvest') {
    ctx.fillStyle = '#a9804f';
    ctx.beginPath(); ctx.moveTo(hx - 8, hy - 6); ctx.lineTo(hx + 8, hy - 6); ctx.lineTo(hx + 5, hy + 5); ctx.lineTo(hx - 5, hy + 5); ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#e63946';
    ctx.beginPath(); ctx.arc(hx - 2, hy - 7, 3, 0, Math.PI * 2); ctx.fill();
  } else if (tool === 'compost') {
    ctx.fillStyle = '#7b5e2e';
    ctx.beginPath(); ctx.ellipse(hx, hy - 2, 8, 6, 0, 0, Math.PI * 2); ctx.fill();
  }
  // head + straw hat
  ctx.fillStyle = '#f2c9a0';
  ctx.beginPath(); ctx.arc(x, y - 38, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(x, y - 42, 14, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 44, 7, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#3d2c1a';
  ctx.beginPath(); ctx.arc(x + dir * 3, y - 38, 1.2, 0, Math.PI * 2); ctx.fill();
}

function drawWell(ctx, x, y, w, h, water, time) {
  // stone base
  ctx.fillStyle = '#b8b0a0';
  rr(ctx, x + w * 0.2, y + h * 0.45, w * 0.6, h * 0.4, 6);
  ctx.fill();
  ctx.strokeStyle = '#8a8378';
  ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(x + w * 0.2, y + h * 0.6); ctx.lineTo(x + w * 0.8, y + h * 0.6); ctx.stroke();
  // water
  ctx.fillStyle = '#4aa8dd';
  ctx.beginPath(); ctx.ellipse(x + w * 0.5, y + h * 0.48, w * 0.26, h * 0.06, 0, 0, Math.PI * 2); ctx.fill();
  // posts + roof
  ctx.fillStyle = '#8a6a3e';
  ctx.fillRect(x + w * 0.24, y + h * 0.12, 6, h * 0.36);
  ctx.fillRect(x + w * 0.72, y + h * 0.12, 6, h * 0.36);
  ctx.fillStyle = '#c96f2e';
  ctx.beginPath(); ctx.moveTo(x + w * 0.12, y + h * 0.16); ctx.lineTo(x + w * 0.5, y - 2); ctx.lineTo(x + w * 0.88, y + h * 0.16); ctx.closePath(); ctx.fill();
  // bucket rope
  ctx.strokeStyle = '#5d4037';
  ctx.beginPath(); ctx.moveTo(x + w * 0.5, y + h * 0.1); ctx.lineTo(x + w * 0.5, y + h * 0.42); ctx.stroke();
  ctx.fillStyle = '#8a6a3e';
  ctx.fillRect(x + w * 0.46, y + h * 0.4, w * 0.08, 8);
  // water level shimmer
  if (water < WATER_MAX) {
    ctx.fillStyle = 'rgba(74,168,221,0.5)';
    ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.48, 3 + Math.sin(time * 3) * 1, 0, Math.PI * 2); ctx.fill();
  }
}

function drawStall(ctx, x, y, w, h) {
  // awning
  ctx.fillStyle = '#e63946';
  ctx.beginPath(); ctx.moveTo(x, y + 22); ctx.lineTo(x + w, y + 22); ctx.lineTo(x + w, y + 8); ctx.lineTo(x, y + 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff8e7';
  for (let i = 0; i < 4; i += 1) ctx.fillRect(x + (i * 2 + 0.5) * (w / 8), y + 8, w / 8, 14);
  // counter
  ctx.fillStyle = '#a9804f';
  ctx.fillRect(x + 6, y + 34, w - 12, h - 44);
  ctx.fillStyle = '#8a6a3e';
  ctx.fillRect(x + 6, y + 34, w - 12, 6);
  // produce on the counter
  ctx.fillStyle = '#ef5350';
  ctx.beginPath(); ctx.arc(x + w * 0.3, y + 30, 5, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fb8c00';
  ctx.beginPath(); ctx.arc(x + w * 0.5, y + 29, 6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#7ed957';
  ctx.beginPath(); ctx.arc(x + w * 0.7, y + 30, 5, 0, Math.PI * 2); ctx.fill();
}

// ---- the renderer ----
export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function drawBackground(state, time) {
    const season = SEASONS[seasonOfDay(state.day)];
    const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    grad.addColorStop(0, season.sky[0]);
    grad.addColorStop(0.6, season.sky[1]);
    grad.addColorStop(1, '#f7eeda');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // sun
    drawSun(ctx, 1180, 40, 20, '#f2b705');
    // hills
    ctx.fillStyle = seasonOfDay(state.day) === 2 ? '#c9a35a' : '#8fbf6f';
    ctx.beginPath();
    ctx.moveTo(0, 120);
    ctx.quadraticCurveTo(300, 60, 640, 110);
    ctx.quadraticCurveTo(980, 150, 1280, 90);
    ctx.lineTo(1280, 200); ctx.lineTo(0, 200);
    ctx.closePath();
    ctx.fill();
    // ground
    ctx.fillStyle = seasonOfDay(state.day) === 2 ? '#b5a05a' : PALETTE.grass;
    ctx.fillRect(0, HUD_H, FIELD.width, FIELD.height - HUD_H);
    ctx.fillStyle = 'rgba(0,0,0,0.04)';
    for (let i = 0; i < 40; i += 1) {
      const gx = (i * 173) % FIELD.width;
      const gy = HUD_H + 20 + ((i * 97) % (FIELD.height - HUD_H - 40));
      ctx.beginPath(); ctx.arc(gx, gy, 3, 0, Math.PI * 2); ctx.fill();
    }
    // rain
    if (state.weather === 'rain') {
      ctx.strokeStyle = 'rgba(90,140,180,0.45)';
      ctx.lineWidth = 1.5;
      for (let i = 0; i < 60; i += 1) {
        const rx = GARDEN_X + ((i * 53 + time * 420) % GARDEN_W);
        const ry = HUD_H + ((i * 97 + time * 900) % 480);
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 3, ry + 13);
        ctx.stroke();
      }
    }
  }

  function drawHUD(state) {
    const season = SEASONS[seasonOfDay(state.day)];
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, 0, FIELD.width, HUD_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, HUD_H - 2, FIELD.width, 2);
    text(ctx, 'EMBERGARDEN', 16, 27, 22, PALETTE.text, 'bold');
    text(ctx, 'Grow the last garden before the Frost Fair', 16, 46, 11, PALETTE.muted);
    // calendar: season + day
    const dayLabel = state.day > DAYS_TOTAL ? `${season.name}  ·  The Fair` : `${season.name}  ·  Day ${state.day} / ${DAYS_TOTAL}`;
    text(ctx, dayLabel, 430, 24, 15, season.color, 'bold');
    // week cells for the current season
    const seasonStart = seasonOfDay(state.day) * DAYS_PER_SEASON + 1;
    for (let i = 0; i < DAYS_PER_SEASON; i += 1) {
      const d = seasonStart + i;
      const cx = 556 + i * 34;
      const today = d === state.day;
      ctx.fillStyle = today ? '#f2c94c' : d < state.day ? '#e8ddc0' : '#fff8e7';
      rr(ctx, cx, 8, 30, 40, 5);
      ctx.fill();
      ctx.strokeStyle = today ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = today ? 2 : 1;
      rr(ctx, cx, 8, 30, 40, 5);
      ctx.stroke();
      text(ctx, String(d), cx + 15, 22, 11, PALETTE.text, 'bold', 'center');
      drawWeatherIcon(ctx, state.forecast ? state.forecast[d - 1] : 'sunny', cx + 15, 36, 12);
    }
    text(ctx, state.day > DAYS_TOTAL ? 'Fair today!' : `Fair in ${daysLeft(state.day)}d`, 800, 24, 13, '#b8860b', 'bold');
    bar(ctx, 800, 32, 86, 8, 1 - state.day / (DAYS_TOTAL + 1), '#f2c94c');
    text(ctx, `Goal ${FAIR_GOAL}g`, 800, 52, 10, PALETTE.muted);
    // gold
    drawCoin(ctx, 930, 22, 11);
    text(ctx, `${state.gold}g`, 946, 27, 18, PALETTE.text, 'bold');
    text(ctx, `Earned ${state.earned}g`, 946, 45, 11, PALETTE.muted);
    // energy
    text(ctx, 'Energy', 1064, 20, 11, PALETTE.muted);
    bar(ctx, 1064, 25, 110, 10, state.energy / ENERGY_MAX, PALETTE.energy);
    text(ctx, `${state.energy}`, 1178, 34, 11, PALETTE.text, 'bold');
    // water
    text(ctx, 'Water', 1064, 48, 11, PALETTE.muted);
    bar(ctx, 1064, 52, 110, 8, state.water / WATER_MAX, PALETTE.water);
    text(ctx, `${state.water}/${WATER_MAX}`, 1178, 59, 11, PALETTE.text, 'bold');
  }

  function drawLeftPanel(state, world) {
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, PANEL_X, 68, PANEL_W, 488, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    rr(ctx, PANEL_X, 68, PANEL_W, 488, 10);
    ctx.stroke();
    let y = 92;
    text(ctx, 'SEEDS — click to pick', PANEL_X + 10, y, 12, PALETTE.text, 'bold');
    y += 12;
    for (const id of world.seasonCrops()) {
      const crop = CROPS[id];
      const n = state.seeds[id] || 0;
      const sel = state.tool === 'seeds' && state.selectedSeed === id;
      ctx.fillStyle = sel ? '#f2e3b8' : '#fdf6e3';
      rr(ctx, PANEL_X + 8, y, PANEL_W - 16, 34, 6);
      ctx.fill();
      ctx.strokeStyle = sel ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = sel ? 2 : 1;
      rr(ctx, PANEL_X + 8, y, PANEL_W - 16, 34, 6);
      ctx.stroke();
      ctx.fillStyle = crop.leaf;
      ctx.beginPath(); ctx.arc(PANEL_X + 26, y + 17, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(PANEL_X + 26, y + 17, 4, 0, Math.PI * 2); ctx.fill();
      text(ctx, crop.name, PANEL_X + 42, y + 15, 13, PALETTE.text, 'bold');
      text(ctx, `${crop.seed}g / seed`, PANEL_X + 42, y + 29, 10, PALETTE.muted);
      text(ctx, `×${n}`, PANEL_X + PANEL_W - 16, y + 21, 14, n > 0 ? PALETTE.text : PALETTE.danger, 'bold', 'right');
      y += 38;
    }
    y = 276;
    text(ctx, 'HARVEST', PANEL_X + 10, y, 12, PALETTE.text, 'bold');
    y += 14;
    const held = CROP_IDS.filter((id) => (state.harvest[id] || 0) > 0);
    if (held.length === 0) {
      text(ctx, 'Nothing yet — harvest', PANEL_X + 10, y + 12, 11, PALETTE.muted);
      text(ctx, 'something ripe!', PANEL_X + 10, y + 26, 11, PALETTE.muted);
      y += 40;
    } else {
      for (const id of held.slice(0, 4)) {
        const crop = CROPS[id];
        ctx.fillStyle = crop.fruit;
        ctx.beginPath(); ctx.arc(PANEL_X + 18, y + 6, 5, 0, Math.PI * 2); ctx.fill();
        text(ctx, crop.name, PANEL_X + 30, y + 10, 12, PALETTE.text);
        text(ctx, `×${state.harvest[id]}`, PANEL_X + PANEL_W - 14, y + 10, 12, PALETTE.text, 'bold', 'right');
        y += 22;
      }
      if (held.length > 4) text(ctx, `+${held.length - 4} more…`, PANEL_X + 10, y + 10, 11, PALETTE.muted);
    }
    y = 388;
    text(ctx, 'ORDERS — deliver for bonus gold', PANEL_X + 10, y, 12, PALETTE.text, 'bold');
    y += 12;
    state.orders.forEach((order, i) => {
      const crop = CROPS[order.crop];
      const have = state.harvest[order.crop] || 0;
      const done = order.delivered;
      const canDeliver = !done && have >= order.qty;
      ctx.fillStyle = done ? '#e6f4e6' : '#fdf6e3';
      rr(ctx, PANEL_X + 8, y, PANEL_W - 16, 56, 6);
      ctx.fill();
      ctx.strokeStyle = done ? '#7fb069' : canDeliver ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = canDeliver ? 2 : 1;
      rr(ctx, PANEL_X + 8, y, PANEL_W - 16, 56, 6);
      ctx.stroke();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(PANEL_X + 24, y + 16, 6, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${order.qty}× ${crop.name}`, PANEL_X + 36, y + 15, 12, PALETTE.text, 'bold');
      text(ctx, `Reward ${order.reward}g`, PANEL_X + 36, y + 30, 11, '#b8860b', 'bold');
      text(ctx, done ? 'Delivered!' : `Have ${have}/${order.qty} · by Day ${order.due}`, PANEL_X + 10, y + 47, 10, done ? '#2e7d32' : PALETTE.muted);
      y += 64;
    });
    text(ctx, `Market today ×${state.marketMult.toFixed(2)}`, PANEL_X + 10, 540, 12, '#b8860b', 'bold');
  }

  function drawBeds(state, world, time, hover) {
    for (let bed = 0; bed < BEDS; bed += 1) {
      const o = bedOrigin(bed);
      // wooden frame
      ctx.fillStyle = PALETTE.bedWood;
      rr(ctx, o.x, o.y, BED_W, BED_H, 8);
      ctx.fill();
      ctx.fillStyle = PALETTE.bedWoodDark;
      ctx.fillRect(o.x + 4, o.y + 4, BED_W - 8, 3);
      ctx.fillRect(o.x + 4, o.y + BED_H - 7, BED_W - 8, 3);
      // tiles
      for (let row = 0; row < BED_ROWS; row += 1) {
        for (let col = 0; col < BED_COLS; col += 1) {
          const t = world.tileAt(bed, row, col);
          const r = tileRect(bed, row, col);
          if (!t.tilled) {
            ctx.fillStyle = '#a8b06a';
            ctx.fillRect(r.x, r.y, r.w - 1, r.h - 1);
            ctx.fillStyle = '#93a058';
            ctx.beginPath(); ctx.arc(r.x + 14, r.y + 14, 2, 0, Math.PI * 2); ctx.fill();
            ctx.beginPath(); ctx.arc(r.x + 40, r.y + 36, 2, 0, Math.PI * 2); ctx.fill();
          } else {
            ctx.fillStyle = t.watered ? PALETTE.soilWet : PALETTE.soilDry;
            ctx.fillRect(r.x, r.y, r.w - 1, r.h - 1);
            ctx.fillStyle = 'rgba(0,0,0,0.08)';
            ctx.fillRect(r.x, r.y + r.h - 6, r.w - 1, 2);
            if (t.watered) {
              ctx.fillStyle = '#7cc4ec';
              ctx.beginPath(); ctx.arc(r.x + r.w - 9, r.y + 9, 3.5, 0, Math.PI * 2); ctx.fill();
            }
          }
          if (t.withered) drawWithered(ctx, r.x, r.y, r.w, r.h);
          else if (t.crop) {
            const crop = CROPS[t.crop];
            const stage = t.growth >= crop.days ? 3 : Math.floor((t.growth / crop.days) * 3);
            drawPlant(ctx, t.crop, stage, r.x + 2, r.y + 2, r.w - 4, r.h - 4, time);
            if (t.growth >= crop.days) {
              ctx.strokeStyle = 'rgba(242, 201, 76, 0.9)';
              ctx.lineWidth = 2;
              ctx.strokeRect(r.x + 1, r.y + 1, r.w - 3, r.h - 3);
            }
          }
          if (hover && hover.bed === bed && hover.row === row && hover.col === col) {
            ctx.strokeStyle = '#fff8e7';
            ctx.lineWidth = 2;
            ctx.strokeRect(r.x + 1, r.y + 1, r.w - 3, r.h - 3);
          }
        }
      }
      // bed label + upgrades on the frame
      text(ctx, `BED ${bed + 1}`, o.x + BED_W / 2, o.y + BED_H - 9, 9, '#fff8e7', 'bold', 'center');
      if (state.sprinklers.has(bed)) {
        ctx.fillStyle = '#4aa8dd';
        ctx.beginPath(); ctx.arc(o.x + 14, o.y + 10, 6, 0, Math.PI * 2); ctx.fill();
        text(ctx, 'S', o.x + 14, o.y + 13, 8, '#fff', 'bold', 'center');
      }
      if (state.scarecrows.has(bed)) {
        ctx.strokeStyle = '#5d4037';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(o.x + BED_W - 14, o.y + 4); ctx.lineTo(o.x + BED_W - 14, o.y + 16); ctx.stroke();
        ctx.fillStyle = '#e8c96a';
        ctx.beginPath(); ctx.arc(o.x + BED_W - 14, o.y + 4, 4, 0, Math.PI * 2); ctx.fill();
      }
      // crows on this bed
      for (const crow of state.crows) {
        if (crow.bed !== bed) continue;
        const c = tileCenter(bed, crow.row, crow.col);
        drawCrow(ctx, c.x, c.y - 6, time);
      }
    }
  }

  function drawWeatherStrip(state) {
    const w = WEATHER[state.weather];
    ctx.fillStyle = 'rgba(255,248,231,0.92)';
    rr(ctx, GARDEN_X, 476, GARDEN_W, 64, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, GARDEN_X, 476, GARDEN_W, 64, 10);
    ctx.stroke();
    drawWeatherIcon(ctx, state.weather, GARDEN_X + 34, 508, 34);
    text(ctx, `${w.name} — ${weatherLine(state)}`, GARDEN_X + 62, 502, 14, PALETTE.text, 'bold');
    text(ctx, tipLine(state), GARDEN_X + 62, 524, 12, PALETTE.muted);
    // day clock: sun arc
    const cx = GARDEN_X + GARDEN_W - 120;
    const cy = 528;
    ctx.strokeStyle = '#d9c39a';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(cx, cy, 34, Math.PI, 0); ctx.stroke();
    const p = Math.min(1, state.dayTime / DAY_SECONDS);
    const ax = cx - 34 * Math.cos(p * Math.PI);
    const ay = cy - 34 * Math.sin(p * Math.PI);
    drawSun(ctx, ax, ay, 7, '#f2b705');
    text(ctx, `${Math.max(0, Math.ceil(DAY_SECONDS - state.dayTime))}s`, cx, 538, 9, PALETTE.muted, '', 'center');
  }

  function weatherLine(state) {
    if (state.weather === 'rain') return 'free watering for every bed, can refilled';
    if (state.weather === 'heatwave') return 'unwatered crops lose a day of growth tonight';
    if (state.weather === 'cloudy') return 'a calm day — good for planting';
    return 'soil dries by evening — water what you plant';
  }

  function tipLine(state) {
    const ripe = state.tiles.filter((t) => t.crop && !t.withered && t.growth >= CROPS[t.crop].days).length;
    if (ripe > 0) return `${ripe} crop${ripe > 1 ? 's' : ''} ripe — harvest with the basket (key 4), then sell at the stall.`;
    const unwatered = state.tiles.filter((t) => t.crop && !t.withered && !t.watered).length;
    if (unwatered > 0) return `${unwatered} planted tile${unwatered > 1 ? 's' : ''} still dry — water (key 3) or they will not grow tonight.`;
    return 'Plant seeds (key 2), water them (key 3), and they grow overnight.';
  }

  function drawRightStrip(state, world) {
    // Well
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, RIGHT_X, 68, RIGHT_W, 128, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, RIGHT_X, 68, RIGHT_W, 128, 10);
    ctx.stroke();
    text(ctx, 'WELL', RIGHT_X + 12, 88, 12, PALETTE.text, 'bold');
    drawWell(ctx, RIGHT_X + 66, 96, 132, 76, state.water, 0);
    text(ctx, state.water >= WATER_MAX ? 'Can is full' : 'Click to refill your can', RIGHT_X + 132, 184, 11, PALETTE.muted, '', 'center');
    // Compost
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, RIGHT_X, 204, RIGHT_W, 92, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, RIGHT_X, 204, RIGHT_W, 92, 10);
    ctx.stroke();
    text(ctx, `COMPOST  ×${state.compost}`, RIGHT_X + 12, 226, 12, PALETTE.text, 'bold');
    text(ctx, 'Pick Compost (key 5), click a crop:', RIGHT_X + 12, 248, 11, PALETTE.muted);
    text(ctx, 'it grows a whole day at once.', RIGHT_X + 12, 264, 11, PALETTE.muted);
    text(ctx, `Buy more in the shop — ${COMPOST_PRICE}g each`, RIGHT_X + 12, 284, 11, '#b8860b');
    // Market stall
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, RIGHT_X, 304, RIGHT_W, 120, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, RIGHT_X, 304, RIGHT_W, 120, 10);
    ctx.stroke();
    text(ctx, 'MARKET STALL', RIGHT_X + 12, 324, 12, PALETTE.text, 'bold');
    drawStall(ctx, RIGHT_X + 92, 330, 80, 44);
    const value = CROP_IDS.reduce((sum, id) => sum + Math.round(CROPS[id].price * state.marketMult * (state.harvest[id] || 0)), 0);
    text(ctx, `Harvest value now: ${value}g`, RIGHT_X + 12, 392, 12, PALETTE.text, 'bold');
    ctx.fillStyle = value > 0 ? '#7fb069' : '#d9c39a';
    rr(ctx, RIGHT_X + 12, 398, 120, 20, 5);
    ctx.fill();
    text(ctx, 'SELL ALL  (S)', RIGHT_X + 72, 412, 11, value > 0 ? '#fff' : PALETTE.muted, 'bold', 'center');
    // Journal
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, RIGHT_X, 432, RIGHT_W, 124, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    rr(ctx, RIGHT_X, 432, RIGHT_W, 124, 10);
    ctx.stroke();
    text(ctx, 'GARDEN JOURNAL', RIGHT_X + 12, 454, 12, PALETTE.text, 'bold');
    const rows = [
      ['Earned so far', `${state.earned}g / ${FAIR_GOAL}g`],
      ['Crops harvested', String(state.stats.harvested)],
      ['Orders delivered', String(state.stats.ordersDone)],
      ['Plants withered', String(state.stats.wilted)],
      ['Crows shooed', String(state.stats.crowsShooed)],
    ];
    rows.forEach(([k, v], i) => {
      text(ctx, k, RIGHT_X + 12, 474 + i * 16, 11, PALETTE.muted);
      text(ctx, v, RIGHT_X + RIGHT_W - 12, 474 + i * 16, 11, PALETTE.text, 'bold', 'right');
    });
  }

  function drawToolbar(state, ui) {
    ctx.fillStyle = PALETTE.panel;
    ctx.fillRect(0, TOOLBAR_Y, FIELD.width, TOOLBAR_H);
    ctx.fillStyle = PALETTE.panelEdge;
    ctx.fillRect(0, TOOLBAR_Y, FIELD.width, 2);
    TOOL_IDS.forEach((id, i) => {
      const tool = TOOLS[id];
      const x = 16 + i * 156;
      const sel = state.tool === id;
      ctx.fillStyle = sel ? '#f2e3b8' : '#fdf6e3';
      rr(ctx, x, TOOLBAR_Y + 8, 148, 64, 8);
      ctx.fill();
      ctx.strokeStyle = sel ? '#b8860b' : PALETTE.panelEdge;
      ctx.lineWidth = sel ? 2.5 : 1;
      rr(ctx, x, TOOLBAR_Y + 8, 148, 64, 8);
      ctx.stroke();
      drawToolIcon(ctx, id, x + 26, TOOLBAR_Y + 40, 22);
      text(ctx, tool.name, x + 48, TOOLBAR_Y + 34, 13, PALETTE.text, 'bold');
      text(ctx, `key ${tool.key} · ${tool.energy} energy`, x + 48, TOOLBAR_Y + 52, 10, PALETTE.muted);
      if (id === 'seeds') text(ctx, CROPS[state.selectedSeed].name, x + 48, TOOLBAR_Y + 66, 10, '#2e7d32', 'bold');
    });
    const buttons = [
      { label: 'Shop (B)', action: 'shop', x: 812, w: 104 },
      { label: 'Sleep (N)', action: 'sleep', x: 924, w: 104 },
      { label: 'Pause (P)', action: 'pause', x: 1036, w: 96 },
      { label: ui.muted ? 'Muted (M)' : 'Sound (M)', action: 'mute', x: 1140, w: 100 },
    ];
    for (const b of buttons) {
      ctx.fillStyle = b.action === 'sleep' ? '#7fb069' : '#fdf6e3';
      rr(ctx, b.x, TOOLBAR_Y + 8, b.w, 64, 8);
      ctx.fill();
      ctx.strokeStyle = PALETTE.panelEdge;
      ctx.lineWidth = 1;
      rr(ctx, b.x, TOOLBAR_Y + 8, b.w, 64, 8);
      ctx.stroke();
      text(ctx, b.label, b.x + b.w / 2, TOOLBAR_Y + 46, 13, b.action === 'sleep' ? '#fff' : PALETTE.text, 'bold', 'center');
    }
    text(ctx, hintLine(state), FIELD.width / 2, 700, 12, PALETTE.muted, '', 'center');
  }

  function hintLine(state) {
    if (state.tool === 'hoe') return 'Hoe: click untilled grass to till it · click a withered plant to clear it';
    if (state.tool === 'seeds') return `Seeds: click a tilled tile to plant ${CROPS[state.selectedSeed].name} · Q cycles seeds · click a packet on the left to pick it`;
    if (state.tool === 'can') return 'Watering can: click a planted tile to water it · refill free at the well on the right';
    if (state.tool === 'harvest') return 'Harvest: click a ripe (gold-outlined) crop · regrowing crops fruit again in a few days';
    return 'Compost: click a growing crop to jump it a whole day · buy more in the shop (B)';
  }

  function drawToasts(state) {
    if (state.toasts.length === 0) return;
    const t = state.toasts[state.toasts.length - 1];
    ctx.fillStyle = 'rgba(61,44,26,0.9)';
    const w = Math.min(720, ctx.measureText(t.text).width + 120);
    rr(ctx, GARDEN_X + (GARDEN_W - 560) / 2, 544, 560, 24, 12);
    ctx.fill();
    text(ctx, t.text, GARDEN_X + GARDEN_W / 2, 561, 13, '#fff8e7', '', 'center');
  }

  function drawFloaters(state) {
    for (const f of state.floaters) {
      ctx.globalAlpha = Math.min(1, f.ttl);
      text(ctx, f.text, f.x, f.y, 14, f.color, 'bold', 'center');
      ctx.globalAlpha = 1;
    }
    for (const p of state.particles) {
      ctx.globalAlpha = Math.min(1, p.ttl * 2);
      if (p.kind === 'drop') ctx.fillStyle = '#4aa8dd';
      else if (p.kind === 'spark') ctx.fillStyle = '#f2c94c';
      else if (p.kind === 'sprout') ctx.fillStyle = '#4e9a3d';
      else ctx.fillStyle = '#a8b06a';
      ctx.beginPath(); ctx.arc(p.x, p.y, p.kind === 'spark' ? 2.5 : 2, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
  }

  function dimOverlay(alpha) {
    ctx.fillStyle = `rgba(30, 25, 15, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawTitle(state, best) {
    dimOverlay(0.45);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 340, 110, 600, 470, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(ctx, 340, 110, 600, 470, 16);
    ctx.stroke();
    drawSun(ctx, 640, 175, 26, '#f2b705');
    text(ctx, 'EMBERGARDEN', 640, 235, 44, PALETTE.text, 'bold', 'center');
    text(ctx, 'Grow the last garden before the Frost Fair', 640, 262, 16, PALETTE.muted, '', 'center');
    text(ctx, '21 days. Three seasons. One fair. Earn 1,000 gold', 640, 296, 14, PALETTE.text, '', 'center');
    text(ctx, 'before the fair opens — or settle for Green Thumb.', 640, 316, 14, PALETTE.text, '', 'center');
    const lines = [
      'Till the soil (1), plant seeds (2), water them (3) — crops grow overnight.',
      'Rain waters free. Heatwaves punish the thirsty. Crows eat what is ripe.',
      'Sell at the stall (S), deliver orders for bonus gold, buy sprinklers',
      'and scarecrows in the shop (B) — the garden starts to run itself.',
    ];
    lines.forEach((line, i) => text(ctx, line, 640, 352 + i * 22, 13, PALETTE.text, '', 'center'));
    ctx.fillStyle = '#7fb069';
    rr(ctx, 490, 452, 300, 48, 10);
    ctx.fill();
    text(ctx, 'Click or press Enter to start', 640, 482, 16, '#fff', 'bold', 'center');
    if (best > 0) text(ctx, `Best score so far: ${best}`, 640, 530, 13, PALETTE.muted, '', 'center');
    text(ctx, 'Mouse + keyboard · plays offline · your progress stays in this browser', 640, 556, 11, PALETTE.muted, '', 'center');
  }

  function drawReport(state) {
    const r = state.report;
    if (!r) return;
    dimOverlay(0.45);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 380, 130, 520, 400, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(ctx, 380, 130, 520, 400, 16);
    ctx.stroke();
    text(ctx, `Night of Day ${r.day} — what happened`, 640, 175, 22, PALETTE.text, 'bold', 'center');
    const lines = [
      [`Gold earned today`, `${r.earned}g`],
      [`Gold spent today`, `${r.spent}g`],
      [`Crops that grew`, `${r.grew}`],
      [`Plants withered`, r.wilted > 0 ? `${r.wilted} — the season turned` : '0'],
      [`Heat-stressed crops`, `${r.heat}`],
      [`Orders delivered`, `${r.orders}`],
      [`Crops eaten by crows`, `${r.ate}`],
      [`Gold in hand`, `${r.gold}g  (total earned ${r.totalEarned}g / ${FAIR_GOAL}g)`],
    ];
    lines.forEach(([k, v], i) => {
      const y = 210 + i * 26;
      text(ctx, k, 420, y, 14, PALETTE.muted);
      text(ctx, v, 860, y, 14, PALETTE.text, 'bold', 'right');
    });
    ctx.fillStyle = '#7fb069';
    rr(ctx, 490, 440, 300, 44, 10);
    ctx.fill();
    text(ctx, `Start Day ${r.day + 1}`, 640, 468, 16, '#fff', 'bold', 'center');
  }

  function drawShop(state, world) {
    dimOverlay(0.45);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 300, 90, 680, 540, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(ctx, 300, 90, 680, 540, 16);
    ctx.stroke();
    text(ctx, 'GARDEN SHOP', 640, 130, 24, PALETTE.text, 'bold', 'center');
    text(ctx, `Gold: ${state.gold}g`, 640, 152, 14, '#b8860b', 'bold', 'center');
    let y = 180;
    text(ctx, 'SEEDS', 330, y, 13, PALETTE.text, 'bold');
    y += 10;
    for (const id of world.seasonCrops()) {
      const crop = CROPS[id];
      ctx.fillStyle = crop.leaf;
      ctx.beginPath(); ctx.arc(348, y + 16, 9, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.arc(348, y + 16, 4, 0, Math.PI * 2); ctx.fill();
      text(ctx, `${crop.name} — ${crop.days} days, sells ${crop.price}g${crop.regrow ? `, regrows ${crop.regrow}d` : ''}`, 366, y + 14, 13, PALETTE.text);
      text(ctx, `own ×${state.seeds[id] || 0}`, 366, y + 29, 11, PALETTE.muted);
      for (const [qi, qty] of [1, 5].entries()) {
        const bx = 800 + qi * 78;
        ctx.fillStyle = '#7fb069';
        rr(ctx, bx, y + 2, 70, 28, 6);
        ctx.fill();
        text(ctx, `×${qty} ${crop.seed * qty}g`, bx + 35, y + 21, 12, '#fff', 'bold', 'center');
      }
      y += 40;
    }
    y += 6;
    text(ctx, 'GARDEN GOODS', 330, y, 13, PALETTE.text, 'bold');
    y += 12;
    const goods = [
      [`Compost ×5 — a growing crop jumps a whole day`, COMPOST_PRICE * 5, 'compost5'],
      [`Sprinkler — waters one bed every morning (${SPRINKLER_PRICE}g each)`, SPRINKLER_PRICE, 'sprinkler'],
      [`Scarecrow — crows never visit that bed (${SCARECROW_PRICE}g each)`, SCARECROW_PRICE, 'scarecrow'],
    ];
    for (const [label, price, kind] of goods) {
      text(ctx, label, 330, y + 16, 13, PALETTE.text);
      ctx.fillStyle = '#7fb069';
      rr(ctx, 800, y + 2, 148, 28, 6);
      ctx.fill();
      text(ctx, kind === 'compost5' ? `Buy ×5 — ${price}g` : 'Pick a bed…', 874, y + 21, 12, '#fff', 'bold', 'center');
      y += 40;
    }
    text(ctx, 'Sprinklers & scarecrows: after buying, click the bed to place it.', 330, y + 8, 11, PALETTE.muted);
    text(ctx, 'Click anywhere outside this panel or press B / Esc to close.', 640, 606, 12, PALETTE.muted, '', 'center');
  }

  function drawOver(state, best) {
    dimOverlay(0.55);
    ctx.fillStyle = PALETTE.panel;
    rr(ctx, 340, 120, 600, 440, 16);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    rr(ctx, 340, 120, 600, 440, 16);
    ctx.stroke();
    text(ctx, 'THE FROST FAIR', 640, 175, 16, PALETTE.muted, 'bold', 'center');
    text(ctx, state.tier, 640, 220, 40, state.earned >= FAIR_GOAL ? '#b8860b' : PALETTE.text, 'bold', 'center');
    const lines = [
      [`Total gold earned`, `${state.earned}g  (goal ${FAIR_GOAL}g)`],
      [`Crops harvested`, `${state.stats.harvested}`],
      [`Orders delivered`, `${state.stats.ordersDone}`],
      [`Sunflowers grown`, `${state.stats.sunflowers}`],
      [`Plants withered`, `${state.stats.wilted}`],
      [`Crows shooed / ate`, `${state.stats.crowsShooed} / ${state.stats.crowsAte}`],
      [`Score`, `${state.score}`],
    ];
    lines.forEach(([k, v], i) => {
      const y = 256 + i * 26;
      text(ctx, k, 420, y, 14, PALETTE.muted);
      text(ctx, v, 860, y, 14, PALETTE.text, 'bold', 'right');
    });
    if (state.earned >= FAIR_GOAL) {
      text(ctx, 'The fair crowd cheers your name — the garden is saved!', 640, 452, 14, '#2e7d32', 'bold', 'center');
    } else {
      text(ctx, 'The garden endures. Next season, plant bolder — and water on time.', 640, 452, 14, PALETTE.muted, '', 'center');
    }
    ctx.fillStyle = '#7fb069';
    rr(ctx, 490, 472, 300, 44, 10);
    ctx.fill();
    text(ctx, 'Play again (R)', 640, 500, 16, '#fff', 'bold', 'center');
    if (best > 0) text(ctx, `Best score: ${best}`, 640, 540, 12, PALETTE.muted, '', 'center');
  }

  function drawPaused() {
    dimOverlay(0.5);
    text(ctx, 'PAUSED', 640, 340, 40, '#fff8e7', 'bold', 'center');
    text(ctx, 'Press P or Esc to keep gardening', 640, 380, 15, '#fff8e7', '', 'center');
  }

  function render(state, world, ui, time) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    drawBackground(state, time);
    drawHUD(state);
    drawLeftPanel(state, world);
    drawBeds(state, world, time, ui.hover);
    drawWeatherStrip(state);
    drawRightStrip(state, world);
    drawToolbar(state, ui);
    drawToasts(state);
    drawFloaters(state);
    // gardener walks the garden
    drawGardener(ctx, state.gardener, state.tool, time);
    if (ui.screen === SCREEN_TITLE) drawTitle(state, ui.best);
    else if (ui.screen === SCREEN_REPORT) drawReport(state);
    else if (ui.screen === SCREEN_SHOP) drawShop(state, world);
    else if (ui.screen === SCREEN_OVER) drawOver(state, ui.best);
    else if (ui.screen === SCREEN_PAUSED) drawPaused();
  }

  // ---- hit rectangles: every clickable thing, in draw order (later = on top) ----
  function hitRects(state, world, screen) {
    const rects = [];
    if (screen === SCREEN_TITLE) {
      rects.push({ rect: { x: 490, y: 452, w: 300, h: 48 }, action: 'title-start' });
      return rects;
    }
    if (screen === SCREEN_OVER) {
      rects.push({ rect: { x: 490, y: 472, w: 300, h: 44 }, action: 'over-restart' });
      return rects;
    }
    if (screen === SCREEN_REPORT) {
      rects.push({ rect: { x: 490, y: 440, w: 300, h: 44 }, action: 'report-next' });
      return rects;
    }
    if (screen === SCREEN_SHOP) {
      // Clicking outside the panel closes it: four backdrop strips around
      // the panel (300..980 x 90..630). They go first so every button pushed
      // after them wins the click (main.js checks last-first).
      rects.push({ rect: { x: 0, y: 0, w: FIELD.width, h: 90 }, action: 'shop-close' });
      rects.push({ rect: { x: 0, y: 630, w: FIELD.width, h: 90 }, action: 'shop-close' });
      rects.push({ rect: { x: 0, y: 90, w: 300, h: 540 }, action: 'shop-close' });
      rects.push({ rect: { x: 980, y: 90, w: 300, h: 540 }, action: 'shop-close' });
      let y = 190;
      for (const id of world.seasonCrops()) {
        for (const [qi, qty] of [1, 5].entries()) {
          rects.push({ rect: { x: 800 + qi * 78, y: y + 2, w: 70, h: 28 }, action: `shop-seed:${id}:${qty}` });
        }
        y += 40;
      }
      y += 18;
      rects.push({ rect: { x: 800, y: y + 2, w: 148, h: 28 }, action: 'shop-compost5' });
      y += 40;
      rects.push({ rect: { x: 800, y: y + 2, w: 148, h: 28 }, action: 'shop-sprinkler' });
      y += 40;
      rects.push({ rect: { x: 800, y: y + 2, w: 148, h: 28 }, action: 'shop-scarecrow' });
      return rects;
    }
    if (screen !== SCREEN_PLAY) return rects;
    // tiles
    for (let bed = 0; bed < BEDS; bed += 1) {
      for (let row = 0; row < BED_ROWS; row += 1) {
        for (let col = 0; col < BED_COLS; col += 1) {
          rects.push({ rect: tileRect(bed, row, col), action: `tile:${bed}:${row}:${col}` });
        }
      }
    }
    // crows (on top of their tile)
    for (let i = 0; i < state.crows.length; i += 1) {
      const crow = state.crows[i];
      const c = tileCenter(crow.bed, crow.row, crow.col);
      rects.push({ rect: { x: c.x - 22, y: c.y - 24, w: 44, h: 40 }, action: `crow:${i}` });
    }
    // seed packets
    let y = 104;
    for (const id of world.seasonCrops()) {
      rects.push({ rect: { x: PANEL_X + 8, y, w: PANEL_W - 16, h: 34 }, action: `seed:${id}` });
      y += 38;
    }
    // order deliver buttons (right half of each order card)
    let oy = 400;
    state.orders.forEach((order, i) => {
      if (!order.delivered && (state.harvest[order.crop] || 0) >= order.qty) {
        rects.push({ rect: { x: PANEL_X + 108, y: oy, w: 76, h: 56 }, action: `order:${i}` });
      }
      oy += 64;
    });
    // well + stall
    rects.push({ rect: { x: RIGHT_X, y: 68, w: RIGHT_W, h: 128 }, action: 'well' });
    rects.push({ rect: { x: RIGHT_X + 12, y: 398, w: 120, h: 20 }, action: 'sell' });
    // toolbar tools
    TOOL_IDS.forEach((id, i) => {
      rects.push({ rect: { x: 16 + i * 156, y: TOOLBAR_Y + 8, w: 148, h: 64 }, action: `tool:${id}` });
    });
    rects.push({ rect: { x: 812, y: TOOLBAR_Y + 8, w: 104, h: 64 }, action: 'shop' });
    rects.push({ rect: { x: 924, y: TOOLBAR_Y + 8, w: 104, h: 64 }, action: 'sleep' });
    rects.push({ rect: { x: 1036, y: TOOLBAR_Y + 8, w: 96, h: 64 }, action: 'pause' });
    rects.push({ rect: { x: 1140, y: TOOLBAR_Y + 8, w: 100, h: 64 }, action: 'mute' });
    return rects;
  }

  function hoverTile(state, x, y) {
    for (let bed = 0; bed < BEDS; bed += 1) {
      for (let row = 0; row < BED_ROWS; row += 1) {
        for (let col = 0; col < BED_COLS; col += 1) {
          if (inRect(x, y, tileRect(bed, row, col))) return { bed, row, col };
        }
      }
    }
    return null;
  }

  return { render, hitRects, hoverTile, tileCenter };
}
