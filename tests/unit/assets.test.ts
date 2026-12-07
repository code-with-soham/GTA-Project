import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

interface PlayerAsset {
  asset: { version: string };
  skins: { joints: number[]; inverseBindMatrices: number }[];
  nodes: { name: string; skin?: number; mesh?: number }[];
  meshes: {
    name: string;
    primitives: { attributes: Record<string, number>; material: number }[];
  }[];
  buffers: { byteLength: number; uri?: string }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
  accessors: {
    bufferView: number;
    type: string;
    componentType: number;
    count: number;
  }[];
  textures: { source: number }[];
  materials: {
    pbrMetallicRoughness: { baseColorTexture?: { index: number } };
  }[];
  images: {
    name: string;
    bufferView: number;
    mimeType: string;
    uri?: string;
  }[];
}

const publicDir = new URL("../../public/", import.meta.url);
const glb = readFileSync(new URL("assets/characters/player.glb", publicDir));
const jsonLength = glb.readUInt32LE(12);
const asset: PlayerAsset = JSON.parse(
  glb.subarray(20, 20 + jsonLength).toString("utf8"),
);
const binary = glb.subarray(28 + jsonLength);

describe("distributed character asset", () => {
  it("contains a complete glTF v2 JSON and binary container", () => {
    expect(glb.toString("ascii", 0, 4)).toBe("glTF");
    expect(glb.readUInt32LE(4)).toBe(2);
    expect(asset.asset.version).toBe("2.0");
    expect(glb.readUInt32LE(8)).toBe(glb.length);
    expect(glb.toString("ascii", 16, 20)).toBe("JSON");
    expect(glb.readUInt32LE(20 + jsonLength)).toBe(binary.length);
    expect(glb.toString("ascii", 24 + jsonLength, 28 + jsonLength)).toBe(
      "BIN\0",
    );
    expect(asset.buffers).toHaveLength(1);
    expect(asset.buffers[0].byteLength).toBeLessThanOrEqual(binary.length);
    for (const view of asset.bufferViews) {
      expect(view.byteOffset + view.byteLength).toBeLessThanOrEqual(
        asset.buffers[0].byteLength,
      );
    }
  });

  it("binds the body and wearable backpack to the full playable skeleton", () => {
    const joints = asset.skins[0].joints;
    const names = joints.map((index) => asset.nodes[index].name);
    const central = ["Pelvis", "Spine", "Chest", "Neck", "Head"];
    const limbs = ["Arm", "Forearm", "Hand", "Thigh", "Shin", "Foot"];
    expect(new Set(names)).toEqual(
      new Set([
        ...central,
        ...limbs.flatMap((part) => [part + "L", part + "R"]),
      ]),
    );
    const bind = asset.accessors[asset.skins[0].inverseBindMatrices];
    expect(bind).toMatchObject({
      type: "MAT4",
      componentType: 5126,
      count: joints.length,
    });
    for (const name of ["Body", "Backpack"]) {
      const node = asset.nodes.find((node) => node.name === name);
      expect(node?.skin).toBe(0);
      expect(asset.meshes[node!.mesh!].primitives.length).toBeGreaterThan(0);
    }
  });

  it("assigns normalized and in-range skin influences to every vertex", () => {
    for (const mesh of asset.meshes) {
      for (const { attributes } of mesh.primitives) {
        const positions = asset.accessors[attributes.POSITION];
        const joints = asset.accessors[attributes.JOINTS_0];
        const weights = asset.accessors[attributes.WEIGHTS_0];
        expect(joints).toMatchObject({
          count: positions.count,
          type: "VEC4",
          componentType: 5121,
        });
        expect(weights).toMatchObject({
          count: positions.count,
          type: "VEC4",
          componentType: 5126,
        });
        const jointOffset = asset.bufferViews[joints.bufferView].byteOffset;
        const weightOffset = asset.bufferViews[weights.bufferView].byteOffset;
        let valid = true;
        for (let v = 0; v < positions.count; v++) {
          let total = 0;
          for (let k = 0; k < 4; k++) {
            const offset = v * 4 + k;
            const weight = binary.readFloatLE(weightOffset + offset * 4);
            valid &&= Number.isFinite(weight) && weight >= 0 && weight <= 1;
            valid &&=
              binary.readUInt8(jointOffset + offset) <
              asset.skins[0].joints.length;
            total += weight;
          }
          valid &&= Math.abs(total - 1) < 0.00001;
        }
        expect(valid).toBe(true);
      }
    }
  });

  it("uses the embedded JPEG atlas on the body and resolves all resources locally", () => {
    expect(asset.buffers.every((buffer) => buffer.uri === undefined)).toBe(
      true,
    );
    expect(asset.images.every((image) => image.uri === undefined)).toBe(true);
    const body = asset.meshes.find((mesh) => mesh.name === "Body")!;
    const face = body.primitives
      .map(
        (part) =>
          asset.materials[part.material].pbrMetallicRoughness.baseColorTexture,
      )
      .find((texture) => texture !== undefined);
    expect(face).toBeDefined();
    const image = asset.images[asset.textures[face!.index].source];
    expect(image.mimeType).toBe("image/jpeg");
    const view = asset.bufferViews[image.bufferView];
    const bytes = binary.subarray(
      view.byteOffset,
      view.byteOffset + view.byteLength,
    );
    expect(bytes.readUInt16BE(0)).toBe(0xffd8);
    expect(bytes.readUInt16BE(bytes.length - 2)).toBe(0xffd9);
  });

  it("excludes the reference photographs and intermediate atlas from public assets", () => {
    const files = readdirSync(fileURLToPath(publicDir), {
      recursive: true,
    }).map(String);
    const privateFiles =
      /(?:^|[\\/])(?:reference|face-reference\.jpeg|full-body\.jpeg|head-atlas\.baked\.jpg)(?:$|[\\/])/i;
    expect(files.filter((name) => privateFiles.test(name))).toEqual([]);
  });
});
