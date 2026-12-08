// 2.5D entity renderer: deforming 3D goal cages, articulated footballers, 3D ball & trails, tactical overlays.

import { PHYSICS, PITCH } from './config.js';
import { projectPoint3D } from './physics.js';
import { clamp, lerp } from './rng.js';

export function renderGoalCage(ctx, side, match, layer) {
  const cam = match.camera;
  const isLeft = side === 'left';
  const gx = isLeft ? 0 : PITCH.length;
  const backX = isLeft ? -PITCH.goalDepth : PITCH.length + PITCH.goalDepth;
  const dir = isLeft ? -1 : 1;
  const net = match.nets[side];
  const ripple = net.ripple;
  const phase = match.elapsed * 26;

  const bulge = (wy, wz) => {
    if (ripple <= 0.01) return 0;
    const d = Math.hypot((wy - net.hitY) * 0.45, (wz - net.hitZ) * 0.7);
    const wave = Math.exp(-d * 0.6) * Math.sin(phase - d * 2.1) * ripple;
    return dir * (Math.exp(-d * 0.45) * ripple * 1.45 + wave * 0.42);
  };

  const pFTopFar = projectPoint3D(gx, PITCH.goalMinY, PITCH.goalHeight, cam);
  const pFBotFar = projectPoint3D(gx, PITCH.goalMinY, 0, cam);
  const pFTopNear = projectPoint3D(gx, PITCH.goalMaxY, PITCH.goalHeight, cam);
  const pFBotNear = projectPoint3D(gx, PITCH.goalMaxY, 0, cam);

  const pBTopFar = projectPoint3D(backX + dir * 0.35, PITCH.goalMinY, PITCH.goalHeight * 0.88, cam);
  const pBBotFar = projectPoint3D(backX, PITCH.goalMinY, 0, cam);
  const pBTopNear = projectPoint3D(backX + dir * 0.35, PITCH.goalMaxY, PITCH.goalHeight * 0.88, cam);
  const pBBotNear = projectPoint3D(backX, PITCH.goalMaxY, 0, cam);

  if (layer === 'back') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
    ctx.beginPath();
    ctx.moveTo(pFBotFar.x, pFBotFar.y);
    ctx.lineTo(pBBotFar.x, pBBotFar.y);
    ctx.lineTo(pBBotNear.x, pBBotNear.y);
    ctx.lineTo(pFBotNear.x, pFBotNear.y);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(241, 245, 249, 0.11)';
    ctx.beginPath();
    ctx.moveTo(pBTopFar.x, pBTopFar.y);
    ctx.lineTo(pBTopNear.x, pBTopNear.y);
    ctx.lineTo(pBBotNear.x, pBBotNear.y);
    ctx.lineTo(pBBotFar.x, pBBotFar.y);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(241, 245, 249, 0.46)';
    ctx.lineWidth = 1.05;

    const cols = 10;
    const rows = 5;
    for (let c = 0; c <= cols; c += 1) {
      const wy = lerp(PITCH.goalMinY, PITCH.goalMaxY, c / cols);
      ctx.beginPath();
      for (let r = 0; r <= rows; r += 1) {
        const wz = lerp(0, PITCH.goalHeight * 0.88, r / rows);
        const bx = backX + (r / rows) * dir * 0.35 + bulge(wy, wz);
        const pt = projectPoint3D(bx, wy, wz, cam);
        if (r === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }
    for (let r = 0; r <= rows; r += 1) {
      const wz = lerp(0, PITCH.goalHeight * 0.88, r / rows);
      ctx.beginPath();
      for (let c = 0; c <= cols; c += 1) {
        const wy = lerp(PITCH.goalMinY, PITCH.goalMaxY, c / cols);
        const bx = backX + (r / rows) * dir * 0.35 + bulge(wy, wz);
        const pt = projectPoint3D(bx, wy, wz, cam);
        if (c === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      }
      ctx.stroke();
    }

    for (let c = 1; c < cols; c += 2) {
      const wy = lerp(PITCH.goalMinY, PITCH.goalMaxY, c / cols);
      const pf = projectPoint3D(gx, wy, PITCH.goalHeight, cam);
      const pb = projectPoint3D(backX + dir * 0.35 + bulge(wy, PITCH.goalHeight * 0.88), wy, PITCH.goalHeight * 0.88, cam);
      ctx.beginPath();
      ctx.moveTo(pf.x, pf.y);
      ctx.lineTo(pb.x, pb.y);
      ctx.stroke();
    }
    for (let s = 1; s <= 4; s += 1) {
      const t = s / 4;
      const sx = lerp(gx, backX, t);
      const topZ = lerp(PITCH.goalHeight, PITCH.goalHeight * 0.88, t);
      const p0 = projectPoint3D(sx, PITCH.goalMinY, 0, cam);
      const p1 = projectPoint3D(sx, PITCH.goalMinY, topZ, cam);
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }

    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(pFTopFar.x, pFTopFar.y);
    ctx.lineTo(pBTopFar.x, pBTopFar.y);
    ctx.lineTo(pBBotFar.x, pBBotFar.y);
    ctx.lineTo(pBBotNear.x, pBBotNear.y);
    ctx.lineTo(pBTopNear.x, pBTopNear.y);
    ctx.lineTo(pFTopNear.x, pFTopNear.y);
    ctx.stroke();
    return;
  }

  // Front layer: near side net + crisp aluminum posts & crossbar
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.38)';
  ctx.lineWidth = 1.0;
  for (let s = 1; s <= 4; s += 1) {
    const t = s / 4;
    const sx = lerp(gx, backX, t);
    const topZ = lerp(PITCH.goalHeight, PITCH.goalHeight * 0.88, t);
    const p0 = projectPoint3D(sx, PITCH.goalMaxY, 0, cam);
    const p1 = projectPoint3D(sx, PITCH.goalMaxY, topZ, cam);
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y);
    ctx.lineTo(p1.x, p1.y);
    ctx.stroke();
  }

  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 5.6;
  ctx.beginPath();
  ctx.moveTo(pFBotFar.x, pFBotFar.y);
  ctx.lineTo(pFTopFar.x, pFTopFar.y);
  ctx.lineTo(pFTopNear.x, pFTopNear.y);
  ctx.lineTo(pFBotNear.x, pFBotNear.y);
  ctx.stroke();

  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 3.3;
  ctx.beginPath();
  ctx.moveTo(pFBotFar.x, pFBotFar.y);
  ctx.lineTo(pFTopFar.x, pFTopFar.y);
  ctx.lineTo(pFTopNear.x, pFTopNear.y);
  ctx.lineTo(pFBotNear.x, pFBotNear.y);
  ctx.stroke();
}

export function renderTacticalOverlays(ctx, match, input) {
  const cam = match.camera;

  // 1. Passing Triangle highlight with directional chevrons
  if (match.passTriangle.length >= 2) {
    ctx.save();
    const pts = match.passTriangle.map((n) => projectPoint3D(n.x, n.y, 0.08, cam));
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.72)';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 5]);
    ctx.beginPath();
    for (let i = 0; i < pts.length; i += 1) {
      if (i === 0) ctx.moveTo(pts[i].x, pts[i].y);
      else ctx.lineTo(pts[i].x, pts[i].y);
    }
    if (pts.length === 3) {
      ctx.closePath();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.11)';
      ctx.fill();
    }
    ctx.stroke();
    ctx.setLineDash([]);

    for (let i = 0; i < pts.length; i += 1) {
      ctx.fillStyle = 'rgba(250, 204, 21, 0.90)';
      ctx.beginPath();
      ctx.arc(pts[i].x, pts[i].y, 4.2, 0, Math.PI * 2);
      ctx.fill();
      if (i > 0) {
        const mx = lerp(pts[i - 1].x, pts[i].x, 0.55);
        const my = lerp(pts[i - 1].y, pts[i].y, 0.55);
        const ang = Math.atan2(pts[i].y - pts[i - 1].y, pts[i].x - pts[i - 1].x);
        ctx.save();
        ctx.translate(mx, my);
        ctx.rotate(ang);
        ctx.beginPath();
        ctx.moveTo(6, 0);
        ctx.lineTo(-4, -4.5);
        ctx.lineTo(-4, 4.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }
    ctx.restore();
  }

  const controlled = match.players.find((p) => p.id === match.controlledPlayerId);
  if (!controlled) return;

  // 2. Smart Pass Lane & Receiver ring
  if (match.passTargetPreview && (match.ball.ownerId === controlled.id || match.previewChargeRatio)) {
    const fromP = projectPoint3D(controlled.x, controlled.y, 0.05, cam);
    const toP = projectPoint3D(match.passTargetPreview.player.x, match.passTargetPreview.player.y, 0.05, cam);
    ctx.save();
    ctx.strokeStyle = match.passTargetPreview.clear ? 'rgba(56, 189, 248, 0.62)' : 'rgba(251, 146, 60, 0.5)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.moveTo(fromP.x, fromP.y);
    ctx.lineTo(toP.x, toP.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = match.passTargetPreview.clear ? '#38bdf8' : '#fb923c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(toP.x, toP.y, 18 * toP.scale, 10.5 * toP.scale, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 3. Charged Rising Curved Shot preview arc & power bar
  const chargeRatio = match.previewChargeRatio ?? (input && input.isCharging() ? input.getChargeTime() / PHYSICS.maxChargeSec : 0);
  if (chargeRatio > 0.02 && (match.ball.ownerId === controlled.id || match.previewChargeRatio)) {
    const ax = match.shotAimWorld.x;
    const ay = match.shotAimWorld.y;
    const dx = ax - controlled.x;
    const dy = ay - controlled.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const previewDist = lerp(12, 29, chargeRatio);
    const maxArcZ = lerp(1.6, 4.4, chargeRatio);
    const curveBend = (match.previewCurve ?? 0) * 4.2;

    ctx.save();
    const color = chargeRatio > 0.92 ? '#ef4444' : chargeRatio > 0.55 ? '#facc15' : '#4ade80';
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    for (let i = 0; i <= 16; i += 1) {
      const f = i / 16;
      const bend = Math.sin(f * Math.PI) * curveBend;
      const wx = controlled.x + ux * previewDist * f + nx * bend;
      const wy = controlled.y + uy * previewDist * f + ny * bend;
      const wz = Math.sin(f * Math.PI) * maxArcZ;
      const pt = projectPoint3D(wx, wy, wz, cam);
      if (i === 0) ctx.moveTo(pt.x, pt.y);
      else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();

    const headPt = projectPoint3D(controlled.x, controlled.y, 3.1, cam);
    const barW = 48;
    const barH = 7;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.fillRect(headPt.x - barW * 0.5 - 1.5, headPt.y - 11, barW + 3, barH + 3);
    ctx.fillStyle = color;
    ctx.fillRect(headPt.x - barW * 0.5, headPt.y - 9.5, barW * clamp(chargeRatio, 0, 1), barH);
    ctx.restore();
  }
}

export function renderPlayerSprite(ctx, player, club, cam, match, isControlled) {
  const pt = projectPoint3D(player.x, player.y, 0, cam);
  const s = pt.scale * 1.15;
  const px = pt.x;
  const py = pt.y;

  if (isControlled) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.95)';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(px, py + 1, 17 * s, 9.8 * s, 0, 0, Math.PI * 2);
    ctx.stroke();

    const stamColor = player.stamina > 0.45 ? '#4ade80' : player.stamina > 0.22 ? '#facc15' : '#f43f5e';
    ctx.strokeStyle = stamColor;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.ellipse(px, py + 1, 21.5 * s, 12.2 * s, 0, Math.PI * 0.15, Math.PI * (0.15 + 0.7 * player.stamina));
    ctx.stroke();

    const dirAng = Math.atan2(match.shotAimWorld.y - player.y, match.shotAimWorld.x - player.x);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(px + Math.cos(dirAng) * 22 * s, py + Math.sin(dirAng) * 12.5 * s, 3.0 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (!isControlled && player.tackleTimer > 0) {
    ctx.strokeStyle = 'rgba(248, 113, 113, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(px, py + 1, 16 * s, 9 * s, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.fillStyle = 'rgba(5, 18, 10, 0.44)';
  ctx.beginPath();
  ctx.ellipse(px + 2 * s, py + 2.5 * s, (player.diveTimer > 0 ? 18 : 11.5) * s, 6.2 * s, 0, 0, Math.PI * 2);
  ctx.fill();

  const isGK = player.role === 'GK';
  const kitPrimary = isGK ? club.keeper : club.primary;
  const kitSecondary = isGK ? '#0f172a' : club.secondary;
  const shortsColor = isGK ? '#0f172a' : club.shorts;

  ctx.save();
  ctx.translate(px, py);

  if (isGK && player.diveTimer > 0) {
    const tilt = player.diveDir >= 0 ? 0.95 : -0.95;
    ctx.translate(0, -10 * s);
    ctx.rotate(tilt);
    // Diving motion blur streak
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.beginPath();
    ctx.ellipse(0, 6 * s, 9 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = shortsColor;
    ctx.fillRect(-5 * s, 4 * s, 10 * s, 8 * s);
    ctx.fillStyle = kitPrimary;
    ctx.beginPath();
    ctx.roundRect(-7 * s, -9 * s, 14 * s, 14 * s, 4 * s);
    ctx.fill();
    ctx.strokeStyle = kitPrimary;
    ctx.lineWidth = 3.8 * s;
    ctx.beginPath();
    ctx.moveTo(-6 * s, -6 * s);
    ctx.lineTo(-10 * s, -18.5 * s);
    ctx.moveTo(6 * s, -6 * s);
    ctx.lineTo(10 * s, -18.5 * s);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-10 * s, -19.5 * s, 3.4 * s, 0, Math.PI * 2);
    ctx.arc(10 * s, -19.5 * s, 3.4 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = player.skin;
    ctx.beginPath();
    ctx.arc(0, -13 * s, 5.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const spd = Math.hypot(player.vx, player.vy);
  const moving = spd > 0.8;
  const swing = moving ? Math.sin(player.stride * 2.3) : 0;
  const bob = moving ? Math.abs(Math.cos(player.stride * 2.3)) * 2.2 * s : 0;
  const tackleLean = player.tackleTimer > 0 ? (Math.cos(player.facing) >= 0 ? 0.44 : -0.44) : 0;
  ctx.rotate(tackleLean);

  // Legs + socks + boots
  for (const [lx, ly] of [[-3.4 * s, swing * 4.2 * s], [3.4 * s, -swing * 4.2 * s]]) {
    ctx.fillStyle = player.skin;
    ctx.fillRect(lx - 1.8 * s, -7 * s - bob + ly * 0.3, 3.6 * s, 6 * s);
    ctx.fillStyle = club.socks;
    ctx.fillRect(lx - 1.9 * s, -3 * s - bob + ly * 0.55, 3.8 * s, 4.5 * s);
    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.ellipse(lx + Math.cos(player.facing) * 1.4 * s, 1.5 * s - bob + ly * 0.7, 2.9 * s, 1.8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Shorts
  ctx.fillStyle = shortsColor;
  ctx.beginPath();
  ctx.roundRect(-6.2 * s, -11.5 * s - bob, 12.4 * s, 6.2 * s, 2.2 * s);
  ctx.fill();

  // Torso jersey with club pattern
  const torsoTop = -23.5 * s - bob;
  const torsoW = 14.0 * s;
  const torsoH = 13.0 * s;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(-torsoW * 0.5, torsoTop, torsoW, torsoH, 3.5 * s);
  ctx.clip();
  ctx.fillStyle = kitPrimary;
  ctx.fillRect(-torsoW * 0.5, torsoTop, torsoW, torsoH);
  if (!isGK) {
    ctx.fillStyle = kitSecondary;
    if (club.pattern === 'stripes') {
      ctx.fillRect(-4.7 * s, torsoTop, 2.5 * s, torsoH);
      ctx.fillRect(2.2 * s, torsoTop, 2.5 * s, torsoH);
    } else if (club.pattern === 'sash') {
      ctx.beginPath();
      ctx.moveTo(-torsoW * 0.55, torsoTop);
      ctx.lineTo(-torsoW * 0.15, torsoTop);
      ctx.lineTo(torsoW * 0.55, torsoTop + torsoH);
      ctx.lineTo(torsoW * 0.15, torsoTop + torsoH);
      ctx.closePath();
      ctx.fill();
    } else if (club.pattern === 'hoops') {
      ctx.fillRect(-torsoW * 0.5, torsoTop + 3.0 * s, torsoW, 2.8 * s);
      ctx.fillRect(-torsoW * 0.5, torsoTop + 8.2 * s, torsoW, 2.8 * s);
    } else {
      ctx.fillRect(-torsoW * 0.5, torsoTop, torsoW, 3.2 * s);
    }
  }
  // Top shoulder floodlight rim sheen
  ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.fillRect(-torsoW * 0.5, torsoTop, torsoW, 2.4 * s);
  ctx.restore();

  ctx.strokeStyle = 'rgba(10, 15, 28, 0.72)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  ctx.roundRect(-torsoW * 0.5, torsoTop, torsoW, torsoH, 3.5 * s);
  ctx.stroke();

  // Arms + captain armband
  ctx.strokeStyle = kitPrimary;
  ctx.lineWidth = 3.0 * s;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-torsoW * 0.48, torsoTop + 3 * s);
  ctx.lineTo(-torsoW * 0.68, torsoTop + 8.5 * s - swing * 3 * s);
  ctx.moveTo(torsoW * 0.48, torsoTop + 3 * s);
  ctx.lineTo(torsoW * 0.68, torsoTop + 8.5 * s + swing * 3 * s);
  ctx.stroke();

  if (player.captain) {
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.1 * s;
    ctx.beginPath();
    ctx.moveTo(-torsoW * 0.66, torsoTop + 5.2 * s);
    ctx.lineTo(-torsoW * 0.46, torsoTop + 5.2 * s);
    ctx.stroke();
  }

  // Jersey Number
  ctx.font = `900 ${Math.round(8.0 * s)}px "Segoe UI", system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = 'rgba(9, 13, 24, 0.88)';
  ctx.strokeText(String(player.num), 0, torsoTop + torsoH * 0.55);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(String(player.num), 0, torsoTop + torsoH * 0.55);

  // Head + hair
  const headY = torsoTop - 4.4 * s;
  ctx.fillStyle = player.skin;
  ctx.beginPath();
  ctx.arc(0, headY, 4.9 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = player.hair;
  ctx.beginPath();
  ctx.arc(0, headY - 1.2 * s, 4.8 * s, Math.PI * 1.05, Math.PI * 1.95);
  ctx.closePath();
  ctx.fill();

  if (isControlled || player.hasBall) {
    const label = player.name.toUpperCase();
    ctx.font = `700 ${Math.round(9.5 * s)}px "Segoe UI", system-ui, sans-serif`;
    const tw = ctx.measureText(label).width + 10;
    const by = headY - 14 * s;
    ctx.fillStyle = isControlled ? 'rgba(15, 23, 42, 0.85)' : 'rgba(15, 23, 42, 0.70)';
    ctx.beginPath();
    ctx.roundRect(-tw * 0.5, by - 6.5, tw, 13, 4);
    ctx.fill();
    ctx.fillStyle = isControlled ? '#facc15' : '#e2e8f0';
    ctx.fillText(label, 0, by + 0.5);
  }
  ctx.restore();
}

export function renderBallAndTrail(ctx, ball, cam, replayShotArc = null) {
  if (replayShotArc && replayShotArc.length > 2) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.86)';
    ctx.lineWidth = 3.4;
    ctx.setLineDash([9, 6]);
    ctx.beginPath();
    for (let i = 0; i < replayShotArc.length; i += 1) {
      const p = projectPoint3D(replayShotArc[i].x, replayShotArc[i].y, replayShotArc[i].z, cam);
      if (i === 0) ctx.moveTo(p.x, p.y);
      else ctx.lineTo(p.x, p.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  if (ball.trail && ball.trail.length >= 2) {
    ctx.save();
    for (let i = 1; i < ball.trail.length; i += 1) {
      const a = ball.trail[i - 1];
      const b = ball.trail[i];
      const frac = i / ball.trail.length;
      const pA = projectPoint3D(a.x, a.y, a.z, cam);
      const pB = projectPoint3D(b.x, b.y, b.z, cam);
      const isPower = (b.power || 0) > 0.45;
      ctx.strokeStyle = isPower
        ? `rgba(251, 191, 36, ${(frac * 0.82).toFixed(2)})`
        : `rgba(125, 211, 252, ${(frac * 0.65).toFixed(2)})`;
      ctx.lineWidth = (2.4 + frac * (isPower ? 8.2 : 4.8)) * pB.scale;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(pA.x, pA.y);
      ctx.lineTo(pB.x, pB.y);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Turf contact shadow at z = 0
  const groundPt = projectPoint3D(ball.x, ball.y, 0, cam);
  const heightShrink = clamp(1 - ball.z * 0.08, 0.45, 1.0);
  const shadowAlpha = clamp(0.48 - ball.z * 0.055, 0.16, 0.48);
  ctx.fillStyle = `rgba(4, 16, 9, ${shadowAlpha.toFixed(2)})`;
  ctx.beginPath();
  ctx.ellipse(groundPt.x, groundPt.y + 1.5, 8.4 * groundPt.scale * heightShrink, 4.7 * groundPt.scale * heightShrink, 0, 0, Math.PI * 2);
  ctx.fill();

  const ballPt = projectPoint3D(ball.x, ball.y, ball.z, cam);
  const r = (7.5 + clamp(ball.z * 0.34, 0, 2.4)) * ballPt.scale;

  if (ball.z > 0.75) {
    ctx.save();
    ctx.strokeStyle = 'rgba(254, 240, 138, 0.40)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(groundPt.x, groundPt.y);
    ctx.lineTo(ballPt.x, ballPt.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  ctx.save();
  ctx.translate(ballPt.x, ballPt.y - r * 0.4);

  if (ball.z > 0.6 || (ball.shotPower || 0) > 0.5) {
    const glow = ctx.createRadialGradient(0, 0, r * 0.6, 0, 0, r * 2.4);
    glow.addColorStop(0, 'rgba(254, 240, 138, 0.46)');
    glow.addColorStop(1, 'rgba(254, 240, 138, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, r * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }

  const sphere = ctx.createRadialGradient(-r * 0.32, -r * 0.32, r * 0.12, 0, 0, r);
  sphere.addColorStop(0, '#ffffff');
  sphere.addColorStop(0.68, '#f1f5f9');
  sphere.addColorStop(1, '#94a3b8');
  ctx.fillStyle = sphere;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.clip();
  ctx.rotate(ball.rollAngle || 0);
  ctx.fillStyle = '#1e293b';
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * r * 0.62, Math.sin(a) * r * 0.62, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.26, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function renderParticles(ctx, particles, cam) {
  for (const pt of particles) {
    const p = projectPoint3D(pt.x, pt.y, pt.z, cam);
    const alpha = clamp(1 - pt.age / pt.life, 0, 1);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = pt.color;
    if (pt.confetti) {
      ctx.translate(p.x, p.y);
      ctx.rotate(pt.age * (pt.spin || 5));
      ctx.fillRect(-pt.size * 0.65, -pt.size * 0.38, pt.size * 1.3, pt.size * 0.76);
    } else {
      ctx.beginPath();
      ctx.arc(p.x, p.y, pt.size * 0.55 * p.scale, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
