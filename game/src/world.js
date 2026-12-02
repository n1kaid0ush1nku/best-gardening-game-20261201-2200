// Bramblewick Garden — world.js
// The garden itself: beds and plots, crops and their growth, water and soil,
// weeds and aphids, the seasons and their calendar, the seed shop and the
// day's end. No drawing here — render.js paints this state, main.js drives it.

import {
  APHID_CHANCE, BEDS, CROPS, CROP_KEYS, DAYS_PER_SEASON, ENERGY,
  POND, SEASONS, SEASON_GOALS, SEASON_GROWTH_BONUS, SEASON_SELL_BONUS,
  TANK_MAX, WEATHER, WEED_CHANCE,
} from './config.js';
import { randomPick } from './random.js';

export const TOOLS = ['hoe', 'seeds', 'water', 'harvest'];
export const TOOL_NAMES = { hoe: 'Hoe', seeds: 'Seeds', water: 'Watering can', harvest: 'Harvest' };

/** A fresh plot: untilled, empty, dry, no weeds. */
function freshPlot() {
  return { tilled: false, crop: null, weed: false, moisture: 0 };
}

/** A fresh crop of `kind`, just planted. */
function freshCrop(kind) {
  return { kind, growth: 0, dryDays: 0, wilted: false, aphids: false };
}

export function createWorld(random) {
  const state = {
    random,
    day: 1,
    season: 0,
    dayInSeason: 1,
    weather: 'sunny',
    coins: 24,
    earnedTotal: 0,
    earnedThisSeason: 0,
    harvestedTotal: 0,
    seeds: { sunpetal: 4, carrot: 3, moonberry: 2, pumpkin: 1, dewmelon: 1 },
    harvest: { sunpetal: 0, carrot: 0, moonberry: 0, pumpkin: 0, dewmelon: 0 },
    plots: Array.from({ length: BEDS.rows * BEDS.cols }, freshPlot),
    gardener: { x: 420, y: 560, facing: 1, moving: false, tool: 'water', seedKind: 'sunpetal', tank: TANK_MAX, energy: ENERGY.max },
    shopOpen: false,
    paused: false,
    over: false,
    title: true,
    daySummary: null,
    goalMet: [false, false, false, false],
    messages: [],
    particles: [],
    best: 0,
  };
  return state;
}

/** The season a day number falls in, and which day of it. */
export function seasonOf(day) {
  const index = Math.floor((day - 1) / DAYS_PER_SEASON) % SEASONS.length;
  return { season: index, dayInSeason: ((day - 1) % DAYS_PER_SEASON) + 1 };
}

export function seasonName(state) {
  return SEASONS[state.season];
}

export function seasonGoal(state) {
  return SEASON_GOALS[state.season];
}

/** How many days of growth a crop of `kind` needs in `season` (its favourite is faster). */
export function growthDays(kind, season) {
  const crop = CROPS[kind];
  const bonus = crop.season === season ? 1 + SEASON_GROWTH_BONUS : 1;
  return crop.days / bonus;
}

/** What one harvested crop of `kind` sells for in `season`. */
export function sellValue(kind, season) {
  const crop = CROPS[kind];
  const bonus = crop.season === season ? 1 + SEASON_SELL_BONUS : 1;
  return Math.round(crop.sell * bonus);
}

/** A crop's growth stage, 0 (seed) to 4 (mature). */
export function stageOf(crop) {
  if (crop.growth >= 1) return 4;
  if (crop.growth >= 0.72) return 3;
  if (crop.growth >= 0.45) return 2;
  if (crop.growth >= 0.18) return 1;
  return 0;
}

export function isMature(crop) {
  return crop !== null && crop.growth >= 1;
}

/** The plot under field point (x, y), or -1 when the point is on no plot. */
export function plotAt(x, y) {
  const { rows, cols, plot, gapX, gapY } = BEDS;
  for (let row = 0; row < rows; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      const px = BEDS.x + col * (plot + gapX);
      const py = BEDS.y + row * (plot + gapY);
      if (x >= px && x < px + plot && y >= py && y < py + plot) return row * cols + col;
    }
  }
  return -1;
}

/** The centre of a plot, in field pixels. */
export function plotCentre(index) {
  const { cols, plot, gapX, gapY } = BEDS;
  const row = Math.floor(index / cols);
  const col = index % cols;
  return {
    x: BEDS.x + col * (plot + gapX) + plot / 2,
    y: BEDS.y + row * (plot + gapY) + plot / 2,
  };
}

/** Whether the gardener stands close enough to the pond to refill the can. */
export function nearPond(state) {
  const dx = (state.gardener.x - POND.x) / (POND.rx + 40);
  const dy = (state.gardener.y - POND.y) / (POND.ry + 40);
  return dx * dx + dy * dy <= 1;
}

/** Push a short message onto the toast log (the last three are shown). */
export function say(state, text) {
  state.messages.push(text);
  if (state.messages.length > 3) state.messages.shift();
}

/** A burst of particles at a field point, for planting, watering and harvests. */
export function burst(state, x, y, color, count, spread = 60) {
  for (let i = 0; i < count; i += 1) {
    const angle = state.random() * Math.PI * 2;
    const speed = 30 + state.random() * spread;
    state.particles.push({
      x, y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 40,
      life: 0.5 + state.random() * 0.4,
      max: 0.9,
      color,
      size: 2 + state.random() * 3,
    });
  }
}

/** Advance particles; dead ones leave the list. */
export function stepParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i -= 1) {
    const p = state.particles[i];
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 160 * dt;
    if (p.life <= 0) state.particles.splice(i, 1);
  }
}

/**
 * Use the gardener's current tool on a plot. Returns 'ok', 'denied' or
 * 'nothing' so the caller can play the right sound.
 */
export function useToolOnPlot(state, index) {
  const plot = state.plots[index];
  const g = state.gardener;
  if (g.energy <= 0) {
    say(state, 'Out of energy — press E to sleep and start a fresh day.');
    return 'denied';
  }
  if (g.tool === 'hoe') {
    if (plot.weed) {
      plot.weed = false;
      g.energy -= ENERGY.hoe;
      burst(state, plotCentre(index).x, plotCentre(index).y, '#5a7d3a', 8);
      say(state, 'Weed pulled.');
      return 'weed';
    }
    if (plot.crop !== null && plot.crop.aphids) {
      plot.crop.aphids = false;
      g.energy -= ENERGY.hoe;
      say(state, 'Aphids brushed off.');
      return 'weed';
    }
    if (!plot.tilled) {
      plot.tilled = true;
      g.energy -= ENERGY.hoe;
      burst(state, plotCentre(index).x, plotCentre(index).y, '#7a5230', 8);
      say(state, 'Soil tilled — ready for seed.');
      return 'dig';
    }
    say(state, 'Already tilled. Plant a seed here, or water it.');
    return 'nothing';
  }
  if (g.tool === 'seeds') {
    if (!plot.tilled) {
      say(state, 'Till the soil with the hoe first.');
      return 'denied';
    }
    if (plot.weed) {
      say(state, 'Pull the weed first.');
      return 'denied';
    }
    if (plot.crop !== null) {
      say(state, 'Something already grows here.');
      return 'denied';
    }
    if (state.seeds[g.seedKind] <= 0) {
      say(state, `No ${CROPS[g.seedKind].name} seeds left — buy more at the shop (B).`);
      return 'denied';
    }
    state.seeds[g.seedKind] -= 1;
    plot.crop = freshCrop(g.seedKind);
    plot.moisture = Math.max(plot.moisture, 0.4);
    g.energy -= ENERGY.plant;
    const c = plotCentre(index);
    burst(state, c.x, c.y, CROPS[g.seedKind].sprout, 10);
    say(state, `${CROPS[g.seedKind].name} planted.`);
    return 'plant';
  }
  if (g.tool === 'water') {
    if (g.tank <= 0) {
      say(state, 'The can is empty — refill it at the pond.');
      return 'denied';
    }
    if (plot.crop === null && !plot.tilled) {
      say(state, 'Nothing to water here.');
      return 'nothing';
    }
    if (plot.moisture >= 1) {
      say(state, 'Already soaked.');
      return 'nothing';
    }
    g.tank -= 1;
    plot.moisture = 1;
    if (plot.crop !== null) {
      plot.crop.dryDays = 0;
      plot.crop.wilted = false;
    }
    g.energy -= ENERGY.water;
    const c = plotCentre(index);
    burst(state, c.x, c.y - 10, '#4db2e8', 12, 90);
    return 'water';
  }
  // Harvest tool.
  if (plot.crop === null) {
    say(state, 'Nothing to harvest here.');
    return 'nothing';
  }
  if (!isMature(plot.crop)) {
    say(state, `${CROPS[plot.crop.kind].name} is not ripe yet — stage ${stageOf(plot.crop) + 1} of 5.`);
    return 'denied';
  }
  const kind = plot.crop.kind;
  const value = sellValue(kind, state.season);
  state.coins += value;
  state.earnedTotal += value;
  state.earnedThisSeason += value;
  state.harvestedTotal += 1;
  state.harvest[kind] += 1;
  plot.crop = null;
  plot.moisture = Math.max(plot.moisture, 0.4);
  g.energy -= ENERGY.harvest;
  const c = plotCentre(index);
  burst(state, c.x, c.y, '#ffd94d', 14, 80);
  say(state, `Harvested ${CROPS[kind].name} — sold for ${value} coins${CROPS[kind].season === state.season ? ' (in season!)' : ''}.`);
  return 'harvest';
}

/** Refill the watering can at the pond. */
export function refillCan(state) {
  const g = state.gardener;
  if (g.tank >= TANK_MAX) return 'nothing';
  g.tank = TANK_MAX;
  say(state, 'Can refilled at the pond.');
  return 'refill';
}

/** Buy one seed of `kind`; returns true when the coins covered it. */
export function buySeed(state, kind) {
  const crop = CROPS[kind];
  if (state.coins < crop.seed) {
    say(state, `Not enough coins for ${crop.name} seeds (${crop.seed} coins).`);
    return false;
  }
  state.coins -= crop.seed;
  state.seeds[kind] += 1;
  say(state, `Bought 1 ${crop.name} seed.`);
  return true;
}

/** Roll tomorrow's weather: rain is rarer than sun. */
function rollWeather(random) {
  const roll = random();
  if (roll < 0.18) return 'rainy';
  if (roll < 0.48) return 'cloudy';
  return 'sunny';
}

/**
 * Sleep: the day ends, crops grow where the soil is wet, weeds sprout, and a
 * new morning begins. Returns the day's summary for the overnight panel.
 */
export function endDay(state) {
  const summary = { grew: 0, wilted: 0, weeds: 0, aphids: 0, rain: false, seasonChanged: false, goal: false, bonus: 0 };
  const rain = state.weather === 'rainy';
  summary.rain = rain;

  for (const plot of state.plots) {
    if (rain) plot.moisture = 1;
    if (plot.crop !== null) {
      const crop = plot.crop;
      if (plot.moisture >= 0.5) {
        let rate = 1 / growthDays(crop.kind, state.season);
        if (plot.weed) rate *= 0.5;
        if (crop.aphids) rate *= 0.5;
        crop.growth = Math.min(1, crop.growth + rate);
        crop.dryDays = 0;
        summary.grew += 1;
      } else {
        crop.dryDays += 1;
        if (crop.dryDays >= 2 && !crop.wilted) {
          crop.wilted = true;
          summary.wilted += 1;
        }
      }
    }
    plot.moisture = 0;
    if (state.random() < WEED_CHANCE && !plot.weed) {
      plot.weed = true;
      summary.weeds += 1;
    }
  }
  // Aphids visit one bed at random.
  if (state.random() < APHID_CHANCE) {
    const cropped = state.plots.filter((p) => p.crop !== null && !p.crop.aphids);
    if (cropped.length > 0) {
      const plot = randomPick(state.random, cropped);
      plot.crop.aphids = true;
      summary.aphids += 1;
    }
  }

  // Season goal: met in time, a bonus; missed, just the next season.
  if (state.dayInSeason === DAYS_PER_SEASON) {
    if (state.earnedThisSeason >= SEASON_GOALS[state.season]) {
      summary.goal = true;
      summary.bonus = 20;
      state.coins += 20;
      state.goalMet[state.season] = true;
    }
    state.earnedThisSeason = 0;
  }

  state.day += 1;
  const { season, dayInSeason } = seasonOf(state.day);
  summary.seasonChanged = season !== state.season;
  state.season = season;
  state.dayInSeason = dayInSeason;
  state.weather = rollWeather(state.random);
  state.gardener.energy = ENERGY.max;
  state.gardener.tank = Math.min(TANK_MAX, state.gardener.tank + 4);
  state.daySummary = summary;

  if (state.day > DAYS_PER_SEASON * SEASONS.length) {
    state.over = true;
    state.daySummary = null;
  }
  return summary;
}

/** Start a new game from the title screen. */
export function startGame(state) {
  state.title = false;
  state.over = false;
  state.daySummary = null;
  state.messages = [];
  say(state, 'Welcome to Bramblewick Garden! Till a bed, plant, water, harvest.');
}

/** Reset the whole garden to a fresh morning, keeping the best score. */
export function resetGame(state) {
  const best = state.best;
  const fresh = createWorld(state.random);
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  state.best = best;
}
