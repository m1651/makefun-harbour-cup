// Harbour Cup — the match: state machine, kickoffs, goals, golden goal, the
// human-controlled player, stamina, and the shared world step the title
// attract mode and real play both run through.

import {
  BALL, COUNTDOWN_SECONDS, FORMATIONS, GOAL_CELEBRATION_SECONDS,
  KICKOFF_SPOTS, MATCH_SECONDS, PASS, PITCH, PITCH_CX, PITCH_CY,
  SHOOT, SPEEDS, STAMINA, TEAMS, clamp, dist,
} from './config.js';
import { carryBall, kickBall, separatePlayers, clampToPitch, stepBall, tryParry, tryTrap, tryTackle } from './physics.js';
import { pickPassTarget, updatePlayerAI } from './ai.js';

const SKINS = ['#f2c89b', '#e8b07d', '#c98d5f', '#8d5a3b', '#f7d7a8'];
const HAIR = ['#2b2118', '#4a2f16', '#111111', '#6b4423', '#7a5c2e'];

export function makePlayer(teamKey, role, index, spot) {
  const team = TEAMS[teamKey];
  return {
    team: teamKey,
    role,
    num: index === 0 ? 1 : index + 1,
    x: spot.x,
    y: spot.y,
    homeX: spot.x,
    homeY: spot.y,
    vx: 0,
    vy: 0,
    face: teamKey === 'home' ? 0 : Math.PI,
    moveX: 0,
    moveY: 0,
    moveSpeed: SPEEDS.ai,
    wantSprint: false,
    sprinting: false,
    stamina: STAMINA.max,
    canSprint: true,
    tackleCd: 0,
    shootCd: 0,
    passCd: 0,
    controlled: false,
    skin: SKINS[(index + (teamKey === 'away' ? 2 : 0)) % SKINS.length],
    hair: HAIR[(index * 2 + (teamKey === 'away' ? 1 : 0)) % HAIR.length],
  };
}

function makeBall() {
  return { x: PITCH_CX, y: PITCH_CY, z: 0, vx: 0, vy: 0, vz: 0, carrier: null, lastTouch: null };
}

export class Match {
  constructor(sound) {
    this.sound = sound;
    this.phase = 'title'; // title | countdown | play | goal | fulltime
    this.phaseT = 0;
    this.paused = false;
    this.clock = MATCH_SECONDS;
    this.scores = { home: 0, away: 0 };
    this.goldenGoal = false;
    this.winner = null;
    this.lastScorer = null;
    this.kickoffTeam = 'home';
    this.controlled = null;
    this.controlLock = 0; // after Q, the player's choice sticks for a while
    this.players = [];
    this.ball = makeBall();
    this.confetti = [];
    this.crowd = 0; // crowd excitement 0..1
    this.looseFor = 0;
    this.carrierT = 0; // grace after a trap or steal: no instant re-tackle
    // Headless-test counters: how the match actually flows (shots, parries, ...).
    this.stats = { shots: 0, passes: 0, parries: 0, tackles: 0, steals: 0, traps: 0, attractGoals: 0 };
    this.attractRng = Math.random;
    this.resetPositions('home');
  }

  resetPositions(kickoffTeam) {
    this.players = [];
    for (const key of ['home', 'away']) {
      FORMATIONS[key].forEach((spot, i) => {
        this.players.push(makePlayer(key, spot.role, i, spot));
      });
    }
    const spot = KICKOFF_SPOTS[kickoffTeam];
    const fw = this.players.find((p) => p.team === kickoffTeam && p.role === 'FW');
    fw.x = spot.x;
    fw.y = spot.y;
    fw.homeX = spot.x;
    fw.homeY = spot.y;
    this.ball = makeBall();
    this.ball.carrier = fw;
    this.ball.lastTouch = fw;
    carryBall(this.ball, fw);
    this.controlled = this.players.find((p) => p.team === 'home' && p.role === 'FW');
    this.controlled.controlled = true;
  }

  startMatch() {
    this.scores = { home: 0, away: 0 };
    this.clock = MATCH_SECONDS;
    this.goldenGoal = false;
    this.winner = null;
    this.lastScorer = null;
    this.confetti = [];
    this.crowd = 0;
    this.kickoffTeam = 'home';
    this.resetPositions('home');
    this.phase = 'countdown';
    this.phaseT = COUNTDOWN_SECONDS;
    this.paused = false;
    this.sound.ensure();
    this.sound.click();
  }

  kickoff(team) {
    this.kickoffTeam = team;
    this.resetPositions(team);
    this.phase = 'countdown';
    this.phaseT = 1.2;
  }

  scoreGoal(teamKey) {
    this.scores[teamKey]++;
    this.lastScorer = teamKey;
    this.crowd = 1;
    this.spawnConfetti(teamKey);
    this.sound.cheer();
    this.sound.goalHorn();
    this.sound.whistle(1);
    // Park the ball in the net for the celebration: it must not keep
    // sliding past the line while the banner is up.
    this.ball.carrier = null;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.x = teamKey === 'home' ? PITCH.x1 - 6 : PITCH.x0 + 6;
    this.ball.y = PITCH_CY;
    if (this.goldenGoal) {
      this.winner = teamKey;
      this.phase = 'fulltime';
      this.phaseT = 0;
      this.sound.whistle(2);
      return;
    }
    this.phase = 'goal';
    this.phaseT = GOAL_CELEBRATION_SECONDS;
  }

  spawnConfetti(teamKey) {
    const colors = teamKey === 'home'
      ? ['#f59e0b', '#fbbf24', '#ffffff', '#92400e']
      : ['#14b8a6', '#5eead4', '#ffffff', '#0f766e'];
    const gx = teamKey === 'home' ? PITCH.x1 : PITCH.x0;
    for (let i = 0; i < 110; i++) {
      this.confetti.push({
        x: gx + (Math.random() - 0.5) * 130,
        y: PITCH_CY + (Math.random() - 0.5) * 170,
        vx: (Math.random() - 0.5) * 260,
        vy: -60 - Math.random() * 260,
        color: colors[i % colors.length],
        size: 4 + Math.random() * 5,
        life: 1.6 + Math.random() * 1.2,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 9,
      });
    }
  }

  endMatch() {
    this.winner = this.scores.home > this.scores.away ? 'home' : 'away';
    this.phase = 'fulltime';
    this.phaseT = 0;
    this.sound.whistle(2);
  }

  switchPlayer() {
    const home = this.players.filter((p) => p.team === 'home');
    const sorted = [...home].sort(
      (a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y),
    );
    const current = sorted.indexOf(this.controlled);
    const next = sorted[(current + 1) % sorted.length];
    this.setControlled(next);
    this.controlLock = 1.5; // the player's pick sticks; no instant snap-back
    this.sound.click();
  }

  setControlled(player) {
    if (this.controlled) this.controlled.controlled = false;
    this.controlled = player;
    player.controlled = true;
  }

  // --- human actions -------------------------------------------------------

  humanShoot(input) {
    const p = this.controlled;
    if (!p || this.ball.carrier !== p || p.shootCd > 0) return;
    const goalX = PITCH.x1;
    let tx = input.mouseX;
    let ty = input.mouseY;
    if (!input.mouseSeen || tx < PITCH.x0 || tx > PITCH.x1 || ty < PITCH.y0 || ty > PITCH.y1) {
      tx = goalX;
      ty = PITCH_CY + (p.y < PITCH_CY ? 52 : -52);
    }
    const d = dist(p.x, p.y, tx, ty);
    const lift = clamp(d * 0.28, 70, 230);
    kickBall(this.ball, p.x, p.y, tx, ty, SHOOT.humanPower, lift);
    this.ball.lastTouch = p;
    p.shootCd = 0.6;
    this.sound.thump(SHOOT.humanPower);
  }

  humanPass(input) {
    const p = this.controlled;
    if (!p || this.ball.carrier !== p || p.passCd > 0) return;
    const mates = this.players.filter((q) => q.team === 'home' && q !== p);
    const foes = this.players.filter((q) => q.team === 'away');
    const mate = pickPassTarget(p, mates, foes);
    if (!mate) return;
    const lead = { x: mate.x + mate.vx * 0.35, y: mate.y + mate.vy * 0.35 };
    kickBall(this.ball, p.x, p.y, lead.x, lead.y, PASS.speed, 40);
    this.ball.lastTouch = p;
    p.passCd = 0.5;
    this.sound.thump(PASS.speed);
  }

  humanClickPass(spot) {
    const p = this.controlled;
    if (!p || this.ball.carrier !== p || p.passCd > 0) return;
    const mates = this.players.filter((q) => q.team === 'home' && q !== p);
    let nearest = null;
    let nearestD = Infinity;
    for (const m of mates) {
      const d = dist(m.x, m.y, spot.x, spot.y);
      if (d < nearestD) {
        nearestD = d;
        nearest = m;
      }
    }
    if (nearest && nearestD < 220) {
      const lead = { x: nearest.x + nearest.vx * 0.35, y: nearest.y + nearest.vy * 0.35 };
      kickBall(this.ball, p.x, p.y, lead.x, lead.y, PASS.speed, 40);
    } else {
      // No teammate near the click: a driven ball into the space.
      kickBall(this.ball, p.x, p.y, spot.x, spot.y, PASS.throughSpeed, 50);
    }
    this.ball.lastTouch = p;
    p.passCd = 0.5;
    this.sound.thump(PASS.speed);
  }

  // --- the shared world step ----------------------------------------------

  stepWorld(dt, attract) {
    const ball = this.ball;
    const rng = attract ? this.attractRng : Math.random;
    this.carrierT = Math.max(0, this.carrierT - dt);
    const world = {
      players: this.players,
      ball,
      rng,
      looseFor: this.looseFor,
      onShoot: (player, tx, ty, power) => {
        this.stats.shots++;
        const d = dist(player.x, player.y, tx, ty);
        kickBall(ball, player.x, player.y, tx, ty, power, clamp(d * 0.3, 80, 220));
        ball.lastTouch = player;
        this.sound.thump(power);
      },
      onPass: (player, mate, tx, ty) => {
        this.stats.passes++;
        kickBall(ball, player.x, player.y, tx, ty, PASS.speed, 40);
        ball.lastTouch = player;
        this.sound.thump(PASS.speed);
      },
    };

    // Decide movement for every player.
    for (const p of this.players) {
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.shootCd = Math.max(0, p.shootCd - dt);
      p.passCd = Math.max(0, p.passCd - dt);
      if (!attract && p === this.controlled && this.phase === 'play') {
        // Human player: movement comes from the input, applied in update().
        continue;
      }
      updatePlayerAI(p, world, dt);
    }

    // Move every player, applying stamina to sprinters.
    for (const p of this.players) {
      const isCarrier = ball.carrier === p;
      let speed = p.moveSpeed;
      if (p.wantSprint && p.canSprint && (p.moveX !== 0 || p.moveY !== 0)) {
        p.sprinting = true;
        speed = SPEEDS.sprint;
        p.stamina -= STAMINA.drainPerSecond * dt;
        if (p.stamina <= STAMINA.sprintFloor) {
          p.canSprint = false;
          p.stamina = STAMINA.sprintFloor;
        }
      } else {
        p.sprinting = false;
        p.stamina = Math.min(STAMINA.max, p.stamina + STAMINA.regenPerSecond * dt);
        if (!p.canSprint && p.stamina >= STAMINA.sprintRestore) p.canSprint = true;
      }
      if (isCarrier) speed *= SPEEDS.dribble;
      p.vx = p.moveX * speed;
      p.vy = p.moveY * speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      clampToPitch(p, 0);
    }
    separatePlayers(this.players);
    // Separation can shove a player out of bounds: clamp again after it.
    for (const p of this.players) clampToPitch(p, 0);

    // The ball follows its carrier, or flies free.
    if (ball.carrier) {
      carryBall(ball, ball.carrier);
      this.looseFor = 0;
    } else {
      this.looseFor += dt;
      const goal = stepBall(ball, dt, () => this.sound.bounce());
      if (goal) return goal;
      // Traps, parries and tackles, keepers first for the parry.
      const ordered = [...this.players].sort((a, b) =>
        (a.role === 'GK' ? 0 : 1) - (b.role === 'GK' ? 0 : 1));
      for (const p of ordered) {
        const radius = p.role === 'GK' ? BALL.keeperParryRadius : BALL.parryRadius;
        if (tryParry(ball, p, radius)) {
          this.stats.parries++;
          this.sound.thump(420);
          break;
        }
      }
      if (!ball.carrier) {
        for (const p of this.players) {
          if (tryTrap(ball, p)) {
            this.stats.traps++;
            this.carrierT = 0.5;
            break;
          }
        }
      }
    }

    // A defender standing on the carrier can win the ball.
    if (ball.carrier && this.carrierT <= 0) {
      for (const p of this.players) {
        if (p === ball.carrier || p.team === ball.carrier.team) continue;
        const result = tryTackle(ball, ball.carrier, p, rng);
        if (result === 'steal') {
          this.stats.tackles++;
          this.stats.steals++;
          this.carrierT = 0.5;
          this.sound.thump(260);
          break;
        }
        if (result === 'loose') {
          this.stats.tackles++;
          break;
        }
      }
    }
    return null;
  }

  // --- frame update --------------------------------------------------------

  update(dt, input) {
    // Global keys work in every phase.
    if (input.wasPressed('KeyM')) {
      const muted = this.sound.toggleMute();
      void muted;
    }
    if (input.wasPressed('KeyP') && (this.phase === 'play' || this.phase === 'countdown')) {
      this.paused = !this.paused;
      this.sound.click();
    }
    if (this.paused) return;

    this.crowd = Math.max(0, this.crowd - dt * 0.22);
    for (const c of this.confetti) {
      c.life -= dt;
      c.vy += 320 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.vr * dt;
    }
    this.confetti = this.confetti.filter((c) => c.life > 0 && c.y < 660);

    if (this.phase === 'title') {
      if (input.wasPressed('Enter')) {
        this.startMatch();
        return;
      }
      // Attract mode: both sides play themselves behind the overlay.
      const goal = this.stepWorld(dt, true);
      if (goal) {
        // A goal in attract mode just restarts the kickoff, no score, no fuss.
        this.stats.attractGoals++;
        this.kickoffTeam = goal === 'goal-home' ? 'away' : 'home';
        this.resetPositions(this.kickoffTeam);
      }
      return;
    }

    if (this.phase === 'countdown') {
      this.phaseT -= dt;
      // Players hold their kickoff shape while the count runs; the ball stays
      // glued to the kickoff forward, so nothing can score before play starts.
      if (this.phaseT <= 0) {
        this.phase = 'play';
        this.sound.whistle(1);
      }
      return;
    }

    if (this.phase === 'goal') {
      this.phaseT -= dt;
      this.stepWorld(dt, true);
      if (this.phaseT <= 0) {
        this.kickoff(this.lastScorer === 'home' ? 'away' : 'home');
      }
      return;
    }

    if (this.phase === 'fulltime') {
      if (input.wasPressed('KeyR')) this.startMatch();
      return;
    }

    // Phase 'play'.
    if (input.wasPressed('Enter')) {
      // Enter during play does nothing; kickoff happens on its own.
    }
    if (input.wasPressed('KeyQ')) this.switchPlayer();
    if (input.wasPressed('Space')) this.humanShoot(input);
    if (input.wasPressed('KeyX')) this.humanPass(input);
    const click = input.takeClick();
    if (click) this.humanClickPass(click);

    // Human movement, with sprint and stamina.
    const p = this.controlled;
    if (p) {
      const mv = input.moveVector();
      p.moveX = mv.x;
      p.moveY = mv.y;
      p.moveSpeed = SPEEDS.run;
      p.wantSprint = input.sprinting();
      if (mv.x !== 0 || mv.y !== 0) p.face = Math.atan2(mv.y, mv.x);
    }

    // The clock only runs in normal play. In golden goal it stays at 0:00 and
    // only a goal may end the match — the clock logic stops entirely.
    if (!this.goldenGoal) {
      this.clock -= dt;
      if (this.clock <= 0) {
        this.clock = 0;
        if (this.scores.home !== this.scores.away) {
          this.endMatch();
          return;
        }
        this.goldenGoal = true;
      }
    }

    const goal = this.stepWorld(dt, false);
    if (goal) {
      this.scoreGoal(goal === 'goal-home' ? 'home' : 'away');
      // If the human's team just conceded, hand control to the nearest player.
      if (this.phase === 'countdown' || this.phase === 'goal') {
        const nearest = this.players
          .filter((q) => q.team === 'home')
          .sort((a, b) => dist(a.x, a.y, this.ball.x, this.ball.y) - dist(b.x, b.y, this.ball.x, this.ball.y))[0];
        if (nearest) this.setControlled(nearest);
      }
      return;
    }

    // Keep control on the action: when our team wins the ball, drive the
    // carrier — unless the player just picked someone else with Q.
    this.controlLock = Math.max(0, this.controlLock - dt);
    if (this.controlLock <= 0 && this.ball.carrier && this.ball.carrier.team === 'home' && this.controlled !== this.ball.carrier) {
      this.setControlled(this.ball.carrier);
    }
  }
}
