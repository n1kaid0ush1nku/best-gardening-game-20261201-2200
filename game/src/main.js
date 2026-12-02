// Bramblewick Garden — main.js
// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between four screens: title, play, paused and game over, with the seed shop
// and the overnight summary as overlays on play.
//
// ?seed=N fixes the garden's randomness. ?shot=start|morning|harvest|dusk
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.

import { BEST_KEY, CROP_KEYS, POND, STEP } from './config.js';
import { createRandom } from './random.js';
import { buySeed, createWorld, endDay, nearPond, plotAt, plotCentre, refillCan, resetGame, startGame, stepParticles, useToolOnPlot, TOOLS } from './world.js';
import { ACTION_CONFIRM, ACTION_CYCLE_TOOL, ACTION_MUTE, ACTION_PAUSE, ACTION_SHOP, ACTION_SLEEP, createInput } from './input.js';
import { createAudio } from './audio.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { applyShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How fast the gardener walks, in field pixels per second. */
const WALK_SPEED = 260;
/** How often a held tool repeats, in seconds. */
const USE_REPEAT = 0.3;
/** How close the gardener must stand to a plot to work it with Space. */
const USE_REACH = 110;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

/** Report a page error into the title, so a headless check can see it. */
window.addEventListener('error', (event) => {
  document.title = `ERROR: ${event.message}`;
});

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

world.best = readBest();

function runShot(name) {
  const screen = applyShot(world, name);
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, null);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let useCooldown = 0;
  let hover = null;

  /** The plot nearest the gardener, when it is close enough to work. */
  function nearestPlot() {
    const g = world.gardener;
    let bestIndex = -1;
    let bestDist = USE_REACH;
    for (let i = 0; i < world.plots.length; i += 1) {
      const c = plotCentre(i);
      const dist = Math.hypot(c.x - g.x, c.y - g.y);
      if (dist < bestDist) {
        bestDist = dist;
        bestIndex = i;
      }
    }
    return bestIndex;
  }

  /** Play the sound for a tool result. */
  function soundFor(result) {
    if (result === 'dig') audio.dig();
    else if (result === 'plant') audio.plant();
    else if (result === 'water') audio.water();
    else if (result === 'harvest') {
      audio.harvest(1);
      audio.coin();
    } else if (result === 'weed') audio.weed();
    else if (result === 'refill') audio.refill();
    else if (result === 'denied') audio.denied();
  }

  /** Use the current tool where the pointer is, or with Space where the gardener stands. */
  function useToolAt(field) {
    let index = -1;
    if (field !== null) index = plotAt(field.x, field.y);
    if (index === -1) index = nearestPlot();
    if (index === -1) {
      if (nearPond(world)) soundFor(refillCan(world));
      return;
    }
    soundFor(useToolOnPlot(world, index));
  }

  /** A click in the seed shop buys the row's seed. */
  function shopClick(field) {
    const panelX = (1280 - 760) / 2;
    const panelY = (720 - 420) / 2;
    if (field.x < panelX + 20 || field.x > panelX + 740) return;
    for (let i = 0; i < CROP_KEYS.length; i += 1) {
      const rowY = panelY + 100 + i * 58;
      if (field.y >= rowY && field.y < rowY + 48) {
        if (buySeed(world, CROP_KEYS[i])) audio.coin();
        else audio.denied();
        return;
      }
    }
  }

  /** One pointer press: buttons, plots, the pond, or a screen's confirm. */
  function press(field) {
    audio.ensure();
    audio.startMusic();
    if (screen === SCREEN_TITLE) {
      startGame(world);
      audio.morning();
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_OVER) {
      resetGame(world);
      world.best = readBest();
      startGame(world);
      screen = SCREEN_PLAY;
      return;
    }
    if (screen === SCREEN_PAUSED) return;
    if (world.shopOpen) {
      shopClick(field);
      return;
    }
    if (world.daySummary !== null) {
      world.daySummary = null;
      return;
    }
    const hit = renderer.hitTest(field.x, field.y);
    if (hit.kind === 'tool') {
      world.gardener.tool = hit.tool;
      audio.plant();
      return;
    }
    if (hit.kind === 'seed') {
      world.gardener.tool = 'seeds';
      world.gardener.seedKind = hit.seed;
      audio.plant();
      return;
    }
    if (hit.kind === 'shop') {
      world.shopOpen = true;
      return;
    }
    if (hit.kind === 'sleep') {
      sleep();
      return;
    }
    if (hit.kind === 'pond') {
      if (nearPond(world)) soundFor(refillCan(world));
      else {
        world.messages.push('Walk to the pond to refill the can.');
        if (world.messages.length > 3) world.messages.shift();
      }
      return;
    }
    if (hit.kind === 'plot') {
      useCooldown = USE_REPEAT;
      useToolAt(field);
    }
  }

  /** End the day: grow the garden overnight and open the summary. */
  function sleep() {
    if (world.daySummary !== null) return;
    const summary = endDay(world);
    audio.morning();
    if (summary.goal) audio.season();
    if (world.over) {
      if (world.earnedTotal > world.best) {
        world.best = world.earnedTotal;
        saveBest(world.best);
      }
      screen = SCREEN_OVER;
    }
  }

  let lastPointer = null;
  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    lastPointer = renderer.toField(event.clientX - rect.left, event.clientY - rect.top);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const field = renderer.toField(event.clientX - rect.left, event.clientY - rect.top);
    press(field);
  });

  let accumulator = 0;
  let last = performance.now();

  function frame(now) {
    requestAnimationFrame(frame);
    const elapsed = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += elapsed;

    while (accumulator >= STEP) {
      accumulator -= STEP;
      step(STEP);
    }
    const pointer = input.pointer();
    hover = null;
    if (pointer !== null) {
      const rect = canvas.getBoundingClientRect();
      const field = renderer.toField(pointer.x, pointer.y);
      hover = renderer.hitTest(field.x, field.y);
      if (hover.kind === 'none' || hover.kind === 'belt') hover = null;
      lastPointer = field;
    }
    renderer.draw(world, screen, hover);
    if (status !== null) status.textContent = world.messages[world.messages.length - 1] ?? '';
  }

  function step(dt) {
    const actions = input.takeActions();
    const pick = input.takeToolPick();
    if (actions !== 0) {
      audio.ensure();
      audio.startMusic();
    }
    if (pick >= 0 && pick <= 3) {
      world.gardener.tool = TOOLS[pick];
    } else if (pick === 4) {
      const index = CROP_KEYS.indexOf(world.gardener.seedKind);
      world.gardener.seedKind = CROP_KEYS[(index + 1) % CROP_KEYS.length];
      world.gardener.tool = 'seeds';
    } else if (pick === 5) {
      world.shopOpen = !world.shopOpen;
    }
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      world.messages.push(muted ? 'Sound off.' : 'Sound on.');
      if (world.messages.length > 3) world.messages.shift();
    }
    if (actions & ACTION_PAUSE) {
      if (screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    }
    if (screen === SCREEN_TITLE) {
      if (actions & ACTION_CONFIRM) {
        startGame(world);
        audio.morning();
        screen = SCREEN_PLAY;
      }
      return;
    }
    if (screen === SCREEN_OVER) {
      if (actions & ACTION_CONFIRM) {
        resetGame(world);
        startGame(world);
        screen = SCREEN_PLAY;
      }
      return;
    }
    if (screen !== SCREEN_PLAY) return;
    if (actions & ACTION_SHOP) world.shopOpen = !world.shopOpen;
    if (world.shopOpen) return;
    if (world.daySummary !== null) {
      if (actions & ACTION_CONFIRM || actions & ACTION_SLEEP) world.daySummary = null;
      return;
    }
    if (actions & ACTION_SLEEP) {
      sleep();
      return;
    }

    // Walk the gardener, kept inside the fence and out of the pond.
    const steer = input.steer();
    const g = world.gardener;
    g.moving = steer.x !== 0 || steer.y !== 0;
    if (g.moving) {
      g.x += steer.x * WALK_SPEED * dt;
      g.y += steer.y * WALK_SPEED * dt;
      if (steer.x !== 0) g.facing = steer.x > 0 ? 1 : -1;
      g.x = Math.max(40, Math.min(1240, g.x));
      g.y = Math.max(122, Math.min(596, g.y));
      const dx = (g.x - POND.x) / POND.rx;
      const dy = (g.y - POND.y) / POND.ry;
      const d = dx * dx + dy * dy;
      if (d < 1 && d > 0) {
        const push = 1 / Math.sqrt(d);
        g.x = POND.x + (g.x - POND.x) * push;
        g.y = POND.y + (g.y - POND.y) * push;
      }
    }

    // Hold the tool: Space works the nearest plot, the mouse the pointed one.
    useCooldown -= dt;
    if (input.useHeld() && useCooldown <= 0) {
      useCooldown = USE_REPEAT;
      useToolAt(lastPointer);
    }
    stepParticles(world, dt);
  }

  requestAnimationFrame(frame);
}

if (shot !== null) runShot(shot);
else runGame();
