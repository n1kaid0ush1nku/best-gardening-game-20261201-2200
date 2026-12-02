// Bramblewick Garden — render.js
// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin
// filled with the backdrop colour. Flat shapes and canvas text; the garden's
// plants are drawn crop by crop, stage by stage, so a bed reads at a glance.

import {
  BEDS, CROPS, CROP_KEYS, DAYS_PER_SEASON, ENERGY, FIELD, FONT, PALETTE,
  POND, SEASONS, SHED, TANK_MAX,
} from './config.js';
import { isMature, plotAt, plotCentre, seasonGoal, sellValue, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const HUD = { top: 0, height: 112 };
const BELT = { top: 606, height: 114 };
const TOOLS = ['hoe', 'seeds', 'water', 'harvest'];
const TOOL_ICONS = { hoe: '⛏', seeds: '❀', water: '💧', harvest: '🧺' };
const TOOL_LABELS = { hoe: 'Hoe', seeds: 'Seeds', water: 'Water', harvest: 'Harvest' };
const WEATHER_ICONS = { sunny: '☀', cloudy: '☁', rainy: '🌧' };

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const coinsLabel = cachedLabel('🪙 ');
  const dayLabel = cachedLabel('Day ');
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  /** CSS pixels on the canvas into field pixels. */
  function toField(clientX, clientY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (clientX * ratio - view.x) / view.scale,
      y: (clientY * ratio - view.y) / view.scale,
    };
  }

  function text(value, x, y, size, color, align = 'left') {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    context.beginPath();
    context.moveTo(x + r, y);
    context.arcTo(x + w, y, x + w, y + h, r);
    context.arcTo(x + w, y + h, x, y + h, r);
    context.arcTo(x, y + h, x, y, r);
    context.arcTo(x, y, x + w, y, r);
    context.closePath();
  }

  function circle(x, y, r) {
    context.beginPath();
    context.arc(x, y, r, 0, Math.PI * 2);
  }

  /** The toolbelt's clickable zones, in field pixels (also the draw layout). */
  function beltZones() {
    const zones = [];
    let x = 16;
    for (const tool of TOOLS) {
      zones.push({ kind: 'tool', tool, x, y: BELT.top + 12, w: 96, h: 76 });
      x += 104;
    }
    x += 8;
    for (const key of CROP_KEYS) {
      zones.push({ kind: 'seed', seed: key, x, y: BELT.top + 12, w: 84, h: 76 });
      x += 90;
    }
    zones.push({ kind: 'shop', x: 1010, y: BELT.top + 12, w: 118, h: 76 });
    zones.push({ kind: 'sleep', x: 1140, y: BELT.top + 12, w: 124, h: 76 });
    return zones;
  }

  /** What a field point hits: a belt zone, a plot, the pond, or nothing. */
  function hitTest(fx, fy) {
    if (fy >= BELT.top) {
      for (const z of beltZones()) {
        if (fx >= z.x && fx < z.x + z.w && fy >= z.y && fy < z.y + z.h) return z;
      }
      return { kind: 'belt' };
    }
    const plot = plotAt(fx, fy);
    if (plot !== -1) return { kind: 'plot', index: plot };
    const dx = (fx - POND.x) / POND.rx;
    const dy = (fy - POND.y) / POND.ry;
    if (dx * dx + dy * dy <= 1) return { kind: 'pond' };
    return { kind: 'none' };
  }

  function drawGrass(state) {
    context.fillStyle = PALETTE.grass;
    context.fillRect(0, HUD.height, FIELD.width, BELT.top - HUD.height);
    // Mown stripes and speckles, fixed so the lawn never shimmers.
    for (let i = 0; i < 8; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassLight : PALETTE.grassDark;
      context.globalAlpha = 0.25;
      context.fillRect(0, HUD.height + i * 62, FIELD.width, 31);
    }
    context.globalAlpha = 1;
    // Decorative flowers along the fence, placed by a fixed hash of their
    // index so the lawn never shimmers between frames.
    const colors = ['#ff8fb3', '#ffd94d', '#c9a7ff', '#ffffff'];
    for (let i = 0; i < 26; i += 1) {
      const fx = 24 + ((i * 47) % 1232);
      const fy = HUD.height + 18 + ((i * 31) % 14);
      context.fillStyle = colors[i % colors.length];
      circle(fx, fy, 3);
      context.fill();
      context.fillStyle = '#3f8f3a';
      context.fillRect(fx - 1, fy + 3, 2, 6);
    }
    // The fence around the garden.
    context.fillStyle = PALETTE.fence;
    context.fillRect(8, HUD.height + 6, FIELD.width - 16, 8);
    context.fillRect(8, BELT.top - 14, FIELD.width - 16, 8);
    context.fillRect(8, HUD.height + 6, 8, BELT.top - HUD.height - 20);
    context.fillRect(FIELD.width - 16, HUD.height + 6, 8, BELT.top - HUD.height - 20);
    context.fillStyle = PALETTE.fenceDark;
    for (let x = 20; x < FIELD.width - 20; x += 46) {
      context.fillRect(x, HUD.height + 2, 6, 16);
      context.fillRect(x, BELT.top - 18, 6, 16);
    }
  }

  function drawPond(state) {
    context.fillStyle = PALETTE.pondDark;
    context.beginPath();
    context.ellipse(POND.x, POND.y, POND.rx + 6, POND.ry + 6, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = PALETTE.pond;
    context.beginPath();
    context.ellipse(POND.x, POND.y, POND.rx, POND.ry, 0, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,255,255,0.5)';
    context.lineWidth = 2;
    context.beginPath();
    context.ellipse(POND.x - 18, POND.y - 12, 34, 12, -0.3, 0, Math.PI * 2);
    context.stroke();
    context.beginPath();
    context.ellipse(POND.x + 22, POND.y + 14, 26, 9, 0.2, 0, Math.PI * 2);
    context.stroke();
    // Cattails at the pond's edge.
    context.strokeStyle = '#2f7d32';
    context.lineWidth = 3;
    for (const [cx, cy] of [[POND.x - 78, POND.y - 34], [POND.x - 66, POND.y - 44], [POND.x + 74, POND.y - 40]]) {
      context.beginPath();
      context.moveTo(cx, cy + 18);
      context.lineTo(cx, cy - 14);
      context.stroke();
      context.fillStyle = '#6d4c2f';
      context.fillRect(cx - 3, cy - 22, 6, 12);
    }
    text('Pond — refill can', POND.x, POND.y + POND.ry + 22, 13, PALETTE.text, 'center');
  }

  function drawShed() {
    context.fillStyle = '#b07a45';
    context.fillRect(SHED.x, SHED.y, SHED.w, SHED.h);
    context.fillStyle = '#8a5a2e';
    context.beginPath();
    context.moveTo(SHED.x - 8, SHED.y);
    context.lineTo(SHED.x + SHED.w / 2, SHED.y - 34);
    context.lineTo(SHED.x + SHED.w + 8, SHED.y);
    context.closePath();
    context.fill();
    context.fillStyle = '#5d3a1a';
    context.fillRect(SHED.x + SHED.w / 2 - 18, SHED.y + 44, 36, 66);
    context.fillStyle = '#ffd94d';
    circle(SHED.x + SHED.w / 2 + 12, SHED.y + 76, 3);
    context.fill();
    text('Tool shed', SHED.x + SHED.w / 2, SHED.y + SHED.h + 20, 13, PALETTE.text, 'center');
    text('Shop: press B', SHED.x + SHED.w / 2, SHED.y + SHED.h + 38, 12, PALETTE.muted, 'center');
  }

  function drawPlot(plot, index, hover) {
    const c = plotCentre(index);
    const half = BEDS.plot / 2 - 4;
    const wet = plot.moisture >= 0.5;
    context.fillStyle = plot.tilled ? (wet ? PALETTE.soilWet : PALETTE.soil) : PALETTE.grassDark;
    roundRect(c.x - half, c.y - half, half * 2, half * 2, 10);
    context.fill();
    if (plot.tilled) {
      context.strokeStyle = wet ? PALETTE.soilWetDark : PALETTE.soilDark;
      context.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        context.beginPath();
        context.moveTo(c.x - half + 8, c.y + i * 18);
        context.lineTo(c.x + half - 8, c.y + i * 18);
        context.stroke();
      }
      if (wet) {
        context.fillStyle = 'rgba(255,255,255,0.25)';
        circle(c.x - half + 12, c.y - half + 10, 3);
        context.fill();
        circle(c.x + half - 18, c.y - half + 16, 2);
        context.fill();
      }
    }
    if (hover) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      roundRect(c.x - half, c.y - half, half * 2, half * 2, 10);
      context.stroke();
    }
    if (plot.weed) drawWeed(c.x, c.y);
    if (plot.crop !== null) drawCrop(plot.crop, c.x, c.y);
  }

  function drawWeed(x, y) {
    context.strokeStyle = '#2f7d32';
    context.lineWidth = 3;
    for (const dx of [-14, -5, 5, 14]) {
      context.beginPath();
      context.moveTo(x + dx, y + 14);
      context.quadraticCurveTo(x + dx * 1.4, y - 6, x + dx * 1.8, y - 18);
      context.stroke();
    }
  }

  function drawCrop(crop, x, y) {
    const def = CROPS[crop.kind];
    const stage = stageOf(crop);
    const wilt = crop.wilted;
    const leaf = wilt ? '#7a8a6a' : def.leaf;
    const tilt = wilt ? 0.35 : 0;
    context.save();
    context.translate(x, y + 16);
    context.rotate(tilt);
    if (stage === 0) {
      // Seeds: three dots in the soil.
      context.fillStyle = '#e8dcc0';
      for (const dx of [-12, 0, 12]) {
        circle(dx, -4, 3);
        context.fill();
      }
    } else if (stage === 1) {
      // Sprout: two small leaves.
      context.strokeStyle = leaf;
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -14);
      context.stroke();
      context.fillStyle = leaf;
      context.beginPath();
      context.ellipse(-7, -14, 7, 4, -0.5, 0, Math.PI * 2);
      context.ellipse(7, -14, 7, 4, 0.5, 0, Math.PI * 2);
      context.fill();
    } else if (stage === 2) {
      // Growing: a leafy stem.
      context.strokeStyle = leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -26);
      context.stroke();
      context.fillStyle = leaf;
      for (const [lx, ly, r] of [[-11, -12, 8], [11, -18, 8], [0, -28, 7]]) {
        context.beginPath();
        context.ellipse(lx, ly, r, r * 0.55, lx < 0 ? -0.5 : 0.5, 0, Math.PI * 2);
        context.fill();
      }
    } else if (stage === 3) {
      // Budding: full leaves and a bud of the crop's colour.
      context.strokeStyle = leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -30);
      context.stroke();
      context.fillStyle = leaf;
      for (const [lx, ly, r] of [[-14, -14, 10], [14, -20, 10], [-8, -30, 8], [10, -32, 8]]) {
        context.beginPath();
        context.ellipse(lx, ly, r, r * 0.55, lx < 0 ? -0.5 : 0.5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = def.sprout;
      circle(0, -38, 7);
      context.fill();
    } else {
      // Mature: the crop itself, drawn per kind.
      drawMature(crop.kind, def, leaf);
    }
    context.restore();
    if (crop.aphids) {
      context.fillStyle = '#2b2b2b';
      for (const [ax, ay] of [[-8, -34], [4, -28], [10, -38]]) {
        circle(x + ax, y + ay, 2.5);
        context.fill();
      }
      text('!', x + 20, y - 34, 18, PALETTE.red, 'center');
    }
    if (isMature(crop)) {
      // A soft glow so ripe crops call out to be picked.
      context.strokeStyle = 'rgba(255,217,77,0.9)';
      context.lineWidth = 2;
      context.setLineDash([6, 5]);
      circle(x, y, BEDS.plot / 2 - 6);
      context.stroke();
      context.setLineDash([]);
    }
  }

  function drawMature(kind, def, leaf) {
    context.fillStyle = leaf;
    if (kind === 'sunpetal') {
      context.strokeStyle = leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -30);
      context.stroke();
      for (const [lx, ly] of [[-12, -16], [12, -20]]) {
        context.beginPath();
        context.ellipse(lx, ly, 9, 5, lx < 0 ? -0.5 : 0.5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = def.ripe;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        context.beginPath();
        context.ellipse(Math.cos(a) * 12, -38 + Math.sin(a) * 12, 7, 7, 0, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = '#8a5a00';
      circle(0, -38, 8);
      context.fill();
    } else if (kind === 'carrot') {
      context.strokeStyle = leaf;
      context.lineWidth = 3;
      for (const dx of [-8, 0, 8]) {
        context.beginPath();
        context.moveTo(dx, -6);
        context.quadraticCurveTo(dx * 1.6, -22, dx * 2, -30);
        context.stroke();
      }
      context.fillStyle = def.ripe;
      context.beginPath();
      context.moveTo(-13, -6);
      context.lineTo(13, -6);
      context.lineTo(0, 16);
      context.closePath();
      context.fill();
      context.strokeStyle = '#d35400';
      context.lineWidth = 2;
      for (const ly of [0, 6]) {
        context.beginPath();
        context.moveTo(-7, ly);
        context.lineTo(7, ly);
        context.stroke();
      }
    } else if (kind === 'moonberry') {
      context.strokeStyle = leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, 0);
      context.lineTo(0, -26);
      context.stroke();
      context.fillStyle = leaf;
      for (const [lx, ly] of [[-13, -14], [13, -18], [0, -28]]) {
        context.beginPath();
        context.ellipse(lx, ly, 9, 5, lx < 0 ? -0.5 : 0.5, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = def.ripe;
      for (const [bx, by] of [[-10, -34], [8, -38], [0, -28], [14, -28]]) {
        circle(bx, by, 6);
        context.fill();
      }
      context.fillStyle = '#e8d5ff';
      circle(-12, -36, 2);
      context.fill();
      circle(6, -40, 2);
      context.fill();
    } else if (kind === 'pumpkin') {
      context.fillStyle = leaf;
      for (const [lx, ly] of [[-16, -8], [16, -10]]) {
        context.beginPath();
        context.ellipse(lx, ly, 11, 6, lx < 0 ? -0.4 : 0.4, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = def.ripe;
      context.beginPath();
      context.ellipse(0, -12, 24, 18, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#b34a00';
      context.lineWidth = 2;
      for (const dx of [-10, 0, 10]) {
        context.beginPath();
        context.ellipse(dx, -12, 5, 17, 0, 0, Math.PI * 2);
        context.stroke();
      }
      context.strokeStyle = '#2f7d32';
      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(0, -28);
      context.quadraticCurveTo(4, -36, 10, -36);
      context.stroke();
    } else {
      // Dewmelon: a big striped melon on a vine.
      context.strokeStyle = leaf;
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(0, 0);
      context.quadraticCurveTo(-18, -10, -24, -22);
      context.stroke();
      context.fillStyle = def.ripe;
      context.beginPath();
      context.ellipse(6, -12, 22, 16, 0, 0, Math.PI * 2);
      context.fill();
      context.strokeStyle = '#1d6b33';
      context.lineWidth = 3;
      for (const dx of [-4, 6, 16]) {
        context.beginPath();
        context.moveTo(dx, -27);
        context.quadraticCurveTo(dx + 2, -12, dx, 3);
        context.stroke();
      }
      context.fillStyle = leaf;
      context.beginPath();
      context.ellipse(-24, -24, 9, 5, -0.5, 0, Math.PI * 2);
      context.fill();
    }
  }

  function drawGardener(state) {
    const g = state.gardener;
    const bob = g.moving ? Math.sin(performance.now() / 90) * 2 : 0;
    context.save();
    context.translate(g.x, g.y + bob);
    // Shadow.
    context.fillStyle = 'rgba(0,0,0,0.18)';
    context.beginPath();
    context.ellipse(0, 16, 20, 7, 0, 0, Math.PI * 2);
    context.fill();
    // Legs and overalls.
    context.fillStyle = '#3a6ea5';
    context.fillRect(-11, 2, 9, 14);
    context.fillRect(2, 2, 9, 14);
    context.fillStyle = '#5b8fd6';
    roundRect(-13, -12, 26, 16, 5);
    context.fill();
    // Arms.
    context.strokeStyle = '#e8b98a';
    context.lineWidth = 5;
    context.beginPath();
    context.moveTo(-12, -8);
    context.lineTo(-16, 4);
    context.moveTo(12, -8);
    context.lineTo(16, 4);
    context.stroke();
    // Head and straw hat.
    context.fillStyle = '#f2c79b';
    circle(0, -22, 11);
    context.fill();
    context.fillStyle = '#e8c96a';
    context.beginPath();
    context.ellipse(0, -28, 17, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.ellipse(0, -32, 10, 5, 0, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = '#c98f2e';
    context.fillRect(-10, -32, 20, 3);
    // The tool in hand, on the facing side.
    const handX = 18 * g.facing;
    if (g.tool === 'water') drawWateringCan(handX, 0);
    else if (g.tool === 'hoe') drawHoe(handX, 0);
    else if (g.tool === 'harvest') drawBasket(handX, 2);
    else drawSeedPouch(handX, 0);
    context.restore();
  }

  function drawWateringCan(x, y) {
    context.fillStyle = '#7fb3d5';
    roundRect(x - 9, y - 14, 18, 20, 4);
    context.fill();
    context.strokeStyle = '#5a8fb0';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(x - 9, y - 6, 8, Math.PI * 0.6, Math.PI * 1.5);
    context.stroke();
    context.beginPath();
    context.moveTo(x + 9, y - 10);
    context.lineTo(x + 20, y + 2);
    context.stroke();
    context.fillStyle = '#5a8fb0';
    circle(x + 21, y + 3, 3);
    context.fill();
    // Droplets falling from the spout when the can is being used.
    context.fillStyle = PALETTE.water;
    for (const [dx, dy] of [[24, 8], [27, 14], [22, 18]]) {
      circle(x + dx, y + dy, 2);
      context.fill();
    }
  }

  function drawHoe(x, y) {
    context.strokeStyle = '#8a6a3e';
    context.lineWidth = 4;
    context.beginPath();
    context.moveTo(x, y - 22);
    context.lineTo(x, y + 6);
    context.stroke();
    context.fillStyle = '#9aa0a6';
    context.beginPath();
    context.moveTo(x - 8, y + 4);
    context.lineTo(x + 8, y + 4);
    context.lineTo(x + 5, y + 12);
    context.lineTo(x - 5, y + 12);
    context.closePath();
    context.fill();
  }

  function drawBasket(x, y) {
    context.fillStyle = '#b07a45';
    context.beginPath();
    context.moveTo(x - 10, y - 6);
    context.lineTo(x + 10, y - 6);
    context.lineTo(x + 7, y + 8);
    context.lineTo(x - 7, y + 8);
    context.closePath();
    context.fill();
    context.strokeStyle = '#8a5a2e';
    context.lineWidth = 2;
    context.beginPath();
    context.arc(x, y - 6, 9, Math.PI, 0);
    context.stroke();
  }

  function drawSeedPouch(x, y) {
    context.fillStyle = '#c9a86a';
    roundRect(x - 8, y - 12, 16, 18, 4);
    context.fill();
    context.fillStyle = '#8a6a3e';
    context.fillRect(x - 8, y - 12, 16, 4);
  }

  function drawParticles(state) {
    for (const p of state.particles) {
      context.globalAlpha = Math.max(0, p.life / p.max);
      context.fillStyle = p.color;
      circle(p.x, p.y, p.size);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawHud(state) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, 0, FIELD.width, HUD.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, HUD.height - 4, FIELD.width, 4);
    // Season calendar: seven day cells, the season's name and its goal.
    text(`${SEASONS[state.season]}  ·  Season ${state.season + 1} of 4`, 16, 30, 22, PALETTE.text);
    for (let d = 0; d < DAYS_PER_SEASON; d += 1) {
      const x = 16 + d * 34;
      const y = 44;
      const done = d < state.dayInSeason - 1;
      const current = d === state.dayInSeason - 1;
      context.fillStyle = current ? '#ffd94d' : done ? '#cfe8b8' : '#ffffff';
      roundRect(x, y, 28, 28, 6);
      context.fill();
      context.strokeStyle = PALETTE.panelEdge;
      context.lineWidth = 1.5;
      roundRect(x, y, 28, 28, 6);
      context.stroke();
      text(String(d + 1), x + 14, y + 20, 15, current ? PALETTE.text : PALETTE.muted, 'center');
      if (done) text('✓', x + 14, y + 20, 15, '#2f7d32', 'center');
    }
    text(`Goal: earn ${seasonGoal(state)} coins this season`, 16, 96, 14, PALETTE.muted);
    // Weather and day.
    text(`${WEATHER_ICONS[state.weather]} ${state.weather}`, 300, 30, 18, PALETTE.text);
    text(dayLabel(state.day), 300, 58, 18, PALETTE.text);
    text(`of ${DAYS_PER_SEASON * 4} days`, 300, 82, 13, PALETTE.muted);
    // Coins and season earnings.
    text(coinsLabel(state.coins), 470, 32, 24, '#8a6a00');
    text(`earned ${state.earnedThisSeason} / ${seasonGoal(state)} this season`, 470, 58, 14, PALETTE.muted);
    text(`harvested ${state.harvestedTotal} crops · best ${state.best}`, 470, 82, 13, PALETTE.muted);
    // Energy bar.
    text('Energy', 700, 30, 16, PALETTE.text);
    context.fillStyle = '#e0d5bd';
    roundRect(700, 38, 180, 16, 8);
    context.fill();
    context.fillStyle = state.gardener.energy > 25 ? PALETTE.energy : PALETTE.red;
    roundRect(700, 38, 180 * (state.gardener.energy / ENERGY.max), 16, 8);
    context.fill();
    text(`${state.gardener.energy}`, 890, 52, 14, PALETTE.text);
    // Water tank.
    text('💧 Can', 700, 82, 16, PALETTE.text);
    context.fillStyle = '#e0d5bd';
    roundRect(760, 70, 120, 14, 7);
    context.fill();
    context.fillStyle = PALETTE.water;
    roundRect(760, 70, 120 * (state.gardener.tank / TANK_MAX), 14, 7);
    context.fill();
    text(`${state.gardener.tank}/${TANK_MAX}`, 890, 82, 14, PALETTE.text);
    // Title on the right.
    text('Bramblewick Garden', 1264, 34, 22, PALETTE.text, 'right');
    text('WASD move · click a plot to use your tool', 1264, 60, 13, PALETTE.muted, 'right');
    text('E sleep · B shop · Q tool · M mute', 1264, 82, 13, PALETTE.muted, 'right');
  }

  function drawBelt(state, hover) {
    context.fillStyle = PALETTE.hud;
    context.fillRect(0, BELT.top, FIELD.width, BELT.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BELT.top, FIELD.width, 4);
    for (const z of beltZones()) {
      const isTool = z.kind === 'tool';
      const active = isTool ? state.gardener.tool === z.tool : state.gardener.tool === 'seeds' && state.gardener.seedKind === z.seed;
      const isHover = hover !== null && hover.kind === z.kind && (z.tool === hover.tool || z.seed === hover.seed);
      context.fillStyle = active ? '#ffe9a8' : isHover ? '#f3ead2' : '#ffffff';
      roundRect(z.x, z.y, z.w, z.h, 10);
      context.fill();
      context.strokeStyle = active ? '#e8a91c' : PALETTE.panelEdge;
      context.lineWidth = active ? 3 : 1.5;
      roundRect(z.x, z.y, z.w, z.h, 10);
      context.stroke();
      if (isTool) {
        text(TOOL_ICONS[z.tool], z.x + z.w / 2, z.y + 34, 26, PALETTE.text, 'center');
        text(TOOL_LABELS[z.tool], z.x + z.w / 2, z.y + 58, 13, PALETTE.text, 'center');
        text(`[${TOOLS.indexOf(z.tool) + 1}]`, z.x + z.w / 2, z.y + 72, 11, PALETTE.muted, 'center');
      } else if (z.kind === 'seed') {
        const def = CROPS[z.seed];
        const count = state.seeds[z.seed];
        context.fillStyle = def.ripe;
        circle(z.x + z.w / 2, z.y + 20, 9);
        context.fill();
        context.fillStyle = def.leaf;
        context.beginPath();
        context.ellipse(z.x + z.w / 2 - 8, z.y + 12, 5, 3, -0.5, 0, Math.PI * 2);
        context.fill();
        text(def.name, z.x + z.w / 2, z.y + 44, 12, PALETTE.text, 'center');
        text(`×${count}  ·  ${def.seed}c`, z.x + z.w / 2, z.y + 60, 12, count > 0 ? PALETTE.text : PALETTE.red, 'center');
        text(`sells ${sellValue(z.seed, state.season)}c${def.season === state.season ? ' ★' : ''}`, z.x + z.w / 2, z.y + 73, 10, PALETTE.muted, 'center');
      } else if (z.kind === 'shop') {
        text('🏪', z.x + z.w / 2, z.y + 34, 26, PALETTE.text, 'center');
        text('Seed shop', z.x + z.w / 2, z.y + 58, 13, PALETTE.text, 'center');
        text('[B]', z.x + z.w / 2, z.y + 72, 11, PALETTE.muted, 'center');
      } else if (z.kind === 'sleep') {
        text('🌙', z.x + z.w / 2, z.y + 34, 26, PALETTE.text, 'center');
        text('Sleep', z.x + z.w / 2, z.y + 58, 13, PALETTE.text, 'center');
        text('[E]', z.x + z.w / 2, z.y + 72, 11, PALETTE.muted, 'center');
      }
    }
    // Harvest tally, tucked at the belt's right edge is crowded — put it under the tools.
    const harvestLine = CROP_KEYS.map((k) => `${CROPS[k].name} ×${state.harvest[k]}`).join('   ');
    text(`Harvest basket:  ${harvestLine}`, 16, BELT.top + 104, 13, PALETTE.muted);
  }

  function drawMessages(state) {
    const shown = state.messages.slice(-3);
    shown.forEach((msg, i) => {
      const y = BELT.top - 16 - (shown.length - 1 - i) * 22;
      text(msg, 16, y, 14, '#ffffff');
    });
  }

  function drawShop(state) {
    context.fillStyle = 'rgba(40,30,15,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 760;
    const h = 420;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 16);
    context.stroke();
    text('🏪  Bramblewick Seed Shop', x + 28, y + 44, 26, PALETTE.text);
    text(`Your coins: ${state.coins}`, x + w - 28, y + 44, 20, '#8a6a00', 'right');
    text('Click a crop to buy one seed. In-season crops grow half a day faster and sell for half again.', x + 28, y + 74, 14, PALETTE.muted);
    CROP_KEYS.forEach((key, i) => {
      const def = CROPS[key];
      const rowY = y + 100 + i * 58;
      context.fillStyle = i % 2 === 0 ? '#fdf3d8' : '#ffffff';
      roundRect(x + 20, rowY, w - 40, 48, 8);
      context.fill();
      context.fillStyle = def.ripe;
      circle(x + 48, rowY + 24, 11);
      context.fill();
      text(def.name, x + 70, rowY + 30, 18, PALETTE.text);
      text(def.blurb, x + 230, rowY + 30, 14, PALETTE.muted);
      text(`seed ${def.seed}c · sells ${sellValue(key, state.season)}c · ${def.days}d`, x + w - 200, rowY + 30, 14, PALETTE.text, 'right');
      text(`you have ${state.seeds[key]}`, x + w - 28, rowY + 30, 14, PALETTE.muted, 'right');
      if (def.season === state.season) text('★ in season', x + 70, rowY + 46, 12, '#c98f2e');
    });
    text('Press B or Esc to close the shop', x + w / 2, y + h - 18, 14, PALETTE.muted, 'center');
  }

  function drawDaySummary(state) {
    const s = state.daySummary;
    context.fillStyle = 'rgba(40,30,15,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 620;
    const h = 360;
    const x = (FIELD.width - w) / 2;
    const y = (FIELD.height - h) / 2;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 16);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 16);
    context.stroke();
    const title = s.seasonChanged ? `🍂 ${SEASONS[state.season]} has arrived!` : `🌙 Night of day ${state.day - 1}`;
    text(title, x + w / 2, y + 48, 26, PALETTE.text, 'center');
    const lines = [
      `${s.grew} crop${s.grew === 1 ? '' : 's'} grew a stage${s.rain ? ' — the rain watered every bed' : ''}`,
      s.wilted > 0 ? `${s.wilted} crop${s.wilted === 1 ? '' : 's'} wilted from thirst — water them!` : 'No crop went thirsty.',
      s.weeds > 0 ? `${s.weeds} weed${s.weeds === 1 ? '' : 's'} sprouted overnight.` : 'No new weeds.',
      s.aphids > 0 ? 'Aphids visited a crop — brush them off with the hoe.' : '',
      s.goal ? `Season goal met! Bonus +${s.bonus} coins. 🎉` : '',
    ].filter(Boolean);
    lines.forEach((line, i) => text(line, x + w / 2, y + 96 + i * 30, 16, PALETTE.text, 'center'));
    text(`Day ${state.day} · ${SEASONS[state.season]} · ${state.weather}`, x + w / 2, y + h - 64, 16, PALETTE.muted, 'center');
    text('Press Enter or click to start the new day', x + w / 2, y + h - 30, 15, PALETTE.text, 'center');
  }

  function drawTitle(state) {
    context.fillStyle = 'rgba(40,30,15,0.45)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 680;
    const h = 380;
    const x = (FIELD.width - w) / 2;
    const y = 150;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 18);
    context.stroke();
    text('🌻 Bramblewick Garden 🌻', x + w / 2, y + 56, 34, PALETTE.text, 'center');
    text('A pocket garden, four seasons, one watering can.', x + w / 2, y + 92, 16, PALETTE.muted, 'center');
    const lines = [
      'Till the beds with the hoe, plant seeds, keep them watered.',
      'Crops grow overnight — but only if their soil was wet.',
      'Harvest ripe crops to sell them. In-season crops pay half again.',
      'Weeds sprout each morning; aphids visit. The hoe fixes both.',
      'Meet each season’s coin goal to earn a bonus. 28 days, then harvest festival!',
    ];
    lines.forEach((line, i) => text(line, x + w / 2, y + 136 + i * 28, 15, PALETTE.text, 'center'));
    text('WASD / arrows to walk · click a plot to use your tool', x + w / 2, y + 292, 15, PALETTE.text, 'center');
    text('1–4 tools · 5 seeds · E sleep · B shop · P pause', x + w / 2, y + 320, 14, PALETTE.muted, 'center');
    text('Press Enter or click to start planting', x + w / 2, y + 356, 16, '#2f7d32', 'center');
  }

  function drawPaused() {
    context.fillStyle = 'rgba(40,30,15,0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    text('Paused', FIELD.width / 2, FIELD.height / 2 - 10, 40, '#ffffff', 'center');
    text('Press P to keep gardening', FIELD.width / 2, FIELD.height / 2 + 30, 16, '#ffffff', 'center');
  }

  function drawGameOver(state) {
    context.fillStyle = 'rgba(40,30,15,0.6)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const w = 680;
    const h = 400;
    const x = (FIELD.width - w) / 2;
    const y = 150;
    context.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 18);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    roundRect(x, y, w, h, 18);
    context.stroke();
    text('🎃 Harvest Festival! 🎃', x + w / 2, y + 58, 34, PALETTE.text, 'center');
    text('Four seasons of Bramblewick Garden are done.', x + w / 2, y + 94, 16, PALETTE.muted, 'center');
    text(`Coins earned: ${state.earnedTotal}`, x + w / 2, y + 150, 24, '#8a6a00', 'center');
    text(`Crops harvested: ${state.harvestedTotal}`, x + w / 2, y + 186, 20, PALETTE.text, 'center');
    const goals = state.goalMet.filter(Boolean).length;
    text(`Season goals met: ${goals} of 4`, x + w / 2, y + 220, 20, PALETTE.text, 'center');
    const bestLine = state.earnedTotal >= state.best && state.earnedTotal > 0 ? 'A new best harvest! 🌻' : `Best harvest: ${state.best} coins`;
    text(bestLine, x + w / 2, y + 262, 18, '#2f7d32', 'center');
    text('Press Enter to plant a new garden', x + w / 2, y + 330, 16, PALETTE.text, 'center');
  }

  function draw(state, screen, hover) {
    resize();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawGrass(state);
    drawPond(state);
    drawShed();
    state.plots.forEach((plot, i) => drawPlot(plot, i, hover !== null && hover.kind === 'plot' && hover.index === i));
    drawGardener(state);
    drawParticles(state);
    drawHud(state);
    drawBelt(state, hover);
    drawMessages(state);
    if (state.shopOpen) drawShop(state);
    else if (state.daySummary !== null) drawDaySummary(state);
    if (screen === SCREEN_TITLE) drawTitle(state);
    else if (screen === SCREEN_PAUSED) drawPaused();
    else if (screen === SCREEN_OVER) drawGameOver(state);
  }

  return { draw, resize, toField, hitTest, beltZones };
}
