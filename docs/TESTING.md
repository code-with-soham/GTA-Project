# Testing

Run `npm test` for deterministic generation, movement, physical traffic contacts, save migration and recovery, and asset checks. Run `npm run lint` and `npm run build` for static checks and the production bundle.

Run `npm run e2e` after building with desktop Chrome installed. Playwright serves the build on 127.0.0.1:4173 and starts with disposable browser profiles. The free-roam driving test uses WebGL 2 at 720p and selects WebGPU at 1080p. Additional tests exercise portable saves, focus-loss pause, renderer fallback, motorcycle entry and exit, occupied-vehicle takeover, collision damage and reload.

Run `npm run benchmark` to measure the production build in Chrome. The harness records frame intervals, renderer counters, heap samples, a street screenshot and the final vehicle position on a multi-chunk drive. Set VICE_WIDTH and VICE_HEIGHT for viewport size, VICE_RENDERER for graphics API and VICE_CRUISE_MS for 1–140 seconds of additional driving. The JSON report and screenshots are written under test-results/benchmark. Preserved milestone reports are under docs/benchmarks.

Physical gamepad behavior, long-duration heap stability and later police/combat scenarios require separate checks.

Use `VICE_SCENARIO=traffic` for an occupied sedan in a dense group of commuters. The combat scenario uses a fixed sidewalk starting position and checks that multiple pedestrians take damage. The pursuit scenario starts with five stars and checks for six responders. All three scenarios use the normal save reader and Chrome input events. Benchmark setup uses an isolated origin.

## Realism Phase 1

Run `npm ci`, `npm run lint`, `npm test`, `npm run build` and `npm run e2e`. The contact tests run the production bundle at both viewport sizes using WebGL 2. The existing free-roam profile also exercises WebGPU. Set `VICE_EVIDENCE=1` to write JPEGs and matching read-only snapshots under `docs/evidence/phase1/after`. To capture the original behavior, set `VICE_BASELINE` to the original build's origin and run the held-aim and drive-through tests in a disposable browser profile. These baseline paths capture observations before applying the repaired-build assertions.

The controlled scenarios include `VICE_SCENARIO=contact` for two pedestrian impacts and dispatch. The reports record frame percentiles, internal and output dimensions, sampled asset and actor counts, heap estimates, Chrome main-thread task time, GPU utilization samples and Windows power measurements. GPU sampling uses NVIDIA's local CLI and the Windows power probe uses PowerShell 7. Missing probe values are represented as null. [Phase 1 evidence](GAMEPLAY_BUGS.md)

