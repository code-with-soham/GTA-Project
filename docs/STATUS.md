# Realism Phase 1 · 7 December 2026

On the Vercel baseline, holding aim and pressing fire produced zero shots. Driving through the sidewalk group produced zero injuries. The local repair registered four consecutive hits on the same pedestrian, a settled fall, two independent vehicle contacts and police response. Nearby pedestrians now block the walking capsule. NPC-driven vehicles cause injuries without increasing the player's wanted level.

The production build, TypeScript, lint, 36 unit tests and 28 Chrome checks passed. The checks cover both viewport sizes, pedestrian contact and defeat, save migration, WASTED and BUSTED recovery. The current fall uses constrained angular motion and damped limbs. Full articulated rigid-body ragdolls, the city population overhaul and visual asset work remain on the [realism roadmap](REALISM_ROADMAP.md). [Before and after screenshots](GAMEPLAY_BUGS.md) · [Scenario measurements](PERFORMANCE.md)

## Sandbox upgrade · 6 December 2026
The original 720p driving benchmark was rerun before changing gameplay. Chrome 158.0.8127.108 on the GTX 1650 recorded 142.29 average FPS, 7.1 ms p95 and 76.34 FPS 1% low over 2,600 m. See [baseline](benchmarks/pre-sandbox-720p.json).

Phase 1 replaces story progression with immediate free roam. Schema v2 migrates old position, cash, outfit, vehicle condition and inventory while removing the parcel, delivery award and mission index. Three slots, import/export, backups and settings remain available. The launcher exposes map, customization, graphics, controls, audio and sandbox codes. The 17-joint GLB is preserved and original photos remain outside public assets. Further milestones follow the sandbox roadmap.

## Road vehicles

Phase 2 adds thirteen drivable road classes, including a motorcycle, scooter, sedan, pickup, bus and emergency vehicles. Press F beside any available vehicle to enter, or take control from an NPC driver. The driver flees and reports the takeover. Proximity prompts, lane queues, traffic-light stops, Rapier collision contacts, engine condition and engine disablement are connected to gameplay. Taking another vehicle leaves the previous one in the city. Each slot records the whole fleet.

The production build and lint passed. Twenty-five unit tests and ten Chrome browser checks passed across 720p and 1080p, including taking a sedan, damaging it, reloading its condition, riding a motorcycle and exiting safely. Phase 1's 720p driving route averaged 142.38 FPS, with 7.10 ms p95 and a 109.89 FPS 1% low. [Phase 1 measurement](benchmarks/free-roam-phase1-720p.json)

Component-specific damage, suspension, aircraft and watercraft remain on the roadmap.

## On-foot combat

The wheel provides 25 fictional loadouts across ten groups including unarmed and melee play. Left-click attacks, right-click aims, Tab opens the wheel, the mouse wheel cycles variants and R reloads. Slots preserve selection, magazines, reserve ammunition and hit totals. The engine uses a camera ray, a second obstruction check from the avatar, hit volumes, non-graphic impact effects and health-based pedestrian reactions. Avatar props use shared stylized geometry. The first combat build passed 28 unit tests, lint, type checking, production bundling and Chrome selection, hit, reaction, reload, save and cheat tests at both viewport sizes.

Chrome WebGL 2 on the GTX 1650 measured 141.14 FPS at 720p and 132.37 FPS at 1080p on the dense traffic route. Separate 20-second multi-NPC combat runs measured 138.96 and 138.12 FPS. See docs/benchmarks for host metadata, low-percentile results and per-scenario counters.

## Dispatch

NPC reports and combat incidents escalate the wanted level. A pool of six officers investigates, pursues, engages, searches and makes arrests. A police vehicle can follow along north–south roads. The maximum-response road benchmark verified six responders and measured 139.78 FPS at 720p and 138.17 FPS at 1080p. The Phase 4 production build passed lint, 29 unit tests and Chrome checks for combat-triggered pursuit. Multi-road navigation, aerial response and officer entry animations are future work.

## Recovery and sandbox controls

Health and armor respond to police encounters and strong vehicle impacts. Armor absorbs damage first. Standing still near a responding officer without attacking can trigger arrest. Defeat and arrest disable controls and transition to an animated outcome screen. The player returns to Ocean Hospital or Harbor Police with full health and zero wanted stars. The current fee is capped at available cash, with a $100 maximum for hospital recovery and $50 for arrest. The recovered state is saved to the active slot. Both locations have map markers and building signs.

F2 accepts nine temporary codes, including VICEHEALTH, VICEARMOR, VICECASH, VICEMOSTWANTED and VICECLEAR. Reset restores the pre-cheat checkpoint. New and migrated games start with all 25 loadouts available for immediate sandbox play.

The recovery build passed lint, TypeScript, production bundling, 30 unit tests and 18 Chrome tests across the two viewports. The browser checks include both recovery paths, resumed movement, automatic persistence and protection of the clean save during cheat sessions.

## Remaining work

Movement and defeat use skeletal poses and scripted transitions. Full ragdolls, fire and destruction chains, shops and interiors, gangs, a wider economy, swimming, aircraft, boats, advanced police navigation and extended stress testing remain on the roadmap. The current visual style combines the original fitted avatar with procedural city and vehicle models. See [performance results](PERFORMANCE.md) for measured workloads and hardware.

The final recovery measurements recorded 27.47 FPS at 720p and 28.36 at 1080p. Windows reported a discharging battery at 10%. A short 720p driving control at 9% averaged 28.62 FPS. The 60 FPS target was missed in these conditions.
