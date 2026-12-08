import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

window.__SCENE_READY__ = false;
window.__SCENE_ERROR__ = null;
const params = new URLSearchParams(location.search);
const CAPTURE_MODE = params.get('capture') === '1';
window.__CAPTURE_MODE__ = CAPTURE_MODE;

// Model units are millimetres. Original PCB coordinates are top-left 20 x 80;
// the single scene mapping centres them on X/Z with Y as height.
const PCB = Object.freeze({ width: 20, length: 80, thickness: 1.6 });
const TOP = PCB.thickness;
const world = (x, z, y = TOP) => new THREE.Vector3(x - PCB.width / 2, y, z - PCB.length / 2);
const palette = Object.freeze({
  sky: 0x111a23, ground: 0x17232b, board: 0x126344, boardEdge: 0x0a3c2b,
  gold: 0xd9b766, solder: 0xcbd3d6, black: 0x151a1e, plastic: 0x20262a,
  xiao: 0x172b3c, chip: 0x14181c, terminal: 0x246b83, capacitor: 0x202a35,
});

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(palette.sky);
scene.fog = new THREE.Fog(palette.sky, 110, 330);
const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, 0.2, 700);
camera.position.set(45, 58, 78);
const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 4.5, 0);
controls.enableDamping = true;
controls.minDistance = 45;
controls.maxDistance = 190;
controls.maxPolarAngle = Math.PI * 0.48;
if (CAPTURE_MODE) {
  controls.enabled = false;
  controls.enableDamping = false;
}

const materials = {
  board: new THREE.MeshStandardMaterial({ color: palette.board, roughness: 0.57, metalness: 0.05 }),
  gold: new THREE.MeshStandardMaterial({ color: palette.gold, roughness: 0.28, metalness: 0.78 }),
  solder: new THREE.MeshStandardMaterial({ color: palette.solder, roughness: 0.25, metalness: 0.85 }),
  black: new THREE.MeshStandardMaterial({ color: palette.black, roughness: 0.7 }),
  plastic: new THREE.MeshStandardMaterial({ color: palette.plastic, roughness: 0.66 }),
  xiao: new THREE.MeshStandardMaterial({ color: palette.xiao, roughness: 0.55 }),
  chip: new THREE.MeshStandardMaterial({ color: palette.chip, roughness: 0.75 }),
  terminal: new THREE.MeshStandardMaterial({ color: palette.terminal, roughness: 0.52 }),
  capacitor: new THREE.MeshStandardMaterial({ color: palette.capacitor, roughness: 0.42, metalness: 0.15 }),
};

scene.add(new THREE.HemisphereLight(0xc8dded, 0x253129, 1.35));
const key = new THREE.DirectionalLight(0xffedcf, 3.0);
key.position.set(-36, 72, -48);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -58, right: 58, top: 68, bottom: -68, near: 1, far: 170 });
key.shadow.normalBias = 0.055;
scene.add(key);
const fill = new THREE.DirectionalLight(0xb9d8ff, 1.15);
fill.position.set(52, 30, 45);
scene.add(fill);
const bounce = new THREE.DirectionalLight(0x92b89f, 0.35);
bounce.position.set(0, -20, 0);
scene.add(bounce);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(400, 96).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: palette.ground, roughness: 0.96, metalness: 0.02 }),
);
ground.position.y = -0.12;
ground.receiveShadow = true;
scene.add(ground);

function shadow(mesh, cast = true, receive = true) {
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  return mesh;
}

function boxAt({ x, z, y, w, h, d, material, radius = 0.12 }) {
  const mesh = shadow(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, radius), material));
  mesh.position.copy(world(x, z, y));
  scene.add(mesh);
  return mesh;
}

function cylinderAt({ x, z, y, r, h, material, segments = 48 }) {
  const mesh = shadow(new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, segments), material));
  mesh.position.copy(world(x, z, y));
  scene.add(mesh);
  return mesh;
}

// Actual board with four through mounting holes, not painted circles.
const boardShape = new THREE.Shape();
boardShape.moveTo(-10, -40);
boardShape.lineTo(10, -40);
boardShape.lineTo(10, 40);
boardShape.lineTo(-10, 40);
boardShape.closePath();
for (const [x, z] of [[2.25, 2.25], [17.75, 2.25], [2.25, 77.75], [17.75, 77.75]]) {
  const hole = new THREE.Path();
  hole.absarc(x - 10, z - 40, 1.25, 0, Math.PI * 2, true);
  boardShape.holes.push(hole);
}
const boardGeometry = new THREE.ExtrudeGeometry(boardShape, {
  depth: PCB.thickness, bevelEnabled: true, bevelSize: 0.12, bevelThickness: 0.10,
  bevelSegments: 2, curveSegments: 40,
});
boardGeometry.rotateX(Math.PI / 2);
const board = shadow(new THREE.Mesh(boardGeometry, materials.board));
board.position.y = PCB.thickness;
scene.add(board);

// A fine edge line keeps the narrow PCB silhouette readable.
const boardEdges = new THREE.LineSegments(
  new THREE.EdgesGeometry(boardGeometry, 25),
  new THREE.LineBasicMaterial({ color: palette.boardEdge, transparent: true, opacity: 0.55 }),
);
boardEdges.position.copy(board.position);
scene.add(boardEdges);

function ring(x, z, outer = 0.82, inner = 0.50, material = materials.gold, y = TOP + 0.055) {
  const mesh = new THREE.Mesh(new THREE.RingGeometry(inner, outer, 40), material);
  mesh.rotateX(-Math.PI / 2);
  mesh.position.copy(world(x, z, y));
  scene.add(mesh);
  const hole = new THREE.Mesh(
    new THREE.CircleGeometry(inner, 32).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0x091116 }),
  );
  hole.position.copy(world(x, z, y + 0.004));
  scene.add(hole);
}

const servoRows = [30.00, 35.08, 40.16, 45.24];
for (const z of servoRows) {
  boxAt({ x: 7.54, z, y: TOP + 1.25, w: 7.62, h: 2.5, d: 2.54, material: materials.plastic, radius: 0.18 });
  for (const x of [5.00, 7.54, 10.08]) {
    ring(x, z);
    boxAt({ x, z, y: TOP + 3.75, w: 0.64, h: 7.5, d: 0.64, material: materials.gold, radius: 0.045 });
  }
}

// XIAO sockets and their 14 contacts. USB opening is 1.15 mm from the top edge.
for (const x of [1.11, 18.89]) {
  boxAt({ x, z: 13.12, y: TOP + 2.5, w: 2.45, h: 5.0, d: 17.78, material: materials.plastic, radius: 0.16 });
  for (let i = 0; i < 7; i++) ring(x, 5.50 + i * 2.54, 0.80, 0.50, materials.gold, TOP + 0.055);
}

// XIAO module mounted above the sockets with USB facing the board edge.
boxAt({ x: 10, z: 13.50, y: TOP + 5.55, w: 17.78, h: 1.10, d: 21.0, material: materials.xiao, radius: 0.28 });
const xiaoTop = TOP + 6.10;
boxAt({ x: 10, z: 3.90, y: xiaoTop + 1.35, w: 7.7, h: 2.7, d: 5.4, material: materials.solder, radius: 0.45 });
boxAt({ x: 10, z: 1.15, y: xiaoTop + 1.35, w: 5.7, h: 1.25, d: 0.18, material: materials.black, radius: 0.08 });
boxAt({ x: 10, z: 13.80, y: xiaoTop + 0.65, w: 5.4, h: 1.3, d: 5.4, material: materials.chip, radius: 0.16 });
boxAt({ x: 10, z: 20.80, y: xiaoTop + 0.40, w: 10.8, h: 0.8, d: 3.1, material: materials.solder, radius: 0.14 });
for (const side of [-1, 1]) {
  for (let i = 0; i < 6; i++) {
    boxAt({ x: 10 + side * (4.3 + (i % 2) * 1.25), z: 8.10 + Math.floor(i / 2) * 3.0,
      y: xiaoTop + 0.28, w: 1.45, h: 0.56, d: 0.72,
      material: i % 2 ? materials.black : materials.solder, radius: 0.06 });
  }
}
for (const x of [6.8, 13.2]) {
  cylinderAt({ x, z: 5.30, y: xiaoTop + 0.42, r: 1.05, h: 0.84, material: materials.black, segments: 32 });
}

// JP1, input terminal and bulk capacitor.
boxAt({ x: 9.27, z: 56, y: TOP + 1.25, w: 5.08, h: 2.5, d: 2.54, material: materials.plastic, radius: 0.15 });
for (const x of [8.00, 10.54]) {
  ring(x, 56);
  boxAt({ x, z: 56, y: TOP + 3.75, w: 0.64, h: 7.5, d: 0.64, material: materials.gold, radius: 0.04 });
}
boxAt({ x: 10, z: 64, y: TOP + 3.8, w: 10.2, h: 7.6, d: 7.4, material: materials.terminal, radius: 0.40 });
for (const x of [7.46, 12.54]) {
  ring(x, 64, 1.0, 0.60, materials.gold);
  cylinderAt({ x, z: 64, y: TOP + 7.68, r: 1.65, h: 0.20, material: materials.solder, segments: 40 });
  boxAt({ x, z: 64, y: TOP + 7.81, w: 2.15, h: 0.08, d: 0.28, material: materials.black, radius: 0.02 });
}
cylinderAt({ x: 10, z: 73, y: TOP + 5.0, r: 4.0, h: 10.0, material: materials.capacitor, segments: 64 });
cylinderAt({ x: 10, z: 73, y: TOP + 10.06, r: 3.72, h: 0.16, material: materials.solder, segments: 64 });
boxAt({ x: 13.45, z: 73, y: TOP + 5.1, w: 0.18, h: 8.3, d: 1.1, material: materials.solder, radius: 0.03 });
for (const x of [8.73, 11.27]) ring(x, 73, 0.90, 0.40, materials.gold);

// Silkscreen is generated from board coordinates and projected onto the top plane.
function makeSilkTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 600;
  canvas.height = 2400;
  const ctx = canvas.getContext('2d');
  const sx = canvas.width / 20;
  const sy = canvas.height / 80;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(238,244,232,0.92)';
  ctx.fillStyle = 'rgba(238,244,232,0.94)';
  ctx.lineWidth = 4;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const text = (s, x, z, px = 36) => {
    ctx.font = `600 ${px}px Arial, sans-serif`;
    ctx.fillText(s, x * sx, z * sy);
  };
  const outline = (x0, z0, x1, z1) => ctx.strokeRect(x0 * sx, z0 * sy, (x1 - x0) * sx, (z1 - z0) * sy);
  const names = [['FL', 'D2'], ['FR', 'D3'], ['BL', 'D4'], ['BR', 'D5']];
  servoRows.forEach((z, i) => {
    outline(4.1, z - 1.6, 10.98, z + 1.6);
    text(names[i][0], 17.05, z - 0.70, 42);
    text(names[i][1], 17.05, z + 0.75, 42);
  });
  text('G', 5, 27.35, 40); text('+', 7.54, 27.35, 40); text('S', 10.08, 27.35, 40);
  outline(1.11, 3.0, 18.89, 24.0);
  text('USB', 10, 4.05, 34);
  text('XIAO C3', 10, 25.6, 42);
  ['D2', 'D3', 'D4', 'D5'].forEach((s, i) => text(s, 3.4, 10.58 + i * 2.54, 35));
  text('5V', 16.2, 5.50, 34); text('GND', 16.1, 8.04, 34);
  outline(7.15, 54.45, 11.39, 57.55);
  text('JP1', 13.2, 55.2, 38);
  text('USB OFF', 10, 58.85, 38);
  text('+5V IN', 10, 61.15, 38);
  outline(6.1, 62, 13.9, 67.1);
  text('+', 7.46, 68.15, 42); text('−', 12.54, 68.15, 42);
  ctx.beginPath(); ctx.arc(10 * sx, 73 * sy, 4 * sx, 0, Math.PI * 2); ctx.stroke();
  text('+', 8.73, 70.2, 42); text('C1', 10, 78.35, 38);
  for (const [x, z] of [[2.25, 2.25], [17.75, 2.25], [2.25, 77.75], [17.75, 77.75]]) {
    ctx.beginPath(); ctx.arc(x * sx, z * sy, 1.60 * sx, 0, Math.PI * 2); ctx.stroke();
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  return texture;
}
const silk = new THREE.Mesh(
  new THREE.PlaneGeometry(20, 80).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: makeSilkTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }),
);
silk.position.y = TOP + 0.22;
scene.add(silk);

// A tiny XIAO top label, independent from the carrier silk.
function makeModuleLabel() {
  const canvas = document.createElement('canvas');
  canvas.width = 512; canvas.height = 640;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 640);
  ctx.fillStyle = '#dce8e8';
  ctx.textAlign = 'center';
  ctx.font = '700 43px Arial, sans-serif';
  ctx.fillText('XIAO', 256, 115);
  ctx.font = '600 30px Arial, sans-serif';
  ctx.fillText('ESP32-C3', 256, 157);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
const moduleLabel = new THREE.Mesh(
  new THREE.PlaneGeometry(12, 15).rotateX(-Math.PI / 2),
  new THREE.MeshBasicMaterial({ map: makeModuleLabel(), transparent: true, depthWrite: false, toneMapped: false }),
);
moduleLabel.position.copy(world(10, 13.0, xiaoTop + 0.15));
scene.add(moduleLabel);

// Static product scene: interaction redraws on demand, capture is deterministic.
const hud = document.getElementById('hud');
hud.style.display = 'none';
let assetsLoaded = false;
let pendingDraw = 0;
let captureState = null;
function draw() {
  renderer.render(scene, camera);
  window.__RENDER_STATS__ = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
}
controls.addEventListener('change', () => {
  if (assetsLoaded && !CAPTURE_MODE && !captureState && !pendingDraw) {
    pendingDraw = requestAnimationFrame(() => { pendingDraw = 0; draw(); });
  }
});
window.__seek = (_t) => {
  if (!assetsLoaded) throw new Error('Scene assets are not loaded');
  window.__SCENE_READY__ = false;
  if (pendingDraw) cancelAnimationFrame(pendingDraw);
  pendingDraw = 0;
  draw();
  window.__SCENE_READY__ = true;
};
window.__play = () => {};
window.__capture = (t = 0) => {
  if (captureState) throw new Error('Capture already active');
  captureState = { enabled: controls.enabled, damping: controls.enableDamping };
  controls.enabled = false;
  controls.enableDamping = false;
  window.__seek(t);
};
window.__restore = () => {
  if (!captureState) return;
  const state = captureState;
  captureState = null;
  controls.enabled = state.enabled;
  controls.enableDamping = state.damping && !CAPTURE_MODE;
  draw();
};
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (assetsLoaded) {
    window.__SCENE_READY__ = false;
    draw();
    window.__SCENE_READY__ = true;
  }
});

async function startScene() {
  controls.update();
  assetsLoaded = true;
  draw();
  window.__SCENE_READY__ = true;
}
startScene().catch((error) => {
  window.__SCENE_READY__ = false;
  window.__SCENE_ERROR__ = String(error.stack || error);
});
