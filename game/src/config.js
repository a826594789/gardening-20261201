// EMBERGARDEN — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A day lasts this long in real seconds before the gardener nods off; sleeping ends it early. */
export const DAY_SECONDS = 90;

/** The Harvest Fair is the morning after this day; earn FAIR_GOAL gold by then to be champion. */
export const DAYS_TOTAL = 21;
export const DAYS_PER_SEASON = 7;
export const FAIR_GOAL = 1000;

export const SEASONS = [
  { name: 'Spring', color: '#7fb069', sky: ['#bfe3f0', '#e8f6e3'], soil: '#6b4a2f' },
  { name: 'Summer', color: '#e9a13b', sky: ['#aee3f5', '#fff3c4'], soil: '#6b4a2f' },
  { name: 'Autumn', color: '#c96f2e', sky: ['#f2d3a0', '#f7e8c8'], soil: '#5d3f27' },
];

/** season: 0 Spring, 1 Summer, 2 Autumn, 3 any season. regrow: days to a second harvest, 0 = one-off. */
export const CROPS = {
  pea:        { name: 'Pea',        season: 0, days: 3, price: 8,  seed: 3, regrow: 0, leaf: '#4e9a3d', fruit: '#7ed957', fruitName: 'pods' },
  radish:     { name: 'Radish',     season: 0, days: 2, price: 6,  seed: 2, regrow: 0, leaf: '#3f8f3a', fruit: '#e94f6b', fruitName: 'roots' },
  strawberry: { name: 'Strawberry', season: 0, days: 4, price: 12, seed: 5, regrow: 2, leaf: '#2f7d32', fruit: '#e63946', fruitName: 'berries' },
  tomato:     { name: 'Tomato',     season: 1, days: 4, price: 14, seed: 5, regrow: 3, leaf: '#2e7d32', fruit: '#ef5350', fruitName: 'fruit' },
  corn:       { name: 'Corn',       season: 1, days: 5, price: 18, seed: 6, regrow: 0, leaf: '#558b2f', fruit: '#ffd54f', fruitName: 'cobs' },
  sunflower:  { name: 'Sunflower',  season: 1, days: 3, price: 10, seed: 3, regrow: 0, leaf: '#33691e', fruit: '#ffb300', fruitName: 'heads', beauty: 2 },
  pumpkin:    { name: 'Pumpkin',    season: 2, days: 6, price: 25, seed: 8, regrow: 0, leaf: '#1b5e20', fruit: '#fb8c00', fruitName: 'fruit' },
  carrot:     { name: 'Carrot',     season: 2, days: 3, price: 9,  seed: 3, regrow: 0, leaf: '#43a047', fruit: '#ff7043', fruitName: 'roots' },
  mint:       { name: 'Mint',       season: 3, days: 2, price: 5,  seed: 2, regrow: 1, leaf: '#00897b', fruit: '#4db6ac', fruitName: 'sprigs' },
};
export const CROP_IDS = Object.keys(CROPS);

/** Which crops the seed shop stocks in each season (mint is always in). */
export const SHOP_STOCK = [
  ['pea', 'radish', 'strawberry', 'mint'],
  ['tomato', 'corn', 'sunflower', 'mint'],
  ['pumpkin', 'carrot', 'mint'],
];

export const TOOLS = {
  hoe:      { name: 'Hoe',          key: '1', energy: 1 },
  seeds:    { name: 'Seeds',        key: '2', energy: 1 },
  can:      { name: 'Watering Can', key: '3', energy: 1 },
  harvest:  { name: 'Harvest',      key: '4', energy: 1 },
  compost:  { name: 'Compost',      key: '5', energy: 2 },
};
export const TOOL_IDS = Object.keys(TOOLS);

export const ENERGY_MAX = 100;
export const WATER_MAX = 10;
export const COMPOST_PRICE = 4;
export const SPRINKLER_PRICE = 60;
export const SCARECROW_PRICE = 30;
export const BEDS = 6;
export const BED_COLS = 4;
export const BED_ROWS = 3;

/** Weather: rolled each morning from a seeded forecast. */
export const WEATHER = {
  sunny:    { name: 'Sunny',    icon: '☀', weight: 55 },
  cloudy:   { name: 'Cloudy',   icon: '☁', weight: 20 },
  rain:     { name: 'Rain',     icon: '☂', weight: 20 },
  heatwave: { name: 'Heatwave', icon: '♨', weight: 5 },
};
export const WEATHER_IDS = Object.keys(WEATHER);

export const PALETTE = {
  backdrop: '#f7eeda',
  sky: '#bfe3f0',
  panel: '#fff8e7',
  panelEdge: '#d9c39a',
  text: '#3d2c1a',
  muted: '#8a7a5f',
  gold: '#b8860b',
  soilDry: '#8a6742',
  soilWet: '#5d3f27',
  soilUntilled: '#a8b06a',
  grass: '#8fbf6f',
  grassDark: '#6da352',
  bedWood: '#a9804f',
  bedWoodDark: '#8a6a3e',
  water: '#4aa8dd',
  energy: '#7fb069',
  danger: '#c0392b',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'embergarden.best';
