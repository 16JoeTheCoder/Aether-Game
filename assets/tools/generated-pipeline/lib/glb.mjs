// Minimal, dependency-free GLB (glTF 2.0 binary) helpers shared by the asset pipeline.
//
// Scope: self-contained binary .glb files with a single embedded buffer, which is the
// only format this pipeline produces or accepts. No external buffers/images/URIs.
import fs from 'node:fs';

export const GLB_MAGIC = 0x46546c67; // 'glTF'
export const CHUNK_JSON = 0x4e4f534a; // 'JSON'
export const CHUNK_BIN = 0x004e4942; // 'BIN\0'

/// Extensions that `bevy_gltf 0.20.1` cannot load and the pipeline forbids.
export const FORBIDDEN_EXTENSIONS = ['EXT_meshopt_compression', 'KHR_mesh_quantization'];

const GLB_HEADER_BYTES = 12;
const CHUNK_HEADER_BYTES = 8;
const FLOAT = 5126;
const TYPE_COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT2: 4, MAT3: 9, MAT4: 16 };

/**
 * Read a binary GLB.
 * @returns {{json: object, bin: Buffer, hadBinChunk: boolean}}
 */
export function readGlb(filePath) {
  const bytes = fs.readFileSync(filePath);
  if (bytes.length < GLB_HEADER_BYTES) {
    throw new Error(`${filePath}: file is too small to be a GLB`);
  }
  if (bytes.readUInt32LE(0) !== GLB_MAGIC) {
    throw new Error(`${filePath}: not a binary glTF file (bad magic)`);
  }
  const version = bytes.readUInt32LE(4);
  if (version !== 2) {
    throw new Error(`${filePath}: unsupported GLB container version ${version} (expected 2)`);
  }
  const total = bytes.readUInt32LE(8);
  if (total > bytes.length) {
    throw new Error(`${filePath}: declared GLB length ${total} exceeds file size ${bytes.length}`);
  }

  let offset = GLB_HEADER_BYTES;
  let json = null;
  let bin = null;
  while (offset + CHUNK_HEADER_BYTES <= total) {
    const chunkLength = bytes.readUInt32LE(offset);
    const chunkType = bytes.readUInt32LE(offset + 4);
    const start = offset + CHUNK_HEADER_BYTES;
    const end = start + chunkLength;
    if (end > total) {
      throw new Error(`${filePath}: chunk at byte ${offset} overruns the declared GLB length`);
    }
    const data = bytes.subarray(start, end);
    if (chunkType === CHUNK_JSON) {
      if (json) throw new Error(`${filePath}: multiple JSON chunks`);
      const text = data.toString('utf8').replace(/\u0000+$/g, '').trim();
      try {
        json = JSON.parse(text);
      } catch (err) {
        throw new Error(`${filePath}: JSON chunk is not valid JSON: ${err.message}`);
      }
    } else if (chunkType === CHUNK_BIN) {
      if (bin) throw new Error(`${filePath}: multiple BIN chunks`);
      bin = Buffer.from(data);
    }
    // Unknown chunk types are skipped, as required by the GLB specification.
    offset = end;
  }
  if (!json) throw new Error(`${filePath}: missing JSON chunk`);
  return { json, bin: bin ?? Buffer.alloc(0), hadBinChunk: bin !== null };
}

/**
 * Write a self-contained binary GLB. Pads chunks to 4 bytes, updates
 * `buffers[0].byteLength` for the embedded buffer, and creates the file atomically
 * enough for pipeline tooling (write file in one call).
 * @returns {number} total bytes written
 */
export function writeGlb(filePath, json, bin) {
  const embedded =
    Array.isArray(json.buffers) && json.buffers.length > 0 && json.buffers[0].uri === undefined;
  const hasBinChunk = embedded || (bin !== undefined && bin !== null && bin.length > 0);

  let binChunk = Buffer.alloc(0);
  if (hasBinChunk) {
    const src = bin ?? Buffer.alloc(0);
    const pad = (4 - (src.length % 4)) % 4;
    binChunk = pad ? Buffer.concat([src, Buffer.alloc(pad, 0)]) : Buffer.from(src);
    if (embedded) json.buffers[0].byteLength = binChunk.length;
  }

  let jsonChunk = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonPad = (4 - (jsonChunk.length % 4)) % 4;
  if (jsonPad) jsonChunk = Buffer.concat([jsonChunk, Buffer.alloc(jsonPad, 0x20)]);

  const total =
    GLB_HEADER_BYTES +
    CHUNK_HEADER_BYTES +
    jsonChunk.length +
    (hasBinChunk ? CHUNK_HEADER_BYTES + binChunk.length : 0);

  const out = Buffer.alloc(total);
  out.writeUInt32LE(GLB_MAGIC, 0);
  out.writeUInt32LE(2, 4);
  out.writeUInt32LE(total, 8);

  let offset = GLB_HEADER_BYTES;
  out.writeUInt32LE(jsonChunk.length, offset);
  out.writeUInt32LE(CHUNK_JSON, offset + 4);
  jsonChunk.copy(out, offset + CHUNK_HEADER_BYTES);
  offset += CHUNK_HEADER_BYTES + jsonChunk.length;

  if (hasBinChunk) {
    out.writeUInt32LE(binChunk.length, offset);
    out.writeUInt32LE(CHUNK_BIN, offset + 4);
    binChunk.copy(out, offset + CHUNK_HEADER_BYTES);
  }

  fs.writeFileSync(filePath, out);
  return total;
}

/**
 * Decode a FLOAT accessor backed by the embedded buffer.
 * Returns `{ comps, count, values }` (values is flat row-major), or `null` when the
 * accessor is not FLOAT / not backed by bufferView 0 (e.g. sparse or external).
 */
export function getAccessorFloats(json, bin, accessorIndex) {
  const acc = json.accessors?.[accessorIndex];
  if (!acc) return null;
  const comps = TYPE_COMPONENTS[acc.type];
  if (!comps || acc.componentType !== FLOAT || acc.bufferView === undefined) return null;
  const view = json.bufferViews?.[acc.bufferView];
  if (!view || view.buffer !== 0) return null;
  const count = acc.count ?? 0;
  const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const stride = view.byteStride ?? comps * 4;
  const lastByte = count === 0 ? base : base + (count - 1) * stride + comps * 4;
  if (base < 0 || lastByte > bin.length) return null;

  const values = new Array(count * comps);
  for (let i = 0; i < count; i += 1) {
    for (let c = 0; c < comps; c += 1) {
      values[i * comps + c] = bin.readFloatLE(base + i * stride + c * 4);
    }
  }
  return { comps, count, values };
}

/** Duration in seconds of a glTF animation (max of its sampler input accessors). */
export function animationDuration(json, animation, bin = null) {
  let duration = 0;
  for (const sampler of animation.samplers ?? []) {
    const acc = json.accessors?.[sampler.input];
    if (!acc) continue;
    let end = null;
    if (typeof acc.max?.[0] === 'number' && Number.isFinite(acc.max[0])) {
      end = acc.max[0];
    } else if (bin) {
      const data = getAccessorFloats(json, bin, sampler.input);
      if (data) {
        end = 0;
        for (const value of data.values) if (value > end) end = value;
      }
    }
    if (typeof end === 'number' && end > duration) duration = end;
  }
  return Number(duration.toFixed(6));
}

/** Compact structural summary used by verify/lod/anim reporting. */
export function summarizeGlb(json, bin = null) {
  const primitives = [];
  for (const [meshIndex, mesh] of (json.meshes ?? []).entries()) {
    for (const [primitiveIndex, prim] of (mesh.primitives ?? []).entries()) {
      const attrs = prim.attributes ?? {};
      primitives.push({
        mesh: meshIndex,
        primitive: primitiveIndex,
        attributes: Object.keys(attrs),
        hasColor0: Object.prototype.hasOwnProperty.call(attrs, 'COLOR_0'),
        vertices: json.accessors?.[attrs.POSITION]?.count ?? null,
        triangles: prim.indices !== undefined ? Math.floor((json.accessors?.[prim.indices]?.count ?? 0) / 3) : null,
      });
    }
  }
  const skins = (json.skins ?? []).map((skin, index) => ({
    index,
    name: skin.name ?? null,
    joints: (skin.joints ?? []).length,
    jointNames: (skin.joints ?? []).map((n) => json.nodes?.[n]?.name ?? `#${n}`),
  }));
  const animations = (json.animations ?? []).map((anim, index) => ({
    index,
    name: anim.name ?? null,
    channels: (anim.channels ?? []).length,
    duration: animationDuration(json, anim, bin),
  }));
  const materials = (json.materials ?? []).map((mat, index) => ({
    index,
    name: mat.name ?? null,
    hasBaseColorTexture: mat.pbrMetallicRoughness?.baseColorTexture !== undefined,
    baseColorFactor: mat.pbrMetallicRoughness?.baseColorFactor ?? null,
    unlit: mat.extensions?.KHR_materials_unlit !== undefined,
  }));
  return {
    generator: json.asset?.generator ?? null,
    extensionsUsed: json.extensionsUsed ?? [],
    extensionsRequired: json.extensionsRequired ?? [],
    counts: {
      scenes: (json.scenes ?? []).length,
      nodes: (json.nodes ?? []).length,
      meshes: (json.meshes ?? []).length,
      primitives: primitives.length,
      primitivesWithColor0: primitives.filter((p) => p.hasColor0).length,
      materials: materials.length,
      textures: (json.textures ?? []).length,
      images: (json.images ?? []).length,
      skins: skins.length,
      animations: animations.length,
    },
    primitives,
    materials,
    skins,
    animations,
    bufferByteLengths: (json.buffers ?? []).map((b) => b.byteLength ?? 0),
    declaredBufferBytes: (json.buffers ?? []).reduce((sum, b) => sum + (b.byteLength ?? 0), 0),
    binBytes: bin?.length ?? null,
  };
}

/** Read any integer/float accessor of the embedded buffer as rows, or null if unreadable. */
export function getAccessorRows(json, bin, accessorIndex) {
  const acc = json.accessors?.[accessorIndex];
  const view = json.bufferViews?.[acc?.bufferView];
  const comps = TYPE_COMPONENTS[acc?.type];
  const reader = { 5120: ['readInt8', 1], 5121: ['readUInt8', 1], 5122: ['readInt16LE', 2], 5123: ['readUInt16LE', 2], 5125: ['readUInt32LE', 4], 5126: ['readFloatLE', 4] }[acc?.componentType];
  if (!bin || !view || !comps || !reader) return null;
  const [fn, size] = reader;
  const base = (view.byteOffset ?? 0) + (acc.byteOffset ?? 0);
  const stride = view.byteStride ?? comps * size;
  if (base + Math.max(acc.count - 1, 0) * stride + comps * size > bin.length) return null;
  return Array.from({ length: acc.count }, (_, i) =>
    Array.from({ length: comps }, (_, c) => bin[fn](base + i * stride + c * size)));
}

/** Strict extras of `--profile vcol`: white baseColorFactor and in-range, normalized 4-influence skinning. */
export function validateVcolProfile(json, bin) {
  const errors = [];
  for (const [i, material] of (json.materials ?? []).entries()) {
    const factor = material.pbrMetallicRoughness?.baseColorFactor;
    if (factor && factor.some((v) => Math.abs(v - 1) > 1e-4)) {
      errors.push(`${material.name ?? `materials[${i}]`}: baseColorFactor ${JSON.stringify(factor)} must be white`);
    }
  }
  if ((json.extensionsUsed ?? []).includes('KHR_draco_mesh_compression')) errors.push('forbidden extension KHR_draco_mesh_compression');
  for (const [nodeIndex, node] of (json.nodes ?? []).entries()) {
    if (node.mesh === undefined) continue;
    const joints = json.skins?.[node.skin]?.joints?.length;
    for (const [p, prim] of (json.meshes?.[node.mesh]?.primitives ?? []).entries()) {
      const label = `node '${node.name ?? nodeIndex}' primitive ${p}`;
      const attrs = prim.attributes ?? {};
      if (attrs.JOINTS_1 !== undefined) errors.push(`${label}: more than 4 influences (JOINTS_1)`);
      if (attrs.JOINTS_0 === undefined) continue;
      if (joints === undefined) { errors.push(`${label}: JOINTS_0 without a skin`); continue; }
      const js = getAccessorRows(json, bin, attrs.JOINTS_0);
      const ws = getAccessorRows(json, bin, attrs.WEIGHTS_0);
      if (!js || !ws || js.length !== ws.length) { errors.push(`${label}: unreadable skin attributes`); continue; }
      const scale = { 5121: 255, 5123: 65535 }[json.accessors[attrs.WEIGHTS_0].componentType] ?? 1;
      if (js.some((row) => row.some((j) => j >= joints))) errors.push(`${label}: joint index out of range (skin has ${joints})`);
      if (ws.some((row) => Math.abs(row.reduce((a, b) => a + b, 0) / scale - 1) > 0.02)) errors.push(`${label}: weights do not sum to 1`);
    }
  }
  return errors;
}

/** `--profile pack`: third-party GLBs keep textures; only container and Godot-unsafe features are errors. */
export function validatePackGlb(json, bin = null) {
  const errors = [];
  const warnings = [];
  const extensions = new Set([...(json.extensionsUsed ?? []), ...(json.extensionsRequired ?? [])]);
  for (const ext of FORBIDDEN_EXTENSIONS) if (extensions.has(ext)) errors.push(`forbidden extension ${ext}`);
  if (!json.buffers?.length) errors.push('no buffers');
  for (const kind of ['buffers', 'images']) {
    for (const [i, entry] of (json[kind] ?? []).entries()) {
      if (entry.uri !== undefined && !entry.uri.startsWith('data:')) errors.push(`${kind}[${i}] external uri '${entry.uri}'`);
    }
  }
  if (bin && json.buffers?.[0] && json.buffers[0].uri === undefined && bin.length < json.buffers[0].byteLength) errors.push('BIN chunk shorter than buffers[0]');
  const summary = summarizeGlb(json, bin);
  if (summary.counts.primitives === 0) errors.push('no mesh primitives found');
  if (summary.counts.skins === 0) warnings.push('no skin');
  if (summary.counts.animations === 0) warnings.push('no animations');
  return { ok: errors.length === 0, errors, warnings, summary };
}

/**
 * Validate a GLB against the Bevy 0.20.1 + vertex-color-only asset contract.
 * @param {object} json parsed glTF JSON
 * @param {Buffer|null} bin embedded BIN chunk (used for duration fallback only)
 * @param {{requireColor0?: boolean}} [options]
 * @returns {{ok: boolean, errors: string[], warnings: string[], summary: object}}
 */
export function validateGlb(json, bin = null, options = {}) {
  const requireColor0 = options.requireColor0 !== false;
  const errors = [];
  const warnings = [];

  const declaredExtensions = new Set([
    ...(json.extensionsUsed ?? []),
    ...(json.extensionsRequired ?? []),
  ]);
  for (const ext of FORBIDDEN_EXTENSIONS) {
    if (declaredExtensions.has(ext)) {
      errors.push(
        `forbidden extension ${ext}: bevy_gltf 0.20.1 cannot load it ` +
          `(use gltfpack -noq and never -c/-cc/-cz)`,
      );
    }
  }
  for (const ext of json.extensionsRequired ?? []) {
    if (FORBIDDEN_EXTENSIONS.includes(ext)) continue;
    warnings.push(`extensionsRequired contains ${ext}: confirm bevy_gltf 0.20.1 supports it`);
  }

  if (!Array.isArray(json.buffers) || json.buffers.length === 0) {
    errors.push('no buffers: expected a self-contained binary GLB');
  } else {
    json.buffers.forEach((buffer, index) => {
      if (buffer.uri !== undefined) {
        errors.push(`buffers[${index}] uses uri '${buffer.uri}': GLB must be self-contained`);
      }
    });
    if (json.buffers.length > 1) {
      warnings.push(`buffers has ${json.buffers.length} entries; pipeline expects one embedded buffer`);
    }
  }

  const imageCount = (json.images ?? []).length;
  const textureCount = (json.textures ?? []).length;
  const samplerCount = (json.samplers ?? []).length;
  if (imageCount > 0 || textureCount > 0 || samplerCount > 0) {
    errors.push(
      `texture-free contract violated: images=${imageCount} textures=${textureCount} ` +
        `samplers=${samplerCount} (COLOR_0 is the only albedo source)`,
    );
  }
  for (const [index, material] of (json.materials ?? []).entries()) {
    const pbr = material.pbrMetallicRoughness ?? {};
    const name = material.name ?? `materials[${index}]`;
    if (pbr.baseColorTexture !== undefined) {
      errors.push(`${name}: baseColorTexture present; vertex-colored assets must stay texture-free`);
    }
    const factor = pbr.baseColorFactor;
    if (
      Array.isArray(factor) &&
      (Math.abs(factor[0] - 1) > 1e-4 || Math.abs(factor[1] - 1) > 1e-4 || Math.abs(factor[2] - 1) > 1e-4)
    ) {
      warnings.push(
        `${name}: baseColorFactor ${JSON.stringify(factor)} tints COLOR_0; keep it white [1,1,1,1]`,
      );
    }
  }

  const accessors = json.accessors ?? [];
  const nodes = json.nodes ?? [];
  let primitiveCount = 0;
  for (const [meshIndex, mesh] of (json.meshes ?? []).entries()) {
    for (const [primIndex, prim] of (mesh.primitives ?? []).entries()) {
      primitiveCount += 1;
      const attrs = prim.attributes ?? {};
      const label = `meshes[${meshIndex}] '${mesh.name ?? ''}' primitive ${primIndex}`;

      if (attrs.POSITION === undefined) errors.push(`${label}: missing POSITION`);
      if (attrs.NORMAL === undefined) warnings.push(`${label}: missing NORMAL (flat-lit fallback)`);

      for (const name of ['POSITION', 'NORMAL', 'TANGENT']) {
        const accessorIndex = attrs[name];
        if (accessorIndex === undefined) continue;
        const acc = accessors[accessorIndex];
        if (!acc) {
          errors.push(`${label}: ${name} references missing accessor ${accessorIndex}`);
          continue;
        }
        if (acc.componentType !== FLOAT) {
          errors.push(
            `${label}: ${name} accessor ${accessorIndex} has componentType ${acc.componentType}; ` +
              `expected FLOAT (5126) - quantized attributes need KHR_mesh_quantization, ` +
              `which bevy_gltf 0.20.1 does not support`,
          );
        }
      }

      if (attrs.COLOR_0 === undefined) {
        if (requireColor0) {
          errors.push(`${label}: missing COLOR_0 (vertex colors are the only albedo source)`);
        } else {
          warnings.push(`${label}: missing COLOR_0`);
        }
      }

      const hasJoints = attrs.JOINTS_0 !== undefined;
      const hasWeights = attrs.WEIGHTS_0 !== undefined;
      if (hasJoints !== hasWeights) {
        errors.push(`${label}: JOINTS_0 and WEIGHTS_0 must be present together`);
      }
      if (prim.mode !== undefined && prim.mode !== 4) {
        warnings.push(`${label}: primitive mode ${prim.mode} (expected TRIANGLES = 4)`);
      }
    }
  }
  if (primitiveCount === 0) errors.push('no mesh primitives found');

  const skins = json.skins ?? [];
  if (skins.length === 0) warnings.push('no skins: static mesh only (expected for animated characters)');
  for (const [skinIndex, skin] of skins.entries()) {
    const name = skin.name ?? `skins[${skinIndex}]`;
    if (!Array.isArray(skin.joints) || skin.joints.length === 0) {
      errors.push(`${name}: skin has no joints`);
    }
    if (skin.inverseBindMatrices === undefined) {
      warnings.push(`${name}: no inverseBindMatrices (identity bind assumed)`);
    }
    for (const jointNode of skin.joints ?? []) {
      if (!Number.isInteger(jointNode) || jointNode < 0 || jointNode >= nodes.length) {
        errors.push(`${name}: joint node ${jointNode} is out of range`);
      }
    }
  }

  const animations = json.animations ?? [];
  if (animations.length === 0) warnings.push('no embedded animations');
  for (const [animIndex, anim] of animations.entries()) {
    const label = `animations[${animIndex}] '${anim.name ?? ''}'`;
    if (!Array.isArray(anim.channels) || anim.channels.length === 0) {
      errors.push(`${label}: animation has no channels`);
    }
    for (const [channelIndex, channel] of (anim.channels ?? []).entries()) {
      const targetNode = channel.target?.node;
      if (!Number.isInteger(targetNode) || targetNode < 0 || targetNode >= nodes.length) {
        errors.push(`${label} channel ${channelIndex}: target node ${targetNode} is out of range`);
      }
      if (!channel.target?.path) {
        errors.push(`${label} channel ${channelIndex}: missing target.path`);
      }
      const sampler = anim.samplers?.[channel.sampler];
      if (!sampler) {
        errors.push(`${label} channel ${channelIndex}: references missing sampler ${channel.sampler}`);
      } else {
        for (const field of ['input', 'output']) {
          const accessorIndex = sampler[field];
          if (!Number.isInteger(accessorIndex) || accessorIndex < 0 || accessorIndex >= accessors.length) {
            errors.push(`${label} channel ${channelIndex}: sampler.${field} accessor ${accessorIndex} is invalid`);
          }
        }
        if (sampler.interpolation && !['LINEAR', 'STEP', 'CUBICSPLINE'].includes(sampler.interpolation)) {
          errors.push(`${label}: unsupported interpolation '${sampler.interpolation}'`);
        }
      }
    }
  }

  return { ok: errors.length === 0, errors, warnings, summary: summarizeGlb(json, bin) };
}
