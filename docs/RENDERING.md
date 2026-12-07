# Coastal district rendering

The art direction uses stepped and curved Art Deco facades, horizontal speed lines, original motel signage, warm concrete, dark asphalt, and tall feather palms. The coast has shallow turquoise water, a broad strip of sand and simple animated surf. A distant skyline gives the street a sense of depth.

## Renderer and materials

Use ordinary Three.js mesh materials compatible with both of the renderer's backends. Batch repeated architecture, paving, road markings, lighting fixtures and vegetation by primitive type within each streamed block. Share textures for signs and procedural surfaces. Build procedural sky colors, warm directional sunlight, and distance fog around the saved game clock. Rain fades in line particles and increases fog density. The world clock determines the sky gradient and directional-light intensity.

The draw-distance and vegetation budgets follow the caller's quality setting. The world does not run its own animation loop. The engine provides camera-adjacent coordinates and elapsed time. The project owns all authored district shapes, facade layouts and signage.

The shipped slice uses a vertex-colored sky, a directional sun, hemisphere lighting, filmic tone mapping, instanced surf, repeated asphalt grain and a preallocated distant skyline. Photo-based HDR environments, advanced water reflections and volumetric effects remain on the roadmap.

## Phase 1 camera and impact review

The shoulder offset moves the camera eye while converging four metres ahead of the original focus. The simulation refreshes the camera direction on attack input. Impact markers and a brief defeat label supplement the existing pooled line and spark. The local comparison captures show the pedestrian lying on the crossing, witness movement, the avatar silhouette, front vehicle view and pursuit HUD. Current silhouettes and facades are still visibly simplified. [Rendered comparison](GAMEPLAY_BUGS.md)

