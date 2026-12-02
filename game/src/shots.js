// Bramblewick Garden — shots.js
// The screenshot scenes behind ?shot=start|morning|harvest|dusk. Each one
// arranges a real garden state — tilled beds, crops at several stages, the
// watering can in hand, the seed and harvest inventory, the season calendar —
// then the frame is rendered without advancing the simulation, so a
// screenshot always shows the same moment.

import { burst, plotCentre, say } from './world.js';

/** Plant a crop at `index` with a fixed growth, already tilled and watered. */
function plantAt(state, index, kind, growth) {
  const plot = state.plots[index];
  plot.tilled = true;
  plot.moisture = 1;
  plot.crop = { kind, growth, dryDays: 0, wilted: false, aphids: false };
}

/** Scatter the beds with crops at several stages, like a garden mid-season. */
function fillBeds(state, plan) {
  for (const [index, kind, growth] of plan) plantAt(state, index, kind, growth);
}

export function applyShot(state, name) {
  state.title = false;
  state.shopOpen = false;
  state.daySummary = null;
  state.messages = [];
  state.particles = [];
  state.gardener.energy = 100;
  state.gardener.tank = 12;

  if (name === 'start') {
    // Title screen over a bright spring morning, beds already sprouting.
    state.title = true;
    state.day = 1;
    state.season = 0;
    state.dayInSeason = 1;
    state.weather = 'sunny';
    state.coins = 24;
    fillBeds(state, [
      [0, 'sunpetal', 0.3], [1, 'sunpetal', 0.8], [2, 'carrot', 0.5],
      [6, 'carrot', 1], [7, 'moonberry', 0.4], [8, 'sunpetal', 1],
      [12, 'pumpkin', 0.6], [13, 'dewmelon', 0.3],
    ]);
    state.plots[3].tilled = true;
    state.plots[14].tilled = true;
    state.plots[14].weed = true;
    state.gardener.x = 420;
    state.gardener.y = 560;
    state.gardener.tool = 'water';
    return 'title';
  }

  if (name === 'morning') {
    // Day 3 of spring: the gardener waters a sprouting bed, can in hand,
    // droplets in the air, crops at every stage, calendar on screen.
    state.day = 3;
    state.season = 0;
    state.dayInSeason = 3;
    state.weather = 'sunny';
    state.coins = 48;
    state.earnedThisSeason = 32;
    state.harvestedTotal = 4;
    state.harvest = { sunpetal: 3, carrot: 1, moonberry: 0, pumpkin: 0, dewmelon: 0 };
    state.seeds = { sunpetal: 6, carrot: 4, moonberry: 3, pumpkin: 2, dewmelon: 1 };
    fillBeds(state, [
      [0, 'sunpetal', 0.1], [1, 'sunpetal', 0.55], [2, 'sunpetal', 1],
      [3, 'carrot', 0.35], [4, 'carrot', 0.7], [5, 'carrot', 1],
      [6, 'moonberry', 0.25], [7, 'moonberry', 0.6], [8, 'moonberry', 0.9],
      [12, 'pumpkin', 0.45], [13, 'pumpkin', 0.8], [14, 'dewmelon', 0.5],
      [18, 'sunpetal', 0.65], [19, 'carrot', 0.2],
    ]);
    state.plots[9].tilled = true;
    state.plots[10].tilled = true;
    state.plots[15].tilled = true;
    state.plots[15].weed = true;
    state.plots[20].tilled = true;
    const c = plotCentre(1);
    state.gardener.x = c.x + 30;
    state.gardener.y = c.y + 66;
    state.gardener.tool = 'water';
    state.gardener.seedKind = 'sunpetal';
    burst(state, c.x, c.y - 10, '#4db2e8', 12, 90);
    say(state, 'Sunpetal planted.');
    say(state, 'Watered — crops grow overnight when the soil is wet.');
    return 'play';
  }

  if (name === 'harvest') {
    // Day 6 of summer: ripe pumpkins and dewmelons, a full basket, the
    // harvest tool in hand beside a glowing mature pumpkin.
    state.day = 13;
    state.season = 1;
    state.dayInSeason = 6;
    state.weather = 'sunny';
    state.coins = 214;
    state.earnedThisSeason = 148;
    state.harvestedTotal = 11;
    state.harvest = { sunpetal: 4, carrot: 3, moonberry: 2, pumpkin: 1, dewmelon: 1 };
    state.seeds = { sunpetal: 8, carrot: 5, moonberry: 4, pumpkin: 2, dewmelon: 2 };
    fillBeds(state, [
      [0, 'dewmelon', 1], [1, 'dewmelon', 1], [2, 'pumpkin', 1],
      [3, 'pumpkin', 1], [4, 'moonberry', 1], [5, 'moonberry', 1],
      [6, 'sunpetal', 1], [7, 'carrot', 1], [8, 'carrot', 0.8],
      [12, 'pumpkin', 0.9], [13, 'dewmelon', 0.85], [14, 'moonberry', 0.7],
      [18, 'sunpetal', 0.5], [19, 'carrot', 0.4], [20, 'sunpetal', 0.25],
    ]);
    state.plots[9].tilled = true;
    state.plots[10].tilled = true;
    state.plots[15].tilled = true;
    const c = plotCentre(2);
    state.gardener.x = c.x + 34;
    state.gardener.y = c.y + 62;
    state.gardener.tool = 'harvest';
    burst(state, c.x, c.y, '#ffd94d', 14, 80);
    say(state, 'Harvested Ember Pumpkin — sold for 35 coins.');
    say(state, 'Dewmelons are ripe! Summer pays well.');
    return 'play';
  }

  // Dusk: the last night of autumn, the season goal met, the overnight
  // summary open over a garden full of ripe moonberries and pumpkins.
  state.day = 22;
  state.season = 3;
  state.dayInSeason = 1;
  state.weather = 'cloudy';
  state.coins = 348;
  state.earnedThisSeason = 0;
  state.harvestedTotal = 19;
  state.harvest = { sunpetal: 6, carrot: 5, moonberry: 4, pumpkin: 3, dewmelon: 1 };
  state.seeds = { sunpetal: 5, carrot: 4, moonberry: 6, pumpkin: 3, dewmelon: 1 };
  state.goalMet = [true, true, true, false];
  fillBeds(state, [
    [0, 'moonberry', 1], [1, 'moonberry', 1], [2, 'pumpkin', 1],
    [3, 'pumpkin', 0.9], [4, 'moonberry', 0.85], [5, 'sunpetal', 1],
    [6, 'carrot', 1], [7, 'moonberry', 0.6], [8, 'pumpkin', 0.7],
    [12, 'moonberry', 1], [13, 'pumpkin', 1], [14, 'dewmelon', 0.8],
    [18, 'sunpetal', 0.4], [19, 'carrot', 0.55],
  ]);
  state.plots[9].tilled = true;
  state.plots[10].tilled = true;
  state.plots[15].tilled = true;
  state.plots[15].weed = true;
  state.gardener.x = 420;
  state.gardener.y = 560;
  state.gardener.tool = 'water';
  state.daySummary = { grew: 9, wilted: 0, weeds: 2, aphids: 0, rain: false, seasonChanged: true, goal: true, bonus: 20 };
  say(state, 'Season goal met! Bonus +20 coins.');
  return 'play';
}
