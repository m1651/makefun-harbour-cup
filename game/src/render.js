// Harbour Cup — every pixel the game draws: striped pitch, goals with nets,
// jumping crowd, numbered kits, a ball that reads at speed, the scoreboard,
// and the title, countdown, goal and full-time screens.

import {
  CANVAS_H, CANVAS_W, GOAL_BOTTOM, GOAL_DEPTH, GOAL_HALF, GOAL_TOP,
  PITCH, PITCH_CX, PITCH_CY, TEAMS, clamp, mulberry32,
} from './config.js';

// Crowd dots are fixed at load: same faces every game, only their jump varies.
function buildCrowd(seed, y0, y1, count) {
  const rng = mulberry32(seed);
  const palette = ['#f472b6', '#facc15', '#60a5fa', '#ffffff', '#fb923c', '#a78bfa', '#34d399'];
  const dots = [];
  for (let i = 0; i < count; i++) {
    dots.push({
      x: 8 + rng() * (CANVAS_W - 16),
      y: y0 + rng() * (y1 - y0),
      r: 3 + rng() * 3.5,
      color: palette[Math.floor(rng() * palette.length)],
      phase: rng() * Math.PI * 2,
    });
  }
  return dots;
}

const CROWD_TOP = buildCrowd(11, 44, 62, 150);
const CROWD_BOTTOM = buildCrowd(29, 578, 598, 150);

function drawCrowdStrip(ctx, dots, excitement, time) {
  for (const d of dots) {
    const jump = excitement > 0.05 ? Math.abs(Math.sin(time * 14 + d.phase)) * 7 * excitement : 0;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.y - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPitch(ctx) {
  const { x0, y0, x1, y1 } = PITCH;
  // Mowing stripes.
  const stripes = 12;
  const sw = (x1 - x0) / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3d9b4f' : '#358a45';
    ctx.fillRect(x0 + i * sw, y0, sw + 1, y1 - y0);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Boundary.
  ctx.strokeRect(x0, y0, x1 - x0, y1 - y0);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH_CX, y0);
  ctx.lineTo(PITCH_CX, y1);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 62, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.beginPath();
  ctx.arc(PITCH_CX, PITCH_CY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x0 : x1;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(gx, gx + dir * 130), PITCH_CY - 130, 130, 260);
    ctx.strokeRect(Math.min(gx, gx + dir * 52), PITCH_CY - 78, 52, 156);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 92, PITCH_CY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(gx + dir * 92, PITCH_CY, 46, side === 0 ? -Math.PI / 3 : Math.PI - Math.PI / 3, side === 0 ? Math.PI / 3 : Math.PI + Math.PI / 3);
    ctx.stroke();
  }
  // Corner arcs: a quarter circle inside the pitch at each corner.
  const corners = [
    { x: x0, y: y0, a0: 0, a1: Math.PI / 2 },
    { x: x1, y: y0, a0: Math.PI / 2, a1: Math.PI },
    { x: x0, y: y1, a0: -Math.PI / 2, a1: 0 },
    { x: x1, y: y1, a0: Math.PI, a1: (Math.PI * 3) / 2 },
  ];
  for (const c of corners) {
    ctx.beginPath();
    ctx.arc(c.x, c.y, 14, c.a0, c.a1);
    ctx.stroke();
  }
}

function drawGoals(ctx) {
  const { x0, y0, x1, y1 } = PITCH;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x0 : x1;
    const dir = side === 0 ? -1 : 1;
    const netX = gx + dir * GOAL_DEPTH;
    // Net box.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, netX), GOAL_TOP, GOAL_DEPTH, GOAL_BOTTOM - GOAL_TOP);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.strokeRect(Math.min(gx, netX), GOAL_TOP, GOAL_DEPTH, GOAL_BOTTOM - GOAL_TOP);
    // Mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 1;
    for (let y = GOAL_TOP + 12; y < GOAL_BOTTOM; y += 12) {
      ctx.beginPath();
      ctx.moveTo(Math.min(gx, netX), y);
      ctx.lineTo(Math.max(gx, netX), y);
      ctx.stroke();
    }
    for (let x = Math.min(gx, netX) + 8; x < Math.max(gx, netX); x += 8) {
      ctx.beginPath();
      ctx.moveTo(x, GOAL_TOP);
      ctx.lineTo(x, GOAL_BOTTOM);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(gx - 3, GOAL_TOP - 3, 6, 8);
    ctx.fillRect(gx - 3, GOAL_BOTTOM - 5, 6, 8);
  }
  void y0;
  void y1;
}

function drawPlayer(ctx, p, match) {
  const team = TEAMS[p.team];
  // Soft shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + 4, 13, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled player gets a bright ring; the carrier gets a thin one.
  if (p.controlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
  } else if (match.ball.carrier === p) {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 17, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Shirt.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2;
  ctx.stroke();
  // Head, offset toward the direction the player faces.
  ctx.fillStyle = p.skin;
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 4, p.y + Math.sin(p.face) * 4 - 2, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Hair cap.
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.face) * 4, p.y + Math.sin(p.face) * 4 - 4, 6.5, Math.PI, Math.PI * 2);
  ctx.fill();
  // Shirt number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.num), p.x, p.y + 7);
  // Stamina bar under the controlled player and the carrier.
  if (p.controlled || match.ball.carrier === p) {
    const w = 30;
    const ratio = clamp(p.stamina / 100, 0, 1);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(p.x - w / 2, p.y + 19, w, 5);
    ctx.fillStyle = ratio > 0.3 ? '#4ade80' : '#f87171';
    ctx.fillRect(p.x - w / 2, p.y + 19, w * ratio, 5);
  }
  // Sprint puff.
  if (p.sprinting) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(p.x - Math.cos(p.face) * 16, p.y - Math.sin(p.face) * 16, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawBall(ctx, ball) {
  const speed = Math.hypot(ball.vx, ball.vy);
  const lift = ball.z;
  const bx = ball.x;
  const by = ball.y - lift * 0.9;
  // Shadow stays on the turf and shrinks as the ball rises.
  const shadowScale = clamp(1 - lift / 160, 0.45, 1);
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x + 2, ball.y + 3, 8 * shadowScale, 4 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Speed streak.
  if (speed > 320) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(bx - (ball.vx / speed) * 22, by - (ball.vy / speed) * 22);
    ctx.lineTo(bx, by);
    ctx.stroke();
  }
  // The ball itself, a touch bigger in the air.
  const r = 7 + lift * 0.02;
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(bx, by, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Pentagon patches so it reads as a football at speed.
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(bx, by, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx - r * 0.55, by - r * 0.4, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(bx + r * 0.55, by + r * 0.35, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawConfetti(ctx, match) {
  for (const c of match.confetti) {
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(c.rot);
    ctx.globalAlpha = clamp(c.life, 0, 1);
    ctx.fillStyle = c.color;
    ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
    ctx.restore();
  }
  ctx.globalAlpha = 1;
}

function clockText(match) {
  const total = Math.max(0, Math.ceil(match.clock));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function drawScoreboard(ctx, match) {
  // Top bar.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, CANVAS_W, 40);
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 40, CANVAS_W, 3);
  ctx.textBaseline = 'middle';
  // Cup name, left.
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOUR CUP', 14, 21);
  // Teams and score, centred.
  ctx.textAlign = 'center';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.home.shirt;
  ctx.fillText('AMBER FOXES', 330, 21);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${match.scores.home} : ${match.scores.away}`, 480, 21);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS.away.shirt;
  ctx.fillText('TEAL SHARKS', 630, 21);
  // Clock, right.
  ctx.fillStyle = match.goldenGoal ? '#f87171' : '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(match.goldenGoal ? 'GOLDEN GOAL' : clockText(match), 946, 21);
  // Golden-goal clock stays at 0:00: show it small under the badge.
  if (match.goldenGoal) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText('0:00 — next goal wins', 946, 36);
  }
}

function drawHintBar(ctx) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 602, CANVAS_W, 38);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(
    'WASD / arrows move   •   Space shoot (mouse aims)   •   X pass   •   Click pitch to pass there   •   Shift sprint   •   Q switch   •   P pause   •   M mute   •   R restart',
    CANVAS_W / 2,
    621,
  );
}

function banner(ctx, big, small, color) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  const w = 560;
  ctx.fillRect(PITCH_CX - w / 2, 218, w, small ? 132 : 96);
  ctx.strokeStyle = color || '#fbbf24';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH_CX - w / 2, 218, w, small ? 132 : 96);
  ctx.fillStyle = color || '#fbbf24';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(big, PITCH_CX, small ? 268 : 266);
  if (small) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(small, PITCH_CX, 318);
  }
  ctx.restore();
}

function drawTitle(ctx, match, time) {
  // Dim the attract-mode game behind the overlay.
  ctx.fillStyle = 'rgba(2,6,23,0.62)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const bob = Math.sin(time * 2) * 4;
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('HARBOUR CUP', CANVAS_W / 2, 190 + bob);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('Amber Foxes  vs  Teal Sharks', CANVAS_W / 2, 248);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('5-a-side  •  3:00 a match  •  level at full time means golden goal', CANVAS_W / 2, 288);
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('Press ENTER to kick off', CANVAS_W / 2, 348);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD move  •  Space shoot  •  X pass  •  Click to pass  •  Shift sprint  •  Q switch player', CANVAS_W / 2, 398);
  ctx.fillText('Watch the two sides play behind this screen — then take the Foxes yourself.', CANVAS_W / 2, 428);
}

function drawFullTime(ctx, match) {
  ctx.fillStyle = 'rgba(2,6,23,0.66)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  const winner = TEAMS[match.winner];
  const loser = TEAMS[match.winner === 'home' ? 'away' : 'home'];
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 56px system-ui, sans-serif';
  ctx.fillText('FULL TIME', CANVAS_W / 2, 210);
  ctx.fillStyle = winner.shirt;
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(
    `${winner.name} win ${match.scores.home} – ${match.scores.away}`,
    CANVAS_W / 2,
    278,
  );
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText(
    match.goldenGoal
      ? `Golden goal settles it — ${loser.name} fall at the last.`
      : `${loser.name} gave everything, but the Cup goes to the ${winner.short === 'FOX' ? 'Foxes' : 'Sharks'}.`,
    CANVAS_W / 2,
    322,
  );
  ctx.fillStyle = '#4ade80';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Press R to play again', CANVAS_W / 2, 378);
}

// The whole frame: pitch, crowd, players, ball, overlays, in that order.
export function drawScene(ctx, match, input, time) {
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  // Stands behind everything.
  ctx.fillStyle = '#1c2b1f';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  drawCrowdStrip(ctx, CROWD_TOP, match.crowd, time);
  drawCrowdStrip(ctx, CROWD_BOTTOM, match.crowd, time);
  drawPitch(ctx);
  drawGoals(ctx);
  for (const p of match.players) drawPlayer(ctx, p, match);
  drawBall(ctx, match.ball);
  drawConfetti(ctx, match);
  drawScoreboard(ctx, match);
  drawHintBar(ctx);

  if (match.phase === 'title') {
    drawTitle(ctx, match, time);
  } else if (match.phase === 'countdown') {
    const n = Math.ceil(match.phaseT);
    banner(ctx, n > 0 ? String(n) : 'KICK OFF!', match.phaseT > 1 ? 'Get ready' : null, '#ffffff');
  } else if (match.phase === 'goal') {
    const scorer = TEAMS[match.lastScorer];
    banner(ctx, 'GOAL!', `${scorer.name} — ${match.scores.home} : ${match.scores.away}`, scorer.shirt);
  } else if (match.phase === 'fulltime') {
    drawFullTime(ctx, match);
  } else if (match.goldenGoal && match.phase === 'play') {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#f87171';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText('GOLDEN GOAL — next goal wins', PITCH_CX, 92);
  }
  if (match.paused) {
    banner(ctx, 'PAUSED', 'Press P to resume', '#ffffff');
  }
  if (match.sound.muted) {
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('MUTED (M)', CANVAS_W - 12, 56);
  }
  void input;
}
