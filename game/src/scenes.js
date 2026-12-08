// Deterministic scene staging for 4 varied 1280x720 HD shots: cover, zoomed goal replay, rain cup action, full-time trophy.

import { FIXED_DT, MATCH_RULES, PITCH } from './config.js';
import { createMatchState, executeShot, PHASE, setCommentary, spawnGoalConfetti, spawnParticles, stepMatchSimulation } from './match.js';
import { triggerNetRipple, updateCamera } from './physics.js';
import { startGoalReplay } from './replay.js';
import { stepWeather } from './weather.js';

function stageAttackSetup(match, homeCoords, awayCoords) {
  match.phase = PHASE.PLAYING;
  match.half = 1;
  match.clockSec = 32;
  match.bannerText = '';
  match.bannerSub = '';

  for (let s = 0; s < 20; s += 1) stepMatchSimulation(match, null, FIXED_DT, null);

  for (let i = 0; i < 7; i += 1) {
    const hp = match.players[i];
    hp.x = homeCoords[i][0];
    hp.y = homeCoords[i][1];
    hp.vx = i === 0 ? 0 : 7.8;
    hp.vy = i === 6 ? -1.4 : (i === 5 ? -2.0 : 0.5);
    hp.facing = Math.atan2(hp.vy, hp.vx || 1);
    hp.stride = i * 1.1 + 2.4;
    hp.stamina = i === 6 ? 0.64 : (i === 4 ? 0.74 : 0.85);
    hp.hasBall = false;
    hp.pickupCooldown = 0.55;

    const ap = match.players[7 + i];
    ap.x = awayCoords[i][0];
    ap.y = awayCoords[i][1];
    ap.vx = i === 0 ? 0 : -6.4;
    ap.vy = i === 4 ? -2.0 : 0.7;
    ap.facing = Math.atan2(ap.vy, ap.vx || -1);
    ap.stride = i * 0.9 + 1.8;
    ap.stamina = i === 4 ? 0.54 : 0.78;
    ap.hasBall = false;
    ap.pickupCooldown = i === 0 ? 0.95 : 0.55;
  }
}

export function stageDeterministicScene(match, shotName, seed = 1) {
  if (shotName === 'title') {
    match.phase = PHASE.TITLE;
    match.elapsed = 3.2;
    match.crowdExcitement = 0.36;
    updateCamera(match.camera, match.ball, 1.0, false);
    return match;
  }

  // Shot 3: Floodlight Rain + Crown Cup Semifinal + Solaris United vs Verdanto Rovers!
  if (shotName === 'rain') {
    const rainMatch = createMatchState({
      seed,
      startInTitle: false,
      homeClubIdx: 2, // Solaris United (Amber & Black Hoops)
      awayClubIdx: 3, // Verdanto Rovers (Emerald & Cream Collar)
      homeFormation: '2-2-2',
      awayFormation: '3-2-1',
      difficultyIdx: 2,
      modeIdx: 1, // Crown Cup
      cupRound: 2, // Semifinal
      weatherIdx: 1, // Floodlight Rain!
    });
    rainMatch.score = [1, 1];
    stageAttackSetup(
      rainMatch,
      [[4.8, 35.0], [33.0, 21.0], [35.0, 49.0], [64.0, 18.0], [63.5, 44.0], [84.5, 51.0], [81.0, 31.0]],
      [[105.5, 34.0], [90.5, 22.0], [89.0, 36.5], [91.5, 49.5], [75.0, 28.5], [73.0, 44.5], [50.0, 36.0]],
    );

    const cassian = rainMatch.players[6];
    const mori = rainMatch.players[5];
    const presser = rainMatch.players[11];
    cassian.hasBall = true;
    rainMatch.ball.ownerId = cassian.id;
    rainMatch.ball.x = cassian.x + 1.6;
    rainMatch.ball.y = cassian.y + 0.3;
    rainMatch.controlledPlayerId = cassian.id;
    rainMatch.passChain = 2;
    rainMatch.passTriangle = [
      { x: rainMatch.players[3].x, y: rainMatch.players[3].y, age: 0.6 },
      { x: rainMatch.players[4].x, y: rainMatch.players[4].y, age: 0.3 },
      { x: cassian.x, y: cassian.y, age: 0.08 },
    ];
    rainMatch.passTargetPreview = { player: mori, targetX: mori.x + 6, targetY: mori.y - 3, clear: true };
    rainMatch.shotAimWorld = { x: PITCH.length, y: PITCH.goalMinY + 2.0 };
    rainMatch.previewChargeRatio = 0.78;
    rainMatch.previewCurve = -0.82;
    presser.tackleTimer = 0.24;
    spawnParticles(rainMatch, presser.x, presser.y, 0.1, '#bae6fd', 14, 7.5, 0.45);
    for (let w = 0; w < 24; w += 1) stepWeather(rainMatch.weather, FIXED_DT, rainMatch.rng);

    rainMatch.half = 2;
    rainMatch.clockSec = MATCH_RULES.realSecondsPerHalf * 1.85; // 83:15
    rainMatch.crowdExcitement = 0.78;
    rainMatch.mentality = 2; // ATTACK
    setCommentary(rainMatch, 'Crown Cup Semifinal in pouring rain — Cassian shapes a curler!', 5.0);
    updateCamera(rainMatch.camera, rainMatch.ball, 1.0, false);
    return rainMatch;
  }

  // Standard Valdoria Crest vs Cinderbay Athletic setup for cover, zoomed goal replay, and full-time
  match.score = [2, 1];
  match.stats = {
    possessionFrames: [2150, 1690],
    shots: [9, 6],
    shotsOnTarget: [6, 3],
    passesAttempted: [42, 34],
    passesCompleted: [36, 27],
    tacklesWon: [6, 5],
    saves: [2, 3],
    topShotKmh: [112, 98],
  };

  stageAttackSetup(
    match,
    [[4.5, 35.0], [31.0, 21.5], [33.5, 48.5], [63.5, 16.5], [60.5, 40.5], [77.5, 51.5], [82.5, 33.5]],
    [[106.5, 37.8], [89.5, 25.0], [91.0, 43.0], [71.5, 22.0], [74.5, 36.5], [67.5, 50.0], [47.5, 33.0]],
  );

  const sora = match.players[3];
  const kova = match.players[4];
  const vela = match.players[6];
  const brenner = match.players[7];

  match.controlledPlayerId = vela.id;
  match.passChain = 3;
  match.passTriangle = [
    { x: sora.x, y: sora.y, age: 0.7 },
    { x: kova.x, y: kova.y, age: 0.35 },
    { x: vela.x, y: vela.y, age: 0.08 },
  ];

  vela.hasBall = true;
  match.ball.ownerId = vela.id;
  match.lastTouchPlayerId = kova.id;
  match.prevTouchPlayerId = sora.id;
  match.lastTouchTeam = 0;
  match.shotAimWorld = { x: PITCH.length, y: PITCH.goalMinY + 2.3 };
  match.ball.trail = [];

  executeShot(match, vela, PITCH.length, PITCH.goalMinY + 2.6, 0.80, -0.72, null);
  match.ball.vz = 11.2;

  if (shotName === 'cover') {
    for (let f = 0; f < 22; f += 1) stepMatchSimulation(match, null, FIXED_DT, null);
    brenner.diveTimer = 0.36;
    brenner.diveDir = -1;
    brenner.x = 106.2;
    brenner.y = 33.8;
    match.crowdExcitement = 0.84;
    match.half = 2;
    match.clockSec = MATCH_RULES.realSecondsPerHalf * 1.43;
    setCommentary(match, 'Vela bends a rising 112 km/h curler toward the top corner!', 5.0);
    updateCamera(match.camera, match.ball, 1.0, false);
    return match;
  }

  if (shotName === 'goal') {
    for (let f = 0; f < 60; f += 1) {
      stepMatchSimulation(match, null, FIXED_DT, null);
      if (match.phase === PHASE.GOAL_CELEBRATION) break;
    }
    for (let f = 0; f < 8; f += 1) stepMatchSimulation(match, null, FIXED_DT, null);
    brenner.diveTimer = 0.25;
    brenner.diveDir = -1;
    triggerNetRipple(match.nets, 'right', match.ball.y, Math.max(1.8, match.ball.z), 52);
    spawnGoalConfetti(match, match.homeClub);
    match.crowdExcitement = 1.0;
    match.ledFlashTimer = 3.8;
    match.ledFlashTeam = 0;
    match.half = 2;
    match.clockSec = MATCH_RULES.realSecondsPerHalf * 1.434;
    const latestGoal = match.goals[match.goals.length - 1];
    if (latestGoal) {
      latestGoal.minute = 65;
      latestGoal.speedKmh = 112;
      latestGoal.assistName = 'Kova';
    }
    startGoalReplay(match.replay, latestGoal);
    match.replay.active = false;
    match.goalShotArcPreview = match.replay.shotArc;
    // Dramatic 1.38x zoomed-in TV broadcast Instant Replay angle on the right penalty box!
    match.phase = PHASE.PLAYING;
    match.showReplayChrome = true;
    match.camera.focusX = 85.5;
    match.camera.zoom = 1.38;
    match.camera.shake = 0;
    match.camera.shakeX = 0;
    match.camera.shakeY = 0;
    return match;
  }

  if (shotName === 'fulltime') {
    match.config.modeIdx = 1;
    match.cupRound = 3;
    match.phase = PHASE.FULLTIME;
    match.half = 2;
    match.clockSec = MATCH_RULES.realSecondsPerHalf * 2;
    match.score = [3, 1];
    match.stats = {
      possessionFrames: [3420, 2680],
      shots: [13, 8],
      shotsOnTarget: [8, 4],
      passesAttempted: [64, 52],
      passesCompleted: [55, 41],
      tacklesWon: [9, 7],
      saves: [3, 5],
      topShotKmh: [112, 99],
    };
    match.players[6].goalsScored = 2;
    match.players[5].goalsScored = 1;
    match.players[4].assists = 2;
    match.players[13].goalsScored = 1;
    match.goals = [
      { minute: 23, scorerName: 'Vela', scorerNum: 10, clubShort: 'VAL', team: 0 },
      { minute: 48, scorerName: 'Dante', scorerNum: 9, clubShort: 'CIN', team: 1 },
      { minute: 65, scorerName: 'Vela', scorerNum: 10, clubShort: 'VAL', team: 0 },
      { minute: 81, scorerName: 'Tavares', scorerNum: 11, clubShort: 'VAL', team: 0 },
    ];
    spawnGoalConfetti(match, match.homeClub);
    match.crowdExcitement = 0.94;
    updateCamera(match.camera, match.ball, 1.0, false);
    return match;
  }
  return match;
}
