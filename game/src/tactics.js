// Tactical 7v7 team AI: dynamic formation anchors, passing triangles, pressing, and diving keepers.

import { DIFFICULTIES, FORMATIONS, MENTALITIES, PHYSICS, PITCH } from './config.js';
import { clamp, lerp } from './rng.js';

export function computeFormationAnchor(player, teamDir, formationKey, ball, teamHasBall, mentalityIndex) {
  const formation = FORMATIONS[formationKey] || FORMATIONS['2-3-1'];
  const slot = formation.slots[player.slotIndex] || formation.slots[0];
  const mentality = MENTALITIES[mentalityIndex] || MENTALITIES[1];

  const baseNormX = teamDir === 1 ? slot.x : 1 - slot.x;
  const baseNormY = teamDir === 1 ? slot.y : 1 - slot.y;
  let ax = baseNormX * PITCH.length;
  let ay = baseNormY * PITCH.width;

  if (player.role === 'GK') {
    const goalX = teamDir === 1 ? 3.2 : PITCH.length - 3.2;
    const distFromGoal = Math.abs(ball.x - goalX);
    const stepOut = clamp(6.2 - distFromGoal * 0.06, 1.4, 5.8);
    ax = teamDir === 1 ? 1.8 + stepOut : PITCH.length - 1.8 - stepOut;
    ay = PITCH.halfY + clamp((ball.y - PITCH.halfY) * 0.24, -5.6, 5.6);
    return { x: ax, y: ay };
  }

  const ballShiftX = (ball.x - PITCH.halfX) * (teamHasBall ? 0.52 : 0.44);
  const ballShiftY = (ball.y - PITCH.halfY) * 0.34;
  const phasePush = teamHasBall ? 7.5 * teamDir : -6.0 * teamDir;
  const mentPush = mentality.lineShift * teamDir;

  ax += ballShiftX + phasePush + mentPush;
  ay += ballShiftY;

  // Dynamic attacking support triangles & wing overlaps
  if (teamHasBall) {
    if (player.role === 'ST') {
      ax += 6.5 * teamDir;
    } else if (player.role === 'LM' || player.role === 'RM') {
      const wingSpread = player.role === 'LM' ? -4.5 : 4.5;
      ay += wingSpread * (teamDir === 1 ? 1 : -1);
      ax += 4.0 * teamDir;
    }
  } else {
    // Compact defensive shape toward own goal
    ay = lerp(ay, PITCH.halfY + (ball.y - PITCH.halfY) * 0.45, 0.22);
  }

  return {
    x: clamp(ax, 8.5, PITCH.length - 8.5),
    y: clamp(ay, 5.5, PITCH.width - 5.5),
  };
}

export function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax;
  const vy = by - ay;
  const len2 = vx * vx + vy * vy;
  if (len2 < 0.0001) return Math.hypot(px - ax, py - ay);
  const t = clamp(((px - ax) * vx + (py - ay) * vy) / len2, 0, 1);
  return Math.hypot(px - (ax + vx * t), py - (ay + vy * t));
}

export function isLaneClear(ax, ay, bx, by, opponents, margin = 2.7) {
  for (const opp of opponents) {
    const d = pointToSegmentDist(opp.x, opp.y, ax, ay, bx, by);
    if (d < margin) return false;
  }
  return true;
}

export function findBestPassTarget(passer, teammates, opponents, aimDx, aimDy, teamDir, forThroughBall = false) {
  const aimLen = Math.hypot(aimDx, aimDy);
  const ux = aimLen > 0.05 ? aimDx / aimLen : teamDir;
  const uy = aimLen > 0.05 ? aimDy / aimLen : 0;

  let best = null;
  let bestScore = -Infinity;

  for (const mate of teammates) {
    if (mate.id === passer.id || mate.role === 'GK') continue;
    const leadX = forThroughBall ? mate.x + teamDir * 7.5 + mate.vx * 0.35 : mate.x + mate.vx * 0.22;
    const leadY = forThroughBall ? mate.y + mate.vy * 0.3 : mate.y + mate.vy * 0.2;
    const dx = leadX - passer.x;
    const dy = leadY - passer.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 4.5 || dist > 62) continue;

    const align = (dx * ux + dy * uy) / dist;
    if (aimLen > 0.05 && align < 0.12) continue;

    let minOppDist = 99;
    let laneBlock = 0;
    for (const opp of opponents) {
      const segD = pointToSegmentDist(opp.x, opp.y, passer.x, passer.y, leadX, leadY);
      if (segD < 3.6) laneBlock += (3.6 - segD) * 1.4;
      const md = Math.hypot(opp.x - leadX, opp.y - leadY);
      if (md < minOppDist) minOppDist = md;
    }

    const forwardBonus = ((leadX - passer.x) * teamDir) * 0.045;
    const distSweetSpot = 1 - Math.abs(dist - 22) / 48;
    const openSpace = clamp(minOppDist / 9, 0, 1.3);
    const score = align * 3.8 + forwardBonus + openSpace * 1.15 + distSweetSpot * 0.65 - laneBlock;

    if (score > bestScore) {
      bestScore = score;
      best = {
        player: mate,
        targetX: clamp(leadX, 4, PITCH.length - 4),
        targetY: clamp(leadY, 3.5, PITCH.width - 3.5),
        score,
        clear: laneBlock < 1.0,
      };
    }
  }
  return best;
}

export function selectPressers(teamPlayers, ball, controlledId) {
  const candidates = teamPlayers
    .filter((p) => p.role !== 'GK' && p.id !== controlledId)
    .map((p) => ({ p, d: Math.hypot(p.x - ball.x, p.y - ball.y) }))
    .sort((a, b) => a.d - b.d);

  return {
    primary: candidates[0]?.p ?? null,
    cover: candidates[1]?.p ?? null,
  };
}

export function stepGoalkeeperAI(keeper, ball, teamDir, diffCfg, dt, actions) {
  const goalX = teamDir === 1 ? 1.8 : PITCH.length - 1.8;
  const attackGoalX = teamDir === 1 ? PITCH.length : 0;

  if (keeper.diveTimer > 0) {
    keeper.diveTimer = Math.max(0, keeper.diveTimer - dt);
    keeper.x = clamp(keeper.x + keeper.vx * dt, 0.8, PITCH.length - 0.8);
    keeper.y = clamp(keeper.y + keeper.vy * dt, PITCH.goalMinY - 2.5, PITCH.goalMaxY + 2.5);
    keeper.vx *= Math.exp(-3.4 * dt);
    keeper.vy *= Math.exp(-3.4 * dt);
    return;
  }

  // If keeper holds the ball, quickly distribute to an open teammate
  if (ball.ownerId === keeper.id) {
    keeper.holdTimer += dt;
    keeper.facing = teamDir === 1 ? 0 : Math.PI;
    if (keeper.holdTimer > 0.62) {
      keeper.holdTimer = 0;
      actions.keeperDistribute(keeper);
    }
    return;
  }

  // Detect incoming shot toward keeper's goal
  const headingTowardGoal = teamDir === 1 ? ball.vx < -8 : ball.vx > 8;
  const distToGoalLine = Math.abs(ball.x - goalX);

  if (headingTowardGoal && distToGoalLine < 36 && ball.ownerId === null) {
    const timeToLine = Math.abs((goalX - ball.x) / (ball.vx || 0.001));
    if (timeToLine > 0.04 && timeToLine < 1.15) {
      const predictedY = clamp(ball.y + ball.vy * timeToLine, PITCH.goalMinY - 1.5, PITCH.goalMaxY + 1.5);
      const dy = predictedY - keeper.y;
      if (Math.abs(dy) > 1.35 && timeToLine < 0.42 * diffCfg.keeperSkill && Math.abs(dy) < 7.8) {
        // Trigger dramatic full-stretch diving save!
        const dirY = Math.sign(dy);
        keeper.diveTimer = PHYSICS.keeperDiveDuration;
        keeper.diveDir = dirY;
        keeper.vx = teamDir * 2.2;
        keeper.vy = dirY * PHYSICS.keeperDiveSpeed * diffCfg.keeperSkill;
        keeper.facing = Math.atan2(ball.y - keeper.y, ball.x - keeper.x);
        return;
      }
      // Track predicted intercept smoothly
      const targetX = teamDir === 1 ? clamp(2.4 + distToGoalLine * 0.08, 1.8, 6.2) : clamp(PITCH.length - 2.4 - distToGoalLine * 0.08, PITCH.length - 6.2, PITCH.length - 1.8);
      moveToward(keeper, targetX, predictedY, PHYSICS.keeperSpeed * diffCfg.keeperSkill, dt);
      keeper.facing = Math.atan2(ball.y - keeper.y, ball.x - keeper.x);
      return;
    }
  }

  // Standard box positioning: bisect angle between ball and goal center
  const angleToBall = Math.atan2(ball.y - PITCH.halfY, ball.x - goalX);
  const sweepDist = clamp(distToGoalLine * 0.14, 1.4, 5.4);
  const targetX = clamp(goalX + Math.cos(angleToBall) * sweepDist, teamDir === 1 ? 1.5 : PITCH.length - 7.5, teamDir === 1 ? 7.5 : PITCH.length - 1.5);
  const targetY = clamp(PITCH.halfY + Math.sin(angleToBall) * Math.min(5.8, sweepDist * 1.45), PITCH.goalMinY + 0.6, PITCH.goalMaxY - 0.6);

  // Rush loose balls inside 6-yard box
  if (ball.ownerId === null && distToGoalLine < 10.5 && Math.abs(ball.y - PITCH.halfY) < 12) {
    moveToward(keeper, ball.x, ball.y, PHYSICS.keeperSpeed * 1.05, dt);
  } else {
    moveToward(keeper, targetX, targetY, PHYSICS.keeperSpeed * 0.85, dt);
  }
  keeper.facing = Math.atan2(ball.y - keeper.y, (attackGoalX - keeper.x) * 0.25 + (ball.x - keeper.x));
}

export function stepOutfieldAI(player, match, teamDir, isControlledTeam, diffCfg, dt, actions) {
  const ball = match.ball;
  const team = player.team;
  const oppTeam = team === 0 ? 1 : 0;
  const teammates = match.players.filter((p) => p.team === team);
  const opponents = match.players.filter((p) => p.team === oppTeam);
  const teamHasBall = match.possessionTeam === team;
  const attackGoalX = teamDir === 1 ? PITCH.length : 0;
  const formationKey = team === 0 ? match.config.homeFormation : match.config.awayFormation;
  const mentalityIdx = team === 0 ? match.mentality : 1;

  // Cooldown timers
  if (player.aiDecisionTimer > 0) player.aiDecisionTimer -= dt;

  // Case 1: AI player currently has the ball
  if (ball.ownerId === player.id) {
    const distToGoal = Math.hypot(attackGoalX - player.x, PITCH.halfY - player.y);

    // Shoot when in range with open angle
    if (distToGoal < 30 && player.aiDecisionTimer <= 0) {
      const shootChance = distToGoal < 19 ? 0.82 : 0.42;
      if (match.rng.next() < shootChance * diffCfg.aiShotAcc) {
        const cornerOffset = (match.rng.next() < 0.5 ? -1 : 1) * match.rng.range(2.6, 5.2);
        const aimY = PITCH.halfY + cornerOffset;
        const charge = clamp(0.45 + (distToGoal / 38) * 0.42, 0.42, 0.88);
        const curve = (aimY < player.y ? 1 : -1) * match.rng.range(0.25, 0.72);
        actions.shoot(player, attackGoalX, aimY, charge, curve);
        player.aiDecisionTimer = 0.55;
        return;
      }
    }

    // Check pressure from nearest defender
    let nearestOppDist = 99;
    let nearestOpp = null;
    for (const opp of opponents) {
      const d = Math.hypot(opp.x - player.x, opp.y - player.y);
      if (d < nearestOppDist) {
        nearestOppDist = d;
        nearestOpp = opp;
      }
    }

    // Look for a smart progressive pass when pressed or building triangles
    if (player.aiDecisionTimer <= 0 && (nearestOppDist < 6.8 || match.rng.next() < 0.045 * diffCfg.aiReaction)) {
      const best = findBestPassTarget(player, teammates, opponents, teamDir, 0, teamDir, distToGoal < 48 && match.rng.next() < 0.35);
      if (best && (best.score > 1.8 || nearestOppDist < 5.2)) {
        const through = best.score > 3.2 && distToGoal < 52 && match.rng.next() < 0.35;
        actions.pass(player, best.targetX, best.targetY, best.player, through);
        player.aiDecisionTimer = 0.48;
        return;
      }
    }

    // Otherwise dribble intelligently toward goal while dodging nearest defender
    let steerX = attackGoalX - player.x;
    let steerY = (PITCH.halfY + Math.sin(match.elapsed * 0.9 + player.slotIndex) * 11) - player.y;
    if (nearestOpp && nearestOppDist < 9.5) {
      steerX += (player.x - nearestOpp.x) * 2.4;
      steerY += (player.y - nearestOpp.y) * 3.1;
    }
    const len = Math.hypot(steerX, steerY) || 1;
    const sprint = player.stamina > 0.32 && nearestOppDist < 12;
    drivePlayer(player, steerX / len, steerY / len, sprint, dt, diffCfg.aiPressSpeed);
    return;
  }

  // Case 2: Team does NOT have ball — coordinate pressing vs zonal shape
  const controlledId = isControlledTeam ? match.controlledPlayerId : -1;
  const pressers = selectPressers(teammates, ball, controlledId);
  const secondManActive = isControlledTeam && match.secondManPress;

  if (!teamHasBall && (player === pressers.primary || (secondManActive && player === pressers.cover))) {
    // Lead presser closes down ball carrier or loose ball
    const interceptX = clamp(ball.x + ball.vx * 0.18, 2, PITCH.length - 2);
    const interceptY = clamp(ball.y + ball.vy * 0.18, 2, PITCH.width - 2);
    const distBall = Math.hypot(interceptX - player.x, interceptY - player.y);
    const wantSprint = player.stamina > 0.25 && distBall > 4.5 && distBall < 24;
    moveToward(player, interceptX, interceptY, (wantSprint ? PHYSICS.sprintSpeed : PHYSICS.baseSpeed) * diffCfg.aiPressSpeed, dt, wantSprint);

    // Timed tackle if close to rival ball carrier
    if (ball.ownerId !== null && distBall < PHYSICS.tackleRange * 0.92 && player.tackleCooldown <= 0 && !isControlledTeam) {
      if (match.rng.next() < 0.08 * diffCfg.aiReaction) {
        actions.tackle(player);
      }
    }
    return;
  }

  // Case 3: Teammate support movement or zonal cover
  const anchor = computeFormationAnchor(player, teamDir, formationKey, ball, teamHasBall, mentalityIdx);

  // If teammate has ball and this player is forward, make intelligent off-ball run into open lane
  if (teamHasBall && (player.role === 'ST' || player.role === 'LM' || player.role === 'RM' || player.role === 'CM')) {
    const carrier = match.players.find((p) => p.id === ball.ownerId);
    if (carrier) {
      const distToCarrier = Math.hypot(anchor.x - carrier.x, anchor.y - carrier.y);
      if (distToCarrier < 11) {
        anchor.x = clamp(anchor.x + teamDir * 9.5, 10, PITCH.length - 10);
      }
    }
  }

  const distAnchor = Math.hypot(anchor.x - player.x, anchor.y - player.y);
  if (distAnchor > 1.4) {
    const wantSprint = distAnchor > 15 && player.stamina > 0.42;
    moveToward(player, anchor.x, anchor.y, wantSprint ? PHYSICS.sprintSpeed * 0.92 : PHYSICS.baseSpeed * 0.92, dt, wantSprint);
  } else {
    player.vx *= Math.exp(-8 * dt);
    player.vy *= Math.exp(-8 * dt);
    player.facing = Math.atan2(ball.y - player.y, ball.x - player.x);
    player.stamina = clamp(player.stamina + PHYSICS.staminaRegenIdle * dt, 0, 1);
  }
}

export function drivePlayer(player, dirX, dirY, sprinting, dt, speedMul = 1) {
  const len = Math.hypot(dirX, dirY);
  if (len < 0.01) {
    player.vx *= Math.exp(-10 * dt);
    player.vy *= Math.exp(-10 * dt);
    player.stamina = clamp(player.stamina + PHYSICS.staminaRegenIdle * dt, 0, 1);
    return;
  }
  const ux = dirX / len;
  const uy = dirY / len;
  const canSprint = sprinting && player.stamina > 0.04;
  const staminaPenalty = player.stamina < 0.22 ? lerp(0.76, 1.0, player.stamina / 0.22) : 1.0;
  let maxSpd = (canSprint ? PHYSICS.sprintSpeed : PHYSICS.baseSpeed) * staminaPenalty * speedMul;
  if (player.hasBall) maxSpd *= PHYSICS.dribbleSpeedFactor;

  const targetVx = ux * maxSpd;
  const targetVy = uy * maxSpd;
  const accel = 1 - Math.exp(-11.5 * dt);
  player.vx = lerp(player.vx, targetVx, accel);
  player.vy = lerp(player.vy, targetVy, accel);
  player.facing = Math.atan2(uy, ux);

  if (canSprint) {
    player.stamina = clamp(player.stamina - PHYSICS.staminaDrainPerSec * dt, 0, 1);
  } else {
    player.stamina = clamp(player.stamina + PHYSICS.staminaRegenJog * dt, 0, 1);
  }
}

export function moveToward(player, tx, ty, maxSpeed, dt, sprinting = false) {
  const dx = tx - player.x;
  const dy = ty - player.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.35) {
    player.vx *= Math.exp(-10 * dt);
    player.vy *= Math.exp(-10 * dt);
    player.stamina = clamp(player.stamina + PHYSICS.staminaRegenIdle * dt, 0, 1);
    return;
  }
  const scale = clamp(dist / 3.5, 0.25, 1);
  const spd = maxSpeed * scale;
  const accel = 1 - Math.exp(-10.5 * dt);
  player.vx = lerp(player.vx, (dx / dist) * spd, accel);
  player.vy = lerp(player.vy, (dy / dist) * spd, accel);
  player.facing = Math.atan2(dy, dx);
  if (sprinting) {
    player.stamina = clamp(player.stamina - PHYSICS.staminaDrainPerSec * 0.85 * dt, 0, 1);
  } else {
    player.stamina = clamp(player.stamina + PHYSICS.staminaRegenJog * dt, 0, 1);
  }
}
