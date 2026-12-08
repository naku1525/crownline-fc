// Interactive 5-kick + sudden-death Penalty Shootout controller for direct play and tied Crown Cup matches.

import { CANVAS_WIDTH, PHYSICS, PITCH } from './config.js';
import { projectPoint3D, stepBallPhysics, triggerNetRipple } from './physics.js';
import { clamp, lerp } from './rng.js';

export function createPenaltyState(match) {
  return {
    active: true,
    turnTeam: 0, // 0 = Home shoots, 1 = Away shoots
    kickIndex: [0, 0],
    results: [[], []], // 'G' = goal, 'M' = miss/save
    stage: 'aim', // aim -> flight -> result
    stageTimer: 0,
    aimY: PITCH.halfY - 3.6,
    aimZ: 2.6,
    keeperDiveChoice: 0, // -1 left(far), 0 center, 1 right(near)
    aiKickTimer: 0.9,
    outcomeBanner: '',
    shooterId: 6,
    keeperId: 7,
  };
}

export function setupNextPenaltyKick(match, pen) {
  const shooterTeam = pen.turnTeam;
  const keeperTeam = 1 - shooterTeam;
  const kickNum = pen.kickIndex[shooterTeam];

  const outfield = match.players.filter((p) => p.team === shooterTeam && p.role !== 'GK');
  const shooter = outfield[(outfield.length - 1 - (kickNum % outfield.length) + outfield.length) % outfield.length];
  const keeper = match.players.find((p) => p.team === keeperTeam && p.role === 'GK');

  pen.shooterId = shooter.id;
  pen.keeperId = keeper.id;
  pen.stage = 'aim';
  pen.stageTimer = 0;
  pen.aiKickTimer = 0.85;
  pen.keeperDiveChoice = 0;
  pen.outcomeBanner = '';

  // Park non-participating players around the center circle cleanly
  let parkIdx = 0;
  for (const p of match.players) {
    p.vx = 0;
    p.vy = 0;
    p.hasBall = false;
    p.diveTimer = 0;
    p.tackleTimer = 0;
    p.stamina = 0.9;
    if (p.id === shooter.id || p.id === keeper.id) continue;
    const ang = (parkIdx / 12) * Math.PI * 2;
    p.x = PITCH.halfX - 4 + Math.cos(ang) * 7.5;
    p.y = PITCH.halfY + Math.sin(ang) * 9.5;
    p.facing = 0;
    parkIdx += 1;
  }

  const spotX = PITCH.length - PITCH.penaltySpotDist;
  shooter.x = spotX - 4.2;
  shooter.y = PITCH.halfY;
  shooter.facing = 0;

  keeper.x = PITCH.length - 1.2;
  keeper.y = PITCH.halfY;
  keeper.facing = Math.PI;

  match.ball.x = spotX;
  match.ball.y = PITCH.halfY;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.spinCurve = 0;
  match.ball.ownerId = null;
  match.ball.trail = [];
  match.controlledPlayerId = shooterTeam === 0 ? shooter.id : keeper.id;
}

export function launchPenaltyShot(match, pen, targetY, powerRatio, audio) {
  if (pen.stage !== 'aim') return;
  const shooter = match.players.find((p) => p.id === pen.shooterId);
  const keeper = match.players.find((p) => p.id === pen.keeperId);
  const ball = match.ball;

  const clampedY = clamp(targetY, PITCH.goalMinY + 0.5, PITCH.goalMaxY - 0.5);
  const pwr = clamp(powerRatio, 0.25, 1.0);
  const dx = PITCH.length - ball.x;
  const dy = clampedY - ball.y;
  const dist = Math.hypot(dx, dy) || 1;
  const spd = lerp(33, 52, pwr);
  const loft = lerp(5.2, 12.2, pwr);

  shooter.x = ball.x - 1.0;
  ball.vx = (dx / dist) * spd;
  ball.vy = (dy / dist) * spd;
  ball.vz = loft;
  ball.spinCurve = (clampedY < PITCH.halfY ? -0.45 : 0.45) * pwr;
  ball.shotPower = pwr;

  // Keeper dive: AI guesses if Home shoots; player choice if Away shoots
  let diveDir = pen.turnTeam === 0
    ? (match.rng.next() < 0.42 ? Math.sign(clampedY - PITCH.halfY) : match.rng.pick([-1, 0, 1]))
    : pen.keeperDiveChoice;
  if (diveDir !== 0) {
    keeper.diveTimer = 0.52;
    keeper.diveDir = diveDir;
    keeper.vy = diveDir * PHYSICS.keeperDiveSpeed * 0.92;
  }

  pen.stage = 'flight';
  pen.stageTimer = 0;
  audio?.playKick(pwr);
}

export function stepPenaltyShootout(match, pen, input, dt, audio, onFinish) {
  const keeper = match.players.find((p) => p.id === pen.keeperId);
  const ball = match.ball;

  if (pen.stage === 'aim') {
    if (pen.turnTeam === 0 && input) {
      input.stepCharge(dt, PHYSICS.maxChargeSec);
      pen.aimY = clamp(match.shotAimWorld.y, PITCH.goalMinY + 0.6, PITCH.goalMaxY - 0.6);
    } else if (pen.turnTeam === 1) {
      if (input) {
        const mv = input.readMovementVector();
        if (mv.y < -0.2) pen.keeperDiveChoice = -1;
        else if (mv.y > 0.2) pen.keeperDiveChoice = 1;
      }
      pen.aiKickTimer -= dt;
      if (pen.aiKickTimer <= 0) {
        const targetY = PITCH.halfY + match.rng.pick([-4.8, -2.2, 2.2, 4.8]);
        launchPenaltyShot(match, pen, targetY, match.rng.range(0.55, 0.88), audio);
      }
    }
    return;
  }

  if (pen.stage === 'flight') {
    pen.stageTimer += dt;
    if (keeper.diveTimer > 0) {
      keeper.diveTimer = Math.max(0, keeper.diveTimer - dt);
      keeper.y = clamp(keeper.y + keeper.vy * dt, PITCH.goalMinY - 1.5, PITCH.goalMaxY + 1.5);
      keeper.vy *= Math.exp(-3.2 * dt);
    }
    const events = [];
    stepBallPhysics(ball, match.nets, dt, events);

    // Check keeper save
    const distKeeper = Math.hypot(ball.x - keeper.x, ball.y - keeper.y);
    if (distKeeper < 2.4 && ball.z < 3.4 && ball.x < PITCH.length + 0.2) {
      ball.vx = -Math.abs(ball.vx) * 0.45;
      ball.vy += (ball.y - keeper.y) * 5;
      pen.results[pen.turnTeam].push('M');
      pen.kickIndex[pen.turnTeam] += 1;
      pen.stage = 'result';
      pen.stageTimer = 1.15;
      pen.outcomeBanner = `SAVED BY ${keeper.name.toUpperCase()}!`;
      audio?.playKick(0.5);
      return;
    }

    // Check goal
    if (ball.x > PITCH.length + 0.35 && ball.y > PITCH.goalMinY && ball.y < PITCH.goalMaxY && ball.z <= PITCH.goalHeight) {
      pen.results[pen.turnTeam].push('G');
      pen.kickIndex[pen.turnTeam] += 1;
      match.score[pen.turnTeam] += 1;
      pen.stage = 'result';
      pen.stageTimer = 1.25;
      pen.outcomeBanner = 'PENALTY SCORED!';
      match.crowdExcitement = 1.0;
      match.ledFlashTimer = 2.0;
      match.ledFlashTeam = pen.turnTeam;
      triggerNetRipple(match.nets, 'right', ball.y, ball.z, 44);
      audio?.playNetSwish();
      audio?.triggerCrowdRoar();
      return;
    }

    // Out / miss timeout
    if (pen.stageTimer > 1.35 || ball.x > PITCH.length + 4 || ball.y < 10 || ball.y > PITCH.width - 10) {
      pen.results[pen.turnTeam].push('M');
      pen.kickIndex[pen.turnTeam] += 1;
      pen.stage = 'result';
      pen.stageTimer = 1.1;
      pen.outcomeBanner = 'WIDE / OVER THE BAR!';
      audio?.playWhistle('short');
    }
    return;
  }

  if (pen.stage === 'result') {
    pen.stageTimer -= dt;
    if (pen.stageTimer <= 0) {
      const g0 = pen.results[0].filter((r) => r === 'G').length;
      const g1 = pen.results[1].filter((r) => r === 'G').length;
      const k0 = pen.results[0].length;
      const k1 = pen.results[1].length;
      const rem0 = Math.max(0, 5 - k0);
      const rem1 = Math.max(0, 5 - k1);

      const decidedEarly = (k0 <= 5 && k1 <= 5) && (g0 > g1 + rem1 || g1 > g0 + rem0);
      const decidedSudden = k0 >= 5 && k0 === k1 && g0 !== g1;
      if (decidedEarly || decidedSudden) {
        pen.active = false;
        onFinish();
        return;
      }
      pen.turnTeam = 1 - pen.turnTeam;
      setupNextPenaltyKick(match, pen);
    }
  }
}

export function renderPenaltyHud(ctx, match, pen) {
  if (!pen || !pen.active) return;
  ctx.save();

  // Interactive target reticle inside right goal mouth during user aim
  if (pen.stage === 'aim' && pen.turnTeam === 0) {
    const pt = projectPoint3D(PITCH.length, pen.aimY, pen.aimZ, match.camera);
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(pt.x - 18, pt.y);
    ctx.lineTo(pt.x + 18, pt.y);
    ctx.moveTo(pt.x, pt.y - 18);
    ctx.lineTo(pt.x, pt.y + 18);
    ctx.stroke();
  }

  // Shootout dot tally panel top-center
  const pw = 400;
  const px = CANVAS_WIDTH * 0.5 - pw * 0.5;
  const py = 74;
  ctx.fillStyle = 'rgba(9, 15, 29, 0.90)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, 54, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.45)';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  const prompt = pen.outcomeBanner
    || (pen.turnTeam === 0 ? 'PENALTY SHOOTOUT · AIM MOUSE & HOLD LMB/SPACE TO SHOOT' : 'DEFEND PENALTY · PRESS W (LEFT) OR S (RIGHT) TO DIVE!');
  ctx.fillText(prompt, CANVAS_WIDTH * 0.5, py + 15);

  const drawDots = (team, startX) => {
    const res = pen.results[team];
    const slots = Math.max(5, res.length);
    for (let i = 0; i < slots; i += 1) {
      const cx = startX + i * 20;
      const cy = py + 37;
      ctx.fillStyle = res[i] === 'G' ? '#4ade80' : res[i] === 'M' ? '#ef4444' : 'rgba(255,255,255,0.18)';
      ctx.beginPath();
      ctx.arc(cx, cy, 6, 0, Math.PI * 2);
      ctx.fill();
    }
  };
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(match.homeClub.short, px + 16, py + 37);
  drawDots(0, px + 58);

  ctx.textAlign = 'right';
  ctx.fillText(match.awayClub.short, px + pw - 16, py + 37);
  drawDots(1, px + pw - 144);
  ctx.restore();
}
