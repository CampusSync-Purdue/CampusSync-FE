import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/*
 * The mascot's body, built as one continuous surface.
 *
 * An earlier version stacked capsules and spheres into a rig. However it was
 * shaded, it read as machinery, because that is what it was: separate solids
 * that slide past one another at every joint, each with its own silhouette.
 *
 * So the costume is described here as a signed distance field — a function
 * giving the distance to the nearest surface — of overlapping capsules and
 * ellipsoids combined with a *smooth* minimum. Where two parts meet, the
 * smooth minimum grows the fillet a seamstress would have sewn. Marching cubes
 * then walks a grid and extracts the single surface through it.
 *
 * One surface cannot be animated by rotating its parts, so the result is bound
 * to a skeleton: every vertex is weighted to the bones nearest it and deforms
 * with them, which is how a real character is driven.
 *
 * All of this runs once, when the celebration mounts, and takes a few hundred
 * milliseconds. That is affordable here because it happens after the booking
 * has already been confirmed, behind a canvas that fades in when it is ready.
 */

export const BONE_NAMES = [
  "root",
  "spine",
  "neck",
  "head",
  "earL",
  "earR",
  "trunk0",
  "trunk1",
  "trunk2",
  "trunk3",
  "trunk4",
  "trunk5",
  "trunk6",
  "trunk7",
  "shoulderL",
  "elbowL",
  "wristL",
  "shoulderR",
  "elbowR",
  "wristR",
  "hipL",
  "kneeL",
  "ankleL",
  "hipR",
  "kneeR",
  "ankleR",
] as const;

export type BoneName = (typeof BONE_NAMES)[number];

export type Rig = {
  geometry: THREE.BufferGeometry;
  skeleton: THREE.Skeleton;
  rootBone: THREE.Bone;
  bone: Record<BoneName, THREE.Bone>;
};

/** Grid resolution. Cost is cubic, so this is the one dial worth caring about. */
const RESOLUTION = 80;

/** The box the grid covers, in model units. The mascot stands about 4 tall. */
const CENTER: [number, number, number] = [0, 2.05, 0.12];
const EXTENT: [number, number, number] = [1.5, 2.1, 1.35];

/**
 * How far the arms are held out from the body in the bind pose.
 *
 * This is the reason characters are modelled in an A-pose. With the arms
 * hanging straight down they overlap the hips, the smooth union fuses them
 * into one mass, and raising an arm afterwards stretches that fused material
 * into a web between arm and waist. Held clear of the body, nothing fuses and
 * the shoulder is free to swing.
 */
const ARM_REST = 0.66;

const SHOULDER: [number, number, number] = [0.52, 2.52, 0];
const UPPER_ARM = 0.57;
const FOREARM = 0.53;

/** The three arm joints for one side, in the A-pose. */
function armJoints(side: number) {
  const dx = Math.sin(ARM_REST) * side;
  const dy = -Math.cos(ARM_REST);

  const shoulder: [number, number, number] = [SHOULDER[0] * side, SHOULDER[1], 0];
  const elbow: [number, number, number] = [
    shoulder[0] + dx * UPPER_ARM,
    shoulder[1] + dy * UPPER_ARM,
    0,
  ];
  const wrist: [number, number, number] = [
    elbow[0] + dx * FOREARM,
    elbow[1] + dy * FOREARM,
    0,
  ];

  return { shoulder, elbow, wrist };
}

const TRUNK_TOP: [number, number, number] = [0, 2.98, 0.6];
const TRUNK_STEP = 0.16;

/**
 * The curl each trunk link carries in the bind pose.
 *
 * A resting elephant trunk hangs roughly half the animal's shoulder height and
 * falls close to vertical, bending mostly near the tip. Spreading one uniform
 * angle across every link instead bows the whole thing into an even arc, which
 * is what made this read as a snout rather than a trunk: it was both too short
 * and curved in the wrong place.
 *
 * The curl is in the bind pose rather than applied at runtime because hanging
 * it straight down would put it within a few centimetres of the chest, close
 * enough for the smooth union to weld the two together — the same reason the
 * arms are held out in an A-pose.
 */
export const TRUNK_CURL = [-0.04, -0.05, -0.07, -0.09, -0.13, -0.2, -0.3, -0.4];

/** A little sideways drift, so it hangs like a limb rather than a pendulum. */
export const TRUNK_LEAN = [0.02, 0.025, 0.035, 0.045, 0.055, 0.07, 0.08, 0.08];

export const TRUNK_SEGMENTS = TRUNK_CURL.length;

/** How thick the trunk is at each joint: a strong taper, base to tip. */
function trunkRadius(i: number): number {
  return 0.19 - 0.125 * Math.pow(i / (TRUNK_SEGMENTS - 1), 0.9);
}

/** The trunk's joints, walked down the chain in its curled rest pose. */
function trunkJoints(): THREE.Vector3[] {
  const joints = [new THREE.Vector3(...TRUNK_TOP)];

  // Each link nests inside the one above, so the rotations compose. Tracking
  // the running rotation gives exactly the path the bone chain will take.
  const running = new THREE.Quaternion();
  const step = new THREE.Quaternion();
  const direction = new THREE.Vector3();

  for (let i = 0; i < TRUNK_SEGMENTS; i += 1) {
    step.setFromEuler(new THREE.Euler(TRUNK_CURL[i], 0, TRUNK_LEAN[i]));
    running.multiply(step);

    direction.set(0, -1, 0).applyQuaternion(running);
    joints.push(joints[i].clone().addScaledVector(direction, TRUNK_STEP));
  }

  return joints;
}

type Capsule = {
  kind: "capsule";
  a: [number, number, number];
  b: [number, number, number];
  r: number;
  k: number;
};

type Ellipsoid = {
  kind: "ellipsoid";
  c: [number, number, number];
  r: [number, number, number];
  k: number;
};

type Primitive = Capsule | Ellipsoid;

/**
 * Smooth minimum. `k` is the width of the blend: the larger it is, the more
 * generous the fillet where two parts meet.
 */
function smoothMin(a: number, b: number, k: number): number {
  const h = Math.min(1, Math.max(0, 0.5 + (0.5 * (b - a)) / k));
  return b * (1 - h) + a * h - k * h * (1 - h);
}

function capsuleDistance(
  px: number,
  py: number,
  pz: number,
  shape: Capsule,
): number {
  const [ax, ay, az] = shape.a;
  const [bx, by, bz] = shape.b;

  const abx = bx - ax;
  const aby = by - ay;
  const abz = bz - az;

  const apx = px - ax;
  const apy = py - ay;
  const apz = pz - az;

  const lengthSquared = abx * abx + aby * aby + abz * abz;
  let t = 0;

  if (lengthSquared > 1e-9) {
    t = (apx * abx + apy * aby + apz * abz) / lengthSquared;
    t = Math.min(1, Math.max(0, t));
  }

  const dx = apx - abx * t;
  const dy = apy - aby * t;
  const dz = apz - abz * t;

  return Math.sqrt(dx * dx + dy * dy + dz * dz) - shape.r;
}

/**
 * Distance to an ellipsoid. This is the usual bounded approximation rather
 * than the exact distance, which has no closed form; near the surface, where
 * marching cubes looks, it is accurate enough.
 */
function ellipsoidDistance(
  px: number,
  py: number,
  pz: number,
  shape: Ellipsoid,
): number {
  const dx = px - shape.c[0];
  const dy = py - shape.c[1];
  const dz = pz - shape.c[2];

  const [rx, ry, rz] = shape.r;

  const nx = dx / rx;
  const ny = dy / ry;
  const nz = dz / rz;
  const k0 = Math.sqrt(nx * nx + ny * ny + nz * nz);

  if (k0 < 1e-6) {
    return -Math.min(rx, ry, rz);
  }

  const mx = dx / (rx * rx);
  const my = dy / (ry * ry);
  const mz = dz / (rz * rz);
  const k1 = Math.sqrt(mx * mx + my * my + mz * mz);

  return (k0 * (k0 - 1)) / k1;
}

function distanceTo(px: number, py: number, pz: number, shape: Primitive): number {
  return shape.kind === "capsule"
    ? capsuleDistance(px, py, pz, shape)
    : ellipsoidDistance(px, py, pz, shape);
}

function boundsOf(shape: Primitive): [number, number, number, number, number, number] {
  const pad = shape.k * 3 + 0.12;

  if (shape.kind === "capsule") {
    const [ax, ay, az] = shape.a;
    const [bx, by, bz] = shape.b;
    const r = shape.r + pad;

    return [
      Math.min(ax, bx) - r,
      Math.min(ay, by) - r,
      Math.min(az, bz) - r,
      Math.max(ax, bx) + r,
      Math.max(ay, by) + r,
      Math.max(az, bz) + r,
    ];
  }

  const [cx, cy, cz] = shape.c;
  const [rx, ry, rz] = shape.r;

  return [
    cx - rx - pad,
    cy - ry - pad,
    cz - rz - pad,
    cx + rx + pad,
    cy + ry + pad,
    cz + rz + pad,
  ];
}

/** The costume, in its bind pose: legs straight, arms down, trunk hanging. */
function buildPrimitives(): Primitive[] {
  const parts: Primitive[] = [];

  // Torso. The chest and pelvis are separate masses joined by a waist, which
  // gives the suit a waistline instead of one undifferentiated barrel.
  parts.push({ kind: "ellipsoid", c: [0, 2.26, 0], r: [0.53, 0.5, 0.38], k: 0.14 });
  parts.push({ kind: "ellipsoid", c: [0, 1.63, 0], r: [0.45, 0.36, 0.37], k: 0.14 });
  parts.push({
    kind: "capsule",
    a: [0, 1.78, 0],
    b: [0, 2.08, 0],
    r: 0.4,
    k: 0.16,
  });

  // A belly, slightly proud of the chest, the way a padded suit sits.
  parts.push({ kind: "ellipsoid", c: [0, 1.92, 0.07], r: [0.36, 0.28, 0.32], k: 0.18 });

  for (const side of [-1, 1]) {
    // Shoulder cap, then the arm as two capsules held out in the A-pose.
    const arm = armJoints(side);

    parts.push({
      kind: "ellipsoid",
      c: [0.46 * side, 2.48, 0],
      r: [0.21, 0.2, 0.21],
      k: 0.1,
    });
    parts.push({ kind: "capsule", a: arm.shoulder, b: arm.elbow, r: 0.17, k: 0.08 });
    parts.push({ kind: "capsule", a: arm.elbow, b: arm.wrist, r: 0.152, k: 0.08 });

    // Legs. The thigh is thicker where it meets the hip.
    parts.push({
      kind: "capsule",
      a: [0.25 * side, 1.58, 0],
      b: [0.25 * side, 0.9, 0],
      r: 0.19,
      k: 0.13,
    });
    parts.push({
      kind: "capsule",
      a: [0.25 * side, 0.9, 0],
      b: [0.25 * side, 0.32, 0],
      r: 0.16,
      k: 0.11,
    });
  }

  // Neck and head.
  parts.push({
    kind: "capsule",
    a: [0, 2.68, 0],
    b: [0, 2.98, 0],
    r: 0.2,
    k: 0.14,
  });
  parts.push({ kind: "ellipsoid", c: [0, 3.3, 0], r: [0.6, 0.57, 0.57], k: 0.13 });
  parts.push({ kind: "ellipsoid", c: [0, 3.58, 0.06], r: [0.43, 0.3, 0.4], k: 0.14 });

  // The brow ridge an elephant's skull carries above the trunk.
  parts.push({ kind: "ellipsoid", c: [0, 3.42, 0.4], r: [0.34, 0.2, 0.22], k: 0.1 });

  // Cheeks and the muzzle the trunk grows out of.
  parts.push({ kind: "ellipsoid", c: [0, 3.06, 0.34], r: [0.31, 0.27, 0.26], k: 0.12 });

  for (const side of [-1, 1]) {
    parts.push({
      kind: "ellipsoid",
      c: [0.33 * side, 3.18, 0.28],
      r: [0.21, 0.19, 0.19],
      k: 0.12,
    });

    // Ears: broad, thin and swept back off the skull.
    parts.push({
      kind: "ellipsoid",
      c: [0.6 * side, 3.36, -0.1],
      r: [0.1, 0.36, 0.34],
      k: 0.09,
    });
    parts.push({
      kind: "capsule",
      a: [0.46 * side, 3.4, -0.02],
      b: [0.58 * side, 3.38, -0.08],
      r: 0.1,
      k: 0.1,
    });
  }

  // The trunk, already curled forward so it never touches the chest. A small
  // blend keeps it from reaching for whatever it passes.
  const trunk = trunkJoints();

  for (let i = 0; i < TRUNK_SEGMENTS; i += 1) {
    parts.push({
      kind: "capsule",
      a: trunk[i].toArray(),
      b: trunk[i + 1].toArray(),
      r: trunkRadius(i),
      k: 0.05,
    });
  }

  return parts;
}

/** Bone segments used only for weighting: where each bone's influence lives. */
type Segment = {
  name: BoneName;
  a: THREE.Vector3;
  b: THREE.Vector3;
  /**
   * How much of this bone's influence a point may receive, by where it sits.
   *
   * Distance alone is not enough. A point in the armpit is nearly as close to
   * the arm as to the ribs, so pure distance weighting hands it half to the
   * shoulder — and raising the arm then stretches the torso out into a web.
   * The gate says a limb owns only points genuinely out on that limb.
   */
  gate?: (x: number, y: number, z: number) => number;
};

function ramp(edge0: number, edge1: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

function buildSegments(): Segment[] {
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  const segments: Segment[] = [
    { name: "root", a: v(0, 1.5, 0), b: v(0, 1.85, 0) },
    { name: "spine", a: v(0, 1.95, 0), b: v(0, 2.62, 0) },
    { name: "neck", a: v(0, 2.68, 0), b: v(0, 2.95, 0) },
    { name: "head", a: v(0, 2.98, 0), b: v(0, 3.7, 0) },
  ];

  for (const [side, suffix] of [
    [-1, "L"],
    [1, "R"],
  ] as const) {
    const arm = armJoints(side);

    // Arms own only what lies outside the torso's own width. Reaching any
    // further in, a raised arm takes a share of the waist with it and tips the
    // whole body — which shows up as a kit hem that will not sit level.
    const armGate = (x: number) => ramp(0.52, 0.7, x * side);
    const legGate = (x: number, y: number) =>
      ramp(0.0, 0.14, x * side) * (1 - ramp(1.6, 1.84, y));

    segments.push(
      {
        name: `shoulder${suffix}`,
        a: v(...arm.shoulder),
        b: v(...arm.elbow),
        gate: armGate,
      },
      {
        name: `elbow${suffix}`,
        a: v(...arm.elbow),
        b: v(...arm.wrist),
        gate: armGate,
      },
      {
        name: `hip${suffix}`,
        a: v(0.25 * side, 1.56, 0),
        b: v(0.25 * side, 0.9, 0),
        gate: legGate,
      },
      {
        name: `knee${suffix}`,
        a: v(0.25 * side, 0.9, 0),
        b: v(0.25 * side, 0.32, 0),
        gate: legGate,
      },
      {
        name: `ear${suffix}`,
        a: v(0.5 * side, 3.38, -0.04),
        b: v(0.66 * side, 3.34, -0.14),
        gate: (x: number) => ramp(0.36, 0.5, x * side),
      },
    );
  }

  const trunk = trunkJoints();

  for (let i = 0; i < TRUNK_SEGMENTS; i += 1) {
    segments.push({
      name: `trunk${i}` as BoneName,
      a: trunk[i],
      b: trunk[i + 1],
    });
  }

  return segments;
}

function distanceToSegment(
  px: number,
  py: number,
  pz: number,
  segment: Segment,
): number {
  const abx = segment.b.x - segment.a.x;
  const aby = segment.b.y - segment.a.y;
  const abz = segment.b.z - segment.a.z;

  const apx = px - segment.a.x;
  const apy = py - segment.a.y;
  const apz = pz - segment.a.z;

  const lengthSquared = abx * abx + aby * aby + abz * abz;
  let t = 0;

  if (lengthSquared > 1e-9) {
    t = (apx * abx + apy * aby + apz * abz) / lengthSquared;
    t = Math.min(1, Math.max(0, t));
  }

  const dx = apx - abx * t;
  const dy = apy - aby * t;
  const dz = apz - abz * t;

  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/** The skeleton, in the same rest pose the distance field was written in. */
function buildSkeleton(): { rootBone: THREE.Bone; bone: Record<BoneName, THREE.Bone> } {
  const bone = {} as Record<BoneName, THREE.Bone>;

  for (const name of BONE_NAMES) {
    bone[name] = new THREE.Bone();
    bone[name].name = name;
  }

  function place(name: BoneName, parent: BoneName | null, x: number, y: number, z: number) {
    bone[name].position.set(x, y, z);
    if (parent) bone[parent].add(bone[name]);
  }

  place("root", null, 0, 1.56, 0);
  place("spine", "root", 0, 0.69, 0);
  place("neck", "spine", 0, 0.53, 0);
  place("head", "neck", 0, 0.52, 0);

  for (const [side, suffix] of [
    [-1, "L"],
    [1, "R"],
  ] as const) {
    place(`ear${suffix}`, "head", 0.56 * side, 0.08, -0.06);
    place(`shoulder${suffix}`, "spine", SHOULDER[0] * side, 0.27, 0);
    bone[`shoulder${suffix}`].rotation.z = ARM_REST * side;
    place(`elbow${suffix}`, `shoulder${suffix}`, 0, -UPPER_ARM, 0);
    place(`wrist${suffix}`, `elbow${suffix}`, 0, -FOREARM, 0);
    place(`hip${suffix}`, "root", 0.25 * side, 0, 0);
    place(`knee${suffix}`, `hip${suffix}`, 0, -0.66, 0);
    place(`ankle${suffix}`, `knee${suffix}`, 0, -0.58, 0);
  }

  // The trunk hangs off the head as a chain, each link on the one above.
  place("trunk0", "head", TRUNK_TOP[0], TRUNK_TOP[1] - 3.3, TRUNK_TOP[2]);

  for (let i = 1; i < TRUNK_SEGMENTS; i += 1) {
    place(`trunk${i}` as BoneName, `trunk${i - 1}` as BoneName, 0, -TRUNK_STEP, 0);
  }

  for (let i = 0; i < TRUNK_SEGMENTS; i += 1) {
    bone[`trunk${i}` as BoneName].rotation.set(TRUNK_CURL[i], 0, TRUNK_LEAN[i]);
  }

  return { rootBone: bone.root, bone };
}

/**
 * Builds the body mesh and the skeleton it is bound to.
 *
 * The returned geometry is already welded and weighted; the caller only has to
 * make a SkinnedMesh from it and animate the bones.
 */
export function buildMastodonRig(): Rig {
  const primitives = buildPrimitives();

  const size = RESOLUTION;
  const size2 = size * size;
  const half = size / 2;

  // Signed distance at every grid point, smooth-unioned primitive by
  // primitive. Each one only touches the cells inside its own bounds, which
  // keeps this linear in the volume the mascot actually occupies.
  const distance = new Float32Array(size * size * size).fill(1e3);

  const toGrid = (value: number, axis: number) =>
    ((value - CENTER[axis]) / EXTENT[axis]) * half + half;
  const toModel = (index: number, axis: number) =>
    CENTER[axis] + ((index - half) / half) * EXTENT[axis];

  for (const shape of primitives) {
    const [minX, minY, minZ, maxX, maxY, maxZ] = boundsOf(shape);

    const x0 = Math.max(0, Math.floor(toGrid(minX, 0)));
    const x1 = Math.min(size - 1, Math.ceil(toGrid(maxX, 0)));
    const y0 = Math.max(0, Math.floor(toGrid(minY, 1)));
    const y1 = Math.min(size - 1, Math.ceil(toGrid(maxY, 1)));
    const z0 = Math.max(0, Math.floor(toGrid(minZ, 2)));
    const z1 = Math.min(size - 1, Math.ceil(toGrid(maxZ, 2)));

    for (let gz = z0; gz <= z1; gz += 1) {
      const pz = toModel(gz, 2);
      const zOffset = size2 * gz;

      for (let gy = y0; gy <= y1; gy += 1) {
        const py = toModel(gy, 1);
        const yOffset = zOffset + size * gy;

        for (let gx = x0; gx <= x1; gx += 1) {
          const px = toModel(gx, 0);
          const index = yOffset + gx;

          distance[index] = smoothMin(
            distance[index],
            distanceTo(px, py, pz, shape),
            shape.k,
          );
        }
      }
    }
  }

  // Marching cubes wants "inside" to be the larger value, so the field is the
  // negated distance and the surface sits at zero.
  // Keep our own handle on the material: MarchingCubes extends Mesh, whose
  // `material` is typed as one material or several.
  const scratchMaterial = new THREE.MeshBasicMaterial();
  const marching = new MarchingCubes(size, scratchMaterial, false, false, 200000);
  marching.isolation = 0;

  for (let i = 0; i < distance.length; i += 1) {
    marching.field[i] = -distance[i];
  }

  marching.update();

  // `count` is the vertex count; the arrays hold three floats per vertex.
  const floatCount = marching.count * 3;
  const positions = new Float32Array(floatCount);
  const normals = new Float32Array(floatCount);

  // Marching cubes works in a cube from -1 to 1; the grid is stretched to the
  // mascot's proportions, so positions scale by the extents and normals by
  // their reciprocal, as normals do under a non-uniform scale.
  for (let i = 0; i < floatCount; i += 3) {
    positions[i] = CENTER[0] + marching.positionArray[i] * EXTENT[0];
    positions[i + 1] = CENTER[1] + marching.positionArray[i + 1] * EXTENT[1];
    positions[i + 2] = CENTER[2] + marching.positionArray[i + 2] * EXTENT[2];

    const nx = marching.normalArray[i] / EXTENT[0];
    const ny = marching.normalArray[i + 1] / EXTENT[1];
    const nz = marching.normalArray[i + 2] / EXTENT[2];
    const length = Math.hypot(nx, ny, nz) || 1;

    normals[i] = nx / length;
    normals[i + 1] = ny / length;
    normals[i + 2] = nz / length;
  }

  marching.geometry.dispose();
  scratchMaterial.dispose();

  let geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.BufferAttribute(normals, 3));

  // Marching cubes emits loose triangles; welding them cuts the vertex count
  // several-fold, which matters because the fur shells redraw this mesh.
  geometry = mergeVertices(geometry, 1e-4);

  const { rootBone, bone } = buildSkeleton();
  const segments = buildSegments();

  // Skin weights: each vertex follows the four bones whose segments pass
  // closest to it, falling off sharply enough that a joint bends rather than
  // dragging the whole body with it.
  const vertexCount = geometry.attributes.position.count;
  const skinIndices = new Uint16Array(vertexCount * 4);
  const skinWeights = new Float32Array(vertexCount * 4);
  const position = geometry.attributes.position;

  const boneIndexOf = new Map<BoneName, number>();
  BONE_NAMES.forEach((name, index) => boneIndexOf.set(name, index));

  const segmentBone = segments.map((segment) => boneIndexOf.get(segment.name) ?? 0);
  const scores = new Float64Array(segments.length);
  const order = new Int32Array(segments.length);

  for (let v = 0; v < vertexCount; v += 1) {
    const px = position.getX(v);
    const py = position.getY(v);
    const pz = position.getZ(v);

    for (let i = 0; i < segments.length; i += 1) {
      const segment = segments[i];
      const gate = segment.gate ? segment.gate(px, py, pz) : 1;

      if (gate <= 0) {
        scores[i] = 0;
        order[i] = i;
        continue;
      }

      const d = distanceToSegment(px, py, pz, segment);
      scores[i] = gate / Math.pow(d + 0.03, 6);
      order[i] = i;
    }

    // Partial selection of the four strongest, which is cheaper and clearer
    // than sorting every bone for every vertex.
    for (let slot = 0; slot < 4; slot += 1) {
      let best = slot;
      for (let i = slot + 1; i < order.length; i += 1) {
        if (scores[order[i]] > scores[order[best]]) best = i;
      }
      const swap = order[slot];
      order[slot] = order[best];
      order[best] = swap;
    }

    let total = 0;
    for (let i = 0; i < 4; i += 1) {
      total += scores[order[i]];
    }

    for (let i = 0; i < 4; i += 1) {
      skinIndices[v * 4 + i] = segmentBone[order[i]];
      skinWeights[v * 4 + i] = total > 0 ? scores[order[i]] / total : i === 0 ? 1 : 0;
    }
  }

  geometry.setAttribute("skinIndex", new THREE.BufferAttribute(skinIndices, 4));
  geometry.setAttribute("skinWeight", new THREE.BufferAttribute(skinWeights, 4));

  // The skeleton's inverse bind matrices are taken from the bones where they
  // stand now, which is the pose the distance field was written in.
  rootBone.updateMatrixWorld(true);

  const skeleton = new THREE.Skeleton(BONE_NAMES.map((name) => bone[name]));

  return { geometry, skeleton, rootBone, bone };
}
