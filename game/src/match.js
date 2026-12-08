// Core 7v7 match simulation: dribbling, passing triangles, rising shots, tackles, set pieces, and stats.

import { CLUBS, DIFFICULTIES, FORMATIONS, MATCH_RULES, PHYSICS, PITCH } from './config.js';
import { createPenaltyState, setupNextPenaltyKick, stepPenaltyShootout } from './penalties.js';
import { createCameraState, createNetState, stepBallPhysics, stepNetPhysics, updateCamera } from './physics.js';
import { captureReplayFrame, createReplayRecorder, startGoalReplay, stepReplayPlayback } from './replay.js';
import { clamp, createSeededRng, lerp } from './rng.js';
import { drivePlayer, findBestPassTarget, stepGoalkeeperAI, stepOutfieldAI } from './tactics.js';
import { createWeatherState, stepWeather } from './weather.js';

export const PHASE = {
  TITLE: 'title',
  KICKOFF: 'kickoff',
  PLAYING: 'playing',
  GOAL_CELEBRATION: 'goal_celebration',
  REPLAY: 'replay',
  SET_PIECE: 'set_piece',
  HALFTIME: 'halftime',
  FULLTIME: 'fulltime',
};

export function createMatchState(options = {}) {
  const seed = options.seed ?? 1;
  const rng = createSeededRng(seed);
  const homeClubIdx = options.homeClubIdx ?? 0;
  const awayClubIdx = options.awayClubIdx ?? 1;
  const homeFormation = options.homeFormation ?? '2-3-1';
  const awayFormation = options.awayFormation ?? '2-3-1';
  const difficultyIdx = options.difficultyIdx ?? 1;
  const modeIdx = options.modeIdx ?? 0;
  const weatherIdx = options.weatherIdx ?? 0;

  const match = {
    rng,
    phase: options.startInTitle ? PHASE.TITLE : PHASE.KICKOFF,
    paused: false,
    elapsed: 0,
    phaseTimer: MATCH_RULES.kickoffFreezeSec,
    half: 1,
    clockSec: 0,
    goldenGoal: false,
    cupRound: options.cupRound ?? 1,
    cupOpponents: options.cupOpponents ?? [1, 2, 3],
    config: {
      homeClubIdx,
      awayClubIdx,
      homeFormation,
      awayFormation,
      difficultyIdx,
      modeIdx,
      weatherIdx,
    },
    weather: createWeatherState(weatherIdx, rng),
    penalty: null,
    homeClub: CLUBS[homeClubIdx],
    awayClub: CLUBS[awayClubIdx],
    score: [0, 0],
    possessionTeam: 0,
    kickoffTeam: 0,
    mentality: 1,
    secondManPress: false,
    controlledPlayerId: 6,
    lastTouchTeam: 0,
    lastTouchPlayerId: 6,
    prevTouchPlayerId: null,
    passChain: 0,
    passTriangle: [],
    passTargetPreview: null,
    shotAimWorld: { x: PITCH.length, y: PITCH.halfY },
    crowdExcitement: 0.25,
    ledFlashTimer: 0,
    ledFlashTeam: 0,
    commentary: 'Kickoff at Solaris Bowl! Shape your passes and attack the box.',
    commentaryTimer: 4.0,
    bannerText: '',
    bannerSub: '',
    bannerColor: '#facc15',
    setPieceInfo: null,
    camera: createCameraState(),
    nets: createNetState(),
    replay: createReplayRecorder(),
    replayFrame: null,
    particles: [],
    crowdFlashes: [],
    goals: [],
    stats: {
      possessionFrames: [1, 1],
      shots: [0, 0],
      shotsOnTarget: [0, 0],
      passesAttempted: [0, 0],
      passesCompleted: [0, 0],
      tacklesWon: [0, 0],
      saves: [0, 0],
      topShotKmh: [0, 0],
    },
    ball: {
      x: PITCH.halfX,
      y: PITCH.halfY,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      spinCurve: 0,
      spinTop: 0,
      rollAngle: 0,
      moveDir: 0,
      ownerId: null,
      intendedReceiverId: null,
      passFromId: null,
      passTeam: -1,
      shotPower: 0,
      trail: [],
    },
    players: [],
  };

  buildSquads(match);
  positionForKickoff(match, 0);
  if (modeIdx === 2 && !options.startInTitle) {
    match.penalty = createPenaltyState(match);
    setupNextPenaltyKick(match, match.penalty);
    match.phase = PHASE.PLAYING;
    match.clockSec = MATCH_RULES.realSecondsPerHalf * 2;
  }
  return match;
}

export function buildSquads(match) {
  match.players = [];
  const teams = [
    { team: 0, club: match.homeClub, formation: match.config.homeFormation },
    { team: 1, club: match.awayClub, formation: match.config.awayFormation },
  ];

  let nextId = 0;
  for (const t of teams) {
    const slots = (FORMATIONS[t.formation] || FORMATIONS['2-3-1']).slots;
    for (let i = 0; i < slots.length; i += 1) {
      const bio = t.club.roster[i % t.club.roster.length];
      match.players.push({
        id: nextId++,
        team: t.team,
        slotIndex: i,
        role: slots[i].role,
        num: bio.num,
        name: bio.name,
        skin: bio.skin,
        hair: bio.hair,
        captain: Boolean(bio.captain),
        x: PITCH.halfX,
        y: PITCH.halfY,
        vx: 0,
        vy: 0,
        facing: t.team === 0 ? 0 : Math.PI,
        stride: 0,
        stamina: 1,
        hasBall: false,
        pickupCooldown: 0,
        tackleTimer: 0,
        tackleCooldown: 0,
        staggerTimer: 0,
        diveTimer: 0,
        diveDir: 0,
        holdTimer: 0,
        aiDecisionTimer: 0.25 + i * 0.06,
        goalsScored: 0,
        assists: 0,
      });
    }
  }
  match.controlledPlayerId = 6;
}

export function getAttackDirection(match, team) {
  const base = team === 0 ? 1 : -1;
  return match.half === 2 ? -base : base;
}

export function positionForKickoff(match, kickoffTeam) {
  match.kickoffTeam = kickoffTeam;
  match.ball.x = PITCH.halfX;
  match.ball.y = PITCH.halfY;
  match.ball.z = 0;
  match.ball.vx = 0;
  match.ball.vy = 0;
  match.ball.vz = 0;
  match.ball.spinCurve = 0;
  match.ball.spinTop = 0;
  match.ball.ownerId = null;
  match.ball.intendedReceiverId = null;
  match.ball.trail = [];

  for (const p of match.players) {
    const dir = getAttackDirection(match, p.team);
    const formation = FORMATIONS[p.team === 0 ? match.config.homeFormation : match.config.awayFormation] || FORMATIONS['2-3-1'];
    const slot = formation.slots[p.slotIndex];
    const normX = dir === 1 ? slot.x * 0.62 : 1 - slot.x * 0.62;
    const normY = dir === 1 ? slot.y : 1 - slot.y;
    p.x = clamp(normX * PITCH.length, 3, PITCH.length - 3);
    p.y = clamp(normY * PITCH.width, 4, PITCH.width - 4);
    p.vx = 0;
    p.vy = 0;
    p.facing = dir === 1 ? 0 : Math.PI;
    p.hasBall = false;
    p.pickupCooldown = 0;
    p.tackleTimer = 0;
    p.diveTimer = 0;
    p.staggerTimer = 0;
    p.stamina = clamp(p.stamina + 0.12, 0.55, 1);

    if (p.role === 'GK') {
      p.x = dir === 1 ? 3.2 : PITCH.length - 3.2;
      p.y = PITCH.halfY;
    }
  }

  // Place kickoff team's striker right beside the center spot
  const kicker = match.players.find((p) => p.team === kickoffTeam && p.slotIndex === 6)
    || match.players.find((p) => p.team === kickoffTeam && p.role !== 'GK');
  if (kicker) {
    const dir = getAttackDirection(match, kickoffTeam);
    kicker.x = PITCH.halfX - dir * 1.4;
    kicker.y = PITCH.halfY;
    kicker.facing = dir === 1 ? 0 : Math.PI;
    if (kickoffTeam === 0) {
      match.controlledPlayerId = kicker.id;
    }
  }
}

export function setCommentary(match, text, duration = 3.2) {
  match.commentary = text;
  match.commentaryTimer = duration;
}

export function spawnParticles(match, x, y, z, color, count, speed, life = 0.55) {
  for (let i = 0; i < count; i += 1) {
    const a = match.rng.range(0, Math.PI * 2);
    const spd = match.rng.range(speed * 0.35, speed);
    match.particles.push({
      x,
      y,
      z: z + match.rng.range(0, 0.3),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      vz: match.rng.range(2.2, 6.8),
      color,
      size: match.rng.range(2.2, 4.8),
      age: 0,
      life: life * match.rng.range(0.7, 1.3),
      confetti: false,
    });
  }
}

export function spawnGoalConfetti(match, club) {
  const palette = [club.primary, club.secondary, '#ffffff', '#facc15'];
  for (let i = 0; i < 65; i += 1) {
    const sideX = match.rng.range(4, PITCH.length - 4);
    const topStand = match.rng.next() < 0.72;
    match.particles.push({
      x: sideX,
      y: topStand ? match.rng.range(-8, 2) : match.rng.range(PITCH.width - 2, PITCH.width + 6),
      z: match.rng.range(3.5, 11.5),
      vx: match.rng.range(-4.5, 4.5),
      vy: topStand ? match.rng.range(3.5, 10) : match.rng.range(-8, -3),
      vz: match.rng.range(1.5, 6.0),
      color: palette[i % palette.length],
      size: match.rng.range(3.5, 6.5),
      age: 0,
      life: match.rng.range(1.4, 2.6),
      confetti: true,
      spin: match.rng.range(-8, 8),
    });
  }
}

export function switchActivePlayer(match, preferredId = null) {
  if (preferredId !== null) {
    const target = match.players.find((p) => p.id === preferredId && p.team === 0);
    if (target) {
      match.controlledPlayerId = target.id;
      return;
    }
  }
  const ball = match.ball;
  let best = null;
  let bestDist = Infinity;
  for (const p of match.players) {
    if (p.team !== 0 || p.role === 'GK' || p.id === match.controlledPlayerId) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestDist) {
      bestDist = d;
      best = p;
    }
  }
  if (best) match.controlledPlayerId = best.id;
}

export function executePass(match, passer, targetX, targetY, receiver, throughBall, audio) {
  const ball = match.ball;
  const dx = targetX - passer.x;
  const dy = targetY - passer.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;

  const speed = throughBall
    ? clamp(22 + dist * 0.42, 24, PHYSICS.throughBallSpeed + 5)
    : clamp(18 + dist * 0.56, PHYSICS.passMinSpeed, PHYSICS.passMaxSpeed);

  ball.ownerId = null;
  passer.hasBall = false;
  passer.pickupCooldown = 0.24;
  passer.facing = Math.atan2(uy, ux);

  ball.x = passer.x + ux * (PHYSICS.playerRadius + 0.5);
  ball.y = passer.y + uy * (PHYSICS.playerRadius + 0.5);
  ball.z = 0.1;
  ball.vx = ux * speed;
  ball.vy = uy * speed;
  ball.vz = throughBall ? clamp(4.2 + dist * 0.08, 4.5, 7.6) : 0.6;
  ball.spinCurve = 0;
  ball.spinTop = throughBall ? 0.35 : 0;
  ball.shotPower = throughBall ? 0.55 : 0.28;
  ball.intendedReceiverId = receiver ? receiver.id : null;
  ball.passFromId = passer.id;
  ball.passTeam = passer.team;

  match.prevTouchPlayerId = match.lastTouchPlayerId;
  match.lastTouchPlayerId = passer.id;
  match.lastTouchTeam = passer.team;
  match.stats.passesAttempted[passer.team] += 1;

  // Record pass triangle node for visual passing-lane highlight
  match.passTriangle.push({ x: passer.x, y: passer.y, age: 0 });
  if (match.passTriangle.length > 3) match.passTriangle.shift();

  if (passer.team === 0 && receiver && receiver.role !== 'GK') {
    match.controlledPlayerId = receiver.id;
  }

  spawnParticles(match, ball.x, ball.y, 0.1, '#a7f3d0', 5, 5.5, 0.32);
  audio?.playPass();
  if (throughBall && receiver) {
    setCommentary(match, `${passer.name} threads a clever through-ball for ${receiver.name}!`, 2.6);
  }
}

export function executeShot(match, shooter, aimX, aimY, chargeRatio, curveInput, audio) {
  const ball = match.ball;
  const dx = aimX - shooter.x;
  const dy = aimY - shooter.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;

  const power = clamp(chargeRatio, 0.15, 1.0);
  const staminaAcc = shooter.stamina < 0.25 ? 0.85 : 1.0;
  const speed = lerp(PHYSICS.shotMinSpeed, PHYSICS.shotMaxSpeed, power) * staminaAcc;
  // Over-charging past 0.94 risks lifting high over the bar
  const overLift = power > 0.94 ? (power - 0.94) * 34 : 0;
  const loft = lerp(PHYSICS.shotMinLoft, PHYSICS.shotMaxLoft, Math.pow(power, 0.88)) + overLift;

  ball.ownerId = null;
  shooter.hasBall = false;
  shooter.pickupCooldown = 0.3;
  shooter.facing = Math.atan2(uy, ux);

  ball.x = shooter.x + ux * (PHYSICS.playerRadius + 0.55);
  ball.y = shooter.y + uy * (PHYSICS.playerRadius + 0.55);
  ball.z = 0.2;
  ball.vx = ux * speed;
  ball.vy = uy * speed;
  ball.vz = loft;
  ball.spinCurve = clamp(curveInput, -1, 1) * (0.45 + power * 0.72);
  ball.spinTop = 0.42 + power * 0.35;
  ball.shotPower = power;
  ball.intendedReceiverId = null;
  ball.passFromId = null;
  ball.passTeam = -1;

  match.prevTouchPlayerId = match.lastTouchPlayerId;
  match.lastTouchPlayerId = shooter.id;
  match.lastTouchTeam = shooter.team;

  const kmh = Math.round(speed * 2.35);
  match.stats.shots[shooter.team] += 1;
  if (kmh > match.stats.topShotKmh[shooter.team]) {
    match.stats.topShotKmh[shooter.team] = kmh;
  }

  // Estimate on-target toward goal mouth
  const dir = getAttackDirection(match, shooter.team);
  const targetGoalX = dir === 1 ? PITCH.length : 0;
  if ((targetGoalX - shooter.x) * ux > 0) {
    const tGoal = (targetGoalX - shooter.x) / (ux * speed);
    const projY = shooter.y + uy * speed * tGoal;
    if (projY > PITCH.goalMinY - 1.0 && projY < PITCH.goalMaxY + 1.0 && overLift < 1.2) {
      match.stats.shotsOnTarget[shooter.team] += 1;
    }
  }

  match.crowdExcitement = clamp(match.crowdExcitement + 0.25 + power * 0.2, 0, 1);
  match.camera.shake = Math.max(match.camera.shake, 0.22 * power);
  spawnParticles(match, ball.x, ball.y, 0.25, '#fde047', 10, 9.5, 0.42);
  audio?.playKick(power);
  setCommentary(
    match,
    power > 0.7
      ? `${shooter.name} unleashes a rising ${kmh} km/h curler!`
      : `${shooter.name} strikes toward goal!`,
    2.6,
  );
}

export function executeTackle(match, tackler, audio) {
  if (tackler.tackleCooldown > 0 || tackler.tackleTimer > 0) return;
  const ball = match.ball;
  const dx = ball.x - tackler.x;
  const dy = ball.y - tackler.y;
  const dist = Math.hypot(dx, dy);
  const dirX = dist > 0.2 ? dx / dist : Math.cos(tackler.facing);
  const dirY = dist > 0.2 ? dy / dist : Math.sin(tackler.facing);

  tackler.tackleTimer = PHYSICS.tackleDuration;
  tackler.tackleCooldown = PHYSICS.tackleCooldown;
  tackler.vx = dirX * PHYSICS.tackleSpeed;
  tackler.vy = dirY * PHYSICS.tackleSpeed;
  tackler.facing = Math.atan2(dirY, dirX);
  tackler.stamina = clamp(tackler.stamina - PHYSICS.tackleStaminaCost, 0, 1);

  spawnParticles(match, tackler.x, tackler.y, 0.05, '#86efac', 8, 6.5, 0.36);
  audio?.playPass();
}

function handleGoalScored(match, scoringTeam, audio) {
  match.score[scoringTeam] += 1;
  const club = scoringTeam === 0 ? match.homeClub : match.awayClub;
  const scorer = match.players.find((p) => p.id === match.lastTouchPlayerId && p.team === scoringTeam)
    || match.players.find((p) => p.team === scoringTeam && p.slotIndex === 6);
  const assister = match.prevTouchPlayerId !== null && match.prevTouchPlayerId !== scorer?.id
    ? match.players.find((p) => p.id === match.prevTouchPlayerId && p.team === scoringTeam)
    : null;

  if (scorer) scorer.goalsScored += 1;
  if (assister) assister.assists += 1;

  const minute = Math.min(90, Math.max(1, Math.ceil((match.clockSec / (MATCH_RULES.realSecondsPerHalf * 2)) * 90)));
  const speedKmh = Math.max(58, Math.round(Math.hypot(match.ball.vx, match.ball.vy) * 2.35));

  const goalInfo = {
    team: scoringTeam,
    clubName: club.name,
    clubShort: club.short,
    clubColor: club.primary,
    clubAccent: club.secondary,
    scorerName: scorer ? scorer.name : club.short,
    scorerNum: scorer ? scorer.num : 10,
    assistName: assister ? assister.name : null,
    minute,
    speedKmh,
    scoreLine: `${match.score[0]} - ${match.score[1]}`,
  };
  match.goals.push(goalInfo);

  match.phase = PHASE.GOAL_CELEBRATION;
  match.phaseTimer = MATCH_RULES.goalCelebrationSec;
  match.crowdExcitement = 1.0;
  match.ledFlashTimer = 4.2;
  match.ledFlashTeam = scoringTeam;
  match.camera.shake = 0.72;
  match.bannerText = `GOAL! ${club.short}`;
  match.bannerSub = `${goalInfo.scorerName} #${goalInfo.scorerNum} · ${minute}'${assister ? ` (Ast: ${assister.name})` : ''} · ${speedKmh} km/h`;
  match.bannerColor = club.primary;

  spawnGoalConfetti(match, club);
  setCommentary(match, `GOAL!! ${goalInfo.scorerName} fires it into the top corner!`, 4.5);
  audio?.playNetSwish();
  audio?.playWhistle('short');
  audio?.triggerCrowdRoar();
}

function handleOutOfBounds(match, outX, outY, audio) {
  const ball = match.ball;
  const defendingTeam = match.lastTouchTeam === 0 ? 1 : 0;
  let kind = 'THROW-IN';
  let restartX = clamp(outX, 1.5, PITCH.length - 1.5);
  let restartY = outY < 0 ? 1.2 : PITCH.width - 1.2;
  let restartTeam = defendingTeam;

  if (outX < 0 || outX > PITCH.length) {
    // Determine which team defends this goal line
    const leftDefTeam = getAttackDirection(match, 0) === 1 ? 0 : 1;
    const goalDefTeam = outX < 0 ? leftDefTeam : (1 - leftDefTeam);
    if (match.lastTouchTeam === goalDefTeam) {
      // Corner kick for attacking team
      kind = 'CORNER KICK';
      restartTeam = 1 - goalDefTeam;
      restartX = outX < 0 ? 1.0 : PITCH.length - 1.0;
      restartY = outY < PITCH.halfY ? 1.2 : PITCH.width - 1.2;
    } else {
      // Goal kick for defending team
      kind = 'GOAL KICK';
      restartTeam = goalDefTeam;
      restartX = outX < 0 ? 5.2 : PITCH.length - 5.2;
      restartY = PITCH.halfY;
    }
  }

  ball.ownerId = null;
  ball.x = restartX;
  ball.y = restartY;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.spinCurve = 0;
  ball.trail = [];

  for (const p of match.players) p.hasBall = false;

  const taker = kind === 'GOAL KICK'
    ? match.players.find((p) => p.team === restartTeam && p.role === 'GK')
    : match.players
        .filter((p) => p.team === restartTeam && p.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - restartX, a.y - restartY) - Math.hypot(b.x - restartX, b.y - restartY))[0];

  if (taker) {
    taker.x = clamp(restartX + (restartX < 5 ? 0.9 : restartX > PITCH.length - 5 ? -0.9 : 0), 1.4, PITCH.length - 1.4);
    taker.y = clamp(restartY, 1.5, PITCH.width - 1.5);
    taker.vx = 0;
    taker.vy = 0;
    taker.hasBall = true;
    ball.ownerId = taker.id;
    match.possessionTeam = restartTeam;
    if (restartTeam === 0 && taker.role !== 'GK') {
      match.controlledPlayerId = taker.id;
    }
  }

  const club = restartTeam === 0 ? match.homeClub : match.awayClub;
  match.phase = PHASE.SET_PIECE;
  match.phaseTimer = MATCH_RULES.setPieceDelaySec;
  match.setPieceInfo = { kind, clubShort: club.short, team: restartTeam, takerId: taker?.id ?? null };
  setCommentary(match, `${kind} for ${club.name}.`, 2.2);
  audio?.playWhistle('short');
}

function resolvePlayerBallContact(match, audio) {
  const ball = match.ball;
  if (ball.z > 2.8) return;

  for (const p of match.players) {
    if (p.pickupCooldown > 0 || p.staggerTimer > 0) continue;

    // Goalkeeper reach is larger while diving
    const reach = p.role === 'GK'
      ? (p.diveTimer > 0 ? PHYSICS.keeperCatchRadius + 0.95 : PHYSICS.keeperCatchRadius)
      : (p.tackleTimer > 0 ? PHYSICS.tackleRange : PHYSICS.playerRadius + PHYSICS.ballRadius + 0.35);

    const maxZ = p.role === 'GK' ? 3.2 : 1.75;
    if (ball.z > maxZ) continue;

    const dx = ball.x - p.x;
    const dy = ball.y - p.y;
    const dist = Math.hypot(dx, dy);
    if (dist > reach) continue;

    // If ball is owned by someone else
    if (ball.ownerId !== null && ball.ownerId !== p.id) {
      const owner = match.players.find((o) => o.id === ball.ownerId);
      if (!owner || owner.team === p.team) continue;

      // Steal via tackle or strong close-down press
      const stealRadius = p.tackleTimer > 0 ? PHYSICS.tackleRange : PHYSICS.playerRadius * 1.42;
      if (dist < stealRadius) {
        owner.hasBall = false;
        owner.pickupCooldown = 0.55;
        owner.staggerTimer = p.tackleTimer > 0 ? 0.52 : 0.25;
        ball.ownerId = p.id;
        p.hasBall = true;
        match.possessionTeam = p.team;
        match.lastTouchTeam = p.team;
        match.lastTouchPlayerId = p.id;
        match.passChain = 0;
        match.passTriangle = [];
        match.stats.tacklesWon[p.team] += 1;
        if (p.team === 0 && p.role !== 'GK') match.controlledPlayerId = p.id;
        spawnParticles(match, ball.x, ball.y, 0.15, '#bbf7d0', 7, 7, 0.38);
        audio?.playPass();
        setCommentary(match, `Crisp tackle by ${p.name} to win possession!`, 2.2);
        return;
      }
      continue;
    }

    // Loose ball claim or goalkeeper save!
    const ballSpeed = Math.hypot(ball.vx, ball.vy);
    if (p.role === 'GK' && ballSpeed > 22 && match.lastTouchTeam !== p.team) {
      match.stats.saves[p.team] += 1;
      match.crowdExcitement = clamp(match.crowdExcitement + 0.28, 0, 1);
      if (ballSpeed > 34) {
        // Fingertip parry deflection!
        const dir = getAttackDirection(match, p.team);
        ball.vx = dir * (11 + match.rng.range(2, 6));
        ball.vy = (ball.y < PITCH.halfY ? -1 : 1) * (10 + match.rng.range(3, 8));
        ball.vz = 5.2;
        ball.spinCurve = 0;
        p.pickupCooldown = 0.35;
        match.lastTouchTeam = p.team;
        match.lastTouchPlayerId = p.id;
        spawnParticles(match, ball.x, ball.y, ball.z, '#ffffff', 9, 8, 0.35);
        audio?.playKick(0.55);
        setCommentary(match, `Superb diving parry by ${p.name}!`, 2.6);
        return;
      }
      setCommentary(match, `Clean save by ${p.name}!`, 2.2);
    }

    // Check if completing a pass
    if (ball.passTeam === p.team && ball.passFromId !== p.id) {
      match.stats.passesCompleted[p.team] += 1;
      match.passChain += 1;
      match.passTriangle.push({ x: p.x, y: p.y, age: 0 });
      if (match.passTriangle.length > 3) match.passTriangle.shift();
      if (match.passChain >= 3) {
        match.crowdExcitement = clamp(match.crowdExcitement + 0.12, 0, 1);
      }
    } else if (match.lastTouchTeam !== p.team) {
      match.passChain = 0;
      match.passTriangle = [];
    }

    ball.ownerId = p.id;
    ball.intendedReceiverId = null;
    ball.passFromId = null;
    ball.passTeam = -1;
    ball.vx = p.vx;
    ball.vy = p.vy;
    ball.vz = 0;
    ball.z = 0;
    ball.spinCurve = 0;
    p.hasBall = true;
    match.possessionTeam = p.team;
    match.prevTouchPlayerId = match.lastTouchPlayerId;
    match.lastTouchPlayerId = p.id;
    match.lastTouchTeam = p.team;
    if (p.team === 0 && p.role !== 'GK') {
      match.controlledPlayerId = p.id;
    }
    return;
  }
}

export function stepMatchSimulation(match, input, dt, audio) {
  if (match.paused) return;
  match.elapsed += dt;

  if (match.commentaryTimer > 0) match.commentaryTimer = Math.max(0, match.commentaryTimer - dt);
  if (match.ledFlashTimer > 0) match.ledFlashTimer = Math.max(0, match.ledFlashTimer - dt);

  // Decay crowd excitement naturally during quiet spells
  const baseExcite = match.phase === PHASE.GOAL_CELEBRATION ? 1.0 : 0.22;
  match.crowdExcitement = lerp(match.crowdExcitement, baseExcite, 1 - Math.exp(-0.55 * dt));
  audio?.updateCrowdAmbience(match.crowdExcitement);

  // Update pass triangle fade
  for (let i = match.passTriangle.length - 1; i >= 0; i -= 1) {
    match.passTriangle[i].age += dt;
    if (match.passTriangle[i].age > 2.4) match.passTriangle.splice(i, 1);
  }

  // Update particles
  for (let i = match.particles.length - 1; i >= 0; i -= 1) {
    const pt = match.particles[i];
    pt.age += dt;
    if (pt.age >= pt.life) {
      match.particles.splice(i, 1);
      continue;
    }
    pt.vz -= (pt.confetti ? 6.5 : 22) * dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.z = Math.max(0, pt.z + pt.vz * dt);
    if (pt.confetti) {
      pt.vx *= Math.exp(-0.9 * dt);
      pt.vy *= Math.exp(-0.9 * dt);
    }
  }

  // Occasional camera flash pops in stadium stands
  if (match.rng.next() < (match.crowdExcitement > 0.7 ? 0.35 : 0.05)) {
    match.crowdFlashes.push({
      x: match.rng.range(60, 1220),
      y: match.rng.range(52, 150),
      age: 0,
      life: 0.22,
    });
  }
  for (let i = match.crowdFlashes.length - 1; i >= 0; i -= 1) {
    match.crowdFlashes[i].age += dt;
    if (match.crowdFlashes[i].age >= match.crowdFlashes[i].life) match.crowdFlashes.splice(i, 1);
  }

  stepNetPhysics(match.nets, dt);
  stepWeather(match.weather, dt, match.rng);

  // Interactive Penalty Shootout loop
  if (match.penalty && match.penalty.active && match.phase === PHASE.PLAYING) {
    stepPenaltyShootout(match, match.penalty, input, dt, audio, () => {
      match.phase = PHASE.FULLTIME;
      audio?.playWhistle('fulltime');
    });
    updateCamera(match.camera, match.ball, dt, false);
    return;
  }

  // Title background ambient motion
  if (match.phase === PHASE.TITLE || match.phase === PHASE.FULLTIME) {
    updateCamera(match.camera, match.ball, dt, false);
    return;
  }

  // Instant Replay playback
  if (match.phase === PHASE.REPLAY) {
    const frame = stepReplayPlayback(match.replay, dt);
    if (!frame) {
      match.replayFrame = null;
      if (match.goldenGoal) {
        match.phase = PHASE.FULLTIME;
        audio?.playWhistle('fulltime');
        return;
      }
      positionForKickoff(match, 1 - match.ledFlashTeam);
      match.phase = PHASE.KICKOFF;
      match.phaseTimer = MATCH_RULES.kickoffFreezeSec;
      return;
    }
    match.replayFrame = frame;
    updateCamera(match.camera, frame.ball, dt, true);
    return;
  }

  // Goal celebration countdown -> transition into slow-mo replay
  if (match.phase === PHASE.GOAL_CELEBRATION) {
    const events = [];
    stepBallPhysics(match.ball, match.nets, dt, events);
    updateCamera(match.camera, match.ball, dt, false);
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      const lastGoal = match.goals[match.goals.length - 1];
      if (startGoalReplay(match.replay, lastGoal)) {
        match.phase = PHASE.REPLAY;
      } else {
        positionForKickoff(match, 1 - match.ledFlashTeam);
        match.phase = PHASE.KICKOFF;
        match.phaseTimer = MATCH_RULES.kickoffFreezeSec;
      }
    }
    return;
  }

  // Half-time brief intermission
  if (match.phase === PHASE.HALFTIME) {
    updateCamera(match.camera, match.ball, dt, false);
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      match.half = 2;
      positionForKickoff(match, 1);
      match.phase = PHASE.KICKOFF;
      match.phaseTimer = MATCH_RULES.kickoffFreezeSec;
      setCommentary(match, 'Second half underway! Sides have switched.', 3.2);
      audio?.playWhistle('short');
    }
    return;
  }

  // Kickoff / Set-piece short pause
  if (match.phase === PHASE.KICKOFF || match.phase === PHASE.SET_PIECE) {
    updateCamera(match.camera, match.ball, dt, false);
    match.phaseTimer -= dt;
    if (match.phaseTimer <= 0) {
      const wasSetPiece = match.phase === PHASE.SET_PIECE;
      match.phase = PHASE.PLAYING;
      if (wasSetPiece && match.setPieceInfo && match.setPieceInfo.team === 1) {
        const taker = match.players.find((p) => p.id === match.setPieceInfo.takerId);
        if (taker && match.ball.ownerId === taker.id) {
          const mates = match.players.filter((p) => p.team === 1);
          const opps = match.players.filter((p) => p.team === 0);
          const dir = getAttackDirection(match, 1);
          const best = findBestPassTarget(taker, mates, opps, dir, 0, dir, false);
          if (best) executePass(match, taker, best.targetX, best.targetY, best.player, false, audio);
        }
      }
      match.setPieceInfo = null;
    }
    return;
  }

  // ---- ACTIVE PLAYING PHASE ----
  match.clockSec += dt;
  const halfRealSec = MATCH_RULES.realSecondsPerHalf;

  if (match.half === 1 && match.clockSec >= halfRealSec) {
    match.clockSec = halfRealSec;
    match.phase = PHASE.HALFTIME;
    match.phaseTimer = MATCH_RULES.halfTimeHoldSec;
    match.bannerText = 'HALF TIME';
    match.bannerSub = `${match.homeClub.short} ${match.score[0]} - ${match.score[1]} ${match.awayClub.short}`;
    match.bannerColor = '#38bdf8';
    audio?.playWhistle('halftime');
    return;
  }

  if (match.half === 2 && !match.goldenGoal && match.clockSec >= halfRealSec * 2) {
    if (match.config.modeIdx === 1 && match.score[0] === match.score[1]) {
      // Tied Crown Cup match goes straight to interactive Penalty Shootout!
      match.penalty = createPenaltyState(match);
      setupNextPenaltyKick(match, match.penalty);
      match.clockSec = halfRealSec * 2;
      setCommentary(match, 'Level at 90 minutes! Penalty Shootout to decide the Crown Cup tie!', 4.2);
      audio?.playWhistle('halftime');
      return;
    }
    match.clockSec = halfRealSec * 2;
    match.phase = PHASE.FULLTIME;
    audio?.playWhistle('fulltime');
    return;
  }

  // Track possession
  match.stats.possessionFrames[match.possessionTeam] += 1;

  const diffCfg = DIFFICULTIES[match.config.difficultyIdx] || DIFFICULTIES[1];
  const aiActions = {
    pass: (passer, tx, ty, recv, through) => executePass(match, passer, tx, ty, recv, through, audio),
    shoot: (shooter, ax, ay, charge, curve) => executeShot(match, shooter, ax, ay, charge, curve, audio),
    tackle: (tackler) => executeTackle(match, tackler, audio),
    keeperDistribute: (keeper) => {
      const mates = match.players.filter((p) => p.team === keeper.team);
      const opps = match.players.filter((p) => p.team !== keeper.team);
      const dir = getAttackDirection(match, keeper.team);
      const best = findBestPassTarget(keeper, mates, opps, dir, 0, dir, false);
      if (best) {
        executePass(match, keeper, best.targetX, best.targetY, best.player, false, audio);
      } else {
        executeShot(match, keeper, keeper.x + dir * 40, PITCH.halfY, 0.45, 0, audio);
      }
    },
  };

  // Controlled player movement & aim preview
  const controlled = match.players.find((p) => p.id === match.controlledPlayerId);
  if (input && controlled) {
    input.stepCharge(dt, PHYSICS.maxChargeSec);
    match.secondManPress = input.isPressHeld() && match.possessionTeam !== 0;
  }

  // Update all players
  for (const p of match.players) {
    if (p.pickupCooldown > 0) p.pickupCooldown = Math.max(0, p.pickupCooldown - dt);
    if (p.tackleCooldown > 0) p.tackleCooldown = Math.max(0, p.tackleCooldown - dt);
    if (p.staggerTimer > 0) p.staggerTimer = Math.max(0, p.staggerTimer - dt);

    if (p.tackleTimer > 0) {
      p.tackleTimer = Math.max(0, p.tackleTimer - dt);
      p.vx *= Math.exp(-4.5 * dt);
      p.vy *= Math.exp(-4.5 * dt);
    } else if (p.staggerTimer > 0) {
      p.vx *= Math.exp(-8 * dt);
      p.vy *= Math.exp(-8 * dt);
    } else if (p.role === 'GK') {
      const dir = getAttackDirection(match, p.team);
      stepGoalkeeperAI(p, match.ball, dir, diffCfg, dt, aiActions);
    } else if (p.id === match.controlledPlayerId && input) {
      const move = input.readMovementVector();
      drivePlayer(p, move.x, move.y, input.isSprinting(), dt, 1.04);
    } else {
      const dir = getAttackDirection(match, p.team);
      stepOutfieldAI(p, match, dir, p.team === 0, diffCfg, dt, aiActions);
    }

    p.x = clamp(p.x + p.vx * dt, 0.9, PITCH.length - 0.9);
    p.y = clamp(p.y + p.vy * dt, 0.9, PITCH.width - 0.9);

    const spd = Math.hypot(p.vx, p.vy);
    if (spd > 0.6) {
      p.stride += spd * dt * 0.85;
    }
  }

  // Soft player-to-player separation so sprites stay crisp and readable
  for (let i = 0; i < match.players.length; i += 1) {
    for (let j = i + 1; j < match.players.length; j += 1) {
      const a = match.players[i];
      const b = match.players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minSep = PHYSICS.playerRadius * 1.72;
      if (dist > 0.001 && dist < minSep) {
        const push = (minSep - dist) * 0.5;
        const nx = dx / dist;
        const ny = dy / dist;
        a.x = clamp(a.x - nx * push, 0.9, PITCH.length - 0.9);
        a.y = clamp(a.y - ny * push, 0.9, PITCH.width - 0.9);
        b.x = clamp(b.x + nx * push, 0.9, PITCH.length - 0.9);
        b.y = clamp(b.y + ny * push, 0.9, PITCH.width - 0.9);
      }
    }
  }

  // Ball movement: either dribbled by owner or free 3D physics
  const ball = match.ball;
  const events = [];
  if (ball.ownerId !== null) {
    const owner = match.players.find((p) => p.id === ball.ownerId);
    if (owner) {
      const dribbleDist = PHYSICS.playerRadius + 0.52 + Math.sin(owner.stride * 2) * 0.16;
      ball.x = clamp(owner.x + Math.cos(owner.facing) * dribbleDist, 0.4, PITCH.length - 0.4);
      ball.y = clamp(owner.y + Math.sin(owner.facing) * dribbleDist, 0.4, PITCH.width - 0.4);
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.vz = 0;
      ball.rollAngle += Math.hypot(owner.vx, owner.vy) * dt * 1.4;
      ball.shotPower = 0;
      if (ball.trail.length > 0) ball.trail.shift();
    } else {
      ball.ownerId = null;
    }
  } else {
    stepBallPhysics(ball, match.nets, dt, events);
  }

  for (const ev of events) {
    if (ev.type === 'post') {
      match.camera.shake = Math.max(match.camera.shake, 0.38);
      spawnParticles(match, ev.x, ev.y, ev.z, '#f8fafc', 12, 9, 0.4);
      audio?.playPostHit();
      setCommentary(match, 'OFF THE WOODWORK!! Inches away!', 2.6);
    } else if (ev.type === 'net') {
      audio?.playNetSwish();
    }
  }

  // Check goals BEFORE out-of-bounds
  const inGoalMouth = ball.y > PITCH.goalMinY + 0.15 && ball.y < PITCH.goalMaxY - 0.15 && ball.z <= PITCH.goalHeight + 0.1;
  if (inGoalMouth && ball.x < -0.35) {
    const scorerTeam = getAttackDirection(match, 0) === -1 ? 0 : 1;
    handleGoalScored(match, scorerTeam, audio);
    captureReplayFrame(match.replay, match);
    return;
  }
  if (inGoalMouth && ball.x > PITCH.length + 0.35) {
    const scorerTeam = getAttackDirection(match, 0) === 1 ? 0 : 1;
    handleGoalScored(match, scorerTeam, audio);
    captureReplayFrame(match.replay, match);
    return;
  }

  // Out-of-bounds (sidelines or goal line outside goalposts)
  if (ball.y < -0.5 || ball.y > PITCH.width + 0.5 || ball.x < -0.5 || ball.x > PITCH.length + 0.5) {
    handleOutOfBounds(match, ball.x, ball.y, audio);
    return;
  }

  // Resolve player/ball pickups, tackles, and keeper saves
  resolvePlayerBallContact(match, audio);

  // Update pass-target preview for controlled player
  if (controlled && ball.ownerId === controlled.id) {
    const mates = match.players.filter((p) => p.team === 0);
    const opps = match.players.filter((p) => p.team === 1);
    const dir = getAttackDirection(match, 0);
    const aimDx = match.shotAimWorld.x - controlled.x;
    const aimDy = match.shotAimWorld.y - controlled.y;
    match.passTargetPreview = findBestPassTarget(controlled, mates, opps, aimDx, aimDy, dir, false);
  } else {
    match.passTargetPreview = null;
  }

  // Raise crowd tension when attacking inside either penalty area
  if ((ball.x > PITCH.length - 22 || ball.x < 22) && Math.abs(ball.y - PITCH.halfY) < 22) {
    match.crowdExcitement = clamp(match.crowdExcitement + 0.32 * dt, 0, 0.85);
  }

  updateCamera(match.camera, ball, dt, false);
  captureReplayFrame(match.replay, match);
}

export function formatMatchClock(match) {
  const totalReal = MATCH_RULES.realSecondsPerHalf * 2;
  const totalMatchSeconds = Math.floor((match.clockSec / totalReal) * 90 * 60);
  const mins = Math.floor(totalMatchSeconds / 60);
  const secs = totalMatchSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function computeManOfTheMatch(match) {
  let best = match.players[6];
  let bestRating = -1;
  for (const p of match.players) {
    const winBonus = (p.team === 0 && match.score[0] > match.score[1]) || (p.team === 1 && match.score[1] > match.score[0]) ? 0.6 : 0;
    const score = 6.6 + p.goalsScored * 1.45 + p.assists * 0.75 + winBonus + (p.captain ? 0.2 : 0);
    if (score > bestRating) {
      bestRating = score;
      best = p;
    }
  }
  return { player: best, rating: Math.min(9.9, bestRating).toFixed(1) };
}
