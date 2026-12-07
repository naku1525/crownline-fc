// Keyboard and mouse input controller with exact canvas coordinate mapping and UI hit testing.

import { CANVAS_HEIGHT, CANVAS_WIDTH } from './config.js';
import { clamp } from './rng.js';

export function createInputController(canvas, callbacks) {
  const keys = new Set();
  const pointer = {
    x: CANVAS_WIDTH * 0.65,
    y: CANVAS_HEIGHT * 0.5,
    leftDown: false,
    rightDown: false,
    active: false,
  };

  let shotCharging = false;
  let shotChargeTime = 0;

  function toCanvasCoords(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CANVAS_WIDTH / Math.max(1, rect.width);
    const scaleY = CANVAS_HEIGHT / Math.max(1, rect.height);
    return {
      x: clamp((event.clientX - rect.left) * scaleX, 0, CANVAS_WIDTH),
      y: clamp((event.clientY - rect.top) * scaleY, 0, CANVAS_HEIGHT),
    };
  }

  function onKeyDown(e) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(code)) {
      e.preventDefault();
    }
    const firstPress = !keys.has(code);
    keys.add(code);

    if (!firstPress) return;
    callbacks.onUserGesture?.();

    if (code === 'Space') {
      if (callbacks.onPrimaryPress?.('keyboard')) return;
      shotCharging = true;
      shotChargeTime = 0;
    } else if (code === 'KeyE') {
      callbacks.onPass?.(false);
    } else if (code === 'KeyQ') {
      callbacks.onPass?.(true);
    } else if (code === 'KeyF') {
      callbacks.onTackleOrPress?.(true);
    } else if (code === 'Tab' || code === 'KeyC') {
      callbacks.onSwitchPlayer?.();
    } else if (code === 'Digit1') {
      callbacks.onMentality?.(0);
    } else if (code === 'Digit2') {
      callbacks.onMentality?.(1);
    } else if (code === 'Digit3') {
      callbacks.onMentality?.(2);
    } else if (code === 'KeyP' || code === 'Escape') {
      callbacks.onPauseToggle?.();
    } else if (code === 'KeyM') {
      callbacks.onMuteToggle?.();
    } else if (code === 'KeyR') {
      callbacks.onRestart?.();
    } else if (code === 'Enter') {
      callbacks.onConfirm?.();
    }
  }

  function onKeyUp(e) {
    const code = e.code;
    keys.delete(code);
    if (code === 'Space' && shotCharging) {
      const power = shotChargeTime;
      shotCharging = false;
      shotChargeTime = 0;
      callbacks.onShootRelease?.(power);
    } else if (code === 'KeyF') {
      callbacks.onTackleOrPress?.(false);
    }
  }

  function onPointerMove(e) {
    const pt = toCanvasCoords(e);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.active = true;
  }

  function onPointerDown(e) {
    const pt = toCanvasCoords(e);
    pointer.x = pt.x;
    pointer.y = pt.y;
    pointer.active = true;
    callbacks.onUserGesture?.();

    if (e.button === 0) {
      pointer.leftDown = true;
      if (callbacks.onCanvasClick?.(pt.x, pt.y)) return;
      if (callbacks.onPrimaryPress?.('mouse')) return;
      shotCharging = true;
      shotChargeTime = 0;
    } else if (e.button === 2) {
      pointer.rightDown = true;
      callbacks.onSecondaryPress?.();
    }
  }

  function onPointerUp(e) {
    if (e.button === 0) {
      pointer.leftDown = false;
      if (shotCharging) {
        const power = shotChargeTime;
        shotCharging = false;
        shotChargeTime = 0;
        callbacks.onShootRelease?.(power);
      }
    } else if (e.button === 2) {
      pointer.rightDown = false;
    }
  }

  function onContextMenu(e) {
    e.preventDefault();
  }

  function onBlur() {
    keys.clear();
    pointer.leftDown = false;
    pointer.rightDown = false;
    shotCharging = false;
    shotChargeTime = 0;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);
  canvas.addEventListener('pointermove', onPointerMove);
  canvas.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointerup', onPointerUp);
  canvas.addEventListener('contextmenu', onContextMenu);

  return {
    pointer,
    readMovementVector() {
      let dx = 0;
      let dy = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp')) dy -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown')) dy += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft')) dx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight')) dx += 1;
      const len = Math.hypot(dx, dy);
      return len > 0 ? { x: dx / len, y: dy / len } : { x: 0, y: 0 };
    },
    isSprinting() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    isPressHeld() {
      return keys.has('KeyF');
    },
    isCharging() {
      return shotCharging;
    },
    getChargeTime() {
      return shotChargeTime;
    },
    stepCharge(dt, maxSec) {
      if (shotCharging) {
        shotChargeTime = Math.min(maxSec, shotChargeTime + dt);
      }
    },
    cancelCharge() {
      shotCharging = false;
      shotChargeTime = 0;
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('contextmenu', onContextMenu);
    },
  };
}
