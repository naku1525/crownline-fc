# crownline-fc

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/naku1525/crownline-fc/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/naku1525/crownline-fc/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Crownline FC v2** is an original, offline-first 7v7 tactical broadcast soccer game built with pure HTML5 Canvas and zero external dependencies for the [make.fun "Make the best soccer game" bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

## Highlights (v2)
- **2.5D Broadcast Stadium (`Solaris Bowl`)**: Textured mowed grass stripes, illuminated VIP skybox gallery, four volumetric floodlight banks, double-tier grandstands with 420+ animated scarf-waving spectators, camera flashes, dynamic LED perimeter ad-boards that flash on goals, fluttering corner flags, and 3D goal cages with physics-deforming diamond-mesh nets.
- **Dynamic Weather (`weather.js`)**: Selectable **Clear Dusk**, **Floodlight Rain** (diagonal rain streaks, wet turf sheen, splash rings, faster slick ball roll), and **Golden Sunset** atmospheres.
- **3 Complete Modes + Interactive Penalty Shootout (`penalties.js`)**: **Quick Match**, **Crown Cup (3-Round Knockout)** with trophy celebration & penalty tiebreakers, and standalone **5-Kick + Sudden-Death Penalty Shootout** with mouse-aim target reticle & keeper dive controls.
- **Tactical 7v7 Depth**: 6 original clubs with custom heraldic crests and distinct kit patterns (`Valdoria Crest`, `Cinderbay Athletic`, `Solaris United`, `Verdanto Rovers`, `Ironmoor FC`, `Kestrelia City`), 3 formations (`2-3-1 Diamond`, `3-2-1 Fortress`, `2-2-2 Twin Press`), live tactical mentality (`Defend` / `Balanced` / `Attack`), directional passing triangles, through-balls, second-man pressing, stamina management, and full-stretch diving goalkeepers.
- **3D Ball Physics & Zoomed `0.5x` Instant Replay**: True `(x, y, z)` elevation, Magnus curve rising shots, woodwork collisions, aerodynamic trails, circular-buffered zoomed-in `0.5x` slow-motion goal replays with dotted shot arcs, throw-ins, corners, goal kicks, half-time, and procedural WebAudio stadium soundscape.

## Controls
- `WASD` / `Arrow Keys`: Move player (or dive Left/Right in Penalty Shootout)
- `Shift`: Sprint (uses stamina)
- `Mouse Aim` + `Left Click` (hold & release) or `Space`: Charged rising curved shot (tackle when off-ball)
- `Right Click` or `E`: Smart ground pass (switch player when off-ball)
- `Q`: Lofted through-ball
- `F`: Slide tackle / hold for second-man press
- `Tab` or `C`: Switch active defender · `1` / `2` / `3`: Tactical mentality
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
