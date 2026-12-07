// Harbour Cup — ball physics: turf friction, wall bounces, rising shots under
// gravity, trapping, tackles and parries. No rendering here, only numbers.

import {
  BALL, BALL_R, GOAL_BOTTOM, GOAL_HALF, GOAL_TOP, PITCH, PITCH_CX, PITCH_CY,
  CROSSBAR_Z, clamp, dist,
} from './config.js';

// One physics step for a loose ball. Returns 'goal-home', 'goal-away' or null.
export function stepBall(ball, dt, onBounce) {
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Lifted balls rise and fall; the turf bounce keeps some of the bounce.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= BALL.gravity * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (ball.vz < -90) {
        ball.vz = -ball.vz * BALL.groundBounce;
        if (onBounce) onBounce();
      } else {
        ball.vz = 0;
      }
    }
  }
  // Turf friction: exponential damping so a rolling ball slows smoothly.
  const damp = Math.exp(-BALL.friction * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 4) {
    ball.vx = 0;
    ball.vy = 0;
  }

  // Goal mouths: a low ball crossing the line inside the mouth is a goal.
  const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
  if (ball.x < PITCH.x0 - 2) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'goal-away';
    ball.x = PITCH.x0 - 2;
    ball.vx = Math.abs(ball.vx) * BALL.bounceKeep;
    if (onBounce) onBounce();
  }
  if (ball.x > PITCH.x1 + 2) {
    if (inMouth && ball.z < CROSSBAR_Z) return 'goal-home';
    ball.x = PITCH.x1 + 2;
    ball.vx = -Math.abs(ball.vx) * BALL.bounceKeep;
    if (onBounce) onBounce();
  }
  // Side walls keep the game flowing: no throw-ins, the ball bounces back.
  if (ball.y < PITCH.y0 + BALL_R) {
    ball.y = PITCH.y0 + BALL_R;
    ball.vy = Math.abs(ball.vy) * BALL.bounceKeep;
  }
  if (ball.y > PITCH.y1 - BALL_R) {
    ball.y = PITCH.y1 - BALL_R;
    ball.vy = -Math.abs(ball.vy) * BALL.bounceKeep;
  }
  return null;
}

// Glue a carried ball just ahead of its carrier, in the direction they face.
export function carryBall(ball, carrier) {
  const ahead = 20;
  ball.x = carrier.x + Math.cos(carrier.face) * ahead;
  ball.y = carrier.y + Math.sin(carrier.face) * ahead;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
}

// Kick the ball from a spot toward a target at a given speed, with lift.
export function kickBall(ball, fromX, fromY, toX, toY, speed, lift) {
  const d = Math.max(1, dist(fromX, fromY, toX, toY));
  ball.vx = ((toX - fromX) / d) * speed;
  ball.vy = ((toY - fromY) / d) * speed;
  ball.vz = lift || 0;
  ball.x = fromX;
  ball.y = fromY;
  ball.carrier = null;
}

// A fast ball flying at a player is deflected: reflect its velocity about the
// player, dampen it, and pop it up a little. Returns true when parried.
export function tryParry(ball, player, radius) {
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < BALL.parryMinSpeed || ball.carrier) return false;
  if (dist(ball.x, ball.y, player.x, player.y) > radius) return false;
  // Only parry balls actually travelling toward the player.
  const toPlayerX = player.x - ball.x;
  const toPlayerY = player.y - ball.y;
  const dot = ball.vx * toPlayerX + ball.vy * toPlayerY;
  if (dot <= 0) return false;
  // Reflect across the normal from player to ball, then dampen.
  let nx = ball.x - player.x;
  let ny = ball.y - player.y;
  const nl = Math.hypot(nx, ny) || 1;
  nx /= nl;
  ny /= nl;
  const vn = ball.vx * nx + ball.vy * ny;
  ball.vx = (ball.vx - 2 * vn * nx) * 0.62;
  ball.vy = (ball.vy - 2 * vn * ny) * 0.62;
  ball.vz = Math.max(ball.vz, 120);
  ball.lastTouch = player;
  return true;
}

// A slow loose ball near a player is trapped: they become its carrier.
export function tryTrap(ball, player) {
  if (ball.carrier) return false;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > BALL.trapMaxSpeed) return false;
  if (ball.z > 10) return false;
  if (dist(ball.x, ball.y, player.x, player.y) > BALL.trapRadius) return false;
  ball.carrier = player;
  ball.lastTouch = player;
  carryBall(ball, player);
  return true;
}

// A defender standing on the carrier can win the ball: the tackle either
// steals it (carrier swaps) or knocks it loose. Returns 'steal' | 'loose' | null.
export function tryTackle(ball, carrier, tackler, rng) {
  if (ball.carrier !== carrier) return null;
  if (tackler.tackleCd > 0) return null;
  if (dist(tackler.x, tackler.y, carrier.x, carrier.y) > 30) return null;
  tackler.tackleCd = 1.2;
  const roll = rng ? rng() : Math.random();
  if (roll < 0.30) {
    ball.carrier = tackler;
    ball.lastTouch = tackler;
    carryBall(ball, tackler);
    return 'steal';
  }
  // Knocked loose: the ball spills sideways off the carrier.
  const a = Math.atan2(tackler.y - carrier.y, tackler.x - carrier.x) + Math.PI / 2;
  kickBall(ball, carrier.x, carrier.y, carrier.x + Math.cos(a) * 60, carrier.y + Math.sin(a) * 60, 170, 60);
  ball.lastTouch = tackler;
  return 'loose';
}

// Keep players from stacking: push overlapping circles apart.
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = 26;
      if (d > 0.01 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

// Clamp a player inside the pitch (keepers may step a little behind the line).
export function clampToPitch(p, margin) {
  const m = margin || 0;
  p.x = clamp(p.x, PITCH.x0 - m, PITCH.x1 + m);
  p.y = clamp(p.y, PITCH.y0, PITCH.y1);
}

// Where a pass should be aimed so the receiver meets it: their spot plus lead.
export function leadTarget(player, ballSpeed) {
  const t = 0.35;
  return { x: player.x + player.vx * t, y: player.y + player.vy * t };
}

export { PITCH_CX, PITCH_CY, GOAL_HALF };
