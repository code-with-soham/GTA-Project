# Character asset pipeline

The character references in `reference/character/` are private source material. The two images cover the same front view at different scales. They provide facial colour, front proportions, beard and hair boundaries, shirt fit and trouser silhouette. Head depth, ears, back of head and body depth require artistic estimates. The workstation exposes Windows image decoding and Node.js. A Blender executable was not found during the initial inspection.

## Slice design

Use a locally baked head atlas on a fitted three-dimensional head mesh. Landmarks are registered in reference-image pixel coordinates, allowing the photographed brow, eye, nose, lips, chin and hairline to line up with the mesh. Use the full-body image as a manual proportional guide. Build a skinned character in metres with named bones and one exported GLB. Model the white turned-up sleeves, dark trousers, leather belt, black shoes, watch and optional backpack as original geometry. Keep the portrait background and reference files out of the public directory. The distributed head atlas is derived from the user's face and will be visible to anyone receiving the game build.

The runtime loads the embedded textures, skin and materials through Three.js GLTFLoader. Pose the skeleton locally and blend idle, gait, crouch, airborne and seated poses. The loading screen remains visible until the skinned model is ready. A production animation library, facial motion capture, dynamic foot IK and ragdolls remain future work.

## Regenerate locally on Windows

From the project root, with Node and PowerShell 7 available, run:

```powershell
pwsh -NoProfile -File scripts/assets/bake-head.ps1
node scripts/assets/build-player.mjs
```

The first command decodes the face photograph, uses registration points and writes a private intermediate texture beneath `reference/character/`. The second generates the character mesh, joints, weights and final binary asset at `public/assets/characters/player.glb`. Repeat the bake and build after changing the registration or mesh dimensions.

## Improve or replace the mesh

1. Photograph a neutral, evenly lit front view and profiles. Keep the subject at the same height and focal length. Store originals in the private reference directory.
2. In Blender, set units to metres. Add front and profile images as image empties. Align the eyes and the bottom of the chin across views. Fit the skull silhouette, nose projection, ears and jaw against both views.
3. Import the supplied GLB as a skeleton and scale reference. Keep the feet on Y=0 in glTF coordinates, the face toward -Z, and the armature in its rest pose. Bind the replacement mesh to the existing skeleton, transfer or paint weights and inspect elbows, knees and shoulders through their movement range.
4. Bake an even-colour PBR albedo from the new photographs onto a UV atlas. Remove shadows and specular highlights in texture paint. Check the eyebrow, hairline and jaw edges from front and profile views. Keep the face texture embedded in the exported GLB.
5. Preserve the joint names listed in `scripts/assets/build-player.mjs` for procedural playback. Export selected meshes and armature as glTF Binary with skinning enabled. Replace `public/assets/characters/player.glb` and start the game. Inspect idle, walk, jump, crouch and seated poses at close range.

The generated model is an artistic approximation. Registration uses manually digitized landmarks for the supplied portrait. Automated multi-view reconstruction, dense facial landmarks, texture de-lighting, animation retargeting and character mesh LODs need additional tooling or authoring.

Run `npm run validate:character` after regeneration. The 304,808-byte checked-in GLB contains 17 joints, two skinned mesh nodes and an embedded 384 × 256 face atlas. The Khronos validator reports zero errors, zero warnings and one informational message about the non-power-of-two texture.

## Phase 1 contact review

The 7 December repair reuses the fitted player GLB. The pedestrian fall uses existing limb pivots and a bounded angular simulation in `src/game/actors/fall.ts`. A fully jointed skeleton, photo reconstruction and a public-safe generic avatar option remain planned. Reference photographs stay outside static assets.
