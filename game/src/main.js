// Main bootstrap, fixed-timestep loop, zoomed replay clipping, penalty wiring, and 2.5D render pipeline.

import { CANVAS_HEIGHT, CANVAS_WIDTH, CLUBS, FIXED_DT, PHYSICS, PITCH } from './config.js';
import { renderWeatherEffects } from './weather.js';
import { unprojectScreenToPitch } from './physics.js';
import { findBestPassTarget } from './tactics.js';
import { launchPenaltyShot, renderPenaltyHud } from './penalties.js';
import { stopGoalReplay } from './replay.js';
import { createStadiumAudio } from './audio.js';
import {
  createCrowdData,
  renderCrowdStands,
  renderFloodlightBeams,
  renderPerimeterBoards,
  renderPitchTurfAndMarkings,
  renderStadiumBackdrop,
} from './render-stadium.js';
import { renderBallAndTrail, renderGoalCage, renderParticles, renderPlayerSprite, renderTacticalOverlays } from './render-entities.js';
import {
  renderBottomBarAndRadar,
  renderFullTimeSummary,
  renderGoalBannerAndReplay,
  renderPauseOverlay,
  renderScoreboardHud,
  renderTitleOverlay,
} from './render-hud.js';
import { createInputController } from './input.js';
import {
  createMatchState,
  executePass,
  executeShot,
  executeTackle,
  getAttackDirection,
  PHASE,
  stepMatchSimulation,
  switchActivePlayer,
} from './match.js';
import { clamp, createSeededRng } from './rng.js';
import { stageDeterministicScene } from './scenes.js';

export function bootGame() {
  const canvas = document.getElementById('pitch-canvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const params = new URLSearchParams(window.location.search);
  const shotParam = params.get('shot');
  const seedParam = Number(params.get('seed')) || 1;
  const audio = createStadiumAudio();
  const uiHitboxes = [];

  let match = createMatchState({
    seed: seedParam,
    startInTitle: !shotParam,
    homeClubIdx: 0,
    awayClubIdx: 1,
    homeFormation: '2-3-1',
    awayFormation: '2-3-1',
    difficultyIdx: 1,
    modeIdx: 0,
    weatherIdx: 0,
  });
  let crowd = createCrowdData(createSeededRng(seedParam + 99), match.homeClub, match.awayClub);

  function rebuildMatch(overrides = {}) {
    const nextOpts = {
      seed: overrides.seed ?? Math.floor(Date.now() % 100000) + 1,
      startInTitle: overrides.startInTitle ?? false,
      homeClubIdx: overrides.homeClubIdx ?? match.config.homeClubIdx,
      awayClubIdx: overrides.awayClubIdx ?? match.config.awayClubIdx,
      homeFormation: overrides.homeFormation ?? match.config.homeFormation,
      awayFormation: overrides.awayFormation ?? match.config.awayFormation,
      difficultyIdx: overrides.difficultyIdx ?? match.config.difficultyIdx,
      modeIdx: overrides.modeIdx ?? match.config.modeIdx,
      weatherIdx: overrides.weatherIdx ?? match.config.weatherIdx,
      cupRound: overrides.cupRound ?? 1,
      cupOpponents: overrides.cupOpponents ?? match.cupOpponents,
    };
    match = createMatchState(nextOpts);
    crowd = createCrowdData(createSeededRng(nextOpts.seed + 99), match.homeClub, match.awayClub);
  }

  function startNewMatch() {
    const opponents = CLUBS.map((_, i) => i).filter((i) => i !== match.config.homeClubIdx);
    const awayIdx = match.config.modeIdx === 1 ? opponents[0] : match.config.awayClubIdx;
    rebuildMatch({
      startInTitle: false,
      awayClubIdx: awayIdx,
      cupRound: 1,
      cupOpponents: opponents.slice(0, 3),
    });
    audio.playWhistle('short');
  }

  function advanceCupRound() {
    const nextRound = match.cupRound + 1;
    const nextOpp = match.cupOpponents[nextRound - 1] ?? ((match.config.homeClubIdx + nextRound) % CLUBS.length);
    rebuildMatch({
      startInTitle: false,
      awayClubIdx: nextOpp,
      cupRound: nextRound,
      cupOpponents: match.cupOpponents,
    });
    audio.playWhistle('short');
  }

  function handleUiAction(action, value) {
    if (action === 'kickoff') startNewMatch();
    else if (action === 'rematch') {
      rebuildMatch({ startInTitle: false, cupRound: match.cupRound });
      audio.playWhistle('short');
    } else if (action === 'penalties') {
      rebuildMatch({ startInTitle: false, modeIdx: 2 });
      audio.playWhistle('short');
    } else if (action === 'cup_next') advanceCupRound();
    else if (action === 'menu') rebuildMatch({ startInTitle: true });
    else if (action === 'resume') match.paused = false;
    else if (action === 'formation') rebuildMatch({ startInTitle: true, homeFormation: value });
    else if (action === 'weather') rebuildMatch({ startInTitle: true, weatherIdx: value });
    else if (action === 'difficulty') match.config.difficultyIdx = value;
    else if (action === 'mode') match.config.modeIdx = value;
    else if (action === 'home_prev' || action === 'home_next') {
      const d = action === 'home_next' ? 1 : -1;
      let next = (match.config.homeClubIdx + d + CLUBS.length) % CLUBS.length;
      if (next === match.config.awayClubIdx) next = (next + d + CLUBS.length) % CLUBS.length;
      rebuildMatch({ startInTitle: true, homeClubIdx: next });
    } else if (action === 'away_prev' || action === 'away_next') {
      const d = action === 'away_next' ? 1 : -1;
      let next = (match.config.awayClubIdx + d + CLUBS.length) % CLUBS.length;
      if (next === match.config.homeClubIdx) next = (next + d + CLUBS.length) % CLUBS.length;
      rebuildMatch({ startInTitle: true, awayClubIdx: next });
    }
  }

  function performUserPass(throughBall) {
    if (match.phase !== PHASE.PLAYING || match.paused || match.penalty?.active) return;
    const ctrl = match.players.find((p) => p.id === match.controlledPlayerId);
    if (!ctrl) return;
    if (match.ball.ownerId !== ctrl.id) {
      switchActivePlayer(match);
      return;
    }
    const mates = match.players.filter((p) => p.team === 0);
    const opps = match.players.filter((p) => p.team === 1);
    const dir = getAttackDirection(match, 0);
    const aimDx = match.shotAimWorld.x - ctrl.x;
    const aimDy = match.shotAimWorld.y - ctrl.y;
    const best = findBestPassTarget(ctrl, mates, opps, aimDx, aimDy, dir, throughBall);
    if (best) executePass(match, ctrl, best.targetX, best.targetY, best.player, throughBall, audio);
    else {
      const len = Math.hypot(aimDx, aimDy) || 1;
      executePass(match, ctrl, ctrl.x + (aimDx / len) * 20, ctrl.y + (aimDy / len) * 20, null, throughBall, audio);
    }
  }

  function performUserShot(chargeSec) {
    if (match.phase !== PHASE.PLAYING || match.paused) return;
    const ratio = clamp(chargeSec / PHYSICS.maxChargeSec, 0.18, 1.0);
    if (match.penalty?.active && match.penalty.turnTeam === 0) {
      launchPenaltyShot(match, match.penalty, match.penalty.aimY, ratio, audio);
      return;
    }
    const ctrl = match.players.find((p) => p.id === match.controlledPlayerId);
    if (!ctrl || match.ball.ownerId !== ctrl.id) return;
    const move = input.readMovementVector();
    const aimDx = match.shotAimWorld.x - ctrl.x;
    const aimDy = match.shotAimWorld.y - ctrl.y;
    const aimLen = Math.hypot(aimDx, aimDy) || 1;
    const cross = ((aimDx / aimLen) * move.y - (aimDy / aimLen) * move.x);
    executeShot(match, ctrl, match.shotAimWorld.x, match.shotAimWorld.y, ratio, cross, audio);
  }

  const input = createInputController(canvas, {
    onUserGesture: () => audio.unlock(),
    onCanvasClick(sx, sy) {
      if (match.phase === PHASE.TITLE || match.phase === PHASE.FULLTIME || match.paused) {
        for (const box of uiHitboxes) {
          if (sx >= box.x && sx <= box.x + box.w && sy >= box.y && sy <= box.y + box.h) {
            handleUiAction(box.action, box.value);
            return true;
          }
        }
        return true;
      }
      if (match.phase === PHASE.REPLAY) {
        stopGoalReplay(match.replay);
        return true;
      }
      return false;
    },
    onPrimaryPress() {
      if (match.phase === PHASE.REPLAY) {
        stopGoalReplay(match.replay);
        return true;
      }
      if (match.phase !== PHASE.PLAYING || match.paused) return true;
      if (match.penalty?.active) return match.penalty.turnTeam !== 0;
      const ctrl = match.players.find((p) => p.id === match.controlledPlayerId);
      if (ctrl && match.ball.ownerId !== ctrl.id) {
        executeTackle(match, ctrl, audio);
        return true;
      }
      return false;
    },
    onShootRelease: (chargeSec) => performUserShot(chargeSec),
    onSecondaryPress: () => performUserPass(false),
    onPass: (through) => performUserPass(through),
    onTackleOrPress(pressed) {
      if (!pressed || match.phase !== PHASE.PLAYING || match.paused || match.penalty?.active) return;
      const ctrl = match.players.find((p) => p.id === match.controlledPlayerId);
      if (ctrl && match.ball.ownerId !== ctrl.id) executeTackle(match, ctrl, audio);
    },
    onSwitchPlayer() {
      if (match.phase === PHASE.PLAYING && !match.paused && !match.penalty?.active) switchActivePlayer(match);
    },
    onMentality: (idx) => { match.mentality = clamp(idx, 0, 2); },
    onPauseToggle() {
      if (match.phase === PHASE.PLAYING || match.phase === PHASE.KICKOFF || match.phase === PHASE.SET_PIECE) {
        match.paused = !match.paused;
      }
    },
    onMuteToggle: () => audio.setMuted(!audio.isMuted()),
    onRestart() {
      if (match.phase !== PHASE.TITLE) {
        rebuildMatch({ startInTitle: false, cupRound: match.cupRound });
        audio.playWhistle('short');
      }
    },
    onConfirm() {
      if (match.phase === PHASE.TITLE) startNewMatch();
      else if (match.phase === PHASE.FULLTIME) {
        const homeWon = match.score[0] > match.score[1];
        if (match.config.modeIdx === 1 && homeWon && match.cupRound < 3) advanceCupRound();
        else rebuildMatch({ startInTitle: false, cupRound: match.cupRound });
      }
    },
  });

  function renderFrame() {
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    renderStadiumBackdrop(ctx, match);
    renderCrowdStands(ctx, match, crowd);
    renderPerimeterBoards(ctx, match);

    // Clip pitch & entities cleanly below the LED boards when zoomed during broadcast goal replay
    const clipped = match.camera.zoom > 1.03;
    if (clipped) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 172, CANVAS_WIDTH, CANVAS_HEIGHT - 172);
      ctx.clip();
    }

    renderPitchTurfAndMarkings(ctx, match);
    if (match.phase === PHASE.PLAYING || match.phase === PHASE.KICKOFF || match.phase === PHASE.SET_PIECE) {
      renderTacticalOverlays(ctx, match, input);
    }

    renderGoalCage(ctx, 'left', match, 'back');
    renderGoalCage(ctx, 'right', match, 'back');

    const activePlayers = match.replayFrame
      ? match.players.map((base, idx) => ({ ...base, ...match.replayFrame.players[idx] }))
      : match.players;
    const activeBall = match.replayFrame ? match.replayFrame.ball : match.ball;
    const drawList = activePlayers.map((p) => ({ kind: 'player', y: p.y, data: p }));
    drawList.push({ kind: 'ball', y: activeBall.y + 0.05, data: activeBall });
    drawList.sort((a, b) => a.y - b.y);

    const shotArc = match.replayFrame ? match.replayFrame.shotArc : match.goalShotArcPreview || null;
    for (const item of drawList) {
      if (item.kind === 'player') {
        const p = item.data;
        const club = p.team === 0 ? match.homeClub : match.awayClub;
        const isCtrl = p.id === match.controlledPlayerId && match.phase !== PHASE.TITLE && !match.replayFrame && !match.showReplayChrome;
        renderPlayerSprite(ctx, p, club, match.camera, match, isCtrl);
      } else {
        renderBallAndTrail(ctx, item.data, match.camera, shotArc);
      }
    }

    renderGoalCage(ctx, 'left', match, 'front');
    renderGoalCage(ctx, 'right', match, 'front');
    renderParticles(ctx, match.particles, match.camera);

    if (clipped) ctx.restore();

    renderWeatherEffects(ctx, match.weather);
    renderFloodlightBeams(ctx, match);
    renderScoreboardHud(ctx, match, audio.isMuted());
    if (match.penalty?.active) renderPenaltyHud(ctx, match, match.penalty);
    if (match.phase !== PHASE.TITLE && match.phase !== PHASE.FULLTIME) {
      renderBottomBarAndRadar(ctx, match);
    }
    renderGoalBannerAndReplay(ctx, match);

    if (match.phase === PHASE.TITLE) renderTitleOverlay(ctx, match, uiHitboxes);
    else if (match.phase === PHASE.FULLTIME) renderFullTimeSummary(ctx, match, uiHitboxes);
    else if (match.paused) renderPauseOverlay(ctx, uiHitboxes);
  }

  if (shotParam) {
    const staged = stageDeterministicScene(match, shotParam, seedParam);
    if (staged) {
      match = staged;
      crowd = createCrowdData(createSeededRng(seedParam + 99), match.homeClub, match.awayClub);
    }
    renderFrame();
    return;
  }

  let lastTime = performance.now();
  let accumulator = 0;

  function tick(now) {
    const frameDt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;

    if (input.pointer.active) {
      match.shotAimWorld = unprojectScreenToPitch(input.pointer.x, input.pointer.y, match.camera);
    } else {
      const ctrl = match.players.find((p) => p.id === match.controlledPlayerId);
      if (ctrl) {
        const dir = getAttackDirection(match, 0);
        match.shotAimWorld = Math.hypot(ctrl.vx, ctrl.vy) < 0.2
          ? { x: dir === 1 ? PITCH.length : 0, y: PITCH.halfY }
          : { x: clamp(ctrl.x + Math.cos(ctrl.facing) * 24, 0, PITCH.length), y: clamp(ctrl.y + Math.sin(ctrl.facing) * 24, 2, PITCH.width - 2) };
      }
    }

    accumulator += frameDt;
    while (accumulator >= FIXED_DT) {
      stepMatchSimulation(match, input, FIXED_DT, audio);
      accumulator -= FIXED_DT;
    }
    renderFrame();
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}

bootGame();
