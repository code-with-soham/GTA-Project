# Project Vice realism roadmap

## Phase 1 · Gameplay repair

The current branch addresses held aim, line of sight, damage, defeat, collision bodies and vehicle contact response. See [the reproduction log](GAMEPLAY_BUGS.md) for the scope of the tested repair. The game still uses simple pedestrian meshes and procedural poses. Current evidence covers existing assets and interactions.

## Planned phases

| Phase | Scope | Review gate |
| --- | --- | --- |
| 2 | Living city AI | Begin with one crossing on Ocean Drive. Verify signals, yielding, contact safety, cleanup and frame costs before growing the population. |
| 3 | Personalized character | Review a licensed rig, face topology, garment motion and a generic privacy option before distribution. |
| 4 | Rendering | Compare matched coordinates, clock, weather and preset for light, materials, shadow and reflection work. |
| 5 | Vehicles | Review one licensed, optimized road vehicle with suspension, animated wheels and damage before migrating the fleet. |
| 6 | World | Detail one district from shared road and collision data. Check navigation, streaming and cleanup. |
| 7 | Map and HUD | Exercise pan, zoom, filtering, waypoints and route accuracy against the playable district. |
| 8 | Audio | Verify local file import, station preferences, audio ownership and object URL cleanup. |
| 9 | Advanced sandbox | Evaluate full articulated ragdolls, navigation, pursuit, destruction and interiors in separate playable slices. |
| 10 | Optimization | Reproduce profiles under documented power and GPU conditions. Run long-session streaming and resource checks. |

For every phase, keep local progress compatible, test real Chrome input, inspect rendered screenshots and preserve the corresponding build, test and performance evidence. Keep optional interactions available from free roam.
