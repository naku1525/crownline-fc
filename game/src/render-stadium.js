// 2.5D broadcast stadium renderer: twilight sky, floodlight towers, reactive crowd, LED boards, and striped turf.

import { AD_BOARDS, CAMERA, CANVAS_HEIGHT, CANVAS_WIDTH, PITCH } from './config.js';
import { projectPoint3D } from './physics.js';
import { clamp, lerp } from './rng.js';

export function createCrowdData(rng, homeClub, awayClub) {
  const fans = [];
  const neutralColors = ['#cbd5e1', '#94a3b8', '#f8fafc', '#334155', '#e2e8f0'];

  // Main north grandstand (4 rows)
  for (let row = 0; row < 4; row += 1) {
    const count = 82;
    const baseY = 58 + row * 19;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const x = lerp(52, CANVAS_WIDTH - 52, t) + rng.range(-4, 4);
      const y = baseY + Math.sin(t * Math.PI) * -6 + rng.range(-2.2, 2.2);
      const isHomeSection = t < 0.54;
      const isAwaySection = t > 0.62;
      let shirt = neutralColors[i % neutralColors.length];
      let team = -1;
      if (isHomeSection && rng.next() < 0.72) {
        shirt = rng.next() < 0.76 ? homeClub.primary : homeClub.secondary;
        team = 0;
      } else if (isAwaySection && rng.next() < 0.72) {
        shirt = rng.next() < 0.76 ? awayClub.primary : awayClub.secondary;
        team = 1;
      }
      fans.push({
        x,
        y,
        shirt,
        team,
        skin: rng.pick(['#efc5a5', '#d89b72', '#a86b48', '#f2d0b6', '#72462b']),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.24,
        scale: 0.78 + row * 0.08,
      });
    }
  }

  // Lower terrace behind LED boards (2 dense rows)
  for (let row = 0; row < 2; row += 1) {
    const count = 90;
    const baseY = 128 + row * 12;
    for (let i = 0; i < count; i += 1) {
      const t = i / (count - 1);
      const x = lerp(42, CANVAS_WIDTH - 42, t) + rng.range(-3, 3);
      const y = baseY + rng.range(-1.5, 1.5);
      const isHome = t < 0.52;
      const shirt = rng.next() < 0.74
        ? (isHome ? homeClub.primary : awayClub.primary)
        : (isHome ? homeClub.secondary : awayClub.secondary);
      fans.push({
        x,
        y,
        shirt,
        team: isHome ? 0 : 1,
        skin: rng.pick(['#efc5a5', '#d89b72', '#a86b48', '#f2d0b6', '#72462b']),
        phase: rng.range(0, Math.PI * 2),
        hasScarf: rng.next() < 0.3,
        scale: 1.05 + row * 0.06,
      });
    }
  }
  return fans;
}

export function renderStadiumBackdrop(ctx, match) {
  // Twilight stadium sky gradient
  const sky = ctx.createLinearGradient(0, 0, 0, 195);
  sky.addColorStop(0, '#070d1e');
  sky.addColorStop(0.55, '#122042');
  sky.addColorStop(1, '#1e2948');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 200);

  // Warm dusk horizon glow behind stadium roof
  const glow = ctx.createRadialGradient(CANVAS_WIDTH * 0.5, 165, 60, CANVAS_WIDTH * 0.5, 165, 680);
  glow.addColorStop(0, 'rgba(251, 191, 36, 0.16)');
  glow.addColorStop(0.55, 'rgba(56, 189, 248, 0.08)');
  glow.addColorStop(1, 'rgba(7, 13, 30, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, CANVAS_WIDTH, 210);

  // Sweeping stadium roof truss canopy
  ctx.fillStyle = '#0c1428';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(CANVAS_WIDTH, 0);
  ctx.lineTo(CANVAS_WIDTH, 44);
  ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 22, 0, 44);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, 44);
  ctx.quadraticCurveTo(CANVAS_WIDTH * 0.5, 22, CANVAS_WIDTH, 44);
  ctx.stroke();

  // Four stadium floodlight banks along upper canopy
  const towerPositions = [175, 455, 825, 1105];
  for (const tx of towerPositions) {
    // Support mast
    ctx.fillStyle = '#1e293b';
    ctx.fillRect(tx - 4, 4, 8, 28);
    // Lamp housing
    ctx.fillStyle = '#334155';
    ctx.fillRect(tx - 26, 14, 52, 14);
    // Brilliant xenon bulbs
    for (let b = -20; b <= 20; b += 8) {
      ctx.fillStyle = '#fef9c3';
      ctx.fillRect(tx + b - 2, 17, 5, 8);
    }
    // Soft bloom halo around floodlight bank
    const halo = ctx.createRadialGradient(tx, 21, 6, tx, 21, 95);
    halo.addColorStop(0, 'rgba(254, 249, 195, 0.48)');
    halo.addColorStop(0.45, 'rgba(186, 230, 253, 0.14)');
    halo.addColorStop(1, 'rgba(186, 230, 253, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(tx, 21, 95, 0, Math.PI * 2);
    ctx.fill();
  }

  // Grandstand terraced concrete bowl backdrop
  const standGrad = ctx.createLinearGradient(0, 42, 0, 175);
  standGrad.addColorStop(0, '#0f172a');
  standGrad.addColorStop(0.52, '#1e293b');
  standGrad.addColorStop(0.55, '#0b1120');
  standGrad.addColorStop(1, '#1e293b');
  ctx.fillStyle = standGrad;
  ctx.fillRect(0, 42, CANVAS_WIDTH, 138);

  // Upper/Lower tier divider fascia with club color strip
  ctx.fillStyle = '#090e1c';
  ctx.fillRect(0, 122, CANVAS_WIDTH, 9);
  ctx.fillStyle = match.homeClub.primary;
  ctx.fillRect(0, 124, CANVAS_WIDTH * 0.5, 3);
  ctx.fillStyle = match.awayClub.primary;
  ctx.fillRect(CANVAS_WIDTH * 0.5, 124, CANVAS_WIDTH * 0.5, 3);

  // Lower stadium surround apron & near-side dark rail
  const surround = ctx.createLinearGradient(0, 175, 0, CANVAS_HEIGHT);
  surround.addColorStop(0, '#133b23');
  surround.addColorStop(0.82, '#154227');
  surround.addColorStop(1, '#09111f');
  ctx.fillStyle = surround;
  ctx.fillRect(0, 175, CANVAS_WIDTH, CANVAS_HEIGHT - 175);
}

export function renderCrowdStands(ctx, match, crowd) {
  const excite = match.crowdExcitement;
  const t = match.elapsed;
  const celebrating = match.ledFlashTimer > 0;

  for (let i = 0; i < crowd.length; i += 1) {
    const f = crowd[i];
    const teamBoost = celebrating && f.team === match.ledFlashTeam ? 1.0 : 0.45;
    const bounceAmp = (0.8 + excite * 4.4) * teamBoost;
    const freq = 3.2 + excite * 6.5;
    const jump = Math.abs(Math.sin(t * freq + f.phase)) * bounceAmp;

    const fx = f.x;
    const fy = f.y - jump;
    const s = f.scale;

    // Torso
    ctx.fillStyle = f.shirt;
    ctx.fillRect(fx - 3.6 * s, fy - 1.5 * s, 7.2 * s, 7.5 * s);
    // Head
    ctx.fillStyle = f.skin;
    ctx.beginPath();
    ctx.arc(fx, fy - 4.2 * s, 2.5 * s, 0, Math.PI * 2);
    ctx.fill();

    // Raised scarf / waving arms on excitement or goal!
    if ((f.hasScarf && excite > 0.42) || (celebrating && i % 3 === 0)) {
      const wave = Math.sin(t * 11 + f.phase) * 3.5;
      ctx.strokeStyle = f.team === 0 ? match.homeClub.secondary : f.team === 1 ? match.awayClub.secondary : '#facc15';
      ctx.lineWidth = 2.0 * s;
      ctx.beginPath();
      ctx.moveTo(fx - 5 * s, fy - 6.5 * s + wave * 0.4);
      ctx.lineTo(fx + 5 * s, fy - 7.5 * s - wave * 0.4);
      ctx.stroke();
    }
  }

  // Camera flashes popping across the stands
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

  // Subtle LED glow reflection onto the upper turf apron
  const ledGlow = ctx.createLinearGradient(0, yTop + h, 0, yTop + h + 16);
  ledGlow.addColorStop(0, flashing ? 'rgba(250, 204, 21, 0.34)' : 'rgba(56, 189, 248, 0.14)');
  ledGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = ledGlow;
  ctx.fillRect(leftEdge, yTop + h, totalW, 16);
}

export function renderPitchTurfAndMarkings(ctx, match) {
  const cam = match.camera;

  // Outer pitch apron quad
  const apTL = projectPoint3D(-6.5, -2.1, 0, cam);
  const apTR = projectPoint3D(PITCH.length + 6.5, -2.1, 0, cam);
  const apBR = projectPoint3D(PITCH.length + 6.5, PITCH.width + 2.8, 0, cam);
  const apBL = projectPoint3D(-6.5, PITCH.width + 2.8, 0, cam);

  ctx.fillStyle = '#1b5e31';
  ctx.beginPath();
  ctx.moveTo(apTL.x, apTL.y);
  ctx.lineTo(apTR.x, apTR.y);
  ctx.lineTo(apBR.x, apBR.y);
  ctx.lineTo(apBL.x, apBL.y);
  ctx.closePath();
  ctx.fill();

  // 12 crisp alternating mowed vertical grass stripes in true 2.5D projection
  const stripes = 12;
  const stripeW = PITCH.length / stripes;
  for (let i = 0; i < stripes; i += 1) {
    const x0 = i * stripeW;
    const x1 = (i + 1) * stripeW;
    const pTL = projectPoint3D(x0, 0, 0, cam);
    const pTR = projectPoint3D(x1, 0, 0, cam);
    const pBR = projectPoint3D(x1, PITCH.width, 0, cam);
    const pBL = projectPoint3D(x0, PITCH.width, 0, cam);

    ctx.fillStyle = i % 2 === 0 ? '#277a3f' : '#2d8848';
    ctx.beginPath();
    ctx.moveTo(pTL.x, pTL.y);
    ctx.lineTo(pTR.x, pTR.y);
    ctx.lineTo(pBR.x, pBR.y);
    ctx.lineTo(pBL.x, pBL.y);
    ctx.closePath();
    ctx.fill();
  }

  // Subtle horizontal mowing cross-sheen & central stadium floodlight pool
  const midC = projectPoint3D(PITCH.halfX, PITCH.halfY, 0, cam);
  const sheen = ctx.createRadialGradient(midC.x, midC.y - 25, 30, midC.x, midC.y, 560);
  sheen.addColorStop(0, 'rgba(254, 249, 195, 0.11)');
  sheen.addColorStop(0.55, 'rgba(255, 255, 255, 0.03)');
  sheen.addColorStop(1, 'rgba(7, 16, 28, 0.24)');
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.moveTo(apTL.x, apTL.y);
  ctx.lineTo(apTR.x, apTR.y);
  ctx.lineTo(apBR.x, apBR.y);
  ctx.lineTo(apBL.x, apBL.y);
  ctx.closePath();
  ctx.fill();

  // Subtle worn turf patches near goalmouths
  for (const gx of [3.2, PITCH.length - 3.2]) {
    const p = projectPoint3D(gx, PITCH.halfY, 0, cam);
    ctx.fillStyle = 'rgba(133, 108, 66, 0.14)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, 26 * p.scale, 36 * p.scale, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // ---- CRISP WHITE PITCH MARKINGS ----
  ctx.strokeStyle = 'rgba(248, 252, 255, 0.90)';
  ctx.lineWidth = 2.1;
  ctx.lineJoin = 'miter';

  const drawWorldLine = (x1, y1, x2, y2) => {
    const a = projectPoint3D(x1, y1, 0, cam);
    const b = projectPoint3D(x2, y2, 0, cam);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };

  const drawWorldRect = (x, y, w, h) => {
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

  const drawWorldArc = (cx, cy, r, startAng, endAng, steps = 36) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i += 1) {
      const ang = lerp(startAng, endAng, i / steps);
      const p = projectPoint3D(cx + Math.cos(ang) * r, cy + Math.sin(ang) * r, 0, cam);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
  };

  // Outer pitch boundary & halfway line
  drawWorldRect(0, 0, PITCH.length, PITCH.width);
  drawWorldLine(PITCH.halfX, 0, PITCH.halfX, PITCH.width);

  // Center circle & spot
  drawWorldArc(PITCH.halfX, PITCH.halfY, PITCH.centerRadius, 0, Math.PI * 2, 48);
  const centerSpot = projectPoint3D(PITCH.halfX, PITCH.halfY, 0, cam);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(centerSpot.x, centerSpot.y, 3.2 * centerSpot.scale, 0, Math.PI * 2);
  ctx.fill();

  // Left & Right 18-yard penalty areas
  drawWorldRect(0, PITCH.halfY - PITCH.penaltyHalfW, PITCH.penaltyDepth, PITCH.penaltyHalfW * 2);
  drawWorldRect(PITCH.length - PITCH.penaltyDepth, PITCH.halfY - PITCH.penaltyHalfW, PITCH.penaltyDepth, PITCH.penaltyHalfW * 2);

  // Left & Right 6-yard goal areas
  drawWorldRect(0, PITCH.halfY - PITCH.sixYardHalfW, PITCH.sixYardDepth, PITCH.sixYardHalfW * 2);
  drawWorldRect(PITCH.length - PITCH.sixYardDepth, PITCH.halfY - PITCH.sixYardHalfW, PITCH.sixYardDepth, PITCH.sixYardHalfW * 2);

  // Penalty spots & D-arcs
  const leftSpot = projectPoint3D(PITCH.penaltySpotDist, PITCH.halfY, 0, cam);
  const rightSpot = projectPoint3D(PITCH.length - PITCH.penaltySpotDist, PITCH.halfY, 0, cam);
  for (const sp of [leftSpot, rightSpot]) {
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 2.7 * sp.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  drawWorldArc(PITCH.penaltySpotDist, PITCH.halfY, 9.2, -0.94, 0.94, 24);
  drawWorldArc(PITCH.length - PITCH.penaltySpotDist, PITCH.halfY, 9.2, Math.PI - 0.94, Math.PI + 0.94, 24);

  // Corner arcs
  drawWorldArc(0, 0, PITCH.cornerRadius, 0, Math.PI * 0.5, 10);
  drawWorldArc(PITCH.length, 0, PITCH.cornerRadius, Math.PI * 0.5, Math.PI, 10);
  drawWorldArc(PITCH.length, PITCH.width, PITCH.cornerRadius, Math.PI, Math.PI * 1.5, 10);
  drawWorldArc(0, PITCH.width, PITCH.cornerRadius, Math.PI * 1.5, Math.PI * 2, 10);

  // 4 animated corner flags
  const corners = [
    [0, 0],
    [PITCH.length, 0],
    [PITCH.length, PITCH.width],
    [0, PITCH.width],
  ];
  for (let i = 0; i < corners.length; i += 1) {
    const [cx, cy] = corners[i];
    const base = projectPoint3D(cx, cy, 0, cam);
    const top = projectPoint3D(cx, cy, 1.85, cam);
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

export function renderFloodlightBeams(ctx) {
  // Subtle diagonal volumetric light shafts over stadium atmosphere
  ctx.save();
  ctx.globalCompositeOperation = 'screen';
  const beams = [
    { x0: 175, y0: 24, x1: 420, y1: 440, w: 120 },
    { x0: 455, y0: 24, x1: 590, y1: 430, w: 105 },
    { x0: 825, y0: 24, x1: 690, y1: 430, w: 105 },
    { x0: 1105, y0: 24, x1: 860, y1: 440, w: 120 },
  ];
  for (const b of beams) {
    const grad = ctx.createLinearGradient(b.x0, b.y0, b.x1, b.y1);
    grad.addColorStop(0, 'rgba(254, 249, 195, 0.11)');
    grad.addColorStop(0.55, 'rgba(224, 242, 254, 0.035)');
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
