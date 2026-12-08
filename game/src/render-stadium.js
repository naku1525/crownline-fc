// 2.5D broadcast stadium renderer: weather sky, roof jumbotron, VIP skyboxes, reactive crowd, textured turf.

import { AD_BOARDS, CANVAS_HEIGHT, CANVAS_WIDTH, PITCH } from './config.js';
import { formatMatchClock } from './match.js';
import { projectPoint3D } from './physics.js';
import { createSeededRng, lerp } from './rng.js';
import { WEATHERS } from './weather.js';

let cachedGrassPattern = null;

function getGrassPattern(ctx) {
  if (cachedGrassPattern) return cachedGrassPattern;
  const tile = document.createElement('canvas');
  tile.width = 96;
  tile.height = 96;
  const g = tile.getContext('2d');
  const rng = createSeededRng(707);
  for (let i = 0; i < 420; i += 1) {
    const x = rng.range(0, 96);
    const y = rng.range(0, 96);
    const bright = rng.next() > 0.5;
    g.fillStyle = bright ? 'rgba(255, 255, 255, 0.045)' : 'rgba(6, 28, 14, 0.06)';
    g.fillRect(x, y, rng.range(1, 2.5), rng.range(1, 3.2));
  }
  cachedGrassPattern = ctx.createPattern(tile, 'repeat');
  return cachedGrassPattern;
}

export function createCrowdData(rng, homeClub, awayClub) {
  const fans = [];
  const neutral = ['#cbd5e1', '#94a3b8', '#f8fafc', '#334155', '#e2e8f0'];

  // Upper deck (3 rows)
  for (let row = 0; row < 3; row += 1) {
    const count = 88;
    const baseY = 58 + row * 17;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const x = lerp(42, CANVAS_WIDTH - 42, t) + rng.range(-3.5, 3.5);
      const y = baseY + Math.sin(t * Math.PI) * -5 + rng.range(-1.8, 1.8);
      const isHome = t < 0.52;
      const isAway = t > 0.60;
      let shirt = neutral[i % neutral.length];
      let team = -1;
      if (isHome && rng.next() < 0.75) {
        shirt = rng.next() < 0.76 ? homeClub.primary : homeClub.secondary;
        team = 0;
      } else if (isAway && rng.next() < 0.75) {
        shirt = rng.next() < 0.76 ? awayClub.primary : awayClub.secondary;
        team = 1;
      }
      fans.push({
        x, y, shirt, team,
        skin: rng.pick(['#efc5a5', '#d89b72', '#a86b48', '#f2d0b6', '#72462b']),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.28,
        scale: 0.76 + row * 0.08,
      });
    }
  }

  // Lower terrace below VIP skyboxes (2 dense rows)
  for (let row = 0; row < 2; row += 1) {
    const count = 94;
    const baseY = 128 + row * 11;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const x = lerp(36, CANVAS_WIDTH - 36, t) + rng.range(-2.5, 2.5);
      const y = baseY + rng.range(-1.2, 1.2);
      const isHome = t < 0.52;
      const shirt = rng.next() < 0.76
        ? (isHome ? homeClub.primary : awayClub.primary)
        : (isHome ? homeClub.secondary : awayClub.secondary);
      fans.push({
        x, y, shirt, team: isHome ? 0 : 1,
        skin: rng.pick(['#efc5a5', '#d89b72', '#a86b48', '#f2d0b6', '#72462b']),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.34,
        scale: 1.02 + row * 0.06,
      });
    }
  }
  return fans;
}

export function renderStadiumBackdrop(ctx, match) {
  const wp = (match.weather && match.weather.preset) || WEATHERS[0];

  // Dynamic weather sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 195);
  sky.addColorStop(0, wp.skyTop);
  sky.addColorStop(0.55, wp.skyMid);
  sky.addColorStop(1, wp.skyLow);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 200);

  // Horizon stadium glow
  const glow = ctx.createRadialGradient(CANVAS_WIDTH * 0.5, 160, 50, CANVAS_WIDTH * 0.5, 160, 690);
  glow.addColorStop(0, wp.horizonGlow);
  glow.addColorStop(1, 'rgba(7, 13, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 205);

  // Sweeping stadium roof truss canopy
  ctx.fillStyle = '#0a1224';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CANVAS_WIDTH, 0);
  ctx.lineTo(CANVAS_WIDTH, 42);
  ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 20, 0, 42);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 42);
  ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 20, CANVAS_WIDTH, 42);
  ctx.stroke();

  // Four stadium floodlight banks
  for (const tx of [175, 435, 845, 1105]) {
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(tx - 4, 3, 8, 25);
    ctx.fillStyle = '#334155';
    ctx.fillRect(tx - 26, 13, 52, 13);
    for (let b = -20; b <= 20; b += 8) {
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(tx + b - 2, 16, 5, 7);
    }
    const halo = ctx.createRadialGradient(tx, 20, 5, tx, 20, 92);
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.48)');
    halo.addColorStop(0.5, 'rgba(186, 230, 253, 0.13)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(tx, 20, 92, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grandstand terraced bowl
  const standGrad = ctx.createLinearGradient(0, 40, 0, 165);
  standGrad.addColorStop(0, '#0f172a');
  standGrad.addColorStop(0.5, '#1e293b');
  standGrad.addColorStop(0.54, '#090e1c');
  standGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = standGrad;
  ctx.fillRect(0, 40, CANVAS_WIDTH, 132);

  // Illuminated VIP Skybox gallery strip between upper & lower decks
  ctx.fillStyle = '#090f1e';
  ctx.fillRect(0, 102, CANVAS_WIDTH, 18);
  for (let sx = 46; sx < CANVAS_WIDTH - 46; sx += 44) {
    ctx.fillStyle = 'rgba(253, 224, 71, 0.19)';
    ctx.fillRect(sx, 105, 34, 9);
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 0.8;
    ctx.strokeRect(sx, 105, 34, 9);
  }
  // Club fascia ribbon
  ctx.fillStyle = match.homeClub.primary;
  ctx.fillRect(0, 118, CANVAS_WIDTH * 0.5, 3);
  ctx.fillStyle = match.awayClub.primary;
  ctx.fillRect(CANVAS_WIDTH * 0.5, 118, CANVAS_WIDTH * 0.5, 3);

  // Lower stadium turf surround & dark near rail
  const surround = ctx.createLinearGradient(0, 170, 0, CANVAS_HEIGHT);
  surround.addColorStop(0, wp.apronColor);
  surround.addColorStop(0.84, wp.apronColor);
  surround.addColorStop(1, '#08101d');
  ctx.fillStyle = surround;
  ctx.fillRect(0, 170, CANVAS_WIDTH, CANVAS_HEIGHT - 170);

  // Subtle enclosed side wall aprons behind left & right goal ends
  ctx.fillStyle = 'rgba(11, 18, 34, 0.55)';
  ctx.beginPath();
  ctx.moveTo(0, 170);
  ctx.lineTo(74, 170);
  ctx.lineTo(14, 650);
  ctx.lineTo(0, 650);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(CANVAS_WIDTH, 170);
  ctx.lineTo(CANVAS_WIDTH - 74, 170);
  ctx.lineTo(CANVAS_WIDTH - 14, 650);
  ctx.lineTo(CANVAS_WIDTH, 650);
  ctx.closePath();
  ctx.fill();
}

export function renderCrowdStands(ctx, match, crowd) {
  const excite = match.crowdExcitement;
  const t = match.elapsed;
  const celebrating = match.ledFlashTimer > 0;

  for (let i = 0; i < crowd.length; i += 1) {
    const f = crowd[i];
    const teamBoost = celebrating && f.team === match.ledFlashTeam ? 1.0 : 0.45;
    const bounceAmp = (0.8 + excite * 4.6) * teamBoost;
    const jump = Math.abs(Math.sin(t * (3.2 + excite * 6.5) + f.phase)) * bounceAmp;
    const fx = f.x;
    const fy = f.y - jump;
    const s = f.scale;

    ctx.fillStyle = f.shirt;
    ctx.fillRect(fx - 3.6 * s, fy - 1.5 * s, 7.2 * s, 7.2 * s);
    ctx.fillStyle = f.skin;
    ctx.beginPath();
    ctx.arc(fx, fy - 4.1 * s, 2.4 * s, 0, Math.PI * 2);
    ctx.fill();

    if ((f.hasScarf && excite > 0.40) || (celebrating && i % 3 === 0)) {
      const wave = Math.sin(t * 11 + f.phase) * 3.4;
      ctx.strokeStyle = f.team === 0 ? match.homeClub.secondary : f.team === 1 ? match.awayClub.secondary : '#facc15';
      ctx.lineWidth = 2.0 * s;
      ctx.beginPath();
      ctx.moveTo(fx - 5 * s, fy - 6.3 * s + wave * 0.4);
      ctx.lineTo(fx + 5 * s, fy - 7.3 * s - wave * 0.4);
      ctx.stroke();
    }
  }

  for (const fl of match.crowdFlashes) {
    const alpha = 1 - fl.age / fl.life;
    ctx.fillStyle = `rgba(255, 255, 255, ${alpha.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(fl.x, fl.y, 4.5 * alpha + 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function renderPerimeterBoards(ctx, match) {
  const yTop = 152;
  const h = 19;
  const leftEdge = 28;
  const rightEdge = CANVAS_WIDTH - 28;
  const totalW = rightEdge - leftEdge;

  ctx.fillStyle = '#070b14';
  ctx.fillRect(leftEdge - 2, yTop - 2, totalW + 4, h + 4);

  const flashing = match.ledFlashTimer > 0;
  const flashClub = match.ledFlashTeam === 0 ? match.homeClub : match.awayClub;
  const pulse = Math.sin(match.elapsed * 14) > 0;
  const segments = 6;
  const segW = totalW / segments;

  ctx.save();
  ctx.beginPath();
  ctx.rect(leftEdge, yTop, totalW, h);
  ctx.clip();
  ctx.font = 'bold 11px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  for (let i = 0; i < segments; i += 1) {
    const sx = leftEdge + i * segW;
    if (flashing) {
      ctx.fillStyle = pulse ? flashClub.primary : '#0f172a';
      ctx.fillRect(sx, yTop, segW - 1, h);
      ctx.fillStyle = pulse ? '#ffffff' : flashClub.secondary;
      ctx.fillText(`★ GOAL! ${flashClub.name.toUpperCase()} ★`, sx + segW * 0.5, yTop + h * 0.52);
    } else {
      const ad = AD_BOARDS[(i + Math.floor(match.elapsed * 0.25)) % AD_BOARDS.length];
      ctx.fillStyle = ad.bg;
      ctx.fillRect(sx, yTop, segW - 1, h);
      ctx.fillStyle = ad.fg;
      ctx.fillText(ad.text, sx + segW * 0.5, yTop + h * 0.52);
    }
  }
  ctx.restore();

  const ledGlow = ctx.createLinearGradient(0, yTop + h, 0, yTop + h + 14);
  ledGlow.addColorStop(0, flashing ? 'rgba(250, 204, 21, 0.36)' : 'rgba(56, 189, 248, 0.14)');
  ledGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = ledGlow;
  ctx.fillRect(leftEdge, yTop + h, totalW, 14);
}

export function renderPitchTurfAndMarkings(ctx, match) {
  const cam = match.camera;
  const wp = (match.weather && match.weather.preset) || WEATHERS[0];

  const apTL = projectPoint3D(-6.5, -2.1, 0, cam);
  const apTR = projectPoint3D(PITCH.length + 6.5, -2.1, 0, cam);
  const apBR = projectPoint3D(PITCH.length + 6.5, PITCH.width + 2.8, 0, cam);
  const apBL = projectPoint3D(-6.5, PITCH.width + 2.8, 0, cam);

  ctx.fillStyle = wp.apronColor;
  ctx.beginPath();
  ctx.moveTo(apTL.x, apTL.y);
  ctx.lineTo(apTR.x, apTR.y);
  ctx.lineTo(apBR.x, apBR.y);
  ctx.lineTo(apBL.x, apBL.y);
  ctx.closePath();
  ctx.fill();

  // 12 crisp alternating mowed vertical grass stripes in 2.5D projection
  const stripes = 12;
  const stripeW = PITCH.length / stripes;
  for (let i = 0; i < stripes; i += 1) {
    const x0 = i * stripeW;
    const x1 = (i + 1) * stripeW;
    const pTL = projectPoint3D(x0, 0, 0, cam);
    const pTR = projectPoint3D(x1, 0, 0, cam);
    const pBR = projectPoint3D(x1, PITCH.width, 0, cam);
    const pBL = projectPoint3D(x0, PITCH.width, 0, cam);

    ctx.fillStyle = i % 2 === 0 ? wp.grassDark : wp.grassLight;
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.fill();
  }

  // Organic turf grain texture overlay clipped to pitch quad
  const pTL = projectPoint3D(0, 0, 0, cam);
  const pTR = projectPoint3D(PITCH.length, 0, 0, cam);
  const pBR = projectPoint3D(PITCH.length, PITCH.width, 0, cam);
  const pBL = projectPoint3D(0, PITCH.width, 0, cam);
  const pattern = getGrassPattern(ctx);
  if (pattern) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.fillStyle = pattern;
    ctx.fill();
    ctx.restore();
  }

  // Central stadium floodlight sheen & edge vignette
  const midC = projectPoint3D(PITCH.halfX, PITCH.halfY, 0, cam);
  const sheen = ctx.createRadialGradient(midC.x, midC.y - 25, 30, midC.x, midC.y, 580);
  sheen.addColorStop(0, 'rgba(254, 249, 195, 0.12)');
  sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.03)');
  sheen.addColorStop(1, 'rgba(7, 16, 28, 0.25)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(apTL.x, apTL.y);
  ctx.lineTo(apTR.x, apTR.y);
  ctx.lineTo(apBR.x, apBR.y);
  ctx.lineTo(apBL.x, apBL.y);
  ctx.closePath();
  ctx.fill();

  for (const gx of [3.2, PITCH.length - 3.2]) {
    const p = projectPoint3D(gx, PITCH.halfY, 0, cam);
    ctx.fillStyle = 'rgba(133, 108, 66, 0.14)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 26 * p.scale, 36 * p.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp white pitch lines
  ctx.strokeStyle = 'rgba(248, 252, 255, 0.92)';
  ctx.lineWidth = 2.1;

  const drawLine = (x1, y1, x2, y2) => {
    const a = projectPoint3D(x1, y1, 0, cam);
    const b = projectPoint3D(x2, y2, 0, cam);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const drawRect = (x, y, w, h) => {
    const a = projectPoint3D(x, y, 0, cam);
    const b = projectPoint3D(x + w, y, 0, cam);
    const c = projectPoint3D(x + w, y + h, 0, cam);
    const d = projectPoint3D(x, y + h, 0, cam);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.lineTo(c.x, c.y);
    ctx.lineTo(d.x, d.y);
    ctx.closePath();
    ctx.stroke();
  };
  const drawArc = (cx, cy, r, a0, a1, steps = 36) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const ang = lerp(a0, a1, i / steps);
      const p = projectPoint3D(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0, cam);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  };

  drawRect(0, 0, PITCH.length, PITCH.width);
  drawLine(PITCH.halfX, 0, PITCH.halfX, PITCH.width);
  drawArc(PITCH.halfX, PITCH.halfY, PITCH.centerRadius, 0, Math.PI * 2, 48);

  const centerSpot = projectPoint3D(PITCH.halfX, PITCH.halfY, 0, cam);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(centerSpot.x, centerSpot.y, 3.2 * centerSpot.scale, 0, Math.PI * 2);
  ctx.fill();

  drawRect(0, PITCH.halfY - PITCH.penaltyHalfW, PITCH.penaltyDepth, PITCH.penaltyHalfW * 2);
  drawRect(PITCH.length - PITCH.penaltyDepth, PITCH.halfY - PITCH.penaltyHalfW, PITCH.penaltyDepth, PITCH.penaltyHalfW * 2);
  drawRect(0, PITCH.halfY - PITCH.sixYardHalfW, PITCH.sixYardDepth, PITCH.sixYardHalfW * 2);
  drawRect(PITCH.length - PITCH.sixYardDepth, PITCH.halfY - PITCH.sixYardHalfW, PITCH.sixYardDepth, PITCH.sixYardHalfW * 2);

  for (const spx of [PITCH.penaltySpotDist, PITCH.length - PITCH.penaltySpotDist]) {
    const sp = projectPoint3D(spx, PITCH.halfY, 0, cam);
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.7 * sp.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  drawArc(PITCH.penaltySpotDist, PITCH.halfY, 9.2, -0.94, 0.94, 24);
  drawArc(PITCH.length - PITCH.penaltySpotDist, PITCH.halfY, 9.2, Math.PI - 0.94, Math.PI + 0.94, 24);

  drawArc(0, 0, PITCH.cornerRadius, 0, Math.PI * 0.5, 10);
  drawArc(PITCH.length, 0, PITCH.cornerRadius, Math.PI * 0.5, Math.PI, 10);
  drawArc(PITCH.length, PITCH.width, PITCH.cornerRadius, Math.PI, Math.PI * 1.5, 10);
  drawArc(0, PITCH.width, PITCH.cornerRadius, Math.PI * 1.5, Math.PI * 2, 10);

  // Corner flags
  const corners = [[0, 0], [PITCH.length, 0], [PITCH.length, PITCH.width], [0, PITCH.width]];
  for (let i = 0; i < corners.length; i += 1) {
    const [cx, cy] = corners[i];
    const base = projectPoint3D(cx, cy, 0, cam);
    const top = projectPoint3D(cx, cy, 1.9, cam);
    const flutter = Math.sin(match.elapsed * 7 + i * 1.5) * 3.5;
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(base.x, base.y);
    ctx.lineTo(top.x, top.y);
    ctx.stroke();

    ctx.fillStyle = i % 2 === 0 ? '#facc15' : '#ef4444';
    ctx.beginPath();
    ctx.moveTo(top.x, top.y);
    ctx.lineTo(top.x + 10 * top.scale, top.y + 2 + flutter * 0.5);
    ctx.lineTo(top.x, top.y + 6.5 * top.scale);
    ctx.closePath();
    ctx.fill();
  }
}

export function renderFloodlightBeams(ctx, match) {
  const wp = (match.weather && match.weather.preset) || WEATHERS[0];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beams = [
    { x0: 175, y0: 22, x1: 420, y1: 445, w: 120 },
    { x0: 435, y0: 22, x1: 585, y1: 435, w: 105 },
    { x0: 845, y0: 22, x1: 695, y1: 435, w: 105 },
    { x0: 1105, y0: 22, x1: 860, y1: 445, w: 120 },
  ];
  for (const b of beams) {
    const grad = ctx.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
    grad.addColorStop(0, wp.beamColor);
    grad.addColorStop(0.55, 'rgba(224, 242, 254, 0.03)');
    grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(b.x0 - 18, b.y0);
    ctx.lineTo(b.x0 + 18, b.y0);
    ctx.lineTo(b.x1 + b.w, b.y1);
    ctx.lineTo(b.x1 - b.w, b.y1);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}
