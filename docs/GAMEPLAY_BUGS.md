# Phase 1 gameplay verification · 7 December 2026

## Comparison setup

Baseline Chrome loaded the [deployed game](https://gta-project-dun.vercel.app/) with script `index-D5N73t1c.js`. The comparison used the local production bundle on port 4173. Profiles used fresh browser storage, WebGL 2, the automatic preset, seed 61985, clear weather, 18:35 and the same north-facing starting poses. The test loads a validated save to reproduce coordinates. All actions after loading use Chrome mouse and keyboard events. The first remote launch timed out while loading. A fresh run captured both production scenarios.

| Check | Deployed build | Local repair |
| --- | --- | --- |
| Hold aim with the character at (9.5, 6) | [Reticle between pedestrians](evidence/phase1/before/aim-720.jpg) | [Reticle on the original sight line](evidence/phase1/after/aim-720.jpg) |
| Keep right mouse down and press left | [12 remaining, zero shots](evidence/phase1/before/combat-720.jpg) | [8 remaining, four hits, one down](evidence/phase1/after/combat-720.jpg) |
| Enter coupe at (9.5, 23), drive north, brake, look behind | [No reaction](evidence/phase1/before/drive-720.jpg) | [Two down, witnesses running and two stars](evidence/phase1/after/drive-720.jpg) |

Adjacent JSON files contain the URL, script, pointer-lock state, HUD and renderer counters. The after run also records per-actor position, health, active state and tilt, plus speed before and after the last contact. The 1080p local captures are in [after](evidence/phase1/after). Aiming screenshots establish the framing. The end frames capture the outcomes after the action, so NPC position and elapsed time differ.

## Confirmed causes and repairs

- The old pointer handlers received the first button down and final release in a mouse chord. Right-click returned before acquiring pointer lock. The original test released aim before its only shot. Independent mouse button events now support simultaneous aim and attack, look while aiming and independent releases.
- Moving the camera focus sideways also shifted the line of sight. Attacks could sample a camera from the previous frame. The eye now slides toward the shoulder with a shared convergence point. A firing step applies current look input before the camera query. A second query from the avatar tests solid cover. Walking capsules are excluded from the obstruction query. Analytic hit volumes remain responsible for damage.
- The old population updated below the physics rate, shifted pedestrians abruptly when approached and instantly rotated a defeated model. Updates now use the simulation clock. A short flinch interrupts escape motion. Defeat removes the target from active queries and starts an angular fall with independently damped joints. The body remains stationary nearby and recycles beyond 120 m.
- The original collision path only attributed vehicle and scenery impacts. Reviewed candidate `d2b3fcd` supplied a swept vehicle footprint, impact slowdown, a contact set and three unit cases. It covered the active player vehicle. The integrated implementation gives each nearby commuter its own overlap history, filters traffic relocations, separates blame, and adds kinematic Rapier capsules for walking and exit checks. The solver leaves vehicle momentum to a bounded game response. Police and ejected drivers participate as targets.
- The standard driving check observes two independent contacts and a lower speed immediately after impact. Repeated-overlap and separation tests use the same swept-contact code. A separate commuter fixture starts at a green light, because the red interval changed its approach speed. Commuter impacts leave the player's wanted level at zero.

## Limits

The visible fall is a constrained angular simulation with a ground stop. It does not use a full jointed rigid-body skeleton or resolve every limb against scenery. Contact sweep rotation is sampled at step endpoints. Traffic follows authored lanes and the browser commuter fixture deliberately starts a car on a pedestrian path. Ordinary sidewalk routes seldom intersect traffic. The existing avatar, vehicle geometry and street art retain their current level of detail. These tests cover desktop Chrome mouse and keyboard play. Physical gamepads and extended memory behavior remain unverified.

## Changed files

| Subsystem | Files |
| --- | --- |
| Fixed-step simulation and controls | `src/engine/Game.ts`, `src/engine/Physics.ts`, `src/engine/Input.ts` |
| NPC damage, hit response and falls | `src/game/combat/Combat.ts`, `src/game/actors/index.ts`, `src/game/actors/fall.ts`, `src/game/police/Dispatch.ts` |
| Player and traffic vehicle contacts | `src/game/vehicles/pedestrianContacts.ts`, `src/game/vehicles/Traffic.ts` |
| Feedback and diagnostics | `src/types.ts`, `src/ui/Hud.tsx`, `src/ui/style.css` |
| Verification | `tests/e2e/contacts.spec.ts`, `tests/unit/contactWorld.test.ts`, the candidate's `tests/unit/pedestrianContacts.test.ts`, `scripts/benchmarks/city.mjs` |
| Reports | Status, roadmap, physics, rendering, character pipeline, asset licenses, performance and testing notes, plus `docs/evidence/phase1/` |

Build and test outputs are preserved in [build.txt](evidence/phase1/build.txt), [lint.txt](evidence/phase1/lint.txt), [unit.txt](evidence/phase1/unit.txt) and [chrome.txt](evidence/phase1/chrome.txt).
