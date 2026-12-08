// Dynamic stadium weather system: Clear Dusk, Floodlight Rain, and Golden Sunset atmospheres.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';

export const WEATHERS = [
  {
    id: 'dusk',
    label: 'CLEAR DUSK',
    skyTop: '#070d1e',
    skyMid: '#122042',
    skyLow: '#1e2948',
    horizonGlow: 'rgba(251, 191, 36, 0.17)',
    beamColor: 'rgba(254, 249, 195, 0.12)',
    grassDark: '#267a3f',
    grassLight: '#2d8b48',
    apronColor: '#19572e',
    groundDragMul: 1.0,
    rainCount: 0,
  },
  {
    id: 'rain',
    label: 'FLOODLIGHT RAIN',
    skyTop: '#050a16',
    skyMid: '#0e1b33',
    skyLow: '#172942',
    horizonGlow: 'rgba(56, 189, 248, 0.18)',
    beamColor: 'rgba(186, 230, 253, 0.16)',
    grassDark: '#1e6939',
    grassLight: '#247843',
    apronColor: '#134627',
    groundDragMul: 0.84,
    rainCount: 150,
  },
  {
    id: 'sunset',
    label: 'GOLDEN SUNSET',
    skyTop: '#161233',
    skyMid: '#3a224d',
    skyLow: '#69344f',
    horizonGlow: 'rgba(251, 146, 60, 0.30)',
    beamColor: 'rgba(253, 224, 71, 0.14)',
    grassDark: '#2a7d3c',
    grassLight: '#338f47',
    apronColor: '#1d592b',
    groundDragMul: 1.02,
    rainCount: 0,
  },
];

export function createWeatherState(weatherIdx, rng) {
  const preset = WEATHERS[weatherIdx] || WEATHERS[0];
  const drops = [];
  for (let i = 0; i < preset.rainCount; i += 1) {
    drops.push({
      x: rng.range(0, CANVAS_WIDTH + 140),
      y: rng.range(0, CANVAS_HEIGHT),
      len: rng.range(14, 26),
      speed: rng.range(640, 880),
      alpha: rng.range(0.18, 0.44),
    });
  }
  return { index: weatherIdx, preset, drops, splashes: [] };
}

export function stepWeather(weather, dt, rng) {
  if (!weather || weather.drops.length === 0) return;
  for (const d of weather.drops) {
    d.x -= d.speed * 0.24 * dt;
    d.y += d.speed * dt;
    if (d.y > CANVAS_HEIGHT) {
      d.y = -20;
      d.x = rng.range(0, CANVAS_WIDTH + 160);
    }
    if (d.x < -30) d.x += CANVAS_WIDTH + 160;
  }
  if (rng.next() < 0.45) {
    weather.splashes.push({
      x: rng.range(90, CANVAS_WIDTH - 90),
      y: rng.range(210, 625),
      age: 0,
      life: 0.24,
    });
  }
  for (let i = weather.splashes.length - 1; i >= 0; i -= 1) {
    weather.splashes[i].age += dt;
    if (weather.splashes[i].age >= weather.splashes[i].life) weather.splashes.splice(i, 1);
  }
}

export function renderWeatherEffects(ctx, weather) {
  if (!weather || weather.drops.length === 0) return;
  ctx.save();
  // Subtle wet turf sheen under floodlights
  const wet = ctx.createRadialGradient(CANVAS_WIDTH * 0.5, 390, 40, CANVAS_WIDTH * 0.5, 410, 520);
  wet.addColorStop(0, 'rgba(186, 230, 253, 0.09)');
  wet.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = wet;
  ctx.fillRect(0, 180, CANVAS_WIDTH, 470);

  // Turf rain splash rings
  for (const sp of weather.splashes) {
    const t = sp.age / sp.life;
    ctx.strokeStyle = `rgba(224, 242, 254, ${((1 - t) * 0.35).toFixed(2)})`;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.ellipse(sp.x, sp.y, 2 + t * 7, 1 + t * 3.5, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Diagonal rain streaks catching stadium floodlights
  ctx.lineWidth = 1.15;
  ctx.lineCap = 'round';
  for (const d of weather.drops) {
    ctx.strokeStyle = `rgba(219, 234, 254, ${d.alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.moveTo(d.x, d.y);
    ctx.lineTo(d.x - d.len * 0.24, d.y + d.len);
    ctx.stroke();
  }
  ctx.restore();
}
