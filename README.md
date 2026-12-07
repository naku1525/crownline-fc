# crownline-fc

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/naku1525/crownline-fc/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/naku1525/crownline-fc/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Crownline FC** is an original, offline-first 7v7 tactical broadcast soccer game built with pure HTML5 Canvas and zero external dependencies for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## Highlights
- **2.5D Broadcast Stadium (`Solaris Bowl`)**: Twilight sky, four volumetric floodlight banks, double-tier grandstands with 360+ animated scarf-waving spectators, camera flashes, dynamic LED perimeter ad-boards that flash on goals, mowed 2.5D perspective grass stripes, crisp white pitch markings, fluttering corner flags, and 3D goal cages with physics-deforming diamond-mesh nets.
- **Tactical 7v7 Depth**: 6 original clubs with custom heraldic crests and distinct kit patterns (`Valdoria Crest`, `Cinderbay Athletic`, `Solaris United`, `Verdanto Rovers`, `Ironmoor FC`, `Kestrelia City`), 3 formations (`2-3-1 Diamond`, `3-2-1 Fortress`, `2-2-2 Twin Press`), live tactical mentality (`Defend` / `Balanced` / `Attack`), passing-triangle momentum, through-balls, second-man pressing, stamina management, and full-stretch diving goalkeepers.
- **3D Ball Physics & Instant Replay**: True `(x, y, z)` elevation, Magnus curve rising shots, post/crossbar collisions, aerodynamic trails, circular-buffered slow-motion `0.5x` instant goal replays with trajectory arcs, throw-ins, corners, goal kicks, half-time, and Quick Match + 3-Round Crown Cup (with Golden Goal extra time).
- **Procedural WebAudio Soundscape**: Synthesized kicks, passes, woodwork clangs, net swishes, dual-oscillator referee pea-whistle, and reactive stadium crowd ambience that roars on goals.

## Controls
- `WASD` / `Arrow Keys`: Move player
- `Shift`: Sprint (uses stamina)
- `Mouse Aim` + `Left Click` (hold & release) or `Space`: Charged rising curved shot (tackle when off-ball)
- `Right Click` or `E`: Smart ground pass (switch player when off-ball)
- `Q`: Lofted through-ball
- `F`: Slide tackle / hold for second-man press
- `Tab` or `C`: Switch active defender
- `1` / `2` / `3`: Switch tactical mentality (Defend / Balanced / Attack)
- `P` / `Esc`: Pause · `M`: Mute/Unmute audio · `R`: Restart match

## Run it

```sh
node serve.ts
# Open http://127.0.0.1:8080 in a desktop browser
# Build the make.fun dossier locally:
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=22j6erhn&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
