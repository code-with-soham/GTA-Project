import * as T from "three";
import { randomFor } from "./layout";

/** Low-detail buildings beyond the streamed blocks share one mesh and one material. */
export function createHorizon(seed: number) {
  const root = new T.Group();
  const deck = new T.Mesh(
    new T.PlaneGeometry(1800, 1500),
    new T.MeshStandardMaterial({ color: 0x726e68, roughness: 1 }),
  );
  deck.rotation.x = -Math.PI / 2;
  root.add(deck);
  const bands = new T.InstancedMesh(
    new T.BoxGeometry(),
    new T.MeshStandardMaterial({ roughness: 0.8 }),
    128,
  );
  root.add(bands);
  const matrix = new T.Object3D(),
    color = new T.Color();
  let last = "";
  function update(x: number, z: number, quality: number) {
    deck.position.set(Math.min(x - 400, 125 - 900), -0.155, z);
    const cx = Math.floor(x / 80),
      cz = Math.floor(z / 80),
      r = quality < 0.35 ? 1 : 2;
    const key = cx + "," + cz + "," + r;
    if (key === last) return;
    last = key;
    const range = r + 3;
    let count = 0;
    for (let ix = cx - range; ix <= Math.min(0, cx + range); ix++)
      for (let iz = cz - range; iz <= cz + range; iz++) {
        if (Math.abs(ix - cx) <= r && Math.abs(iz - cz) <= r) continue;
        const rnd = randomFor(seed, ix, iz),
          height = (ix < -1 ? 27 : 9) + rnd() * (ix < -1 ? 35 : 14);
        matrix.position.set(
          ix * 80 + 30 + rnd() * 20,
          height / 2,
          iz * 80 + 30 + rnd() * 20,
        );
        matrix.scale.set(20 + rnd() * 15, height, 20 + rnd() * 15);
        matrix.updateMatrix();
        bands.setMatrixAt(count, matrix.matrix);
        bands.setColorAt(
          count,
          color.setHex(
            [0xbaada9, 0xb9beb8, 0xa6acab, 0xc4b4ac][Math.floor(rnd() * 4)],
          ),
        );
        count++;
      }
    bands.count = count;
    bands.instanceMatrix.needsUpdate = true;
    if (bands.instanceColor) bands.instanceColor.needsUpdate = true;
    bands.computeBoundingSphere();
  }
  return {
    root,
    update,
    dispose() {
      root.removeFromParent();
      bands.dispose();
      for (const m of [deck, bands]) {
        m.geometry.dispose();
        m.material.dispose();
      }
    },
  };
}
export function asphaltTexture() {
  const size = 256,
    canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!,
    pixels = ctx.createImageData(size, size),
    rnd = randomFor(43, 3, 11);
  for (let i = 0; i < pixels.data.length; i += 4) {
    const tone = 191 + rnd() * 55;
    pixels.data[i] = tone;
    pixels.data[i + 1] = tone;
    pixels.data[i + 2] = tone;
    pixels.data[i + 3] = 255;
  }
  ctx.putImageData(pixels, 0, 0);
  ctx.strokeStyle = "#66666969";
  ctx.lineWidth = 0.7;
  for (let i = 0; i < 6; i++) {
    let x = rnd() * size,
      y = rnd() * size;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let j = 0; j < 6; j++) {
      x += rnd() * 4 - 1.2;
      y += rnd() * 3;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const texture = new T.CanvasTexture(canvas);
  texture.colorSpace = T.SRGBColorSpace;
  texture.wrapS = texture.wrapT = T.RepeatWrapping;
  texture.repeat.set(6, 6);
  texture.anisotropy = 4;
  return texture;
}
