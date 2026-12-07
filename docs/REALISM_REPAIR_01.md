# Realism repair 01 — candidate, not verified

This branch adds fixed-step swept vehicle/pedestrian contact detection, gameplay damage,
momentum feedback, panic and dispatch reporting using the existing actor systems.
It is a bounded arcade repair, not a rigid-body pedestrian/ragdoll implementation.
NPC positions are still sampled from the old population update loop; crossings,
real collision bodies, fall animation, and larger population remain open.

Added unit coverage for swept hits, misses, rotation, contact deduplication and stationary overlap.
No local build, lint, unit or Chrome gameplay tests have been executed by the branch author.
Run npm ci, npm run lint, npm test, npm run build and npm run e2e locally before merging.
Add a production-browser test using normal driving controls that verifies damage,
visible defeat, separation and a second independent collision; run it at 720p and 1080p.
Do not merge or deploy until this gate passes. Keep existing LocalStorage saves.
