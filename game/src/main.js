// Harbour Cup — entry point: boot the canvas, run the fixed-step loop, build
// the deterministic ?shot= scenes for screenshots, and expose a small debug
// hook (window.__harbour) the headless tests drive the game through.

import { CANVAS_H, CANVAS_W, mulberry32 } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { Match } from './match.js';
import { drawScene } from './render.js';

const canvas = document.getElementById('game');
canvas.width = CANVAS_W;
canvas.height = CANVAS_H;

const sound = new SoundBank();
const input = new Input(canvas, () => sound.ensure());
const match = new Match(sound);

// A stub input for scripted steps: no keys, no clicks, mouse never seen.
const stubInput = {
  wasPressed: () => false,
  takeClick: () => null,
  moveVector: () => ({ x: 0, y: 0 }),
  sprinting: () => false,
  mouseSeen: false,
  mouseX: 480,
  mouseY: 320,
  endFrame: () => {},
};

// Deterministic scenes for the screenshots. Each one builds a fixed moment,
// renders a single frame, and never starts the live loop.
function setupShot(scene) {
  const rng = mulberry32(20261207);
  const keepRandom = Math.random;
  Math.random = mulberry32(4242);
  match.attractRng = mulberry32(99);
  try {
    if (scene === 'start') {
      // Title screen over a live attract-mode game, 4 seconds in.
      match.phase = 'title';
      for (let i = 0; i < 240; i++) match.update(1 / 60, stubInput);
      drawScene(canvas.getContext('2d'), match, input, 1.7);
    } else if (scene === 'play') {
      // Mid-match: Foxes lead 1-0, 1:47 left, the midfielder carrying the ball
      // up the right side with a Shark pressing and the forward calling for it.
      match.startMatch();
      match.scores = { home: 1, away: 0 };
      match.clock = 107;
      match.phase = 'play';
      const mf = match.players.find((p) => p.team === 'home' && p.role === 'MF');
      mf.x = 590;
      mf.y = 300;
      const fw = match.players.find((p) => p.team === 'home' && p.role === 'FW');
      fw.x = 740;
      fw.y = 240;
      const presser = match.players.find((p) => p.team === 'away' && p.role === 'DF' && p.y < 320);
      presser.x = 640;
      presser.y = 330;
      match.ball.carrier = mf;
      match.setControlled(mf);
      for (const p of match.players) {
        if (p.role === 'GK') continue;
        p.x += (rng() - 0.5) * 24;
        p.y += (rng() - 0.5) * 24;
      }
      for (let i = 0; i < 24; i++) match.update(1 / 60, stubInput);
      drawScene(canvas.getContext('2d'), match, input, 2.3);
    } else if (scene === 'goal') {
      // The moment after the Foxes score: GOAL banner, confetti, jumping crowd.
      match.startMatch();
      match.scores = { home: 1, away: 0 };
      match.clock = 96;
      match.phase = 'play';
      match.scoreGoal('home');
      match.phaseT = 1.4;
      drawScene(canvas.getContext('2d'), match, input, 0.6);
    } else if (scene === 'end') {
      // Full time: the Foxes win 2-1 on a golden goal.
      match.startMatch();
      match.scores = { home: 2, away: 1 };
      match.clock = 0;
      match.goldenGoal = true;
      match.winner = 'home';
      match.crowd = 0.8;
      match.phase = 'fulltime';
      drawScene(canvas.getContext('2d'), match, input, 3.1);
    }
  } finally {
    Math.random = keepRandom;
  }
  document.title = `Harbour Cup — shot ${scene} ready`;
}

// Debug hook for headless tests: state, scripted steps and key presses.
window.__harbour = {
  match,
  input,
  version: 'harbour-cup-1',
  state() {
    return {
      phase: match.phase,
      paused: match.paused,
      clock: Math.round(match.clock * 10) / 10,
      scores: { ...match.scores },
      goldenGoal: match.goldenGoal,
      winner: match.winner,
      ball: {
        x: Math.round(match.ball.x),
        y: Math.round(match.ball.y),
        z: Math.round(match.ball.z),
        carrier: match.ball.carrier ? `${match.ball.carrier.team}-${match.ball.carrier.role}` : null,
      },
      controlled: match.controlled ? `${match.controlled.team}-${match.controlled.role}` : null,
    };
  },
  start() {
    match.startMatch();
  },
  hold(code) {
    input.keys.add(code);
  },
  release(code) {
    input.keys.delete(code);
  },
  press(code) {
    input.pressed.add(code);
  },
  step(n) {
    for (let i = 0; i < n; i++) {
      match.update(1 / 60, input);
      input.endFrame();
    }
  },
};

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) {
  setupShot(shot);
} else {
  // The live game: fixed 60 Hz steps, rendering every animation frame.
  let last = performance.now();
  let acc = 0;
  let time = 0;
  const ctx = canvas.getContext('2d');
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    acc += dt;
    while (acc >= 1 / 60) {
      match.update(1 / 60, input);
      input.endFrame();
      acc -= 1 / 60;
      time += 1 / 60;
    }
    drawScene(ctx, match, input, time);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
