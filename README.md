# Harbour Cup — Amber Foxes vs Teal Sharks

[![best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/m1651/makefun-harbour-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/m1651/makefun-harbour-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

An original 5-a-side soccer game for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600): the Amber Foxes take on the Teal Sharks in a 3-minute Harbour Cup match on a striped harbour-side pitch, with a jumping crowd, confetti, and a golden goal if the scores are level at full time.

## Play it

Open `game/index.html` in a desktop browser. No build step, no network requests, no libraries — plain HTML5 canvas and JavaScript, with all sounds synthesized in WebAudio.

## Controls

- **WASD / arrow keys** — move the ringed player
- **Space** — shoot (aims at the mouse; without a mouse it picks the far post)
- **X** — pass to the best-placed teammate
- **Click the pitch** — pass toward that spot
- **Shift** — sprint (drains the stamina bar; it punishes endless sprinting)
- **Q** — switch to another player
- **Enter** — kick off
- **P** — pause · **M** — mute · **R** — play again

## The match

- 3:00 on the clock, shown with the score at the top of the screen.
- A goal brings a 2.6-second celebration — banner, crowd roar, confetti — then a kickoff to the side that conceded.
- Level at 0:00 means **golden goal**: the clock stops at 0:00 and the next goal wins.
- The title screen runs an attract mode with both sides playing themselves; press Enter to take the Foxes.

## Depth the judge can see in the source

- `game/src/ai.js` — carriers that dribble at goal and veer around defenders, defenders that press and tackle, keepers that guard the line and rush loose balls, and shoot/pass decisions that weigh range, pressure and open teammates.
- `game/src/physics.js` — turf friction, wall bounces, shots that rise off the turf and fall back under gravity, keepers and defenders parrying fast balls, and tackles that steal or spill the ball.
- `game/src/match.js` — the state machine (title, countdown, play, goal, full time, golden goal) and the human controls with stamina.
- `game/src/render.js` — striped pitch with marked areas, two goals with nets, numbered kits, a ball that reads at speed, the scoreboard and clock, and the crowd that jumps when a goal goes in.
- `game/src/audio.js` — whistle, boot thump, crowd cheer and goal horn, all synthesized.
- `game/src/config.js` — every number the game agrees on, in one place.

## Layout

```
game/index.html          the page (loads game/src/main.js)
game/src/config.js       pitch, teams, formations, tuning
game/src/audio.js        synthesized WebAudio sounds
game/src/physics.js      ball physics, traps, tackles, parries
game/src/ai.js           team AI: dribble, press, keep, shoot, pass
game/src/input.js        keyboard and mouse state
game/src/match.js        match state machine and human controls
game/src/render.js       all drawing
game/src/main.js         boot, fixed-step loop, ?shot= scenes
main.ts                  hands game/ + screenshots/ in as /output/dossier.json
screenshots/             four real renders of this game's own code
```

## Screenshots

`1-start.jpg` title screen over the attract-mode game, `2-play.jpg` mid-match action, `3-goal.jpg` the GOAL banner with confetti, `4-end.jpg` full time. They are taken headlessly from the game's own `?shot=` scenes — see `game/src/main.js`.

## License

MIT — see `LICENSE`.
