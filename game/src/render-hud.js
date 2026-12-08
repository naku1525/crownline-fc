// Broadcast TV HUD: scoreboard, clock, radar, replay banner, pre-match selector, and trophy full-time card.

import { CANVAS_HEIGHT, CANVAS_WIDTH, CLUBS, DIFFICULTIES, FORMATIONS, MENTALITIES, MODES, PITCH } from './config.js';
import { computeManOfTheMatch, formatMatchClock, PHASE } from './match.js';
import { clamp } from './rng.js';
import { WEATHERS } from './weather.js';

export function drawClubCrest(ctx, cx, cy, r, club) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.lineTo(r * 0.88, -r * 0.58);
  ctx.lineTo(r * 0.78, r * 0.25);
  ctx.quadraticCurveTo(0, r * 1.05, 0, r * 1.05);
  ctx.quadraticCurveTo(0, r * 1.05, -r * 0.78, r * 0.25);
  ctx.lineTo(-r * 0.88, -r * 0.58);
  ctx.closePath();

  ctx.save();
  ctx.clip();
  ctx.fillStyle = club.primary;
  ctx.fillRect(-r, -r, r * 2, r * 2.2);
  ctx.fillStyle = club.secondary;
  if (club.pattern === 'stripes') {
    ctx.fillRect(-r * 0.38, -r, r * 0.24, r * 2.2);
    ctx.fillRect(r * 0.14, -r, r * 0.24, r * 2.2);
  } else if (club.pattern === 'sash') {
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.5);
    ctx.lineTo(-r * 0.3, -r);
    ctx.lineTo(r, r * 0.5);
    ctx.lineTo(r * 0.3, r);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillRect(-r, -r * 0.2, r * 2, r * 0.36);
  }
  ctx.restore();

  ctx.strokeStyle = '#f8fafc';
  ctx.lineWidth = 1.6;
  ctx.stroke();
  ctx.restore();
}

function drawCrownTrophy(ctx, cx, cy, s = 1) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  const gold = ctx.createLinearGradient(-16, -24, 16, 18);
  gold.addColorStop(0, '#fef08a');
  gold.addColorStop(0.5, '#facc15');
  gold.addColorStop(1, '#b45309');
  ctx.fillStyle = gold;
  ctx.strokeStyle = '#fef9c3';
  ctx.lineWidth = 1.2;

  // Handles
  ctx.beginPath();
  ctx.arc(-13, -10, 7, Math.PI * 0.5, Math.PI * 1.5);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(13, -10, 7, -Math.PI * 0.5, Math.PI * 0.5);
  ctx.stroke();

  // Cup bowl
  ctx.beginPath();
  ctx.moveTo(-13, -20);
  ctx.lineTo(13, -20);
  ctx.quadraticCurveTo(12, 0, 0, 4);
  ctx.quadraticCurveTo(-12, 0, -13, -20);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Stem & plinth
  ctx.fillRect(-3.5, 4, 7, 10);
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(-12, 14, 24, 7);
  ctx.fillStyle = '#facc15';
  ctx.fillRect(-10, 15.5, 20, 3);
  ctx.restore();
}

export function renderScoreboardHud(ctx, match, audioMuted) {
  const x = 22;
  const y = 14;
  const w = 368;
  const h = 48;

  ctx.save();
  ctx.fillStyle = 'rgba(9, 15, 29, 0.90)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = match.homeClub.primary;
  ctx.beginPath();
  ctx.roundRect(x, y, 7, h, [10, 0, 0, 10]);
  ctx.fill();

  drawClubCrest(ctx, x + 26, y + 24, 13, match.homeClub);
  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(match.homeClub.short, x + 46, y + 24);

  ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
  ctx.beginPath();
  ctx.roundRect(x + 92, y + 8, 74, 32, 7);
  ctx.fill();
  ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.fillText(`${match.score[0]} - ${match.score[1]}`, x + 129, y + 25);

  ctx.font = '800 15px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(match.awayClub.short, x + 212, y + 24);
  drawClubCrest(ctx, x + 232, y + 24, 13, match.awayClub);

  ctx.fillStyle = match.awayClub.primary;
  ctx.fillRect(x + 254, y + 9, 3, 30);

  const halfLabel = match.phase === PHASE.FULLTIME
    ? 'FT'
    : match.penalty?.active
      ? 'PEN'
      : match.half === 1
        ? '1ST'
        : '2ND';
  ctx.font = '800 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = match.penalty?.active ? '#facc15' : '#38bdf8';
  ctx.fillText(halfLabel, x + 279, y + 16);

  ctx.font = '900 17px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(formatMatchClock(match), x + 314, y + 25);

  // Crowd Roar + Mentality strip
  const roarY = y + h + 5;
  ctx.fillStyle = 'rgba(9, 15, 29, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, roarY, 210, 16, 6);
  ctx.fill();
  ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('CROWD', x + 8, roarY + 8.5);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.fillRect(x + 50, roarY + 5, 114, 6);
  const roarGrad = ctx.createLinearGradient(x + 50, 0, x + 164, 0);
  roarGrad.addColorStop(0, '#38bdf8');
  roarGrad.addColorStop(0.6, '#facc15');
  roarGrad.addColorStop(1, '#f43f5e');
  ctx.fillStyle = roarGrad;
  ctx.fillRect(x + 50, roarY + 5, 114 * clamp(match.crowdExcitement, 0.08, 1), 6);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(`${Math.round(match.crowdExcitement * 100)}%`, x + 202, roarY + 8.5);

  const ment = MENTALITIES[match.mentality] || MENTALITIES[1];
  ctx.fillStyle = 'rgba(9, 15, 29, 0.84)';
  ctx.beginPath();
  ctx.roundRect(x + 216, roarY, 152, 16, 6);
  ctx.fill();
  ctx.fillStyle = ment.color;
  ctx.beginPath();
  ctx.arc(x + 226, roarY + 8, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = '800 9px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText(`TACTIC: ${ment.label} [1-3]`, x + 235, roarY + 8.5);

  // Top-right Broadcast Channel + Weather + Mode badge
  const rx = CANVAS_WIDTH - 22;
  const rw = 264;
  ctx.fillStyle = 'rgba(9, 15, 29, 0.86)';
  ctx.beginPath();
  ctx.roundRect(rx - rw, y, rw, 34, 9);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.stroke();

  ctx.font = '900 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#facc15';
  ctx.fillText('CROWNLINE', rx - rw + 12, y + 17);
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('HD', rx - rw + 92, y + 17);

  ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  const weatherTag = (WEATHERS[match.config.weatherIdx] || WEATHERS[0]).id.toUpperCase();
  const modeTag = match.config.modeIdx === 1
    ? ['CUP QF', 'CUP SEMI', 'CUP FINAL'][clamp(match.cupRound - 1, 0, 2)]
    : match.config.modeIdx === 2
      ? 'SHOOTOUT'
      : DIFFICULTIES[match.config.difficultyIdx].label;
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(`${modeTag} · ${weatherTag} · ${audioMuted ? 'MUTE' : 'SFX'}`, rx - 12, y + 17);

  // Commentary ticker top-center
  if (match.commentary && match.commentaryTimer > 0 && match.phase !== PHASE.TITLE && match.phase !== PHASE.FULLTIME) {
    ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
    const textW = clamp(ctx.measureText(match.commentary).width + 32, 200, 460);
    const cx = CANVAS_WIDTH * 0.5 + 32;
    ctx.fillStyle = 'rgba(9, 15, 29, 0.85)';
    ctx.beginPath();
    ctx.roundRect(cx - textW * 0.5, y + 5, textW, 28, 14);
    ctx.fill();
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.38)';
    ctx.stroke();
    ctx.fillStyle = '#f1f5f9';
    ctx.textAlign = 'center';
    ctx.fillText(match.commentary, cx, y + 19.5);
  }
  ctx.restore();
}

export function renderBottomBarAndRadar(ctx, match) {
  ctx.save();
  const yBase = 648;

  const ctrl = match.players.find((p) => p.id === match.controlledPlayerId);
  if (ctrl) {
    const x = 22;
    const w = 264;
    const h = 58;
    ctx.fillStyle = 'rgba(9, 15, 29, 0.90)';
    ctx.beginPath();
    ctx.roundRect(x, yBase, w, h, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.fillStyle = match.homeClub.primary;
    ctx.beginPath();
    ctx.roundRect(x + 10, yBase + 10, 38, 38, 8);
    ctx.fill();
    ctx.font = '900 18px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(String(ctrl.num), x + 29, yBase + 30);

    ctx.textAlign = 'left';
    ctx.font = '800 13px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(ctrl.name.toUpperCase(), x + 58, yBase + 20);
    ctx.font = '700 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText(ctrl.role, x + 150, yBase + 20);

    if (match.passChain >= 2) {
      ctx.fillStyle = 'rgba(56, 189, 248, 0.22)';
      ctx.beginPath();
      ctx.roundRect(x + 184, yBase + 11, 70, 17, 5);
      ctx.fill();
      ctx.fillStyle = '#38bdf8';
      ctx.textAlign = 'center';
      ctx.fillText(`CHAIN x${match.passChain}`, x + 219, yBase + 20);
    }

    ctx.textAlign = 'left';
    ctx.font = '700 9px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('STAMINA', x + 58, yBase + 39);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.fillRect(x + 106, yBase + 35, 118, 8);
    ctx.fillStyle = ctrl.stamina > 0.45 ? '#4ade80' : ctrl.stamina > 0.22 ? '#facc15' : '#f43f5e';
    ctx.fillRect(x + 106, yBase + 35, 118 * ctrl.stamina, 8);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(`${Math.round(ctrl.stamina * 100)}%`, x + 254, yBase + 39);
  }

  // Tactical Radar Minimap
  const rw = 166;
  const rh = 62;
  const rx = CANVAS_WIDTH * 0.5 - rw * 0.5;
  const ry = 646;
  ctx.fillStyle = 'rgba(9, 24, 18, 0.88)';
  ctx.beginPath();
  ctx.roundRect(rx, ry, rw, rh, 8);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.30)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const pad = 6;
  const mapW = rw - pad * 2;
  const mapH = rh - pad * 2;
  const mx = (wx) => rx + pad + (wx / PITCH.length) * mapW;
  const my = (wy) => ry + pad + (wy / PITCH.width) * mapH;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = 1;
  ctx.strokeRect(rx + pad, ry + pad, mapW, mapH);
  ctx.beginPath();
  ctx.moveTo(rx + rw * 0.5, ry + pad);
  ctx.lineTo(rx + rw * 0.5, ry + rh - pad);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(rx + rw * 0.5, ry + rh * 0.5, 7, 0, Math.PI * 2);
  ctx.stroke();

  const radarPlayers = match.replayFrame ? match.replayFrame.players : match.players;
  const radarBall = match.replayFrame ? match.replayFrame.ball : match.ball;
  for (let i = 0; i < radarPlayers.length; i += 1) {
    const rp = radarPlayers[i];
    const base = match.players[i] || rp;
    ctx.fillStyle = base.team === 0 ? match.homeClub.primary : match.awayClub.primary;
    ctx.beginPath();
    ctx.arc(mx(rp.x), my(rp.y), base.id === match.controlledPlayerId ? 3.5 : 2.6, 0, Math.PI * 2);
    ctx.fill();
    if (base.id === match.controlledPlayerId) {
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
  }
  ctx.fillStyle = '#facc15';
  ctx.beginPath();
  ctx.arc(mx(radarBall.x), my(radarBall.y), 2.8, 0, Math.PI * 2);
  ctx.fill();

  // Controls guide
  const cx = CANVAS_WIDTH - 472;
  ctx.fillStyle = 'rgba(9, 15, 29, 0.88)';
  ctx.beginPath();
  ctx.roundRect(cx, yBase, 450, 58, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.stroke();

  ctx.font = '700 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  drawKeyHints(ctx, cx + 12, yBase + 18, [['WASD', 'Move'], ['SHIFT', 'Sprint'], ['LMB / SPACE', 'Rising Shot'], ['RMB / E', 'Pass']]);
  drawKeyHints(ctx, cx + 12, yBase + 40, [['Q', 'Through Ball'], ['F', 'Tackle / Press'], ['TAB', 'Switch'], ['P', 'Pause']]);
  ctx.restore();
}

function drawKeyHints(ctx, startX, y, pairs) {
  let x = startX;
  for (const [key, desc] of pairs) {
    const kw = ctx.measureText(key).width + 10;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    ctx.beginPath();
    ctx.roundRect(x, y - 8, kw, 16, 4);
    ctx.fill();
    ctx.fillStyle = '#facc15';
    ctx.fillText(key, x + 5, y + 0.5);
    x += kw + 5;
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText(desc, x, y + 0.5);
    x += ctx.measureText(desc).width + 13;
  }
}

export function renderGoalBannerAndReplay(ctx, match) {
  if (match.phase === PHASE.GOAL_CELEBRATION || match.phase === PHASE.HALFTIME) {
    ctx.save();
    const w = 520;
    const h = 82;
    const x = CANVAS_WIDTH * 0.5 - w * 0.5;
    const y = 522;
    ctx.fillStyle = 'rgba(9, 15, 29, 0.92)';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = match.bannerColor;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = match.bannerColor;
    ctx.beginPath();
    ctx.roundRect(x, y, 12, h, [14, 0, 0, 14]);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '900 34px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(match.bannerText, CANVAS_WIDTH * 0.5, y + 31);
    ctx.font = '700 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#facc15';
    ctx.fillText(match.bannerSub, CANVAS_WIDTH * 0.5, y + 61);
    ctx.restore();
  }

  if ((match.phase === PHASE.REPLAY && match.replayFrame) || match.showReplayChrome) {
    ctx.save();
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.65)';
    ctx.lineWidth = 6;
    ctx.strokeRect(3, 3, CANVAS_WIDTH - 6, CANVAS_HEIGHT - 6);

    const pw = 250;
    const px = CANVAS_WIDTH * 0.5 - pw * 0.5;
    const py = 72;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.beginPath();
    ctx.roundRect(px, py, pw, 32, 16);
    ctx.fill();
    ctx.strokeStyle = '#facc15';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.beginPath();
    ctx.arc(px + 20, py + 16, 5.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '900 13px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#ffffff';
    ctx.fillText('INSTANT REPLAY · 0.5x CAM', px + 34, py + 16.5);

    const info = match.replayFrame?.goalInfo || match.goals[match.goals.length - 1];
    if (info) {
      const bw = 490;
      const bx = CANVAS_WIDTH * 0.5 - bw * 0.5;
      const by = 548;
      ctx.fillStyle = 'rgba(9, 15, 29, 0.93)';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, 70, 12);
      ctx.fill();
      ctx.strokeStyle = info.clubColor || '#facc15';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.font = '900 24px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#facc15';
      ctx.fillText(`GOAL!  ${(info.clubName || match.homeClub.name).toUpperCase()}  (${info.scoreLine || `${match.score[0]} - ${match.score[1]}`})`, CANVAS_WIDTH * 0.5, by + 24);
      ctx.font = '700 13px "Segoe UI", system-ui, sans-serif';
      ctx.fillStyle = '#e2e8f0';
      ctx.fillText(
        `#${info.scorerNum} ${info.scorerName} · ${info.minute}'${info.assistName ? ` · Assist: ${info.assistName}` : ''} · ${info.speedKmh} km/h  [SPACE to Skip]`,
        CANVAS_WIDTH * 0.5,
        by + 50,
      );
    }
    ctx.restore();
  }
}

export function renderTitleOverlay(ctx, match, uiHitboxes) {
  uiHitboxes.length = 0;
  ctx.save();
  ctx.fillStyle = 'rgba(7, 12, 24, 0.48)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const px = 175;
  const py = 64;
  const pw = 930;
  const ph = 592;

  ctx.fillStyle = 'rgba(11, 18, 34, 0.91)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.46)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 42px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('CROWNLINE FC', CANVAS_WIDTH * 0.5, py + 42);

  ctx.font = '700 12.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('TACTICAL 7v7 BROADCAST SOCCER · CUP · PENALTY SHOOTOUT · WEATHER', CANVAS_WIDTH * 0.5, py + 72);

  drawClubCard(ctx, px + 36, py + 96, 385, 134, 'HOME (YOU)', CLUBS[match.config.homeClubIdx], 'home', uiHitboxes);
  ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText('VS', CANVAS_WIDTH * 0.5, py + 164);
  drawClubCard(ctx, px + pw - 421, py + 96, 385, 134, 'AWAY (AI)', CLUBS[match.config.awayClubIdx], 'away', uiHitboxes);

  // Formation row
  const formKeys = Object.keys(FORMATIONS);
  ctx.textAlign = 'left';
  ctx.font = '800 11px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('FORMATION', px + 36, py + 252);
  formKeys.forEach((key, idx) => {
    const bx = px + 36 + idx * 292;
    const by = py + 264;
    drawSelectButton(ctx, bx, by, 276, 42, FORMATIONS[key].name, FORMATIONS[key].tag, match.config.homeFormation === key);
    uiHitboxes.push({ x: bx, y: by, w: 276, h: 42, action: 'formation', value: key });
  });

  // Weather & Difficulty row
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('WEATHER', px + 36, py + 328);
  WEATHERS.forEach((wItem, idx) => {
    const bx = px + 36 + idx * 144;
    const by = py + 340;
    drawSelectButton(ctx, bx, by, 134, 34, wItem.label, '', match.config.weatherIdx === idx);
    uiHitboxes.push({ x: bx, y: by, w: 134, h: 34, action: 'weather', value: idx });
  });

  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('DIFFICULTY', px + 492, py + 328);
  DIFFICULTIES.forEach((d, idx) => {
    const bx = px + 492 + idx * 138;
    const by = py + 340;
    drawSelectButton(ctx, bx, by, 126, 34, d.label, '', match.config.difficultyIdx === idx);
    uiHitboxes.push({ x: bx, y: by, w: 126, h: 34, action: 'difficulty', value: idx });
  });

  // Competition Mode row (3 modes)
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('COMPETITION MODE', px + 36, py + 398);
  MODES.forEach((m, idx) => {
    const bx = px + 36 + idx * 292;
    const by = py + 410;
    drawSelectButton(ctx, bx, by, 276, 36, m.label, '', match.config.modeIdx === idx);
    uiHitboxes.push({ x: bx, y: by, w: 276, h: 36, action: 'mode', value: idx });
  });

  // KICK OFF button
  const kbx = CANVAS_WIDTH * 0.5 - 170;
  const kby = py + 472;
  const kbw = 340;
  const kbh = 54;
  const btnGrad = ctx.createLinearGradient(kbx, kby, kbx + kbw, kby + kbh);
  btnGrad.addColorStop(0, '#facc15');
  btnGrad.addColorStop(1, '#f59e0b');
  ctx.fillStyle = btnGrad;
  ctx.beginPath();
  ctx.roundRect(kbx, kby, kbw, kbh, 12);
  ctx.fill();
  ctx.font = '900 22px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#090d16';
  ctx.fillText('KICK OFF  [ENTER]', CANVAS_WIDTH * 0.5, kby + 28);
  uiHitboxes.push({ x: kbx, y: kby, w: kbw, h: kbh, action: 'kickoff' });

  ctx.font = '600 11.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText(
    'WASD/Arrows: Move · Shift: Sprint · Mouse + Hold LMB/Space: Rising Curved Shot · RMB/E: Pass · Q: Through · F: Tackle/Press',
    CANVAS_WIDTH * 0.5,
    py + 556,
  );
  ctx.restore();
}

function drawClubCard(ctx, x, y, w, h, tag, club, side, uiHitboxes) {
  ctx.fillStyle = 'rgba(30, 41, 59, 0.72)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = club.primary;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText(tag, x + 16, y + 18);

  drawClubCrest(ctx, x + 52, y + 70, 27, club);
  ctx.font = '900 19px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(club.name, x + 94, y + 54);
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText(`ATK ${club.rating.atk}   MID ${club.rating.mid}   DEF ${club.rating.def}`, x + 94, y + 80);

  const prevBox = { x: x + 94, y: y + 98, w: 72, h: 24, action: `${side}_prev` };
  const nextBox = { x: x + 176, y: y + 98, w: 72, h: 24, action: `${side}_next` };
  for (const [b, lbl] of [[prevBox, '< PREV'], [nextBox, 'NEXT >']]) {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(lbl, b.x + b.w * 0.5, b.y + 12.5);
    uiHitboxes.push(b);
  }
}

function drawSelectButton(ctx, x, y, w, h, title, sub, active) {
  ctx.fillStyle = active ? 'rgba(56, 189, 248, 0.22)' : 'rgba(15, 23, 42, 0.78)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 8);
  ctx.fill();
  ctx.strokeStyle = active ? '#38bdf8' : 'rgba(255, 255, 255, 0.16)';
  ctx.lineWidth = active ? 2 : 1;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = active ? '#ffffff' : '#cbd5e1';
  ctx.fillText(title, x + w * 0.5, sub ? y + 14.5 : y + h * 0.52);
  if (sub) {
    ctx.font = '600 10px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = active ? '#7dd3fc' : '#64748b';
    ctx.fillText(sub, x + w * 0.5, y + 30);
  }
}

export function renderFullTimeSummary(ctx, match, uiHitboxes) {
  uiHitboxes.length = 0;
  ctx.save();

  // Lighter dim so the celebratory pitch, both goals, confetti, and stands shine through!
  ctx.fillStyle = 'rgba(7, 12, 24, 0.40)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const pw = 760;
  const ph = 496;
  const px = CANVAS_WIDTH * 0.5 - pw * 0.5;
  const py = 114;

  ctx.fillStyle = 'rgba(10, 17, 32, 0.90)';
  ctx.beginPath();
  ctx.roundRect(px, py, pw, ph, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  const homeWon = match.score[0] > match.score[1];
  const awayWon = match.score[1] > match.score[0];
  const headline = homeWon
    ? (match.config.modeIdx === 1 && match.cupRound === 3 ? 'CROWN CUP CHAMPIONS!' : `${match.homeClub.name.toUpperCase()} WIN!`)
    : awayWon
      ? `${match.awayClub.name.toUpperCase()} WIN`
      : 'FULL TIME — DRAW';

  if (homeWon) {
    drawCrownTrophy(ctx, CANVAS_WIDTH * 0.5 - 245, py + 44, 0.95);
    drawCrownTrophy(ctx, CANVAS_WIDTH * 0.5 + 245, py + 44, 0.95);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('FULL TIME · 90:00 · SOLARIS BOWL', CANVAS_WIDTH * 0.5, py + 24);

  ctx.font = '900 30px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = homeWon ? '#facc15' : '#ffffff';
  ctx.fillText(headline, CANVAS_WIDTH * 0.5, py + 56);

  // Score Header with generous crest spacing
  drawClubCrest(ctx, CANVAS_WIDTH * 0.5 - 306, py + 108, 24, match.homeClub);
  drawClubCrest(ctx, CANVAS_WIDTH * 0.5 + 306, py + 108, 24, match.awayClub);
  ctx.font = '800 19px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f8fafc';
  ctx.fillText(match.homeClub.name, CANVAS_WIDTH * 0.5 - 78, py + 108);
  ctx.textAlign = 'left';
  ctx.fillText(match.awayClub.name, CANVAS_WIDTH * 0.5 + 78, py + 108);

  ctx.font = '900 38px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillStyle = '#facc15';
  ctx.fillText(`${match.score[0]} - ${match.score[1]}`, CANVAS_WIDTH * 0.5, py + 108);

  // Match Stats Comparison
  const totalPos = Math.max(1, match.stats.possessionFrames[0] + match.stats.possessionFrames[1]);
  const homePos = Math.round((match.stats.possessionFrames[0] / totalPos) * 100);
  const passAcc0 = match.stats.passesAttempted[0] > 0 ? Math.round((match.stats.passesCompleted[0] / match.stats.passesAttempted[0]) * 100) : 0;
  const passAcc1 = match.stats.passesAttempted[1] > 0 ? Math.round((match.stats.passesCompleted[1] / match.stats.passesAttempted[1]) * 100) : 0;

  const rows = [
    ['POSSESSION', `${homePos}%`, `${100 - homePos}%`, homePos, 100 - homePos],
    ['SHOTS (ON TARGET)', `${match.stats.shots[0]} (${match.stats.shotsOnTarget[0]})`, `${match.stats.shots[1]} (${match.stats.shotsOnTarget[1]})`, match.stats.shots[0], match.stats.shots[1]],
    ['PASS ACCURACY', `${passAcc0}%`, `${passAcc1}%`, passAcc0, passAcc1],
    ['TACKLES WON', String(match.stats.tacklesWon[0]), String(match.stats.tacklesWon[1]), match.stats.tacklesWon[0], match.stats.tacklesWon[1]],
    ['TOP SHOT SPEED', `${match.stats.topShotKmh[0]} km/h`, `${match.stats.topShotKmh[1]} km/h`, match.stats.topShotKmh[0], match.stats.topShotKmh[1]],
  ];

  let ry = py + 158;
  for (const [label, lTxt, rTxt, lVal, rVal] of rows) {
    const sum = Math.max(1, lVal + rVal);
    const barW = 460;
    const bx = CANVAS_WIDTH * 0.5 - barW * 0.5;
    ctx.font = '800 12px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(lTxt, bx - 84, ry);
    ctx.textAlign = 'right';
    ctx.fillText(rTxt, bx + barW + 84, ry);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(label, CANVAS_WIDTH * 0.5, ry - 9);

    ctx.fillStyle = match.homeClub.primary;
    ctx.fillRect(bx, ry + 3, barW * (lVal / sum), 7);
    ctx.fillStyle = match.awayClub.primary;
    ctx.fillRect(bx + barW * (lVal / sum), ry + 3, barW * (rVal / sum), 7);
    ry += 35;
  }

  // Timeline & MOTM
  const motm = computeManOfTheMatch(match);
  const footY = py + 340;
  ctx.fillStyle = 'rgba(30, 41, 59, 0.78)';
  ctx.beginPath();
  ctx.roundRect(px + 38, footY, pw - 76, 68, 12);
  ctx.fill();

  ctx.textAlign = 'left';
  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#38bdf8';
  ctx.fillText('GOAL TIMELINE', px + 54, footY + 18);
  ctx.font = '700 12px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#e2e8f0';
  const timelineText = match.goals.length > 0
    ? match.goals.slice(0, 5).map((g) => `${g.minute}' ${g.scorerName} (${g.clubShort})`).join(' · ')
    : 'Goalless defensive battle';
  ctx.fillText(timelineText, px + 54, footY + 44);

  ctx.textAlign = 'right';
  ctx.font = '800 10.5px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#facc15';
  ctx.fillText('MAN OF THE MATCH', px + pw - 54, footY + 18);
  ctx.font = '900 15px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`#${motm.player.num} ${motm.player.name} (${motm.rating})`, px + pw - 54, footY + 44);

  // 3 Clean Action Buttons
  const canAdvanceCup = match.config.modeIdx === 1 && homeWon && match.cupRound < 3;
  const btns = [
    { x: px + 38, y: py + 428, w: 218, h: 44, action: canAdvanceCup ? 'cup_next' : 'rematch', label: canAdvanceCup ? `NEXT ROUND (${match.cupRound + 1}/3)` : 'PLAY AGAIN [ENTER]', bg: '#facc15', fg: '#090d16' },
    { x: px + 271, y: py + 428, w: 218, h: 44, action: 'penalties', label: 'PENALTY SHOOTOUT', bg: '#1e3a8a', fg: '#f8fafc' },
    { x: px + 504, y: py + 428, w: 218, h: 44, action: 'menu', label: 'CHANGE TEAMS', bg: '#1e293b', fg: '#e2e8f0' },
  ];
  for (const b of btns) {
    ctx.fillStyle = b.bg;
    ctx.beginPath();
    ctx.roundRect(b.x, b.y, b.w, b.h, 10);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '900 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = b.fg;
    ctx.fillText(b.label, b.x + b.w * 0.5, b.y + 23);
    uiHitboxes.push({ x: b.x, y: b.y, w: b.w, h: b.h, action: b.action });
  }
  ctx.restore();
}

export function renderPauseOverlay(ctx, uiHitboxes) {
  uiHitboxes.length = 0;
  ctx.save();
  ctx.fillStyle = 'rgba(7, 12, 24, 0.68)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  const w = 360;
  const h = 250;
  const x = CANVAS_WIDTH * 0.5 - w * 0.5;
  const y = CANVAS_HEIGHT * 0.5 - h * 0.5;
  ctx.fillStyle = 'rgba(11, 18, 34, 0.96)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 28px "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('MATCH PAUSED', CANVAS_WIDTH * 0.5, y + 44);

  const items = [
    ['RESUME MATCH  [P]', 'resume', '#facc15', '#090d16'],
    ['RESTART MATCH  [R]', 'rematch', '#1e293b', '#f8fafc'],
    ['TEAM SELECT MENU', 'menu', '#1e293b', '#cbd5e1'],
  ];
  items.forEach(([lbl, act, bg, fg], idx) => {
    const bx = x + 36;
    const by = y + 86 + idx * 50;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(bx, by, w - 72, 38, 8);
    ctx.fill();
    ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = fg;
    ctx.fillText(lbl, bx + (w - 72) * 0.5, by + 20);
    uiHitboxes.push({ x: bx, y: by, w: w - 72, h: 38, action: act });
  });
  ctx.restore();
}
