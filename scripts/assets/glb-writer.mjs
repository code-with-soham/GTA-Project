/** Small binary glTF writer. All mesh positions and bind matrices are in metres. */
import { Buffer } from 'node:buffer';

export function encodePlayerGLB({ bones, meshes, materials, atlas }) {
  const binary = [];
  let size = 0;
  const gltf = {
    asset: { version: '2.0', generator: 'Project Vice character workshop' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ name: 'Player', children: [] }],
    skins: [], meshes: [], materials, textures: [{ source: 0, sampler: 0 }],
    images: [], samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 33071 }],
    buffers: [], bufferViews: [], accessors: [],
  };
  function view(data, target) {
    const bytes = Buffer.isBuffer(data) ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const padded = (bytes.length + 3) & ~3;
    const descriptor = { buffer: 0, byteOffset: size, byteLength: bytes.length };
    if (target) descriptor.target = target;
    binary.push(bytes, Buffer.alloc(padded - bytes.length));
    size += padded;
    return gltf.bufferViews.push(descriptor) - 1;
  }
  function accessor(data, componentType, type, components, target, bounds) {
    const entry = { bufferView: view(data, target), componentType, type, count: data.length / components };
    if (bounds) {
      entry.min = Array(components).fill(Infinity);
      entry.max = Array(components).fill(-Infinity);
      for (let i = 0; i < data.length; i++) {
        const c = i % components;
        entry.min[c] = Math.min(entry.min[c], data[i]);
        entry.max[c] = Math.max(entry.max[c], data[i]);
      }
    }
    return gltf.accessors.push(entry) - 1;
  }
  const matrices = [];
  for (const bone of bones) {
    const parentIndex = bones.findIndex(other => other.name === bone.parent);
    const parentPosition = parentIndex < 0 ? [0, 0, 0] : bones[parentIndex].position;
    const node = { name: bone.name, translation: bone.position.map((p,i) => p-parentPosition[i]), children: [] };
    const index = gltf.nodes.push(node)-1;
    gltf.nodes[parentIndex+1].children.push(index);
    const [x,y,z] = bone.position;
    matrices.push(1,0,0,0, 0,1,0,0, 0,0,1,0, -x,-y,-z,1);
  }
  gltf.skins.push({ joints: bones.map((_,i) => i+1), skeleton: 1,
    inverseBindMatrices: accessor(new Float32Array(matrices),5126,'MAT4',16) });
  for (const mesh of meshes) {
    const primitives = mesh.parts.map(part => ({
      material: part.material,
      attributes: {
        POSITION: accessor(new Float32Array(part.position),5126,'VEC3',3,34962,true),
        NORMAL: accessor(new Float32Array(part.normal),5126,'VEC3',3,34962),
        ...(materials[part.material].pbrMetallicRoughness.baseColorTexture ? { TEXCOORD_0: accessor(new Float32Array(part.uv),5126,'VEC2',2,34962) } : {}),
        JOINTS_0: accessor(new Uint8Array(part.joints),5121,'VEC4',4,34962),
        WEIGHTS_0: accessor(new Float32Array(part.weights),5126,'VEC4',4,34962),
      }, indices: accessor(new Uint16Array(part.index),5123,'SCALAR',1,34963),
    }));
    const meshIndex = gltf.meshes.push({ name: mesh.name, primitives })-1;
    gltf.scenes[0].nodes.push(gltf.nodes.push({ name: mesh.name, skin: 0, mesh: meshIndex })-1);
  }
  gltf.images.push({ name: 'Fitted head albedo', mimeType: 'image/jpeg', bufferView: view(atlas) });
  gltf.buffers.push({ byteLength: size });
  for (const node of gltf.nodes) if (!node.children?.length) delete node.children;
  const json = Buffer.from(JSON.stringify(gltf));
  const textSize = (json.length+3) & ~3;
  const header = Buffer.alloc(20);
  header.writeUInt32LE(0x46546c67,0); header.writeUInt32LE(2,4);
  header.writeUInt32LE(20+textSize+8+size,8);
  header.writeUInt32LE(textSize,12); header.writeUInt32LE(0x4e4f534a,16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(size,0); binHeader.writeUInt32LE(0x004e4942,4);
  return Buffer.concat([header,json,Buffer.alloc(textSize-json.length,32),binHeader,...binary]);
}

