# Performance engineering

The browser draws using requestAnimationFrame. A fixed-step accumulator caps catch-up work to avoid a long frame triggering a second long frame. Physics runs separately from React. The HUD receives periodic samples and action events.

The performance monitor stores recent wall-clock frame intervals in a fixed-size buffer. It computes average FPS, p95 frame time and 1% low FPS outside the frame-critical path. A cooldown between resolution changes reduces oscillation. Quality settings also reach streamed scenery and the city population.

The default renderer is WebGL 2. Settings can select WebGPU for the next launch, with WebGL 2 fallback when WebGPU initialization fails. A renderer query parameter can select webgpu or webgl for a benchmark. Resolution scales with the chosen preset and is bounded independently of the display's device pixel ratio.

## Measurement scope

Benchmark results must identify browser, renderer, resolution and duration. Software-backed browser measurements primarily exercise compatibility and should be interpreted separately from hardware target frame times. Actual run results belong in the milestone record.


## Measured on 5 December 2026

All runs used the production bundle, Chrome 158.0.8127.108 in headless mode, Windows 10.0.26300, an Intel Core i5-10300H and an NVIDIA GeForce GTX 1650 with driver 32.0.15.5597. The viewport had device scale factor 1. Automatic Adaptive remained enabled. Samples below are requestAnimationFrame intervals collected while actually driving. They measure browser frame delivery. They exclude loading the menu, loading the avatar and walking to the car.

| Viewport and API | Route | Time | Mean FPS | p95 interval | 1% low FPS | JS heap start → end |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1280 × 720, WebGL 2 default | 2,593 m | 68.55 s | 143.78 | 7.2 ms | 136.99 | 21.3 → 20.7 MiB |
| 1920 × 1080, WebGL 2 | 481 m | 16.96 s | 143.58 | 7.2 ms | 136.99 | 18.4 → 20.1 MiB |
| 1280 × 720, WebGPU | 1,900 m | 70.08 s | 77.55 | 7.2 ms | 4.80 | 34.9 → 60.0 MiB |

The 720p runs used 60 seconds of additional driving after the courier marker. The 1080p run used 8.5 seconds. Mean FPS is frame count divided by elapsed frame time. The reported 1% low is 1000 divided by the 99th-percentile frame interval in milliseconds. Stalls exceeded 200 ms on the WebGPU route. This result motivated selecting WebGL 2 as the default for this release. WebGPU remains available under Display settings.

The default route ended with 65 renderer-tracked geometries and 23 textures. The fixed-step catch-up limit prevents a long frame from turning into an unbounded physics backlog. This also explains why the WebGPU run covered less ground during a similar wall-clock interval. Heap figures are Chrome estimates at two points in the session. Long-running stability still needs a multi-hour soak.

The raw reports include periodic renderer resource counts, draw calls, NPC and chunk counts, heap estimates and long tasks. [720p default](benchmarks/720p-default.json) · [1080p WebGL 2](benchmarks/1080p-webgl.json) · [720p WebGPU](benchmarks/720p-webgpu.json)

## Sandbox milestone measurements, 6 December 2026

These are individual production builds taken as each feature landed. Chrome 158.0.8127.108 ran headless with WebGL 2 and Automatic Adaptive on Windows 10.0.26300, Intel Core i5-10300H and NVIDIA GTX 1650, driver 32.0.15.5597. The viewport is the output size. Adaptive resolution varies internally.

| Build and scenario | Viewport | Time | Mean FPS | p95 ms | 1% low FPS |
| --- | --- | ---: | ---: | ---: | ---: |
| [Original rerun](benchmarks/pre-sandbox-720p.json) | 720p | 68.82 s | 142.29 | 7.10 | 76.34 |
| [Free roam](benchmarks/free-roam-phase1-720p.json) | 720p | 68.94 s | 142.38 | 7.10 | 109.89 |
| [Dense traffic](benchmarks/traffic-720p.json) | 720p | 71.25 s | 141.14 | 7.10 | 71.94 |
| [Dense traffic](benchmarks/traffic-1080p.json) | 1080p | 71.91 s | 132.37 | 13.90 | 71.43 |
| [Multi-NPC combat](benchmarks/combat-720p.json) | 720p | 20.14 s | 138.96 | 7.10 | 71.94 |
| [Multi-NPC combat](benchmarks/combat-1080p.json) | 1080p | 20.21 s | 138.12 | 7.10 | 71.94 |
| [Five-star pursuit](benchmarks/pursuit-720p.json) | 720p | 17.60 s | 139.78 | 7.10 | 71.94 |
| [Five-star pursuit](benchmarks/pursuit-1080p.json) | 1080p | 17.60 s | 138.17 | 7.10 | 71.43 |

Traffic begins with a tightly grouped fleet and a sedan takeover before driving through the streaming city. Combat samples an on-foot encounter on a fixed sidewalk with three affected pedestrians. Pursuit begins with five stars, six possible responders and a northbound drive. The samples cover different workloads. Multi-hour stability and repeated destruction stress remain unmeasured.

## Recovery and low-battery control

On the same Chrome, GTX 1650 and WebGL 2 setup, Windows reported a discharging battery at 10% immediately after the recovery measurements and 9% when starting the control. Ordinary driving showed a similar reduction. These runs do not isolate the effect of power management. The earlier runs did not log battery state.

| Scenario | Viewport | Time | Mean FPS | p95 ms | 1% low FPS |
| --- | --- | ---: | ---: | ---: | ---: |
| [Defeat and hospital recovery](benchmarks/recovery-720p.json) | 720p | 7.88 s | 27.47 | 35.0 | 14.41 |
| [Defeat and hospital recovery](benchmarks/recovery-1080p.json) | 1080p | 7.83 s | 28.36 | 34.9 | 28.57 |
| [Free-roam driving control](benchmarks/battery-drive-720p.json) | 720p | 12.31 s | 28.62 | 35.0 | 28.17 |

## Phase 1 gameplay repair · 7 December 2026

Local production build, Chrome 158.0.8127.108, Windows 10.0.26300, Core i5-10300H and GTX 1650 (ANGLE D3D11, WebGL 2). Windows reported AC power, 100% battery and the Turbo plan. Automatic Adaptive adjusted the framebuffer during each run. The scenario names include the browser viewport height. Each JSON records the actual framebuffer samples, draw calls, triangles, population, physics bodies, heap, long tasks and game outcomes.

| Scenario and viewport | Seconds | Mean FPS | 1% low FPS | p95 ms | p99 ms | Final framebuffer | Chrome main-thread task % | GPU samples % |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| [combat-1080p](evidence/phase1/combat-1080p.json) | 6.36 | 136.43 | 71.94 | 7.1 | 13.9 | 1747 × 982 | 57.11 | 40, 42 |
| [combat-720p](evidence/phase1/combat-720p.json) | 6.2 | 132.2 | 48.54 | 7.1 | 20.6 | 1164 × 655 | 75.94 | 37, 36 |
| [contact-1080p](evidence/phase1/contact-1080p.json) | 9.48 | 142.41 | 136.99 | 7.1 | 7.3 | 1843 × 1036 | 37.89 | 46, 35 |
| [contact-720p](evidence/phase1/contact-720p.json) | 9.47 | 142.62 | 138.89 | 7.1 | 7.2 | 1228 × 691 | 35.75 | 28, 33 |
| [pursuit-1080p](evidence/phase1/pursuit-1080p.json) | 17.84 | 142.82 | 136.99 | 7.2 | 7.3 | 1939 × 1090 | 34.73 | 35, 38 |
| [pursuit-720p](evidence/phase1/pursuit-720p.json) | 17.88 | 143.05 | 138.89 | 7.2 | 7.2 | 1292 × 727 | 35.6 | 40, 32 |
| [recovery-1080p](evidence/phase1/recovery-1080p.json) | 11.38 | 141.72 | 136.99 | 7.1 | 7.3 | 1843 × 1036 | 41.16 | 43, 42 |
| [recovery-720p](evidence/phase1/recovery-720p.json) | 11.01 | 136.59 | 71.43 | 7.1 | 14 | 1228 × 691 | 60.56 | 35, 28 |
| [traffic-1080p](evidence/phase1/traffic-1080p.json) | 17.21 | 143.13 | 136.99 | 7.1 | 7.3 | 1939 × 1090 | 34.82 | 41, 43 |
| [traffic-720p](evidence/phase1/traffic-720p.json) | 17.13 | 143.71 | 136.99 | 7.1 | 7.3 | 1292 × 727 | 32.26 | 30, 37 |

Main-thread time comes from Chrome DevTools task duration over the measured interval. NVIDIA utilization samples cover the entire device. Frame times come from browser animation frames. Each row covers one short route. These runs establish an AC-powered reference for later art and simulation changes. Sustained performance and the cause of the historical low-battery drop remain open.
