// Rig math + humanoid bone-role resolution shared by extract-rig.mjs and anim.mjs.
// Pure JS, no dependencies. Quaternions are glTF order [x, y, z, w]; matrices are
// column-major 4x4 arrays (glTF convention).

export const ROLE_KEYS = [
  'hips',
  'spine',
  'chest',
  'neck',
  'head',
  'leftUpperArm',
  'rightUpperArm',
  'leftForearm',
  'rightForearm',
  'leftHand',
  'rightHand',
  'leftThigh',
  'rightThigh',
  'leftShin',
  'rightShin',
  'leftFoot',
  'rightFoot',
  'leftToe',
  'rightToe',
];

export function r6(value) {
  const rounded = Number(Number(value).toFixed(6));
  return Object.is(rounded, -0) ? 0 : rounded;
}

export function roundArray(values, digits = 6) {
  const scale = 10 ** digits;
  return values.map((v) => {
    const rounded = Math.round(Number(v) * scale) / scale;
    return Object.is(rounded, -0) ? 0 : rounded;
  });
}

export function normalizeDegrees(degrees) {
  return (degrees + 540) % 360 - 180;
}

// ---------------------------------------------------------------------------
// Quaternion helpers
// ---------------------------------------------------------------------------

export function qNormalize(q) {
  const len = Math.hypot(q[0], q[1], q[2], q[3]);
  if (!Number.isFinite(len) || len < 1e-12) return [0, 0, 0, 1];
  return [q[0] / len, q[1] / len, q[2] / len, q[3] / len];
}

/** Hamilton product a * b (apply b first, then a). */
export function qMul(a, b) {
  const [ax, ay, az, aw] = a;
  const [bx, by, bz, bw] = b;
  return [
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
    aw * bw - ax * bx - ay * by - az * bz,
  ];
}

export function qFromAxisAngle(axis, radians) {
  const len = Math.hypot(axis[0], axis[1], axis[2]) || 1;
  const s = Math.sin(radians / 2);
  return [(axis[0] / len) * s, (axis[1] / len) * s, (axis[2] / len) * s, Math.cos(radians / 2)];
}

/**
 * Bone-local delta rotation from `[degX, degY, degZ]`: rotate about the bone's
 * own X, then Y, then Z axis. Applied as restRotation * delta, so the axes are
 * the rest-pose local axes of that bone.
 */
export function deltaQuatFromDegrees(rotDeg = [0, 0, 0]) {
  const [rx, ry, rz] = rotDeg.map((d) => ((Number(d) || 0) * Math.PI) / 180);
  const qx = qFromAxisAngle([1, 0, 0], rx);
  const qy = qFromAxisAngle([0, 1, 0], ry);
  const qz = qFromAxisAngle([0, 0, 1], rz);
  return qNormalize(qMul(qz, qMul(qy, qx)));
}

// ---------------------------------------------------------------------------
// Matrix helpers (column-major 4x4)
// ---------------------------------------------------------------------------

export function composeTRS(translation, rotation, scale = [1, 1, 1]) {
  const [x, y, z, w] = qNormalize(rotation);
  const [sx, sy, sz] = scale;
  const x2 = x + x;
  const y2 = y + y;
  const z2 = z + z;
  const xx = x * x2;
  const xy = x * y2;
  const xz = x * z2;
  const yy = y * y2;
  const yz = y * z2;
  const zz = z * z2;
  const wx = w * x2;
  const wy = w * y2;
  const wz = w * z2;
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    translation[0], translation[1], translation[2], 1,
  ];
}

export function mat4Mul(a, b) {
  const out = new Array(16);
  for (let c = 0; c < 4; c += 1) {
    for (let r = 0; r < 4; r += 1) {
      out[c * 4 + r] =
        a[r] * b[c * 4] +
        a[4 + r] * b[c * 4 + 1] +
        a[8 + r] * b[c * 4 + 2] +
        a[12 + r] * b[c * 4 + 3];
    }
  }
  return out;
}

export const IDENTITY_MAT4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/** Decompose a column-major 4x4 matrix into `{ translation, rotation, scale }`. */
export function decomposeMatrix(m) {
  const translation = [m[12], m[13], m[14]];
  let sx = Math.hypot(m[0], m[1], m[2]);
  const sy = Math.hypot(m[4], m[5], m[6]);
  const sz = Math.hypot(m[8], m[9], m[10]);
  const det =
    m[0] * (m[5] * m[10] - m[6] * m[9]) -
    m[4] * (m[1] * m[10] - m[2] * m[9]) +
    m[8] * (m[1] * m[6] - m[2] * m[5]);
  if (det < 0) sx = -sx;

  const safe = (v) => (Math.abs(v) < 1e-12 ? 1 : v);
  const r00 = m[0] / safe(sx);
  const r10 = m[1] / safe(sx);
  const r20 = m[2] / safe(sx);
  const r01 = m[4] / safe(sy);
  const r11 = m[5] / safe(sy);
  const r21 = m[6] / safe(sy);
  const r02 = m[8] / safe(sz);
  const r12 = m[9] / safe(sz);
  const r22 = m[10] / safe(sz);

  const trace = r00 + r11 + r22;
  let x;
  let y;
  let z;
  let w;
  if (trace > 0) {
    const s = Math.sqrt(trace + 1) * 2;
    w = 0.25 * s;
    x = (r21 - r12) / s;
    y = (r02 - r20) / s;
    z = (r10 - r01) / s;
  } else if (r00 > r11 && r00 > r22) {
    const s = Math.sqrt(1 + r00 - r11 - r22) * 2;
    w = (r21 - r12) / s;
    x = 0.25 * s;
    y = (r01 + r10) / s;
    z = (r02 + r20) / s;
  } else if (r11 > r22) {
    const s = Math.sqrt(1 + r11 - r00 - r22) * 2;
    w = (r02 - r20) / s;
    x = (r01 + r10) / s;
    y = 0.25 * s;
    z = (r12 + r21) / s;
  } else {
    const s = Math.sqrt(1 + r22 - r00 - r11) * 2;
    w = (r10 - r01) / s;
    x = (r02 + r20) / s;
    y = (r12 + r21) / s;
    z = 0.25 * s;
  }
  return {
    translation,
    rotation: qNormalize([x, y, z, w]),
    scale: [sx, sy, sz],
  };
}

/** Local rest transform of a glTF node (`matrix` wins over TRS when both exist). */
export function nodeRestLocal(node) {
  if (Array.isArray(node.matrix) && node.matrix.length === 16) {
    return decomposeMatrix(node.matrix);
  }
  return {
    translation: [...(node.translation ?? [0, 0, 0])],
    rotation: qNormalize(node.rotation ?? [0, 0, 0, 1]),
    scale: [...(node.scale ?? [1, 1, 1])],
  };
}

/** Map every glTF node index to its parent node index (or -1). */
export function buildParentMap(nodes) {
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((node, index) => {
    for (const child of node.children ?? []) {
      if (Number.isInteger(child) && child >= 0 && child < nodes.length) parent[child] = index;
    }
  });
  return parent;
}

// ---------------------------------------------------------------------------
// Bone-role resolution
// ---------------------------------------------------------------------------

export function cleanBoneName(name) {
  return String(name)
    .split(/[:|]/)
    .pop()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function sideOf(name, clean) {
  const lower = String(name).toLowerCase();
  const left =
    clean.includes('left') || /(^|[._\-\s])l($|[._\-\s0-9])/.test(lower);
  const right =
    clean.includes('right') || /(^|[._\-\s])r($|[._\-\s0-9])/.test(lower);
  if (left === right) return null;
  return left ? 'left' : 'right';
}

/**
 * Heuristically map humanoid role names to bone nodes.
 * @param {{name: string, node: number}[]} joints rig joints (node = glTF node index)
 * @returns {{roles: Record<string, number|null>, names: Record<string, string|null>, unresolved: string[]}}
 */
export function resolveBoneRoles(joints) {
  const entries = joints.map((joint) => ({
    name: joint.name,
    node: joint.node,
    clean: cleanBoneName(joint.name),
    side: sideOf(joint.name, cleanBoneName(joint.name)),
  }));

  const roles = {};
  const names = {};
  for (const role of ROLE_KEYS) {
    roles[role] = null;
    names[role] = null;
  }

  const pick = (role, predicate) => {
    const matches = entries.filter(predicate);
    if (matches.length === 0) return;
    // Shortest cleaned name is usually the most proximal / least variant-specific bone.
    matches.sort((a, b) => a.clean.length - b.clean.length || a.name.localeCompare(b.name));
    roles[role] = matches[0].node;
    names[role] = matches[0].name;
  };

  const onSide = (s) => (entry) => entry.side === s;

  // Spine chain first (special ordering by numeric suffix).
  const spineEntries = entries
    .filter((entry) => /spine\d*$/.test(entry.clean))
    .sort((a, b) => {
      const na = Number((a.clean.match(/spine(\d*)$/) ?? [0, 0])[1] || 0);
      const nb = Number((b.clean.match(/spine(\d*)$/) ?? [0, 0])[1] || 0);
      return na - nb || a.clean.length - b.clean.length;
    });
  if (spineEntries.length > 0) {
    roles.spine = spineEntries[0].node;
    names.spine = spineEntries[0].name;
  }

  pick('hips', (e) => /(hips?|pelvis)$/.test(e.clean));
  pick('chest', (e) => /(chest|upperchest)$/.test(e.clean));
  if (roles.chest === null && spineEntries.length >= 2) {
    const last = spineEntries[spineEntries.length - 1];
    roles.chest = last.node;
    names.chest = last.name;
  }
  pick('neck', (e) => /neck$/.test(e.clean));
  pick('head', (e) => /head$/.test(e.clean));

  for (const s of ['left', 'right']) {
    const sided = onSide(s);
    pick(`${s}UpperArm`, (e) => sided(e) && /arm$/.test(e.clean) && !/(forearm|lowerarm)$/.test(e.clean));
    pick(`${s}Forearm`, (e) => sided(e) && /(forearm|lowerarm)$/.test(e.clean));
    pick(`${s}Hand`, (e) => sided(e) && /hand$/.test(e.clean));
    pick(`${s}Thigh`, (e) => sided(e) && /(thigh|upleg|upperleg)$/.test(e.clean));
    pick(
      `${s}Shin`,
      (e) => sided(e) && (/(shin|calf|lowerleg)$/.test(e.clean) || e.clean.endsWith(`${s}leg`)),
    );
    pick(`${s}Foot`, (e) => sided(e) && /foot$/.test(e.clean));
    pick(`${s}Toe`, (e) => sided(e) && /toe(base|end|tip)?$/.test(e.clean));
  }

  return {
    roles,
    names,
    unresolved: ROLE_KEYS.filter((role) => roles[role] === null),
  };
}
