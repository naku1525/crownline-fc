// Deterministic scene staging for ?shot=cover|goal|title|fulltime using the live simulation engine.

import { FIXED_DT, MATCH_RULES, PITCH } from './config.js';
import { executeShot, PHASE, setCommentary, spawnGoalConfetti, stepMatchSimulation } from './match.js';
import { triggerNetRipple, updateCamera } from './physics.js';
import { startGoalReplay } from './replay.js';

export function stageDeterministicScene(match, shotName) {
  if (shotName === 'title') {
    match.phase = PHASE.TITLE;
    match.elapsed = 3.2;
    match.crowdExcitement = 0.36;
    updateCamera(match.camera, match.ball, 1.0, false);
    return;
  }

  // Keep simulation clock well inside 1st half while stepping physics so half-time never interrupts staging!
  match.phase = PHASE.PLAYING;
  match.half = 1; // Home attacks left -> right for natural broadcast left-to-right readability
  match.score = [2, 1];
  match.clockSec = 32;
  match.bannerText = '';
  match.bannerSub = '';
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

  for (let step = 0; step < 24; step += 1) {
    stepMatchSimulation(match, null, FIXED_DT, null);
  }

  // Crisp realistic 7v7 attacking move in Valdoria's attacking third
  const homeCoords = [
    [4.5, 35.0],   // GK Sorensen
    [31.0, 21.5],  // CB Marek
    [33.5, 48.5],  // CB Almeida
    [63.5, 16.5],  // LM Sora (started triangle)
    [60.5, 40.5],  // CM Kova (played incisive pass to Vela)
    [77.5, 51.5],  // RM Tavares (overlapping wide run)
    [82.5, 33.5],  // ST Vela (launches rising curved strike!)
  ];
  const awayCoords = [
    [106.5, 37.8], // GK Brenner (diving full-stretch toward top corner!)
    [89.5, 25.0],  // CB Okafor
    [91.0, 43.0],  // CB Haldane
    [71.5, 22.0],  // LM Reyes
    [74.5, 36.5],  // CM Nolan (pressing hard)
    [67.5, 50.0],  // RM Kaito
    [47.5, 33.0],  // ST Dante
  ];

  for (let i = 0; i < 7; i += 1) {
    const hp = match.players[i];
    hp.x = homeCoords[i][0];
    hp.y = homeCoords[i][1];
    hp.vx = i === 0 ? 0 : 7.5;
    hp.vy = i === 6 ? -1.4 : (i === 5 ? -2.2 : 0.6);
    hp.facing = Math.atan2(hp.vy, hp.vx || 1);
    hp.stride = i * 1.1 + 2.4;
    hp.stamina = i === 6 ? 0.64 : (i === 4 ? 0.72 : 0.84);
    hp.hasBall = false;
    hp.pickupCooldown = 0.5;

    const ap = match.players[7 + i];
    ap.x = awayCoords[i][0];
    ap.y = awayCoords[i][1];
    ap.vx = i === 0 ? 0 : -6.2;
    ap.vy = i === 4 ? -2.2 : 0.8;
    ap.facing = Math.atan2(ap.vy, ap.vx || -1);
    ap.stride = i * 0.9 + 1.8;
    ap.stamina = i === 4 ? 0.56 : 0.78;
    ap.hasBall = false;
    ap.pickupCooldown = i === 0 ? 0.95 : 0.5;
  }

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

  // Give Vela the ball and fire a genuine rising curled strike into the top-left corner!
  vela.hasBall = true;
  match.ball.ownerId = vela.id;
  match.lastTouchPlayerId = kova.id;
  match.prevTouchPlayerId = sora.id;
  match.lastTouchTeam = 0;
  match.shotAimWorld = { x: PITCH.length, y: PITCH.goalMinY + 2.3 };
  match.ball.trail = [];

  executeShot(match, vela, PITCH.length, PITCH.goalMinY + 2.6, 0.80, -0.72, null);
  match.ball.vz = 11.2; // Crisp rising arc clearing defenders cleanly under the crossbar

  if (shotName === 'cover') {
    // Advance 22 real simulation frames: ball is high & bending toward top corner, keeper diving!
    for (let f = 0; f < 22; f += 1) {
      stepMatchSimulation(match, null, FIXED_DT, null);
    }
    brenner.diveTimer = 0.36;
    brenner.diveDir = -1;
    brenner.x = 106.2;
    brenner.y = 33.8;
    match.crowdExcitement = 0.84;
    match.half = 2;
    match.clockSec = MATCH_RULES.realSecondsPerHalf * 1.43; // Displays 2ND 64:21
    setCommentary(match, 'Vela bends a rising 112 km/h curler toward the top corner!', 5.0);
    updateCamera(match.camera, match.ball, 1.0, false);
    return;
  }

  if (shotName === 'goal') {
    // Step real physics until the ball crosses the line and triggers GOAL_CELEBRATION!
    for (let f = 0; f < 60; f += 1) {
      stepMatchSimulation(match, null, FIXED_DT, null);
      if (match.phase === PHASE.GOAL_CELEBRATION) break;
    }
    for (let f = 0; f < 8; f += 1) {
      stepMatchSimulation(match, null, FIXED_DT, null);
    }
    brenner.diveTimer = 0.25;
    brenner.diveDir = -1;
    triggerNetRipple(match.nets, 'right', match.ball.y, Math.max(1.8, match.ball.z), 48);
    spawnGoalConfetti(match, match.homeClub);
    match.crowdExcitement = 1.0;
    match.ledFlashTimer = 3.8;
    match.ledFlashTeam = 0;
    match.half = 2;
    match.clockSec = MATCH_RULES.realSecondsPerHalf * 1.434;
    const latestGoal = match.goals[match.goals.length - 1];
    if (latestGoal) {
      latestGoal.minute = 65;
      match.bannerSub = `${latestGoal.scorerName} #${latestGoal.scorerNum} · 65' (Ast: Kova) · ${latestGoal.speedKmh} km/h`;
    }
    startGoalReplay(match.replay, latestGoal);
    match.replay.active = false;
    match.goalShotArcPreview = match.replay.shotArc;
    updateCamera(match.camera, match.ball, 1.0, false);
    return;
  }

  if (shotName === 'fulltime') {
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
    match.crowdExcitement = 0.88;
    updateCamera(match.camera, match.ball, 1.0, false);
  }
}
