import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import {
  TRUNK_CURL,
  TRUNK_LEAN,
  TRUNK_SEGMENTS,
  buildMastodonRig,
} from "./mastodonBody";

/*
 * Don, Purdue Fort Wayne's mastodon — the costume rather than the animal: a
 * mascot performer on two legs who walks on and throws both arms up.
 *
 * The body itself is built in mastodonBody.ts as a single surface bound to a
 * skeleton. This module dresses it, lights it, hangs the pieces a costume
 * genuinely has as separate parts (head eyes, tusks, paws, boots) off the
 * bones, and animates it.
 *
 * Reached only through a dynamic import, so three.js stays out of the initial
 * bundle.
 */

const FUR = 0x6b6873;
const FUR_DARK = 0x45434c;
const SHEEN = 0x8d8895;
const IVORY = 0xf2ece1;
const KIT = 0x121216;
/** Purdue's old gold. */
const KIT_TRIM = 0xceb888;
const SCLERA = 0xf6f3ec;
const PUPIL = 0x120f0d;

const CONFETTI_COLORS = [
  0xceb888, 0xf6d867, 0xffffff, 0xe4572e, 0x3fa7d6, 0x59cd90, 0xa06cd5, 0xf25f5c,
];

const FUR_LAYERS = 5;
const FUR_LENGTH = 0.042;
/** Strands per unit, as the fur mask is a hash of position. */
const FUR_DENSITY = 155;

/** Where he settles once he has turned: near head-on, so the pose reads. */
const FINAL_FACING = 0.17;

const WALK_END = 2;
const TURN_END = 2.5;
const POSE_END = 3.15;
/** Repeat bursts, so the confetti is still falling when the page is read. */
const BURSTS = [3.05, 6.4, 9.8];
/** The loop parks itself here; a confirmation page should not spin forever. */
const STOP_AT = 18;

const CONFETTI_COUNT = 170;

export type MastodonScene = { dispose: () => void };

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Linear-space components, as a shader literal. three stores colour linear. */
function glslColor(hex: number): string {
  const c = new THREE.Color(hex);
  return `vec3(${c.r.toFixed(4)}, ${c.g.toFixed(4)}, ${c.b.toFixed(4)})`;
}

/*
 * The kit, as a function of position on the body.
 *
 * This was vertex colours first, which came out ragged: the surface has
 * roughly 0.05-unit triangles, so a garment edge had only a vertex or two to
 * turn in and interpolated into a zigzag. Evaluated per fragment instead, the
 * hem is exactly as sharp as the pixels allow, and the fur shells can clip
 * themselves against the same edge.
 *
 * It stops below the shoulder caps, which is the one height where the torso
 * and the arm are too close together to tell apart by position alone.
 */
const KIT_GLSL = `
float campusKit(vec3 p) {
  return smoothstep(1.26, 1.30, p.y)
       * (1.0 - smoothstep(2.32, 2.36, p.y))
       * (1.0 - smoothstep(0.55, 0.58, abs(p.x)))
       // The trunk passes down the front of the chest. It is not clothing.
       * (1.0 - smoothstep(0.44, 0.52, p.z));
}
float campusBand(vec3 p) {
  return smoothstep(1.745, 1.765, p.y) * (1.0 - smoothstep(1.795, 1.815, p.y));
}
`;

/** The wordmark across the chest, drawn once into a canvas. */
function jerseyTexture(): THREE.Texture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 112;

  const context = canvas.getContext("2d");

  if (context) {
    context.clearRect(0, 0, 256, 112);
    context.fillStyle = "#ffffff";
    context.font = 'bold 64px "Helvetica Neue", Helvetica, Arial, sans-serif';
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText("PFW", 128, 58);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.ClampToEdgeWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;

  return texture;
}

export function createMastodonScene(host: HTMLElement): MastodonScene {
  const scene = new THREE.Scene();

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0.45, 2.05, 7.5);
  camera.lookAt(0, 1.95, 0);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.95;

  const canvas = renderer.domElement;
  canvas.style.width = "100%";
  canvas.style.height = "100%";
  canvas.style.display = "block";
  canvas.style.opacity = "0";
  canvas.style.transition = "opacity 420ms ease-out";
  host.appendChild(canvas);

  // Image-based lighting. Bounced light off a room does more for a plush
  // surface than another lamp would.
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.34;

  const key = new THREE.DirectionalLight(0xfff6e8, 1.5);
  key.position.set(3.6, 6.5, 4.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0008;
  key.shadow.normalBias = 0.02;
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 24;
  key.shadow.camera.left = -6;
  key.shadow.camera.right = 6;
  key.shadow.camera.top = 7;
  key.shadow.camera.bottom = -2;
  scene.add(key);

  const rim = new THREE.DirectionalLight(0xbcd0ff, 0.75);
  rim.position.set(-4.5, 3.5, -4);
  scene.add(rim);

  const fill = new THREE.DirectionalLight(0xffffff, 0.3);
  fill.position.set(-1.5, 1.8, 6);
  scene.add(fill);

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 50),
    new THREE.ShadowMaterial({ opacity: 0.22 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ---- Body -------------------------------------------------------------
  const rig = buildMastodonRig();
  const bodyMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    roughness: 0.95,
    metalness: 0,
    sheen: 0.6,
    sheenRoughness: 0.9,
    sheenColor: new THREE.Color(SHEEN),
  });

  const jersey = jerseyTexture();

  bodyMaterial.onBeforeCompile = (shader) => {
    shader.uniforms.uJersey = { value: jersey };

    shader.vertexShader =
      "varying vec3 vSuitPos;\n" +
      shader.vertexShader.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n\tvSuitPos = position;",
      );

    shader.fragmentShader =
      `varying vec3 vSuitPos;\nuniform sampler2D uJersey;\n${KIT_GLSL}` +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
  float fabric = campusKit(vSuitPos);
  vec3 suit = mix(${glslColor(FUR)}, ${glslColor(KIT)}, fabric);
  suit = mix(suit, ${glslColor(KIT_TRIM)}, campusBand(vSuitPos) * fabric);

  // The wordmark, projected flat onto the chest. The body has no usable UVs —
  // it came out of marching cubes — so position stands in for them, which is
  // fine over a patch this small and this nearly flat.
  //
  // It sits on the left of the chest rather than across the middle because the
  // trunk hangs straight down the centre and was covering the last letter.
  vec2 mark = vec2((vSuitPos.x + 0.43) / 0.33, (vSuitPos.y - 1.95) / 0.145);
  float onChest = smoothstep(0.08, 0.17, vSuitPos.z)
                * step(0.0, mark.x) * step(mark.x, 1.0)
                * step(0.0, mark.y) * step(mark.y, 1.0);
  // CanvasTexture already uploads with flipY, so both coordinates go straight
  // through: v = 1 is the top of the canvas, which is the top of the lettering.
  float letters = texture2D(uJersey, mark).a * onChest * fabric;
  suit = mix(suit, ${glslColor(KIT_TRIM)}, letters);

  diffuseColor.rgb *= suit;`,
      );
  };

  const body = new THREE.SkinnedMesh(rig.geometry, bodyMaterial);
  body.castShadow = true;
  body.receiveShadow = true;

  // The group that walks the mascot on. It carries the bones, and only the
  // bones: if the mesh sat under it too, every bone transform would reach the
  // vertices twice, once through the skeleton and once through the parent.
  const root = new THREE.Group();
  root.add(rig.rootBone);
  scene.add(root);

  scene.add(body);
  body.bind(rig.skeleton);

  const shellMaterials: THREE.Material[] = [];

  /*
   * Shell fur. Each shell is the whole body again, pushed out along its
   * normals and punched through with a hash of object position, so the outer
   * shells survive only in scattered specks. Read together they are strands,
   * and the silhouette stops being a clean curve.
   *
   * The hash is on position rather than a texture because the body comes out
   * of marching cubes without usable UVs, and position-space noise has the
   * happy property of sticking to the surface as the skeleton deforms it.
   */
  for (let i = 1; i <= FUR_LAYERS; i += 1) {
    const t = i / FUR_LAYERS;

    const material = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(FUR).multiplyScalar(0.62 + 0.4 * t),
      roughness: 1,
      metalness: 0,
      sheen: 0.5,
      sheenRoughness: 0.9,
      sheenColor: new THREE.Color(SHEEN),
    });

    const offset = t * FUR_LENGTH;
    const cut = 0.08 + t * 0.5;

    material.onBeforeCompile = (shader) => {
      shader.uniforms.uOffset = { value: offset };
      shader.uniforms.uCut = { value: cut };

      shader.vertexShader =
        `uniform float uOffset;\nvarying vec3 vFurPos;\n${KIT_GLSL}` +
        shader.vertexShader.replace(
          "#include <begin_vertex>",
          // Offset before skinning, so the coat deforms with the body.
          `#include <begin_vertex>
  vFurPos = position;
  transformed += normal * uOffset * (1.0 - step(0.5, campusKit(position)));`,
        );

      shader.fragmentShader =
        `uniform float uCut;
varying vec3 vFurPos;
${KIT_GLSL}
float furHash(vec3 p) {
  p = fract(p * 0.3183099 + vec3(0.71, 0.113, 0.419));
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
` +
        shader.fragmentShader.replace(
          "#include <clipping_planes_fragment>",
          `#include <clipping_planes_fragment>
  // Fabric is not fur, so the shells stop at the edge of the kit.
  if (campusKit(vFurPos) > 0.5) discard;
  if (furHash(floor(vFurPos * ${FUR_DENSITY.toFixed(1)})) < uCut) discard;`,
        );
    };

    shellMaterials.push(material);

    const shell = new THREE.SkinnedMesh(rig.geometry, material);
    shell.castShadow = false;
    shell.receiveShadow = false;
    scene.add(shell);
    shell.bind(rig.skeleton);
  }

  // ---- Separate costume pieces -----------------------------------------
  const sphere = new THREE.SphereGeometry(1, 32, 24);
  const extraGeometries: THREE.BufferGeometry[] = [sphere];

  const ivoryMat = new THREE.MeshPhysicalMaterial({
    color: IVORY,
    roughness: 0.32,
    metalness: 0,
    clearcoat: 0.5,
    clearcoatRoughness: 0.4,
  });
  const furMat = new THREE.MeshPhysicalMaterial({
    color: FUR,
    roughness: 0.95,
    metalness: 0,
    sheen: 0.6,
    sheenRoughness: 0.9,
    sheenColor: new THREE.Color(SHEEN),
  });
  const bootMat = new THREE.MeshPhysicalMaterial({
    color: FUR_DARK,
    roughness: 0.6,
    metalness: 0,
  });
  const scleraMat = new THREE.MeshPhysicalMaterial({
    color: SCLERA,
    roughness: 0.16,
    clearcoat: 1,
    clearcoatRoughness: 0.05,
  });
  const pupilMat = new THREE.MeshPhysicalMaterial({
    color: PUPIL,
    roughness: 0.08,
    clearcoat: 1,
    clearcoatRoughness: 0.03,
  });
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  function blob(
    material: THREE.Material,
    scale: [number, number, number],
    position: [number, number, number],
    parent: THREE.Object3D,
    shadow = true,
  ): THREE.Mesh {
    const mesh = new THREE.Mesh(sphere, material);
    mesh.scale.set(...scale);
    mesh.position.set(...position);
    mesh.castShadow = shadow;
    parent.add(mesh);
    return mesh;
  }

  // Eyes. Positions are relative to the head bone, which sits at y 3.3.
  const head = rig.bone.head;

  for (const side of [-1, 1]) {
    blob(scleraMat, [0.15, 0.15, 0.15], [0.27 * side, 0.08, 0.5], head, false);
    blob(pupilMat, [0.082, 0.088, 0.082], [0.285 * side, 0.06, 0.58], head, false);
    // A catchlight, so the eyes read as wet rather than painted on.
    blob(glintMat, [0.023, 0.023, 0.023], [0.31 * side, 0.11, 0.63], head, false);
  }

  /** A tusk: a tube that narrows to its tip, curling out, down and forward. */
  function tusk(side: number): THREE.Mesh {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.22 * side, -0.26, 0.34),
      new THREE.Vector3(0.31 * side, -0.54, 0.54),
      new THREE.Vector3(0.35 * side, -0.64, 0.88),
      new THREE.Vector3(0.33 * side, -0.42, 1.1),
      new THREE.Vector3(0.29 * side, -0.06, 1.15),
    ]);

    const tubular = 44;
    const radial = 12;
    const geometry = new THREE.TubeGeometry(curve, tubular, 1, radial, false);
    const position = geometry.attributes.position as THREE.BufferAttribute;
    const vertex = new THREE.Vector3();
    const center = new THREE.Vector3();

    // TubeGeometry has one radius for the whole curve, so each ring is pulled
    // back toward the curve by the radius wanted at that point.
    for (let i = 0; i <= tubular; i += 1) {
      curve.getPointAt(i / tubular, center);
      const radius = 0.1 - 0.078 * Math.pow(i / tubular, 2);

      for (let j = 0; j <= radial; j += 1) {
        const index = i * (radial + 1) + j;
        vertex.fromBufferAttribute(position, index);
        vertex.sub(center).multiplyScalar(radius).add(center);
        position.setXYZ(index, vertex.x, vertex.y, vertex.z);
      }
    }

    position.needsUpdate = true;
    geometry.computeVertexNormals();
    extraGeometries.push(geometry);

    const mesh = new THREE.Mesh(geometry, ivoryMat);
    mesh.castShadow = true;
    return mesh;
  }

  head.add(tusk(-1));
  head.add(tusk(1));

  // Paws. Four fingers and a thumb, so the celebration cannot be mistaken for
  // any one-digit gesture.
  const fingerGeometry = new THREE.CapsuleGeometry(0.042, 0.072, 6, 14);
  const thumbGeometry = new THREE.CapsuleGeometry(0.049, 0.056, 6, 14);
  extraGeometries.push(fingerGeometry, thumbGeometry);

  for (const [side, suffix] of [
    [-1, "L"],
    [1, "R"],
  ] as const) {
    const wrist = rig.bone[`wrist${suffix}`];

    blob(furMat, [0.155, 0.155, 0.09], [0, -0.1, 0], wrist);

    for (let finger = 0; finger < 4; finger += 1) {
      const spread = (finger - 1.5) * 0.072;
      const mesh = new THREE.Mesh(fingerGeometry, furMat);
      mesh.position.set(spread, -0.27, 0.005);
      mesh.rotation.z = spread * 2.1;
      mesh.castShadow = true;
      wrist.add(mesh);
    }

    const thumb = new THREE.Mesh(thumbGeometry, furMat);
    thumb.position.set(-0.15 * side, -0.13, 0.03);
    thumb.rotation.z = 1.15 * side;
    thumb.castShadow = true;
    wrist.add(thumb);

    // Boots.
    blob(bootMat, [0.21, 0.13, 0.34], [0, -0.05, 0.1], rig.bone[`ankle${suffix}`]);
  }

  const extraMaterials: THREE.Material[] = [
    bodyMaterial,
    ivoryMat,
    furMat,
    bootMat,
    scleraMat,
    pupilMat,
    glintMat,
  ];

  // ---- Confetti ---------------------------------------------------------
  const confettiGeometry = new THREE.PlaneGeometry(0.11, 0.18);
  const confettiMaterial = new THREE.MeshStandardMaterial({
    side: THREE.DoubleSide,
    roughness: 0.4,
    metalness: 0.1,
  });
  const confetti = new THREE.InstancedMesh(
    confettiGeometry,
    confettiMaterial,
    CONFETTI_COUNT,
  );
  confetti.frustumCulled = false;
  scene.add(confetti);

  const confettiPos = new Float32Array(CONFETTI_COUNT * 3);
  const confettiVel = new Float32Array(CONFETTI_COUNT * 3);
  const confettiRot = new Float32Array(CONFETTI_COUNT * 3);
  const confettiSpin = new Float32Array(CONFETTI_COUNT * 3);
  const confettiLife = new Float32Array(CONFETTI_COUNT);

  const colour = new THREE.Color();
  for (let i = 0; i < CONFETTI_COUNT; i += 1) {
    colour.setHex(CONFETTI_COLORS[i % CONFETTI_COLORS.length]);
    confetti.setColorAt(i, colour);
  }
  if (confetti.instanceColor) {
    confetti.instanceColor.needsUpdate = true;
  }

  const dummy = new THREE.Object3D();
  dummy.scale.setScalar(0);
  for (let i = 0; i < CONFETTI_COUNT; i += 1) {
    dummy.updateMatrix();
    confetti.setMatrixAt(i, dummy.matrix);
  }
  confetti.instanceMatrix.needsUpdate = true;

  let burst = false;
  let nextBurst = 0;
  const leftHand = new THREE.Vector3();
  const rightHand = new THREE.Vector3();

  function fireConfetti(): void {
    rig.bone.wristL.getWorldPosition(leftHand);
    rig.bone.wristR.getWorldPosition(rightHand);

    for (let i = 0; i < CONFETTI_COUNT; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const spread = 0.6 + Math.random() * 1.8;
      const hand = i % 2 === 0 ? leftHand : rightHand;

      confettiPos[i * 3] = hand.x + Math.cos(angle) * 0.25;
      confettiPos[i * 3 + 1] = hand.y + 0.2;
      confettiPos[i * 3 + 2] = hand.z + Math.sin(angle) * 0.25;

      confettiVel[i * 3] = Math.cos(angle) * spread;
      confettiVel[i * 3 + 1] = 1.5 + Math.random() * 1.7;
      confettiVel[i * 3 + 2] = Math.sin(angle) * spread * 0.7;

      confettiSpin[i * 3] = (Math.random() - 0.5) * 9;
      confettiSpin[i * 3 + 1] = (Math.random() - 0.5) * 9;
      confettiSpin[i * 3 + 2] = (Math.random() - 0.5) * 9;

      confettiLife[i] = 3.6 + Math.random() * 2.8;
    }

    burst = true;
  }

  function resize(): void {
    const width = host.clientWidth || 1;
    const height = host.clientHeight || 1;

    renderer.setSize(width, height, false);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  }

  resize();
  const observer = new ResizeObserver(resize);
  observer.observe(host);

  let frame = 0;
  let startedAt = 0;
  let previous = 0;
  let stopped = false;

  function tick(now: number): void {
    if (stopped) {
      return;
    }

    if (startedAt === 0) {
      startedAt = now;
      previous = now;
    }

    const elapsed = (now - startedAt) / 1000;
    const delta = Math.min((now - previous) / 1000, 0.05);
    previous = now;

    const walk = clamp01(elapsed / WALK_END);
    root.position.x = THREE.MathUtils.lerp(-5.8, 0, easeOutCubic(walk));

    const turn = clamp01((elapsed - WALK_END) / (TURN_END - WALK_END));
    root.rotation.y = THREE.MathUtils.lerp(Math.PI / 2, FINAL_FACING, easeInOutCubic(turn));

    const gait = 1 - walk;
    const stride = elapsed * 6.4;

    for (const [index, suffix] of (["L", "R"] as const).entries()) {
      const phase = stride + (index === 0 ? 0 : Math.PI);

      rig.bone[`hip${suffix}`].rotation.x = Math.sin(phase) * 0.52 * gait;
      rig.bone[`knee${suffix}`].rotation.x =
        (0.1 + 0.6 * Math.max(0, -Math.sin(phase))) * gait;
      rig.bone[`ankle${suffix}`].rotation.x = -0.2 * gait;
    }

    const swing = Math.sin(stride) * 0.45 * gait;

    let pose: number;
    if (elapsed <= POSE_END) {
      pose = easeOutCubic(clamp01((elapsed - TURN_END) / (POSE_END - TURN_END)));
    } else {
      // Settle out of the pose rather than holding it rigid.
      const since = elapsed - POSE_END;
      pose =
        0.94 +
        0.07 * Math.exp(-since * 1.3) * Math.cos(since * 9) +
        0.03 * Math.sin(since * 1.7);
    }

    // Both arms go up and out, open paws, with a wave on the right.
    const wave = Math.sin(elapsed * 5.2) * 0.17 * pose;

    rig.bone.shoulderR.rotation.x = THREE.MathUtils.lerp(swing, -0.18, pose);
    rig.bone.shoulderR.rotation.z = THREE.MathUtils.lerp(0.13, 1.92, pose) + wave;
    rig.bone.elbowR.rotation.x = THREE.MathUtils.lerp(-0.25 * gait, -0.1, pose);
    rig.bone.elbowR.rotation.z = THREE.MathUtils.lerp(0, 0.3, pose) + wave * 0.6;
    rig.bone.wristR.rotation.z = wave * 0.8;

    rig.bone.shoulderL.rotation.x = THREE.MathUtils.lerp(-swing, -0.18, pose);
    rig.bone.shoulderL.rotation.z =
      THREE.MathUtils.lerp(-0.13, -1.92, pose) - wave * 0.35;
    rig.bone.elbowL.rotation.x = THREE.MathUtils.lerp(-0.25 * gait, -0.1, pose);
    rig.bone.elbowL.rotation.z = THREE.MathUtils.lerp(0, -0.3, pose);

    rig.bone.head.rotation.x =
      THREE.MathUtils.lerp(0, -0.12, pose) + Math.sin(elapsed * 1.5) * 0.015;
    rig.bone.head.rotation.z = THREE.MathUtils.lerp(0, 0.05, pose);
    rig.bone.neck.rotation.y = Math.sin(elapsed * 0.9) * 0.05;

    for (let i = 0; i < TRUNK_SEGMENTS; i += 1) {
      const segment = rig.bone[`trunk${i}` as keyof typeof rig.bone];
      // The trunk hangs and sways; the tip swings a little more than the base.
      const weight = 0.4 + (i / TRUNK_SEGMENTS) * 1.4;
      segment.rotation.x =
        TRUNK_CURL[i] + Math.sin(elapsed * 1.7 - i * 0.4) * 0.028 * weight;
      segment.rotation.z =
        TRUNK_LEAN[i] + Math.sin(elapsed * 1.2 - i * 0.3) * 0.028 * weight;
    }

    for (const [index, suffix] of (["L", "R"] as const).entries()) {
      rig.bone[`ear${suffix}`].rotation.x =
        Math.sin(elapsed * 3.4 + index) * 0.12 * (0.4 + pose);
    }

    // Bipedal bob: the body rises on each step, then breathes once stood
    // still, with a small lift into the celebration.
    rig.bone.root.position.y =
      1.56 +
      Math.abs(Math.sin(stride)) * 0.07 * gait +
      Math.sin(elapsed * 1.6) * 0.012 +
      Math.max(0, Math.sin(elapsed * 4.4)) * 0.03 * pose;
    rig.bone.root.rotation.y = Math.sin(stride) * 0.06 * gait;

    if (nextBurst < BURSTS.length && elapsed >= BURSTS[nextBurst]) {
      root.updateMatrixWorld(true);
      fireConfetti();
      nextBurst += 1;
    }

    if (burst) {
      for (let i = 0; i < CONFETTI_COUNT; i += 1) {
        if (confettiLife[i] <= 0) {
          dummy.scale.setScalar(0);
          dummy.updateMatrix();
          confetti.setMatrixAt(i, dummy.matrix);
          continue;
        }

        confettiLife[i] -= delta;
        confettiVel[i * 3 + 1] -= 3.4 * delta;

        for (let axis = 0; axis < 3; axis += 1) {
          confettiVel[i * 3 + axis] *= 0.995;
          confettiPos[i * 3 + axis] += confettiVel[i * 3 + axis] * delta;
          confettiRot[i * 3 + axis] += confettiSpin[i * 3 + axis] * delta;
        }

        dummy.position.set(confettiPos[i * 3], confettiPos[i * 3 + 1], confettiPos[i * 3 + 2]);
        dummy.rotation.set(confettiRot[i * 3], confettiRot[i * 3 + 1], confettiRot[i * 3 + 2]);
        dummy.scale.setScalar(clamp01(confettiLife[i] / 0.6));
        dummy.updateMatrix();
        confetti.setMatrixAt(i, dummy.matrix);
      }

      confetti.instanceMatrix.needsUpdate = true;
    }

    renderer.render(scene, camera);
    canvas.style.opacity = "1";

    if (elapsed >= STOP_AT) {
      stopped = true;
      return;
    }

    frame = requestAnimationFrame(tick);
  }

  frame = requestAnimationFrame(tick);

  function dispose(): void {
    stopped = true;
    cancelAnimationFrame(frame);
    observer.disconnect();

    rig.geometry.dispose();
    rig.skeleton.dispose();

    for (const geometry of extraGeometries) {
      geometry.dispose();
    }

    for (const material of [...extraMaterials, ...shellMaterials]) {
      material.dispose();
    }

    confettiGeometry.dispose();
    confettiMaterial.dispose();
    ground.geometry.dispose();
    ground.material.dispose();

    jersey.dispose();
    environment.texture.dispose();
    pmrem.dispose();
    renderer.dispose();
    canvas.remove();
  }

  return { dispose };
}
