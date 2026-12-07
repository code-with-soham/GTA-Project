# Vice Horizon district streaming

The first playable district follows an 80 m street grid. From the arrival point on Ocean Drive, the introductory route runs north along X = 0. The beachfront runs parallel to the road on its eastern side. The coast begins at X = 125 m. The distance unit throughout is one metre.

## Runtime budget

1. Use a deterministic parcel generator keyed by world seed and integer chunk coordinates. Keep the road network independent of the seed so missions and traffic can share it.
2. Keep a square neighborhood of city blocks around the player. Build the arrival block immediately, then prioritize nearby blocks. Move parcel planning to a worker. Discard results from regions that have left the active neighborhood.
3. Keep road and parcel collision information available to physics regardless of pending render work. Building footprints use world coordinates and half-extents.
4. Reuse palettes, primitive meshes and sign textures across blocks. Remove streamed instances on departure. Dispose district-level geometry, lighting, textures and worker resources at shutdown.
5. Test reproducibility, street clearance, worker-equivalent generation and unload behavior before reporting results.

## Geographic landmarks

North is negative Z. Parcels alongside the first drive receive named original hotels and businesses. Downtown towers rise farther inland. The boardwalk and beach occupy the eastern strip. Offshore blocks contain water instead of additional city parcels.

The active radius is one or two blocks according to quality. The scheduler reevaluates detail every 40 metres. It allows one worker request in flight and installs at most one block per update. Stale responses are discarded, and a worker failure switches planning onto the main thread. Each active block owns its instance buffers. A separate instanced skyline supplies distant silhouettes with a fixed allocation.
