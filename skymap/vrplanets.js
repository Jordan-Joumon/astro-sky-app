/* Astro Sky App: planets in 3D for the VR view. Same look as Explore (approved Planet Lab settings), one picture per eye, bent for the lenses. */
import * as THREE from '../explore/three.module.min.js';
const TEX = '../explore/tex/', RAD = Math.PI / 180, HALF = 1.25, Z = 2.9, IPD = 0.12;
export const KM = { Sun: 1392700, Mercury: 4879, Venus: 12104, Earth: 12742, Moon: 3474, Mars: 6779, Jupiter: 139820, Saturn: 116460, Uranus: 50724, Neptune: 49244 };
const PL = {
  Sun: { t: 'sun.jpg', tilt: 7.25, spin: .03, r: .9 },
  Mercury: { t: 'mercury.jpg', b: 'mercury_bump.jpg', bs: 2.2, tilt: .03, spin: .05 },
  Venus: { t: 'venus.jpg', b: 'venus.jpg', bs: .6, tilt: 177.4, spin: -.03, a: [1, .78, .45], k: 1.2, limb: .25 },
  Earth: { t: 'earth.jpg', tilt: 23.44, spin: .07, a: [.35, .6, 1], k: 1.6 },
  Moon: { t: 'moon.jpg', b: 'moon_bump.jpg', bs: 2.6, tilt: 6.7, spin: .02, face: 0 },
  Mars: { t: 'mars.jpg', b: 'mars_bump.jpg', bs: 1.6, tilt: 25.2, spin: .06, a: [1, .62, .42], k: .7 },
  Jupiter: { t: 'jupiter.jpg', tilt: 3.1, spin: .1, limb: .55 },
  Saturn: { t: 'saturn.jpg', tilt: 26.7, spin: .1, limb: .5, ring: 1, r: .6 },
  Uranus: { t: 'uranus.jpg', tilt: 97.8, spin: -.08, limb: .45, a: [.6, .9, 1], k: 1.1 },
  Neptune: { t: 'neptune.jpg', tilt: 28.3, spin: .09, limb: .45, a: [.35, .55, 1], k: 1.3 }
};
// longitude and latitude on the picture -> point on the ball
const onBall = (lon, lat) => { const u = (lon + 180) * RAD, c = Math.cos(lat * RAD); return new THREE.Vector3(-Math.cos(u) * c, Math.sin(lat * RAD), Math.sin(u) * c); };

export function make(canvas) {
  const R = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  R.setPixelRatio(1); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const S = new THREE.Scene(), C = new THREE.PerspectiveCamera(2 * Math.atan(HALF) / RAD, 1, .05, 300), sunV = new THREE.Vector3();
  const L = new THREE.TextureLoader(), cache = new Map();
  const tex = (f, srgb = true) => cache.has(f) ? Promise.resolve(cache.get(f)) : new Promise((ok, no) => L.load(TEX + f, t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); cache.set(f, t); ok(t); }, undefined, no));
  const sun = new THREE.DirectionalLight(0xfff4e8, 3.2); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.0005;
  Object.assign(sun.shadow.camera, { left: -2.4, right: 2.4, top: 2.4, bottom: -2.4, near: .1, far: 20 }); S.add(sun, sun.target, new THREE.HemisphereLight(0x223355, 0, .06));
  { let sd = 7; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, p = [], c = []; for (let i = 0; i < 2600; i++) { const u = rnd() * 2 - 1, t = rnd() * 6.283, r = Math.sqrt(1 - u * u); p.push(150 * r * Math.cos(t), 150 * u, 150 * r * Math.sin(t)); const m = Math.pow(rnd(), 4) * .9 + .12, w = rnd(); c.push(m * (w > .8 ? 1 : .85), m * .9, m * (w < .3 ? .8 : 1)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); S.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 2.4, sizeAttenuation: false, vertexColors: true }))); }
  const ball = new THREE.SphereGeometry(1, 128, 88), shell = new THREE.SphereGeometry(1.035, 80, 56);
  const limb = (m, a) => { m.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `float mu=clamp(dot(normalize(normal),normalize(vViewPosition)),0.0,1.0); outgoingLight*=mix(1.0,pow(mu,0.6),${a.toFixed(2)});\n#include <opaque_fragment>`); }; m.customProgramCacheKey = () => 'limb' + a; };
  const VN = 'varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){vUv=uv;vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}';
  const air = (c, k) => new THREE.Mesh(shell, new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color(...c) }, uSun: { value: sunV }, uK: { value: k } }, vertexShader: VN, fragmentShader: 'uniform vec3 uCol;uniform vec3 uSun;uniform float uK;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.0-max(dot(vN,vV),0.0),3.2);float lit=smoothstep(-0.35,0.6,dot(vN,uSun));gl_FragColor=vec4(uCol*f*lit*uK,f*lit);}', blending: THREE.AdditiveBlending, transparent: true, depthWrite: false }));
  async function build(k) {
    const o = PL[k], g = new THREE.Group(), ti = new THREE.Group(); ti.rotation.z = -o.tilt * RAD; g.add(ti); let m; const map = await tex(o.t);
    if (k === 'Sun') {
      m = new THREE.ShaderMaterial({ uniforms: { map: { value: map }, t: { value: 0 } }, vertexShader: VN, fragmentShader: 'uniform sampler2D map;uniform float t;varying vec2 vUv;varying vec3 vN;varying vec3 vV;void main(){float mu=clamp(dot(vN,vV),0.0,1.0);vec3 c=texture2D(map,vUv+vec2(t,0.0)).rgb;c=pow(c,vec3(0.9));float limb=1.0-0.6*(1.0-mu)-0.25*(1.0-mu)*(1.0-mu);vec3 col=c*vec3(1.45,1.3,1.05)*limb;col+=vec3(1.0,0.55,0.15)*0.25*pow(1.0-mu,2.0);gl_FragColor=vec4(col,1.0);\n#include <colorspace_fragment>\n}' });
      const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), r = x.createRadialGradient(128, 128, 40, 128, 128, 128); r.addColorStop(0, 'rgba(255,190,90,0.55)'); r.addColorStop(.45, 'rgba(255,140,40,0.18)'); r.addColorStop(1, 'rgba(255,120,30,0)'); x.fillStyle = r; x.fillRect(0, 0, 256, 256);
      const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); glow.scale.set(3.4, 3.4, 1); g.add(glow);
    } else {
      m = new THREE.MeshStandardMaterial({ map, roughness: 1, metalness: 0 }); if (o.b) { m.bumpMap = await tex(o.b, false); m.bumpScale = o.bs; } if (o.limb) limb(m, o.limb);
      if (k === 'Earth') { const [n, r, e] = await Promise.all([tex('earth_normal.jpg', false), tex('earth_rough.jpg', false), tex('earth_night.jpg')]); Object.assign(m, { normalMap: n, roughnessMap: r, emissiveMap: e, emissive: new THREE.Color(1, .82, .55), emissiveIntensity: 1.4 });
        m.onBeforeCompile = sh => { sh.uniforms.uSun = { value: sunV }; sh.fragmentShader = 'uniform vec3 uSun;\n' + sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= smoothstep(0.12, -0.25, dot(normalize(normal), uSun));'); }; }
    }
    const b = new THREE.Mesh(ball, m); b.receiveShadow = b.castShadow = k === 'Saturn'; ti.add(b); g.userData = { b, k, o, m };
    if (k === 'Earth') { const cl = new THREE.Mesh(new THREE.SphereGeometry(1.007, 96, 64), new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: await tex('earth_clouds.jpg', false), transparent: true, depthWrite: false, roughness: 1, opacity: .95 })); ti.add(cl); g.userData.cl = cl; }
    if (o.ring) { const ri = 1.24, ro = 2.27, rg = new THREE.RingGeometry(ri, ro, 200, 1), p = rg.attributes.position, u = rg.attributes.uv, v = new THREE.Vector3(); for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); u.setXY(i, (v.length() - ri) / (ro - ri), .5); }
      const rt = await tex('saturn_ring.png'), ring = new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ map: rt, emissiveMap: rt, emissive: new THREE.Color(.22, .2, .17), transparent: true, side: THREE.DoubleSide, roughness: 1, alphaTest: .02 })); ring.rotation.x = -Math.PI / 2; ring.receiveShadow = true; ti.add(ring); }
    if (o.a) g.add(air(o.a, o.k)); return g;
  }
  const built = new Map(), busy = new Map();
  const load = k => built.has(k) ? Promise.resolve(built.get(k)) : busy.get(k) || (busy.set(k, build(k).then(g => { built.set(k, g); busy.delete(k); return g; }, e => { busy.delete(k); throw e; })), busy.get(k));
  function trim(keep) { for (const [k, g] of built) if (!keep.includes(k)) { S.remove(g); built.delete(k); g.traverse(x => x.material && x.material.dispose()); const o = PL[k]; [o.t, o.b, k === 'Earth' && 'earth_normal.jpg', k === 'Earth' && 'earth_rough.jpg', k === 'Earth' && 'earth_night.jpg', k === 'Earth' && 'earth_clouds.jpg', o.ring && 'saturn_ring.png'].forEach(f => { const t = f && cache.get(f); if (t) { t.dispose(); cache.delete(f); } }); } }
  // one picture per eye, drawn with the same colours as on a page
  const rts = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(64, 64, { samples: 4, depthBuffer: true }); t.texture.colorSpace = THREE.NoColorSpace; return t; });
  const ready = t => { t.isXRRenderTarget = false; t.texture.colorSpace = THREE.NoColorSpace; R.setRenderTarget(t); R.setRenderTarget(null); t.isXRRenderTarget = true; t.texture.colorSpace = THREE.SRGBColorSpace; };
  const ov = new THREE.Texture(); Object.assign(ov, { flipY: false, premultiplyAlpha: true, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, colorSpace: THREE.NoColorSpace });
  const U = { a: { value: null }, o: { value: ov }, c: { value: new THREE.Vector2() }, r: { value: new THREE.Vector2(1, 0) }, f: { value: 1 }, v: { value: 1 }, z: { value: 1 }, k1: { value: 0 }, k2: { value: 0 }, d: { value: 0 } };
  const post = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: U, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `uniform sampler2D a,o;uniform vec2 c,r;uniform float f,v,z,k1,k2,d;
vec3 G(vec2 t){vec2 u=vec2(.5+t.x/${(2 * HALF).toFixed(2)},.5-t.y/${(2 * HALF).toFixed(2)});return (u.x<0.||u.y<0.||u.x>1.||u.y>1.)?vec3(0.):texture2D(a,u).rgb;}
void main(){vec2 p=(gl_FragCoord.xy-c)/f;p.y=-p.y;float q=dot(p,p);vec2 t=p*(1.+k1*q+k2*q*q)*v;t=vec2(t.x*r.x+t.y*r.y,-t.x*r.y+t.y*r.x);vec3 s=vec3(G(t*.996).r,G(t).g,G(t*1.004).b);vec2 w=t-vec2(d,0.);vec2 u=w*z/(1.+sqrt(1.+dot(w,w)));vec4 h=texture2D(o,clamp(.5+u,0.,1.));float e=length(t*z/(1.+sqrt(1.+dot(t,t))));gl_FragColor=vec4((s*(1.-h.a)+h.rgb)*(1.-smoothstep(.45,.498,e)),1.);}` }));
  post.frustumCulled = false; const PS = new THREE.Scene(), PC = new THREE.Camera(); PS.add(post);
  let px = 0, turn = null;
  const P = {
    load, trim, KM, has: k => built.has(k), turn: 0,
    place(az, alt) { return new THREE.Vector3(Math.sin(az * RAD) * Math.cos(alt * RAD), Math.sin(alt * RAD), -Math.cos(az * RAD) * Math.cos(alt * RAD)); },
    face(lon) { turn = lon; }, // bring a longitude to the front, null: free spin
    /* o: key, far (1 = far away, 0 = arrived), size (0..1: next to the Earth), up (degrees), dt */
    set(o) {
      const g = built.get(o.key); for (const [k, x] of built) if (x !== g && !(o.size > 0 && k === o.mate)) S.remove(x); if (!g) return; S.add(g);
      const d = g.userData, b = d.b, r0 = d.o.r || .94, dist = Z + 90 * o.far * o.far, at = P.place(0, o.up); let r = r0, sh = 0;
      if (o.size > 0 && built.has(o.mate)) { const m = built.get(o.mate), A = KM[o.key], B = KM[o.mate], big = .62, ra = A >= B ? big : big * A / B, rb = B >= A ? big : big * B / A, e = o.size; r = r0 + (ra - r0) * e; sh = -.5 * e; if (A < B) sh = -.72 * e; S.add(m); const mx = A >= B ? .62 + Math.max(0, rb * .6) : .42; m.position.copy(at).multiplyScalar(Z).add(new THREE.Vector3(mx + (1 - e) * 4, 0, 0)); m.scale.setScalar(rb * (o.mate === 'Saturn' ? .5 : 1)); m.rotation.x = .12; m.userData.b.rotation.y += .05 * o.dt; P.mate = m; } else P.mate = null;
      g.position.copy(at).multiplyScalar(dist); g.position.x += sh; g.scale.setScalar(r); g.rotation.x = d.o.ring ? .18 + o.up * RAD : .12; d.r = r;
      if (turn !== null) { const p = onBall(turn, 0), want = -Math.atan2(p.x, p.z) + (d.o.tilt > 90 && d.k !== 'Uranus' ? Math.PI : 0); let e = (want - b.rotation.y) % (2 * Math.PI); if (e > Math.PI) e -= 2 * Math.PI; if (e < -Math.PI) e += 2 * Math.PI; b.rotation.y += e * (1 - Math.exp(-2.2 * o.dt)); } else b.rotation.y += d.o.spin * o.dt;
      if (d.cl) d.cl.rotation.y = b.rotation.y * 1.02; if (d.m.uniforms && d.m.uniforms.t) d.m.uniforms.t.value += o.dt * .0012;
      sun.position.copy(g.position).add(new THREE.Vector3(Math.sin(-62 * RAD) * 6, 2.2, Math.cos(-62 * RAD) * 6)); sun.target.position.copy(g.position); P.key = o.key; P.dist = dist; S.updateMatrixWorld(true);
    },
    spin(k, lon) { const g = built.get(k), p = onBall(lon, 0); if (g) g.userData.b.rotation.y = -Math.atan2(p.x, p.z); },
    // where a place on the planet is seen: [azimuth, altitude, visible]
    spot(lon, lat) { const g = built.get(P.key); if (!g) return null; const b = g.userData.b, w = b.localToWorld(onBall(lon, lat).multiplyScalar(1.01)), c = g.position, n = w.clone().sub(c).normalize(), v = w.clone().normalize().negate(); return [Math.atan2(w.x, -w.z) / RAD, Math.asin(w.y / w.length()) / RAD, n.dot(v) > .25]; },
    draw(o) {
      const w = o.w, h = o.h; if (canvas.width !== w || canvas.height !== h) R.setSize(w, h, false);
      const n = Math.max(256, Math.min(2048, Math.round(o.f * o.v0 * 2 * HALF * o.q / 2) * 2)); if (n !== px) { px = n; rts.forEach(t => { t.dispose(); t.isXRRenderTarget = false; t.texture.colorSpace = THREE.NoColorSpace; t.setSize(n, n); ready(t); }); }
      C.rotation.set(o.pitch * RAD, -o.yaw * RAD, 0, 'YXZ');
      const side = new THREE.Vector3(1, 0, 0).applyEuler(C.rotation);
      if (ov.image !== o.ov || ov.userData.w !== o.ov.width) { ov.dispose(); ov.image = o.ov; ov.userData.w = o.ov.width; } ov.needsUpdate = true;
      R.autoClear = true;
      for (let i = 0; i < 2; i++) { C.position.copy(side).multiplyScalar((i ? 1 : -1) * IPD); C.updateMatrixWorld(); sunV.copy(sun.position).sub(sun.target.position).normalize().transformDirection(C.matrixWorldInverse); sun.castShadow = P.key === 'Saturn'; R.setRenderTarget(rts[i]); R.render(S, C); }
      R.setRenderTarget(null); R.autoClear = false; R.setScissorTest(true); const hw = w >> 1;
      U.f.value = o.f; U.v.value = o.v; U.z.value = o.z; U.k1.value = o.k1; U.k2.value = o.k2; U.r.value.set(Math.cos(o.roll), -Math.sin(o.roll));
      for (let i = 0; i < 2; i++) { U.a.value = rts[i].texture; U.c.value.set(o.cx[i], o.cy); U.d.value = (i ? -1 : 1) * IPD / Z; R.setViewport(0, 0, w, h); R.setScissor(i ? hw : 0, 0, i ? w - hw : hw, h); R.render(PS, PC); }
      R.setScissorTest(false);
    },
    free() { trim([]); rts.forEach(t => t.dispose()); px = 0; }
  };
  return P;
}
