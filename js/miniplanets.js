/* Live 3D planets for small previews (Tonight carousel, chips). One shared WebGL renderer draws each
   planet into its own 2D canvas, only while it is on screen. Approved Planet Lab look: ACES 1.15,
   sun 3.2 from the upper left, faint fill, limb darkening, Saturn rings with shadows. */
import * as THREE from '../explore/three.module.min.js';

const P = {
  mercury: { tilt: 0.03, spin: 0.05 }, venus: { tilt: 177.4, spin: -0.03, limb: .25, atmo: [1, .78, .45], ak: 1.2 },
  mars: { tilt: 25.2, spin: 0.06, atmo: [1, .62, .42], ak: .7 }, jupiter: { tilt: 3.1, spin: 0.12, limb: .55 },
  saturn: { tilt: 26.7, spin: 0.11, limb: .5, ring: true }, uranus: { tilt: 97.8, spin: -0.08, limb: .45, atmo: [.6, .9, 1], ak: 1.1 },
  neptune: { tilt: 28.3, spin: 0.09, limb: .45, atmo: [.35, .55, 1], ak: 1.3 },
};
const SPIN = 2.4; // previews turn faster than real life so the motion reads, but stay calm

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.setClearColor(0x000000, 0);
const loader = new THREE.TextureLoader(), tex = {};
const T = f => tex[f] || (tex[f] = new Promise(ok => loader.load('assets/tex/' + f, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, () => ok(null))));
const geo = new THREE.SphereGeometry(1, 96, 64);
const sunView = new THREE.Vector3();

function limbify(m, amt) { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float mu=clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0); outgoingLight*=mix(1.0,pow(mu,0.6),${amt.toFixed(2)});\n#include <opaque_fragment>`); }; }
function atmosphere(col, k) {
  return new THREE.Mesh(new THREE.SphereGeometry(1.035, 64, 48), new THREE.ShaderMaterial({
    uniforms: { uCol: { value: new THREE.Color(...col) }, uSun: { value: sunView }, uK: { value: k } },
    vertexShader: 'varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'uniform vec3 uCol;uniform vec3 uSun;uniform float uK;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.0-max(dot(vN,vV),0.0),3.2);float lit=smoothstep(-0.35,0.6,dot(vN,uSun));gl_FragColor=vec4(uCol*f*lit*uK,f*lit);}',
    blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
}

async function makeScene(id, full) { // full: the whole disc lit from the front (Tonight), else the Planet Lab light
  const o = P[id]; if (!o) return null;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .1, 100); cam.position.z = o.ring ? 9.4 : 4.9;
  const sun = new THREE.DirectionalLight(0xfff4e8, 3.2); const a = THREE.MathUtils.degToRad(full ? -14 : -62); sun.position.set(Math.sin(a) * 6, full ? .9 : 2.2, Math.cos(a) * 6);
  sun.castShadow = !!o.ring; if (o.ring) { sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .1, far: 20 }); sun.shadow.bias = -.0005; }
  scene.add(sun, full ? new THREE.HemisphereLight(0xffffff, 0x999999, .4) : new THREE.HemisphereLight(0x223355, 0x000000, .06));
  const map = await T(id + '.jpg'); const mat = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }); if (o.limb) limbify(mat, o.limb);
  const group = new THREE.Group(), tilt = new THREE.Group(); tilt.rotation.z = THREE.MathUtils.degToRad(-o.tilt); group.add(tilt);
  const body = new THREE.Mesh(geo, mat); body.castShadow = body.receiveShadow = true; tilt.add(body);
  if (o.ring) {
    const ri = 1.24, ro = 2.27, rg = new THREE.RingGeometry(ri, ro, 192, 1), pos = rg.attributes.position, uv = rg.attributes.uv, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); uv.setXY(i, (v.length() - ri) / (ro - ri), .5); }
    const rt = await T('saturn_ring.png'); if (rt) rt.colorSpace = THREE.SRGBColorSpace;
    const ring = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: rt, emissiveMap: rt, emissive: new THREE.Color(.22, .2, .17), transparent: true, side: THREE.DoubleSide, roughness: 1, alphaTest: .02 }));
    ring.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: rt, alphaTest: .35 });
    ring.rotation.x = -Math.PI / 2; ring.castShadow = ring.receiveShadow = true; tilt.add(ring);
    group.rotation.x = .32;
  } else group.rotation.x = .12;
  if (o.atmo) group.add(atmosphere(o.atmo, o.ak));
  scene.add(group);
  return { scene, cam, sun, body, spin: o.spin * SPIN };
}

const items = new Set();
const io = new IntersectionObserver(es => es.forEach(e => { const it = [...items].find(x => x.canvas === e.target); if (it) it.vis = e.isIntersecting; }), { threshold: 0 });
/* mount(canvas, 'jupiter', cssSize) — canvas is sized by CSS; we draw at device resolution */
export async function mount(canvas, id, css, full) {
  const s = await makeScene(id, full); if (!s) return false;
  const px = Math.round(css * Math.min(devicePixelRatio || 1, 2.5)); canvas.width = canvas.height = px;
  const it = { canvas, ctx: canvas.getContext('2d'), px, ...s, vis: true }; items.add(it); io.observe(canvas);
  draw(it, 0); return true;
}
function draw(it, dt) {
  if (!it.canvas.isConnected) { items.delete(it); io.unobserve(it.canvas); return; }
  it.body.rotation.y += it.spin * dt;
  renderer.setSize(it.px, it.px, false); it.cam.aspect = 1; it.cam.updateProjectionMatrix();
  sunView.copy(it.sun.position).normalize().transformDirection(it.cam.matrixWorldInverse);
  renderer.render(it.scene, it.cam);
  it.ctx.clearRect(0, 0, it.px, it.px); it.ctx.drawImage(renderer.domElement, 0, 0);
}
let last = performance.now();
function loop(t) {
  const dt = Math.min((t - last) / 1000, 1 / 20); last = t;
  if (!document.hidden) items.forEach(it => { if (it.vis) draw(it, dt); });
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
window.MiniPlanets = { mount };
