// Bramblewick Garden — config.js
// Every tuning number, crop, season and colour in one place. The playfield is
// a fixed 1280x720 logical area; the renderer scales it to the window, so no
// rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** Days in one season; four seasons make one year, then the game ends. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];

/** Coins the season asks you to have earned by its last day. */
export const SEASON_GOALS = [80, 200, 380, 650];

/** Weather rolled each morning: rain waters every bed for free. */
export const WEATHER = ['sunny', 'cloudy', 'rainy'];

/** Energy costs; a day's energy refills every morning. */
export const ENERGY = { max: 100, hoe: 3, plant: 2, water: 2, harvest: 2 };

/** Watering-can tank size; refill it free at the pond. */
export const TANK_MAX = 12;

/** The garden: 4 beds of 6 plots. */
export const BEDS = { rows: 4, cols: 6, plot: 84, gapX: 18, gapY: 18, x: 110, y: 130 };

/** The pond the can is refilled at, and the compost corner. */
export const POND = { x: 1060, y: 210, rx: 92, ry: 58 };
export const SHED = { x: 1060, y: 440, w: 150, h: 110 };

/** One crop: price and pay-off, how fast it grows, and its favourite season. */
export const CROPS = {
  sunpetal: {
    name: 'Sunpetal', seed: 3, sell: 8, days: 1, season: 0,
    sprout: '#ffd94d', ripe: '#ffbf2e', leaf: '#4f9e3f',
    blurb: 'Quick and cheerful. Loves spring sun.',
  },
  carrot: {
    name: 'Star Carrot', seed: 5, sell: 14, days: 2, season: 0,
    sprout: '#ff9d45', ripe: '#ff7a1a', leaf: '#3f8f3a',
    blurb: 'Sweet roots. Grows a little faster in spring.',
  },
  moonberry: {
    name: 'Moonberry', seed: 8, sell: 22, days: 2, season: 2,
    sprout: '#b78cff', ripe: '#7a3fd1', leaf: '#5a7d3a',
    blurb: 'Berries that glow at dusk. Loves autumn.',
  },
  pumpkin: {
    name: 'Ember Pumpkin', seed: 12, sell: 35, days: 3, season: 2,
    sprout: '#ff8c42', ripe: '#e85d04', leaf: '#2f7d32',
    blurb: 'Slow, heavy, worth the wait. Loves autumn.',
  },
  dewmelon: {
    name: 'Dewmelon', seed: 15, sell: 48, days: 4, season: 1,
    sprout: '#7ddc8a', ripe: '#2e9e5b', leaf: '#2e7d32',
    blurb: 'A summer giant. Thirsty, but pays like one.',
  },
};
export const CROP_KEYS = Object.keys(CROPS);

/** Growth stages a crop passes through, as fractions of its full growth. */
export const STAGES = ['seed', 'sprout', 'growing', 'budding', 'mature'];

/** A crop in its favourite season grows this much faster and sells for more. */
export const SEASON_GROWTH_BONUS = 0.5;
export const SEASON_SELL_BONUS = 0.5;

/** Morning weed chance per plot, and how often aphids visit a bed. */
export const WEED_CHANCE = 0.09;
export const APHID_CHANCE = 0.05;

export const PALETTE = {
  backdrop: '#2c3a2a',
  grass: '#7fbf5a',
  grassDark: '#6faf4c',
  grassLight: '#93cf6e',
  soil: '#7a5230',
  soilDark: '#5f3d22',
  soilWet: '#4a2f1a',
  soilWetDark: '#3a2413',
  fence: '#a9804f',
  fenceDark: '#8a6a3e',
  hud: '#fff8e7',
  hudDark: '#5d4a2f',
  panel: '#fff8e7',
  panelEdge: '#d9c49a',
  text: '#3d2f1d',
  muted: '#8a7a5e',
  water: '#4db2e8',
  pond: '#5fb8e6',
  pondDark: '#3a8fc4',
  gold: '#e8a91c',
  energy: '#7bc043',
  red: '#d9534f',
  sky: '#bfe6f5',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'bramblewick.best';
