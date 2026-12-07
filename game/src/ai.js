// Harbour Cup — team AI: dribbling carriers, pressing defenders, rushing
// keepers, support runs, and the shoot/pass decisions that make a match flow.

import {
  BALL, GOAL_BOTTOM, GOAL_TOP, PITCH, PITCH_CX, PITCH_CY, SHOOT,
  SPEEDS, clamp, dist,
} from './config.js';
import { leadTarget } from './physics.js';

// Pick the best-placed teammate for a pass: open space first, then progress
// up the pitch, then closeness. Returns the teammate or null.
export function pickPassTarget(carrier, teammates, opponents) {
  let best = null;
  let bestScore = -Infinity;
  for (const mate of teammates) {
    if (mate === carrier) continue;
    let nearestFoe = Infinity;
    for (const foe of opponents) {
      nearestFoe = Math.min(nearestFoe, dist(mate.x, mate.y, foe.x, foe.y));
    }
    const goalX = carrier.team === 'home' ? PITCH.x1 : PITCH.x0;
    const progress = carrier.team === 'home'
      ? mate.x - carrier.x
      : carrier.x - mate.x;
    const gap = dist(carrier.x, carrier.y, mate.x, mate.y);
    const score = nearestFoe * 1.4 + progress * 0.9 - gap * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  return bestScore > 40 ? best : null;
}

// The carrier dribbles at the opponent's goal, veering around a defender only
// when one is actually standing in the path — and never into a corner: near a
// side wall the dribble pulls back toward the middle of the pitch.
function dribbleTarget(carrier, opponents) {
  const goalX = carrier.team === 'home' ? PITCH.x1 : PITCH.x0;
  const toGoalX = goalX - carrier.x;
  const toGoalY = PITCH_CY - carrier.y;
  const goalLen = Math.hypot(toGoalX, toGoalY) || 1;
  let dodge = 0;
  for (const foe of opponents) {
    const fx = foe.x - carrier.x;
    const fy = foe.y - carrier.y;
    const fd = Math.hypot(fx, fy);
    if (fd > 90) continue;
    const along = (fx * toGoalX + fy * toGoalY) / goalLen;
    if (along < 0 || along > 120) continue;
    const side = (fx * toGoalY - fy * toGoalX) / goalLen;
    if (Math.abs(side) < 46) dodge = side >= 0 ? -70 : 70;
  }
  let ty = PITCH_CY + dodge;
  if (carrier.y < PITCH.y0 + 70 || carrier.y > PITCH.y1 - 70) {
    ty = PITCH_CY + dodge * 0.4;
  }
  return { x: goalX, y: clamp(ty, PITCH.y0 + 40, PITCH.y1 - 40) };
}

// Where a keeper should stand: on their line, tracking the ball, ready to rush.
function keeperAnchor(keeper, ball) {
  const dir = keeper.team === 'home' ? 1 : -1;
  const goalX = keeper.team === 'home' ? PITCH.x0 : PITCH.x1;
  const y = clamp(
    PITCH_CY + (ball.y - PITCH_CY) * 0.55,
    GOAL_TOP + 14,
    GOAL_BOTTOM - 14,
  );
  return { x: goalX + dir * 34, y };
}

// One AI tick for a single player. Sets moveX/moveY (desired direction),
// wantSprint, and fires the shoot/pass callbacks when the moment is right.
export function updatePlayerAI(player, world, dt) {
  const { ball, players, rng } = world;
  const team = player.team;
  const mates = players.filter((p) => p.team === team);
  const foes = players.filter((p) => p.team !== team);
  const goalX = team === 'home' ? PITCH.x1 : PITCH.x0;
  const ownGoalX = team === 'home' ? PITCH.x0 : PITCH.x1;
  const isCarrier = ball.carrier === player;
  const ourBall = ball.carrier && ball.carrier.team === team;
  const loose = !ball.carrier;

  let tx = player.homeX;
  let ty = player.homeY;
  let speed = SPEEDS.ai;
  player.wantSprint = false;

  if (player.role === 'GK') {
    const anchor = keeperAnchor(player, ball);
    tx = anchor.x;
    ty = anchor.y;
    speed = SPEEDS.keeper;
    // Rush a loose ball the keeper can reach first.
    if (loose) {
      const d = dist(player.x, player.y, ball.x, ball.y);
      const closestMate = mates.reduce((m, p) => Math.min(m, dist(p.x, p.y, ball.x, ball.y)), Infinity);
      if (d < 190 && d <= closestMate + 10) {
        tx = ball.x;
        ty = ball.y;
        speed = SPEEDS.keeper + 14;
      }
    }
  } else if (isCarrier) {
    // Dribble at goal, veering around defenders.
    const target = dribbleTarget(player, foes);
    tx = target.x;
    ty = target.y;
    speed = SPEEDS.ai * 1.12;
    // Shoot from inside range when the lane is there and the moment feels right.
    // Range is measured to the nearest point of the goal mouth, not its centre,
    // so a carrier tight to the post can still pull the trigger.
    const mouthY = clamp(player.y, GOAL_TOP, GOAL_BOTTOM);
    const goalD = dist(player.x, player.y, goalX, mouthY);
    if (goalD < SHOOT.aiRange && player.shootCd <= 0 && rng() < SHOOT.aiChancePerTick) {
      const farPost = PITCH_CY + (player.y < PITCH_CY ? 52 : -52);
      world.onShoot(player, goalX, farPost, SHOOT.aiPower);
      player.shootCd = 0.8;
    } else if (player.passCd <= 0) {
      // Pressured carrier looks for the best-placed teammate.
      let presser = Infinity;
      for (const foe of foes) presser = Math.min(presser, dist(player.x, player.y, foe.x, foe.y));
      if (presser < 46 && rng() < 0.03) {
        const mate = pickPassTarget(player, mates, foes);
        if (mate) {
          const lead = leadTarget(mate, 390);
          world.onPass(player, mate, lead.x, lead.y);
          player.passCd = 0.7;
        }
      }
    }
  } else if (loose) {
    // Chase a loose ball when closest; otherwise hold a goalside shape.
    const d = dist(player.x, player.y, ball.x, ball.y);
    const closestMate = mates.reduce((m, p) => Math.min(m, dist(p.x, p.y, ball.x, ball.y)), Infinity);
    if (d <= closestMate + 6 && d < 260) {
      tx = ball.x;
      ty = ball.y;
      speed = SPEEDS.ai * 1.08;
      player.wantSprint = d > 120;
    } else if (world.looseFor > 2.5) {
      // A dead ball nobody chases: the nearest outfielder goes and gets it.
      tx = ball.x;
      ty = ball.y;
      speed = SPEEDS.ai * 1.08;
    } else {
      tx = player.homeX + (ball.x - PITCH_CX) * 0.3;
      ty = player.homeY + (ball.y - PITCH_CY) * 0.3;
    }
  } else if (ourBall) {
    // Support the attack: push up, spread wide, offer a lane.
    const spread = player.role === 'FW' ? 0.62 : 0.45;
    tx = player.homeX + (goalX - player.homeX) * spread * 0.5;
    ty = clamp(player.homeY + (ball.y - PITCH_CY) * 0.35, PITCH.y0 + 24, PITCH.y1 - 24);
    if (player.role === 'FW') {
      tx = clamp(ball.x + (goalX > PITCH_CX ? 150 : -150), PITCH.x0 + 60, PITCH.x1 - 60);
    }
  } else {
    // Defending: the nearest outfielders press the carrier, the rest go goalside.
    const carrier = ball.carrier;
    const pressers = mates
      .filter((p) => p.role !== 'GK')
      .sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    if (pressers[0] === player || pressers[1] === player) {
      tx = carrier.x;
      ty = carrier.y;
      speed = SPEEDS.ai * 1.02;
      player.wantSprint = dist(player.x, player.y, carrier.x, carrier.y) > 130;
    } else {
      // Goalside: between the ball and our own goal, a step off the line.
      const t = 0.42;
      tx = ball.x + (ownGoalX - ball.x) * t;
      ty = clamp(ball.y + (PITCH_CY - ball.y) * 0.2, PITCH.y0 + 24, PITCH.y1 - 24);
    }
  }

  const dx = tx - player.x;
  const dy = ty - player.y;
  const d = Math.hypot(dx, dy);
  if (d > 6) {
    player.moveX = dx / d;
    player.moveY = dy / d;
    player.moveSpeed = speed;
    player.face = Math.atan2(dy, dx);
  } else {
    player.moveX = 0;
    player.moveY = 0;
    player.moveSpeed = speed;
  }
}
