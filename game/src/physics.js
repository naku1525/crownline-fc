// 3D ball physics with Magnus curl, bounce restitution, goalposts/net deformation, and 2.5D projection.

import { CAMERA, PHYSICS, PITCH } from './config.js';
import { clamp, lerp } from './rng.js';

export function createCameraState() {
  return {
    focusX: PITCH.halfX,
    focusY: PITCH.halfY,
    zoom: 1,
    shake: 0,
    shakeX: 0,
    shakeY: 0,
  };
}

export function updateCamera(cam, ball, dt, replayActive = false) {
  const targetFocusX = replayActive
    ? clamp(ball.x, 26, PITCH.length - 26)
    : PITCH.halfX + clamp((ball.x - PITCH.halfX) * 0.14, -7.2, 7.2);
  const targetZoom = replayActive ? 1.15 : 1.0;
  const smooth = 1 - Math.exp(-5.5 * dt);
  cam.focusX = lerp(cam.focusX, targetFocusX, smooth);
  cam.zoom = lerp(cam.zoom, targetZoom, smooth);

  if (cam.shake > 0.001) {
    cam.shake = Math.max(0, cam.shake - dt * 2.8);
    const mag = cam.shake * 7.5;
    cam.shakeX = Math.sin(cam.shake * 95) * mag;
    cam.shakeY = Math.cos(cam.shake * 112) * mag * 0.7;
  } else {
    cam.shakeX = 0;
    cam.shakeY = 0;
  }
}

export function projectPoint3D(wx, wy, wz, cam) {
  const ny = wy / PITCH.width;
  const perspScale = lerp(CAMERA.farScale, CAMERA.nearScale, ny);
  const zScale = perspScale * cam.zoom;
  const baseScreenY = CAMERA.pitchTop + ny * CAMERA.pitchSpanY;
  const pitchMidY = CAMERA.pitchTop + CAMERA.pitchSpanY * 0.5;
  const sy = pitchMidY + (baseScreenY - pitchMidY) * cam.zoom - wz * CAMERA.heightScale * zScale + cam.shakeY;
  const sx = CAMERA.centerX + (wx - cam.focusX) * CAMERA.baseScaleX * zScale + cam.shakeX;
  return { x: sx, y: sy, scale: zScale };
}

export function unprojectScreenToPitch(sx, sy, cam) {
  const pitchMidY = CAMERA.pitchTop + CAMERA.pitchSpanY * 0.5;
  const baseScreenY = pitchMidY + (sy - cam.shakeY - pitchMidY) / cam.zoom;
  const ny = (baseScreenY - CAMERA.pitchTop) / CAMERA.pitchSpanY;
  const wy = clamp(ny * PITCH.width, -2, PITCH.width + 2);
  const perspScale = lerp(CAMERA.farScale, CAMERA.nearScale, clamp(ny, -0.2, 1.2));
  const zScale = perspScale * cam.zoom;
  const wx = cam.focusX + (sx - cam.shakeX - CAMERA.centerX) / (CAMERA.baseScaleX * zScale);
  return { x: clamp(wx, -4, PITCH.length + 4), y: wy };
}

export function createNetState() {
  return {
    left: { ripple: 0, hitY: PITCH.halfY, hitZ: 1.5, vx: 0 },
    right: { ripple: 0, hitY: PITCH.halfY, hitZ: 1.5, vx: 0 },
  };
}

export function stepNetPhysics(nets, dt) {
  for (const side of ['left', 'right']) {
    const net = nets[side];
    if (net.ripple > 0.001) {
      net.ripple = Math.max(0, net.ripple - dt * 1.35);
    }
  }
}

export function triggerNetRipple(nets, side, hitY, hitZ, speed) {
  const net = nets[side];
  net.ripple = clamp(0.45 + speed / 48, 0.5, 1.35);
  net.hitY = clamp(hitY, PITCH.goalMinY + 0.5, PITCH.goalMaxY - 0.5);
  net.hitZ = clamp(hitZ, 0.3, PITCH.goalHeight - 0.3);
  net.vx = speed;
}

export function computeMagnusCurve(ball, dt) {
  const horizSpeed = Math.hypot(ball.vx, ball.vy);
  if (horizSpeed < 2.5) return;
  if (Math.abs(ball.spinCurve) > 0.01) {
    const nx = -ball.vy / horizSpeed;
    const ny = ball.vx / horizSpeed;
    const curveAccel = ball.spinCurve * horizSpeed * PHYSICS.magnusFactor;
    ball.vx += nx * curveAccel * dt;
    ball.vy += ny * curveAccel * dt;
    ball.spinCurve *= Math.exp(-PHYSICS.spinDecay * dt);
  }
  if (Math.abs(ball.spinTop) > 0.01 && ball.z > 0.15) {
    ball.vz -= ball.spinTop * horizSpeed * 0.22 * dt;
    ball.spinTop *= Math.exp(-0.9 * dt);
  }
}

export function resolvePostAndCrossbar(ball, events) {
  const posts = [
    { x: 0, y: PITCH.goalMinY },
    { x: 0, y: PITCH.goalMaxY },
    { x: PITCH.length, y: PITCH.goalMinY },
    { x: PITCH.length, y: PITCH.goalMaxY },
  ];
  const hitR = PHYSICS.ballRadius + PITCH.postRadius;

  for (const post of posts) {
    if (ball.z > PITCH.goalHeight + PHYSICS.ballRadius) continue;
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const dist = Math.hypot(dx, dy);
    if (dist < hitR && dist > 0.0001) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = post.x + nx * hitR;
      ball.y = post.y + ny * hitR;
      const vn = ball.vx * nx + ball.vy * ny;
      if (vn < 0) {
        ball.vx -= 1.75 * vn * nx;
        ball.vy -= 1.75 * vn * ny;
        ball.vx *= 0.78;
        ball.vy *= 0.78;
        events.push({ type: 'post', x: post.x, y: post.y, z: ball.z, speed: Math.abs(vn) });
      }
    }
  }

  // Crossbar check on both goals
  for (const gx of [0, PITCH.length]) {
    if (ball.y > PITCH.goalMinY - 0.15 && ball.y < PITCH.goalMaxY + 0.15) {
      const dx = ball.x - gx;
      const dz = ball.z - PITCH.goalHeight;
      const dist = Math.hypot(dx, dz);
      if (dist < hitR && dist > 0.0001) {
        const nx = dx / dist;
        const nz = dz / dist;
        ball.x = gx + nx * hitR;
        ball.z = PITCH.goalHeight + nz * hitR;
        const vn = ball.vx * nx + ball.vz * nz;
        if (vn < 0) {
          ball.vx -= 1.75 * vn * nx;
          ball.vz -= 1.75 * vn * nz;
          ball.vx *= 0.76;
          ball.vz *= 0.76;
          events.push({ type: 'post', x: gx, y: ball.y, z: PITCH.goalHeight, speed: Math.abs(vn) });
        }
      }
    }
  }
}

export function stepBallPhysics(ball, nets, dt, events) {
  const prevX = ball.x;
  const prevY = ball.y;

  computeMagnusCurve(ball, dt);

  const isAirborne = ball.z > 0.04 || ball.vz > 0.05;
  const drag = isAirborne ? PHYSICS.airDrag : PHYSICS.groundDrag;
  const decay = Math.exp(-drag * dt);
  ball.vx *= decay;
  ball.vy *= decay;

  if (isAirborne) {
    ball.vz -= PHYSICS.gravity * dt;
  }

  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;

  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -2.6) {
      ball.vz = -ball.vz * PHYSICS.bounceRestitution;
      ball.vx *= PHYSICS.bounceFriction;
      ball.vy *= PHYSICS.bounceFriction;
      events.push({ type: 'bounce', x: ball.x, y: ball.y, speed: Math.abs(ball.vz) });
    } else {
      ball.vz = 0;
    }
  }

  const speed = Math.hypot(ball.vx, ball.vy);
  ball.rollAngle += (speed * dt) / PHYSICS.ballRadius;
  if (speed > 0.4) {
    ball.moveDir = Math.atan2(ball.vy, ball.vx);
  }

  resolvePostAndCrossbar(ball, events);

  // Inside goal net damping & containment
  const inGoalY = ball.y > PITCH.goalMinY + 0.25 && ball.y < PITCH.goalMaxY - 0.25;
  if (inGoalY && ball.z <= PITCH.goalHeight) {
    if (ball.x < -0.2) {
      if (prevX >= -0.2) {
        triggerNetRipple(nets, 'left', ball.y, ball.z, speed);
      }
      if (ball.x < -PITCH.goalDepth + PHYSICS.ballRadius) {
        ball.x = -PITCH.goalDepth + PHYSICS.ballRadius;
        ball.vx = Math.abs(ball.vx) * 0.22;
        ball.vy *= 0.4;
        triggerNetRipple(nets, 'left', ball.y, ball.z, speed);
        events.push({ type: 'net', side: 'left', x: ball.x, y: ball.y, z: ball.z });
      }
    } else if (ball.x > PITCH.length + 0.2) {
      if (prevX <= PITCH.length + 0.2) {
        triggerNetRipple(nets, 'right', ball.y, ball.z, speed);
      }
      if (ball.x > PITCH.length + PITCH.goalDepth - PHYSICS.ballRadius) {
        ball.x = PITCH.length + PITCH.goalDepth - PHYSICS.ballRadius;
        ball.vx = -Math.abs(ball.vx) * 0.22;
        ball.vy *= 0.4;
        triggerNetRipple(nets, 'right', ball.y, ball.z, speed);
        events.push({ type: 'net', side: 'right', x: ball.x, y: ball.y, z: ball.z });
      }
    }
  }

  // Side net containment when already inside goal
  if ((ball.x < -0.25 || ball.x > PITCH.length + 0.25) && prevX < PITCH.length + PITCH.goalDepth && prevX > -PITCH.goalDepth) {
    if (prevY > PITCH.goalMinY && prevY < PITCH.goalMaxY) {
      if (ball.y < PITCH.goalMinY + PHYSICS.ballRadius) {
        ball.y = PITCH.goalMinY + PHYSICS.ballRadius;
        ball.vy = Math.abs(ball.vy) * 0.3;
      } else if (ball.y > PITCH.goalMaxY - PHYSICS.ballRadius) {
        ball.y = PITCH.goalMaxY - PHYSICS.ballRadius;
        ball.vy = -Math.abs(ball.vy) * 0.3;
      }
      if (ball.z > PITCH.goalHeight - PHYSICS.ballRadius) {
        ball.z = PITCH.goalHeight - PHYSICS.ballRadius;
        ball.vz = -Math.abs(ball.vz) * 0.25;
      }
    }
  }

  // Record aerodynamic trail
  if (speed > 13 || ball.z > 0.6) {
    ball.trail.push({
      x: ball.x,
      y: ball.y,
      z: ball.z,
      speed,
      power: ball.shotPower || 0,
      age: 0,
    });
    if (ball.trail.length > 26) ball.trail.shift();
  }
  for (let i = ball.trail.length - 1; i >= 0; i -= 1) {
    ball.trail[i].age += dt;
    if (ball.trail[i].age > 0.42) ball.trail.splice(i, 1);
  }

  return { prevX, prevY };
}
