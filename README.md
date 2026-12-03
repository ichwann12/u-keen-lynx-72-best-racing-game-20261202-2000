# Sunset Coast Grand Prix

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/ichwann12/u-keen-lynx-72-best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/ichwann12/u-keen-lynx-72-best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete top-down arcade racer for the [best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000): 3 laps of a coastal circuit against five AI rivals, with a car picker, countdown lights, drift smoke, skid marks, a live minimap, lap times and a results table. Everything is drawn in vector on canvas — no image or audio assets, no network requests; the engine hum and skid hiss are synthesised live with WebAudio.

## Play

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

Or open `game/index.html` from any static server.

**Controls:** `W`/`↑` throttle, `S`/`↓` brake/reverse, `A`/`D` or `←`/`→` steer, `1`/`2`/`3` pick a car on the menu, `Enter` start, `R` restart, `M` mute.

## The game

- **The Coast Loop** — one memorable circuit: a long beach straight past the sea, a hairpin at the east end, S-curves up the coast, a sweeping top loop and a tight chicane back down the west side.
- **Three cars that play differently** — Comet GT (balanced coupe), Dart F1 (fastest top speed, twitchiest grip) and Dune Buggy (grippy, slow on the straight).
- **A field that stays close** — five rivals with their own pace and a gentle rubber band, so the fight runs the whole race.
- **Corners that reward braking early** — grip fades with speed, hard steering at speed starts a drift (smoke, skid marks, a little speed scrubbed off), and grass costs you time.
- **Feel** — countdown lights, a camera that pulls back with speed, speed streaks at full throttle, and a checkered line that starts lap 1, counts laps 2 and 3, and ends the race.

## Layout

```
main.ts            entry program: copies game/ + screenshots/ to /output, writes dossier.json
serve.ts           local static server for play-testing
vendor/            makefun-game.ts, the kit's dossier library, unchanged
game/
  index.html       the page: one canvas
  src/
    config.js      track shape, cars, physics tuning
    track.js       the circuit spline, where cars are on it, how sharp the road ahead is
    cars.js        arcade physics, drift, the AI drivers
    race.js        screens, countdown, laps, positions, times
    input.js       keyboard driving and menu clicks
    audio.js       synthesised engine, skid, beeps, fanfare (WebAudio, no files)
    render.js      everything drawn: ground, track, cars, particles, HUD, menu, results
    shots.js       deterministic staged scenes behind ?shot=menu|start|race|race2|finish
    random.js      seeded RNG, so a staged screenshot always looks the same
    main.js        bootstrap and frame loop
screenshots/      real renders of the game's own code (see shots.js)
```

## Screenshots

Taken headless from the game's own `?shot=` scenes: the beach straight at 186 km/h, the grid under the lights, the S-curves mid-race, and the finish table.

## License

MIT — see [LICENSE](LICENSE).
