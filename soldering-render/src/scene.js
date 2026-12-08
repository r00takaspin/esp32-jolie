import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

window.__SCENE_READY__ = false;
window.__SCENE_ERROR__ = null;
const params = new URLSearchParams(location.search);
const CAPTURE_MODE = params.get('capture') === '1';
window.__CAPTURE_MODE__ = CAPTURE_MODE;

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
const sky = new THREE.Color(0xe9eeeb);
scene.background = sky;
scene.fog = new THREE.Fog(sky, 50, 110);
const camera = new THREE.PerspectiveCamera(39, innerWidth / innerHeight, 0.1, 250);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = false;
controls.minDistance = 10;
controls.maxDistance = 42;
controls.maxPolarAngle = Math.PI * 0.9;
if (CAPTURE_MODE) controls.enabled = false;

scene.add(new THREE.HemisphereLight(0xf4f8ff, 0x756552, 2.2));
const key = new THREE.DirectionalLight(0xffefd5, 3.2);
key.position.set(-8, 20, 10);
key.castShadow = true;
key.shadow.mapSize.set(2048, 2048);
Object.assign(key.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 });
key.shadow.bias = -0.0004;
scene.add(key);
const fill = new THREE.DirectionalLight(0xc8ddff, 1.2);
fill.position.set(12, 8, -12);
scene.add(fill);
const undersideLight = new THREE.DirectionalLight(0xfff1d8, 1.8);
undersideLight.position.set(0, -10, 8);
scene.add(undersideLight);

const ground = new THREE.Mesh(
  new THREE.CircleGeometry(120, 64).rotateX(-Math.PI / 2),
  new THREE.MeshStandardMaterial({ color: 0xd4dcd7, roughness: 1, side: THREE.FrontSide })
);
ground.position.y = -1.25;
ground.receiveShadow = true;
scene.add(ground);

const mat = {
  board: new THREE.MeshStandardMaterial({ color: 0xb78a49, roughness: 0.75 }),
  edge: new THREE.MeshStandardMaterial({ color: 0xa77e45, roughness: 0.85 }),
  hole: new THREE.MeshStandardMaterial({ color: 0x17140f, roughness: 1 }),
  pad: new THREE.MeshStandardMaterial({ color: 0xc99142, roughness: 0.3, metalness: 0.65 }),
  black: new THREE.MeshStandardMaterial({ color: 0x141817, roughness: 0.52 }),
  plug: new THREE.MeshStandardMaterial({ color: 0x242927, roughness: 0.62 }),
  cavity: new THREE.MeshStandardMaterial({ color: 0x020403, roughness: 1 }),
  metal: new THREE.MeshStandardMaterial({ color: 0xc9d0cb, roughness: 0.25, metalness: 0.8 }),
  gold: new THREE.MeshStandardMaterial({ color: 0xd3a63a, roughness: 0.3, metalness: 0.7 }),
  green: new THREE.MeshStandardMaterial({ color: 0x15956c, roughness: 0.5 }),
  yellow: new THREE.MeshStandardMaterial({ color: 0xe4aa24, roughness: 0.45 }),
  blue: new THREE.MeshStandardMaterial({ color: 0x245a78, roughness: 0.48 }),
  white: new THREE.MeshStandardMaterial({ color: 0xe7ebe7, roughness: 0.6 }),
  wireRed: new THREE.MeshStandardMaterial({ color: 0xe04737, roughness: 0.48 }),
  wireOrange: new THREE.MeshStandardMaterial({ color: 0xf28a25, roughness: 0.48 }),
  wireBrown: new THREE.MeshStandardMaterial({ color: 0x4b261a, roughness: 0.55 }),
};

function box(parent, size, position, material, shadow = true) {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
  mesh.position.set(...position);
  mesh.castShadow = shadow;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function cylinder(parent, radius, height, position, material, segments = 24) {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, height, segments), material);
  mesh.position.set(...position);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
function wire(points, material, radius = 0.075) {
  const curve = new THREE.CatmullRomCurve3(points.map(p => new THREE.Vector3(...p)));
  const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 64, radius, 8, false), material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  return mesh;
}
function label(text, position, width = 2.2, color = '#26332b') {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.font = '700 54px Arial';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color;
  ctx.fillText(text, 512, 80);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthTest: false }));
  sprite.position.set(...position);
  sprite.scale.set(width, width * 0.15625, 1);
  sprite.renderOrder = 10;
  scene.add(sprite);
}
function solder(x, z, y = -0.25) {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), mat.metal);
  mesh.scale.y = 0.45;
  mesh.position.set(x, y, z);
  scene.add(mesh);
}

const board = new THREE.Group();
scene.add(board);
box(board, [16, 0.24, 4.2], [0, 0, 0], mat.board);
box(board, [15.9, 0.08, 4.1], [0, -0.15, 0], mat.edge);

const columns = 25, rows = 6;
const holeGeo = new THREE.CylinderGeometry(0.09, 0.09, 0.04, 12);
const padGeo = new THREE.TorusGeometry(0.14, 0.035, 6, 16);
padGeo.rotateX(Math.PI / 2);
const holes = new THREE.InstancedMesh(holeGeo, mat.hole, columns * rows);
const pads = new THREE.InstancedMesh(padGeo, mat.pad, columns * rows);
const dummy = new THREE.Object3D();
let index = 0;
for (let c = 0; c < columns; c++) {
  for (let r = 0; r < rows; r++) {
    const x = -7.2 + c * 0.6, z = -1.5 + r * 0.6;
    dummy.position.set(x, 0.145, z); dummy.updateMatrix(); holes.setMatrixAt(index, dummy.matrix);
    dummy.position.y = 0.155; dummy.updateMatrix(); pads.setMatrixAt(index, dummy.matrix);
    index++;
  }
}
board.add(holes, pads);
for (const [x, z] of [[-7.55, -1.65], [7.55, -1.65], [-7.55, 1.65], [7.55, 1.65]]) {
  cylinder(board, 0.25, 0.04, [x, 0.14, z], mat.metal);
  cylinder(board, 0.15, 0.06, [x, 0.17, z], mat.hole);
}

const LINE_Z = -0.55;

// Two-pin female power input.
box(board, [1.15, 0.95, 1.0], [-6.7, 0.62, LINE_Z], mat.black);
for (const z of [LINE_Z - 0.25, LINE_Z + 0.25]) {
  box(board, [0.68, 0.05, 0.22], [-6.7, 1.12, z], mat.cavity, false);
  box(board, [0.38, 0.04, 0.1], [-6.7, 1.15, z], mat.metal, false);
}
label('5V / GND', [-6.7, 1.55, LINE_Z], 1.5);

// Capacitor directly after the power input.
cylinder(board, 0.43, 1.25, [-5.25, 0.79, LINE_Z], mat.black);
cylinder(board, 0.39, 0.05, [-5.25, 1.44, LINE_Z], mat.metal);
box(board, [0.12, 1.0, 0.035], [-5.25, 0.8, LINE_Z + 0.42], mat.white, false);
label('C1', [-5.25, 1.82, LINE_Z], 0.75);

// Four vertical sockets with the female servo plugs inserted from above.
function femaleServo(x, name) {
  box(board, [1.02, 0.78, 1.3], [x, 0.53, LINE_Z], mat.black);
  box(board, [0.96, 0.09, 1.24], [x, 0.96, LINE_Z], mat.metal);
  box(board, [0.94, 0.88, 1.2], [x, 1.43, LINE_Z], mat.plug);
  box(board, [0.48, 0.28, 0.09], [x, 1.43, LINE_Z + 0.64], mat.black);
  for (let i = 0; i < 3; i++) {
    const pz = LINE_Z + (i - 1) * 0.36;
    box(board, [0.58, 0.04, 0.2], [x, 1.9, pz], mat.cavity, false);
  }
  label(name, [x, 1.42, LINE_Z + 0.76], 0.78, '#f3f6f2');
}
const servos = [
  [-3.65, 'LB', 'D2'], [-1.95, 'RB', 'D3'], [-0.25, 'LF', 'D4'], [1.45, 'RF', 'D5']
];
servos.forEach(([x, name]) => femaleServo(x, name));
servos.forEach(([x], i) => {
  const lift = 2.25 + i * 0.1;
  for (let w = 0; w < 3; w++) {
    const material = [mat.wireBrown, mat.wireRed, mat.wireOrange][w];
    const dz = (w - 1) * 0.36;
    wire([
      [x, 1.86, LINE_Z + dz], [x, lift + 0.3, LINE_Z + dz - 0.2],
      [x - 0.25, lift + 0.95, -1.75 + dz], [x + 0.75, lift + 1.05, -2.35 + dz],
      [x + 1.55, lift + 0.55, -2.85 + dz], [x + 2.05, lift + 0.1, -3.15 + dz]
    ], material, 0.06);
  }
});
label('мамы приводов вставлены сверху', [-1.1, 3.55, -0.85], 4.2);

// JP1 sits immediately after RF, bridging the 5V gap only when installed.
for (const x of [2.05, 2.65]) cylinder(board, 0.075, 0.65, [x, 0.48, LINE_Z], mat.gold, 12);
box(board, [0.82, 0.55, 0.55], [2.35, 0.79, LINE_Z], mat.yellow);
label('JP1 · 5V', [2.35, 1.32, LINE_Z], 1.25);

// Raised XIAO at the right edge, USB facing outward.
for (const x of [4.9, 7.0]) box(board, [0.48, 1.25, 3.1], [x, 0.78, LINE_Z], mat.black);
for (let i = 0; i < 7; i++) {
  const z = -1.75 + i * 0.42;
  cylinder(board, 0.065, 1.45, [4.9, 1.05, z], mat.gold, 12);
  cylinder(board, 0.065, 1.45, [7.0, 1.05, z], mat.gold, 12);
}
box(board, [3.15, 0.18, 3.55], [5.95, 1.64, LINE_Z], mat.blue);
box(board, [1.25, 0.35, 0.68], [5.95, 1.93, -2.52], mat.metal);
box(board, [1.55, 0.35, 1.2], [5.95, 1.94, -0.95], mat.black);
box(board, [1.75, 0.28, 1.35], [5.95, 1.92, 0.15], mat.metal);
label('XIAO ESP32-C3', [5.95, 2.43, -0.4], 2.55, '#f3f6f2');

// Every soldered jumper is below the board. Nothing is routed across the top.
const Y_POWER = -0.34;
const Y_SIGNAL = -0.52;
// Silver solder tracks stop at the last servo RF / JP1 area.
wire([
  [-6.7, Y_POWER, LINE_Z + 0.25], [-5.25, Y_POWER, LINE_Z + 0.25],
  [-3.65, Y_POWER, LINE_Z], [-1.95, Y_POWER, LINE_Z],
  [-0.25, Y_POWER, LINE_Z], [1.45, Y_POWER, LINE_Z], [2.05, Y_POWER, LINE_Z]
], mat.metal, 0.13);
wire([
  [-6.7, Y_POWER, LINE_Z - 0.25], [-5.25, Y_POWER, LINE_Z - 0.25],
  [-3.65, Y_POWER, LINE_Z - 0.36], [-1.95, Y_POWER, LINE_Z - 0.36],
  [-0.25, Y_POWER, LINE_Z - 0.36], [1.45, Y_POWER, LINE_Z - 0.36]
], mat.metal, 0.13);

// JP1 leaves a visible gap in 5V. Red VBUS and black GND continue to the XIAO.
wire([
  [2.65, Y_POWER, LINE_Z], [3.1, Y_POWER, 0.77], [7.0, Y_POWER, 0.77]
], mat.wireRed, 0.12);
wire([
  [1.45, Y_POWER, LINE_Z - 0.36], [2.65, Y_POWER, 0.35], [7.0, Y_POWER, 0.35]
], mat.black, 0.12);
label('JP1 · разрыв', [2.35, -0.9, LINE_Z], 1.35);

servos.forEach(([x, name, gpio], i) => {
  const laneZ = 1.55 - i * 0.38;
  const targetZ = -1.55 + i * 0.55;
  const approachX = 3.55 + i * 0.32;
  wire([
    [x, Y_SIGNAL, LINE_Z + 0.36], [x, Y_SIGNAL, laneZ],
    [approachX, Y_SIGNAL, laneZ], [4.35, Y_SIGNAL, targetZ], [4.9, Y_SIGNAL, targetZ]
  ], mat.green, 0.075);
  solder(x, LINE_Z - 0.36, -0.25);
  solder(x, LINE_Z, -0.25);
  solder(x, LINE_Z + 0.36, -0.25);
  solder(4.9, targetZ, -0.25);
  label(`${gpio} · ${name}`, [4.55, -0.85, targetZ], 1.05, '#075b40');
});
for (const [x, z] of [
  [-6.7, LINE_Z - 0.25], [-6.7, LINE_Z + 0.25],
  [-5.25, LINE_Z - 0.25], [-5.25, LINE_Z + 0.25],
  [2.05, LINE_Z], [2.65, LINE_Z], [7.0, 0.77], [7.0, 0.35]
]) solder(x, z);

function setView(view) {
  if (view === 'bottom') {
    camera.position.set(6, -18, 11);
    controls.target.set(0, -0.2, 0);
    document.querySelector('#title span').textContent = 'Олово заканчивается у RF · разрыв JP1 · далее красный VBUS и чёрный GND';
  } else {
    camera.position.set(13, 16, 22);
    controls.target.set(0, 0.9, -0.2);
    document.querySelector('#title span').textContent = '5V/GND → C1 → LB/RB/LF/RF → JP1 → ESP32 · все перемычки снизу';
  }
  camera.lookAt(controls.target);
  controls.update();
  draw();
}
function draw() {
  renderer.render(scene, camera);
}
controls.addEventListener('change', () => { if (!CAPTURE_MODE) draw(); });
document.querySelector('#top-view').addEventListener('click', () => setView('top'));
document.querySelector('#bottom-view').addEventListener('click', () => setView('bottom'));
window.__seek = () => { draw(); window.__SCENE_READY__ = true; };
window.__capture = () => { draw(); window.__SCENE_READY__ = true; };
window.__restore = () => { draw(); window.__SCENE_READY__ = true; };
window.__play = () => {};
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  draw();
});
try {
  setView(params.get('view') === 'bottom' ? 'bottom' : 'top');
  window.__SCENE_READY__ = true;
} catch (error) {
  window.__SCENE_ERROR__ = String(error.stack || error);
}
