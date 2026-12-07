import { readFile } from "node:fs/promises";
import validator from "gltf-validator";
const model = await readFile(
  new URL("../../public/assets/characters/player.glb", import.meta.url),
);
const { issues } = await validator.validateBytes(model, { uri: "player.glb" });
console.log(JSON.stringify(issues, null, 2));
if (issues.numErrors || issues.numWarnings) process.exitCode = 1;
