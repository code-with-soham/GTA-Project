# Project Vice
An original third-person, single-player free-roam sandbox for desktop Chrome.

## Run locally
Use Node.js 22.12 or newer. Install with `npm ci`, run `npm run dev`, then open the address printed by Vite. Use `npm run build` for the static production bundle and `npm run preview` to play that bundle. Saves are local to the browser profile and site origin.

See [development status](docs/STATUS.md), [architecture](docs/ARCHITECTURE.md), [controls and design](docs/GAME_DESIGN.md) and [verification](docs/TESTING.md).

## Playing free roam

Choose **Play Free Roam** to enter Ocean Drive. Explore on foot, drive a vehicle or open the city map. Choose **New Game** for a fresh slot. The default rendering API is WebGL 2.

| Control | Action |
| --- | --- |
| W / A / S / D | Move or steer. S brakes and reverses in the car. |
| Click and move mouse | Look around |
| Shift / Ctrl / Space | Sprint / crouch / jump. Space operates the handbrake while driving. |
| Tab / mouse wheel | Choose a loadout by category / cycle loadouts |
| Right mouse / left mouse / R | Aim / attack / reload |
| F | Enter the nearest vehicle, take over an occupied one, or exit when slow. |
| V / C / H | Change camera / look behind / sound the horn |
| M / F2 / I / G | Map / cheats / inventory / phone |
| Esc / F6 / F9 | Pause / quick save / quick load |

The F2 menu accepts typed codes and button selections. Reset a temporary cheat session to resume normal saving. Taking occupied vehicles and starting fights attracts police. A hospital visit costs up to $100 and an arrest costs up to $50. Both return you to free roam and save the result.

Settings include remappable keys, mouse sensitivity, graphics presets, audio levels and reduced interface motion. Saves and backups belong to the chosen slot. Use **Load game** or **Save & load** for file transfer between browser profiles.

## Project documentation

- [Product requirements](docs/PRD.md), [game design](docs/GAME_DESIGN.md) and [roadmap](docs/ROADMAP.md)
- [Rendering](docs/RENDERING.md), [streaming](docs/WORLD_STREAMING.md), [physics](docs/PHYSICS.md) and [NPC behavior](docs/NPC_AI.md)
- [save format](docs/SAVE_SCHEMA.md) and [character authoring](docs/CHARACTER_PIPELINE.md)
- [Performance results](docs/PERFORMANCE.md), [test commands](docs/TESTING.md) and [asset notices](docs/ASSET_LICENSES.md)

Only deploy the contents of the production dist directory. The player GLB contains the fitted face texture. The original photographs and intermediate asset files stay outside the static build.
