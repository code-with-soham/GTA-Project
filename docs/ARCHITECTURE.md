# Architecture
A React shell owns menus, sandbox controls and local save commands. Zustand distributes low-frequency snapshots. The active game owns the authoritative real-time simulation. Commands are scoped to the active screen and simulation stops behind menus. A fixed-step Rapier simulation supplies interpolated transforms for Three.js. Actor models, world generation, input, audio, and performance instrumentation have separate owners.

The renderer is loaded when the player enters the world. The front menu uses locally bundled original key art so startup does not wait on shaders or physics. WebGL 2 is the default. Players can select WebGPU in settings. A deterministic grid provides shared road coordinates for the renderer, navigation map and city services. Chunk-local installations may be discarded independently. Versioned JSON progress is the only data written as saves. Backups are per-slot. Static builds must exclude the private reference directory.

## Integration contract
Game.create receives a container, settings, a validated game state and UI callbacks. Game.pause clears inputs and stops simulation. Game.snapshot captures resumable state. The simulation owns player and city events. Menus send explicit interaction commands and present low-rate snapshots. UI navigation, settings, save files and modal focus remain outside the frame loop.

## Runtime integration references

The local build uses Vite's static production output, Rapier's asynchronously initialized compatibility package and Three.js with selectable graphics backends. The lockfile records the installed versions. [Vite guide](https://vite.dev/guide/) · [Rapier JavaScript setup](https://rapier.rs/docs/user_guides/javascript/getting_started_js/) · [Three.js WebGPURenderer](https://threejs.org/docs/pages/WebGPURenderer.html)

## Road and encounter simulation

Traffic owns non-active road models, their driver state and the serializable fleet. Vehicle changes promote one record to the dynamic body and put its predecessor back into traffic. The same dimensions feed procedural visuals and proximity colliders. Dispatch owns a fixed pool of six officers. Combat resolves impacts using camera, avatar and environment queries, updates NPC health and emits reports to dispatch. React receives compact telemetry plus a copy of the local gameplay state. Input, cooldowns, reactions, collision checks and 3D objects run outside React.
