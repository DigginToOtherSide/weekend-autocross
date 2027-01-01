/* Scene, input, timing, sound and menus. */
{
const { CARS, COURSES, Sim, makeCourse, buildCar, clamp, LOT } = AX, T = THREE, { Crew } = AX, $ = id => document.getElementById(id);
/* Target times: clean runs by a simple robot driver, one per car and course, plus 5% so they are fair to beat. */
const ROBOT = {
  coffee: { gti: 33.39, '128i': 34.82, a5: 32.97, nb: 35.04, nd3: 34.02, cayman: 32.23, gt3: 31.30 },
  devens: { gti: 46.86, '128i': 49.13, a5: 46.65, nb: 49.73, nd3: 48.06, cayman: 45.53, gt3: 44.62 },
  national: { gti: 38.35, '128i': 40.06, a5: 37.82, nb: 40.29, nd3: 38.90, cayman: 36.14, gt3: 36.07 },
  tight: { gti: 41.46, '128i': 43.07, a5: 40.89, nb: 43.42, nd3: 41.66, cayman: 39.22, gt3: 38.21 },
};
const TARGET = Object.fromEntries(Object.entries(ROBOT).map(([k, v]) => [k, Object.fromEntries(Object.entries(v).map(([c, t]) => [c, Math.round(t * 105) / 100]))]));
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ax_' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ax_' + k, JSON.stringify(v)); } catch {} } };
const pick = Object.assign({ car: 'gti', course: 'coffee', clutch: false, abs: true, tc: true, line: true, sound: true, cam: 0 }, store.get('pick', {}));
if (!(pick.v >= 2)) { pick.v = 2; pick.auto = true; } if (pick.shades === undefined) pick.shades = true;
let touch = matchMedia('(pointer:coarse)').matches; if (pick.auto === undefined) pick.auto = touch; if (touch || pick.auto) pick.clutch = false;
const best = store.get('best2', {}), key = () => pick.course + '_' + pick.car;
const fmt = t => t.toFixed(3);

/* ---------- world ---------- */
const view = $('view');
let renderer;
try { renderer = new T.WebGLRenderer({ canvas: view, antialias: true, powerPreference: 'high-performance' }); }
catch (e) { $('load').textContent = 'This browser has 3D graphics (WebGL) turned off, so the game cannot start.'; throw e; }
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
const scene = new T.Scene(), cam = new T.PerspectiveCamera(55, 1, .1, 1600);
scene.fog = new T.Fog(0xbcd3e6, 260, 1150);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const canvasTex = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; };
const skyTex = canvasTex(16, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); [[0,'#2f74c8'],[.3,'#5a9be0'],[.46,'#a9cdec'],[.5,'#e8e3d6'],[.505,'#b59672'],[1,'#77624d']].forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, h); });
const sky = new T.Mesh(new T.SphereGeometry(1300, 24, 24), new T.MeshBasicMaterial({ map: skyTex, side: T.BackSide, fog: false, toneMapped: false })); scene.add(sky);
{ /* reflections: sky, a bright sun patch and a light horizon band */
  const e = new T.Scene(), et = canvasTex(16, 256, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); [[0,'#7f9bbd'],[.34,'#9db4cc'],[.48,'#e4e6e6'],[.5,'#8d8277'],[.53,'#3f4043'],[1,'#2a2b2e']].forEach(s => q.addColorStop(...s)); g.fillStyle = q; g.fillRect(0, 0, w, h); });
  e.add(new T.Mesh(new T.SphereGeometry(50, 24, 24), new T.MeshBasicMaterial({ map: et, side: T.BackSide })));
  const lamp = (x, y, z, w, h, k) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(k, k, k * .95), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); e.add(m); };
  lamp(18, 26, 12, 9, 9, 14); lamp(-30, 10, -10, 30, 5, 2.2); lamp(20, 7, -32, 34, 3, 2);
  scene.environment = new T.PMREMGenerator(renderer).fromScene(e, .02).texture;
}
const sun = new T.DirectionalLight(0xfff0d8, 2.6); sun.castShadow = true; sun.shadow.mapSize.setScalar(touch ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 160 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .03;
scene.add(sun, sun.target, new T.HemisphereLight(0xbfdcff, 0x8a7358, .55));
const tar = canvasTex(512, 512, (g, w, h) => {
  g.fillStyle = '#6a6b6e'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 26000; i++) { const v = 70 + rnd() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v + 3},.35)`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 1.5, 1 + rnd() * 1.5); }
  for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(38,38,42,.5)'; g.lineWidth = 1.6; g.beginPath(); let x = rnd() * w, y = rnd() * h; g.moveTo(x, y); for (let k = 0; k < 9; k++) g.lineTo(x += rnd() * 50 - 25, y += rnd() * 50 - 15); g.stroke(); }
}); tar.wrapS = tar.wrapT = T.RepeatWrapping; tar.repeat.set(48, 27); tar.anisotropy = 8;
const flat = (w, h, m, y) => { const p = new T.Mesh(new T.PlaneGeometry(w, h), m); p.rotation.x = -Math.PI / 2; p.position.y = y; p.receiveShadow = true; return p; };
const desert = new T.Group(), devens = new T.Group(); let into = desert; scene.add(desert, devens);
desert.add(flat(2400, 2400, new T.MeshStandardMaterial({ color: 0xb08f66, roughness: 1 }), -.06));
devens.add(flat(2400, 2400, new T.MeshStandardMaterial({ color: 0x66793c, roughness: 1 }), -.06));
scene.add(flat(LOT.x * 2, LOT.z * 2, new T.MeshStandardMaterial({ map: tar, roughness: .95, envMapIntensity: .35 }), 0));
{ /* faded parking bays, kerbs, shrubs, light poles, paddock, mountains */
  const d = new T.Object3D(), inst = (g, m, list, sh) => { const k = new T.InstancedMesh(g, m, list.length); list.forEach((f, i) => { d.position.set(0, 0, 0); d.rotation.set(0, 0, 0); d.scale.set(1, 1, 1); f(d); d.updateMatrix(); k.setMatrixAt(i, d.matrix); }); k.castShadow = !!sh; k.frustumCulled = false; into.add(k); return k; };
  into = desert; const bays = []; for (const z of [-120, -84, -48, -12, 24, 60, 96]) for (let x = -231; x <= 231; x += 3) bays.push(o => { o.position.set(x, .006, z); });
  inst(new T.BoxGeometry(.09, .004, 10.5), new T.MeshStandardMaterial({ color: 0xd8d6cc, transparent: true, opacity: .26, roughness: 1, depthWrite: false }), bays);
  const kerb = new T.MeshStandardMaterial({ color: 0xbab5aa, roughness: .9 });
  inst(new T.BoxGeometry(1, .14, 1), kerb, [[0, LOT.z, LOT.x * 2, .35], [0, -LOT.z, LOT.x * 2, .35], [LOT.x, 0, .35, LOT.z * 2], [-LOT.x, 0, .35, LOT.z * 2]].map(k => o => { o.position.set(k[0], .05, k[1]); o.scale.set(k[2], 1, k[3]); }));
  const bush = new T.IcosahedronGeometry(1, 0);
  for (const [c, n] of [[0x6c7a45, 420], [0x8c8a52, 420]]) { const l = []; while (l.length < n) { const x = (rnd() - .5) * 1000, z = (rnd() - .5) * 900; if (Math.abs(x) < LOT.x + 5 && Math.abs(z) < LOT.z + 5) continue; const s = .5 + rnd() * 1.1; l.push(o => { o.position.set(x, s * .3, z); o.scale.set(s, s * .7, s); o.rotation.y = x; }); } inst(bush, new T.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true }), l); }
  into = scene; const poles = []; for (const x of [-180, -60, 60, 180]) for (const z of [-LOT.z - 2, LOT.z + 2]) poles.push([x, z]);
  const steel = new T.MeshStandardMaterial({ color: 0x777b80, roughness: .5, metalness: .6 });
  inst(new T.CylinderGeometry(.09, .15, 9, 8), steel, poles.map(p => o => o.position.set(p[0], 4.5, p[1])), true);
  inst(new T.BoxGeometry(.5, .12, 2.2), steel, poles.map(p => o => o.position.set(p[0], 9, p[1] - Math.sign(p[1]) * .9)), true);
  const tents = []; for (let i = 0; i < 9; i++) tents.push([-64 + i * 16, LOT.z - 7]);
  const tc = [0xf3efe6, 0xff5a1f, 0x2b5fa8]; tc.forEach((c, q) => {
    const t = tents.filter((_, i) => i % 3 === q);
    const roof = new T.ConeGeometry(2.9, 1.1, 4); roof.rotateY(Math.PI / 4); inst(roof, new T.MeshStandardMaterial({ color: c, roughness: .8, flatShading: true }), t.map(p => o => o.position.set(p[0], 3.05, p[1])), true);
  });
  inst(new T.CylinderGeometry(.04, .04, 2.5, 6), steel, tents.flatMap(p => [[-1.9, -1.9], [1.9, -1.9], [-1.9, 1.9], [1.9, 1.9]].map(q => o => o.position.set(p[0] + q[0], 1.25, p[1] + q[1]))), true);
  const van = new T.MeshStandardMaterial({ color: 0xece8df, roughness: .5 }); inst(new T.BoxGeometry(7, 2.7, 2.5), van, [[-90, LOT.z - 7], [-110, LOT.z - 7], [88, LOT.z - 7]].map(p => o => o.position.set(p[0], 1.9, p[1])), true);
  into = desert;
  /* ridges */
  const ridge = (R, hgt, col, top, seedn, base) => {
    const n = 300, m = 8, pos = [], colr = [], idx = [], c1 = new T.Color(col), c2 = new T.Color(top), c = new T.Color();
    const nz = (a, f, p) => Math.sin(a * f + p) * .5 + .5;
    for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2, e = .30 + .7 * Math.pow(nz(a, 3, seedn) * .5 + nz(a, 7, seedn * 2) * .3 + nz(a, 13, seedn * 3) * .2, 1.6);
      for (let j = 0; j <= m; j++) { const t = j / m, jag = (rnd() - .5) * .16 * (j ? 1 : 0), y = base + hgt * e * (t + jag), r = R + t * hgt * .9 + (rnd() - .5) * hgt * .3; pos.push(Math.sin(a) * r, j ? y : -4, Math.cos(a) * r); c.copy(c1).lerp(c2, clamp(t + (rnd() - .5) * .5, 0, 1)); colr.push(c.r, c.g, c.b); } }
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(colr, 3)); g.setIndex(idx);
    into.add(new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1, side: T.DoubleSide, envMapIntensity: .5 })));
  };
  ridge(470, 44, 0x9a8a5c, 0xb98a5e, 1.3, 0); ridge(700, 150, 0xa9623f, 0xd9a279, 4.1, 0);
  /* Devens: runway paint, slab joints, autumn woods and low hills */
  into = devens; const paint = new T.MeshStandardMaterial({ color: 0xe9e6da, transparent: true, opacity: .5, roughness: 1, depthWrite: false }), slab = (x, z, w, l) => o => { o.position.set(x, .007, z); o.scale.set(w, 1, l); };
  const bars = []; for (let x = -216; x < 220; x += 36) bars.push(slab(x, 0, 20, .9)); for (const z of [-34, 34]) bars.push(slab(0, z, 470, .7)); for (let i = 0; i < 8; i++) for (const e of [-1, 1]) bars.push(slab(e * 222, (i - 3.5) * 7.6, 22, 2.2));
  inst(new T.BoxGeometry(1, .004, 1), paint, bars);
  const joint = []; for (let x = -240; x <= 240; x += 7.5) joint.push(slab(x, 0, .07, LOT.z * 2)); for (let z = -135; z <= 135; z += 7.5) joint.push(slab(0, z, LOT.x * 2, .07));
  inst(new T.BoxGeometry(1, .002, 1), new T.MeshStandardMaterial({ color: 0x35363a, transparent: true, opacity: .45, roughness: 1, depthWrite: false }), joint);
  const spot = near => { for (;;) { const a = rnd() * 6.283, r = near + rnd() * 120, x = Math.sin(a) * r * 1.4, z = Math.cos(a) * r; if (Math.abs(x) > LOT.x + 30 || Math.abs(z) > LOT.z + 32) return [x, z]; } };
  const leaf = new T.IcosahedronGeometry(1, 1), crown = (c, n, near) => { const l = []; for (let i = 0; i < n; i++) { const [x, z] = spot(near), h = 9 + rnd() * 8; l.push(o => { o.position.set(x, h * .55, z); o.scale.set(h * .36, h * .52, h * .36); o.rotation.y = x; }); } inst(leaf, new T.MeshStandardMaterial({ color: c, roughness: 1, flatShading: true, envMapIntensity: .4 }), l); };
  crown(0x52692f, 330, 175); crown(0xb5651f, 190, 175); crown(0xc99a2e, 170, 175); crown(0x94331c, 110, 175);
  const pine = []; for (let i = 0; i < 420; i++) { const [x, z] = spot(185), h = 13 + rnd() * 10; pine.push(o => { o.position.set(x, h / 2, z); o.scale.set(h * .2, h, h * .2); }); }
  inst(new T.ConeGeometry(1, 1, 7), new T.MeshStandardMaterial({ color: 0x24402c, roughness: 1, flatShading: true, envMapIntensity: .4 }), pine);
  ridge(620, 46, 0x4d5f38, 0x8a7440, 2.2, 0);
}
/* clouds */
{ const t = canvasTex(256, 128, (g) => { for (let i = 0; i < 26; i++) { const x = 50 + rnd() * 156, y = 50 + rnd() * 40, r = 14 + rnd() * 26, q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 128); } });
  for (let i = 0; i < 11; i++) { const s = new T.Sprite(new T.SpriteMaterial({ map: t, fog: false, transparent: true, opacity: .8, depthWrite: false })), a = i * .63, r = 1000; s.position.set(Math.sin(a) * r, 290 + rnd() * 250, Math.cos(a) * r); s.scale.set(240 + rnd() * 160, 90 + rnd() * 40, 1); scene.add(s); } }

/* ---------- cones and course ---------- */
const coneGeo = (() => {
  const pr = [[.125,.02],[.095,.16],[.088,.19],[.066,.30],[.06,.33],[.025,.50],[0,.505]].map(p => new T.Vector2(...p));
  const a = new T.LatheGeometry(pr, 16).toNonIndexed(), b = new T.BoxGeometry(.30, .03, .30).toNonIndexed(); b.translate(0, .015, 0);
  const P = [...a.attributes.position.array, ...b.attributes.position.array], N = [...a.attributes.normal.array, ...b.attributes.normal.array], C = [];
  for (let i = 0; i < P.length; i += 9) { const y = (P[i+1] + P[i+4] + P[i+7]) / 3, w = y > .19 && y < .30, k = w ? [1, 1, .96] : [1, .10, .012]; C.push(...k, ...k, ...k); }
  const g = new T.BufferGeometry(); for (const [n, v] of [['position', P], ['normal', N], ['color', C]]) g.setAttribute(n, new T.Float32BufferAttribute(v, 3)); return g;
})();
const coneMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6 }), dummy = new T.Object3D();
let course, coneMesh, cones = [], courseGrp, crew;
function layCourse(id) {
  course = makeCourse(id); { const d = COURSES.find(c => c.id === id).scene === 'devens'; devens.visible = d; desert.visible = !d; scene.fog.color.set(d ? 0xc4d3dd : 0xbcd3e6); }
  if (courseGrp) { scene.remove(courseGrp); courseGrp.traverse(o => o.geometry && o.geometry !== coneGeo && o.geometry.dispose()); }
  courseGrp = new T.Group(); scene.add(courseGrp);
  coneMesh = new T.InstancedMesh(coneGeo, coneMat, course.cones.length); coneMesh.castShadow = true; coneMesh.frustumCulled = false;
  const ptr = new T.InstancedMesh(coneGeo, coneMat, course.pointers.length || 1); ptr.castShadow = true; ptr.frustumCulled = false;
  course.pointers.forEach((p, i) => { dummy.position.set(p.x, .13, p.z); dummy.rotation.set(0, 0, 0); dummy.rotation.order = 'YXZ'; dummy.rotation.y = p.h + Math.PI; dummy.rotation.x = -Math.PI / 2 + .25; dummy.updateMatrix(); ptr.setMatrixAt(i, dummy.matrix); });
  courseGrp.add(coneMesh, ptr);
  const white = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .55, depthWrite: false });
  /* chalk box round every cone, and start and finish lines */
  const ring = new T.InstancedMesh(new T.RingGeometry(.26, .31, 4, 1, Math.PI / 4).rotateX(-Math.PI / 2), white, course.cones.length);
  course.cones.forEach((c, i) => { dummy.position.set(c.x, .012, c.z); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); ring.setMatrixAt(i, dummy.matrix); }); ring.frustumCulled = false; courseGrp.add(ring);
  for (const g of [course.gates[0], course.gates[course.gates.length - 1]]) { const l = new T.Mesh(new T.PlaneGeometry(g.hi - g.lo - .4, .28).rotateX(-Math.PI / 2), white); l.position.set(g.x, .014, g.z); l.rotation.y = g.h; courseGrp.add(l); }
  /* arrows along the ideal line */
  const arrow = new T.BufferGeometry(); arrow.setAttribute('position', new T.Float32BufferAttribute([0,0,.55, .32,0,-.15, 0,0,.12, 0,0,.55, 0,0,.12, -.32,0,-.15], 3));
  const pts = course.line.filter((_, i) => i % 4 === 2), ar = new T.InstancedMesh(arrow, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .5, side: T.DoubleSide, depthWrite: false }), pts.length);
  pts.forEach((p, i) => { const q = pts[Math.min(i + 1, pts.length - 1)], o = pts[Math.max(0, i - 1)]; dummy.position.set(p.x, .018, p.z); dummy.rotation.set(0, Math.atan2(q.x - o.x, q.z - o.z), 0); dummy.updateMatrix(); ar.setMatrixAt(i, dummy.matrix); });
  ar.frustumCulled = false; course.arrows = ar; courseGrp.add(ar);
  const gm = new T.Mesh(new T.PlaneGeometry(1, 1.1).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, opacity: .5, depthWrite: false })); course.mark = gm; courseGrp.add(gm);
  /* bold ribbon for the track picker */
  const rb = [], ri = []; course.line.forEach((p, i, l) => { const q = l[Math.min(i + 1, l.length - 1)], o = l[Math.max(0, i - 1)], h = Math.atan2(q.x - o.x, q.z - o.z), w = 1.5; rb.push(p.x + Math.cos(h) * w, .1, p.z - Math.sin(h) * w, p.x - Math.cos(h) * w, .1, p.z + Math.sin(h) * w); if (i) { const k = i * 2; ri.push(k - 2, k - 1, k, k, k - 1, k + 1); } });
  const rg = new T.BufferGeometry(); rg.setAttribute('position', new T.Float32BufferAttribute(rb, 3)); rg.setIndex(ri); course.ribbon = new T.Mesh(rg, new T.MeshBasicMaterial({ color: 0xff5a1f, side: T.DoubleSide, toneMapped: false })); courseGrp.add(course.ribbon);
  /* timing light posts */
  const post = new T.MeshStandardMaterial({ color: 0x23262b }); for (const g of [course.gates[0], course.gates[course.gates.length - 1]]) for (const s of [g.lo - .9, g.hi + .9]) { const b = new T.Mesh(new T.BoxGeometry(.18, .9, .18), post); b.position.set(g.x + Math.cos(g.h) * s, .45, g.z - Math.sin(g.h) * s); b.castShadow = true; courseGrp.add(b); }
  { const xs = course.line.map(p => p.x), zs = course.line.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs); course.box = { x: (x0 + x1) / 2, z: (Math.min(...zs) + Math.max(...zs)) / 2, w: x1 - x0 }; }
  crew = new Crew(course, LOT); courseGrp.add(crew.group);
  resetCones();
}
function resetCones() {
  crew.calm();
  cones = course.cones.map(c => ({ x: c.x, y: 0, z: c.z, after: c.after, hit: false, live: false, v: [0,0,0], q: new T.Quaternion(), w: new T.Vector3() }));
  cones.forEach((_, i) => putCone(i));
}
function putCone(i) { const c = cones[i]; dummy.position.set(c.x, c.y, c.z); dummy.quaternion.copy(c.q); dummy.updateMatrix(); coneMesh.setMatrixAt(i, dummy.matrix); coneMesh.instanceMatrix.needsUpdate = true; }
const tq = new T.Quaternion(), up = new T.Vector3(), flatQ = new T.Quaternion();
function stepCones(dt) {
  cones.forEach((c, i) => { if (!c.live) return;
    c.v[1] -= 9.81 * dt; c.x += c.v[0] * dt; c.y += c.v[1] * dt; c.z += c.v[2] * dt;
    const a = c.w.length() * dt; if (a > 1e-5) c.q.premultiply(tq.setFromAxisAngle(up.copy(c.w).normalize(), a));
    up.set(0, 1, 0).applyQuaternion(c.q); const floor = .13 * Math.sqrt(Math.max(0, 1 - up.y * up.y)) + (up.y < 0 ? -up.y * .5 : 0);
    if (c.y < floor) { c.y = floor; c.v[1] *= -.35; const f = Math.exp(-4 * dt); c.v[0] *= f; c.v[2] *= f; c.w.multiplyScalar(Math.exp(-5 * dt));
      if (Math.hypot(...c.v) < 1.2) { const t = up.y > .6 ? up.clone().set(0, 1, 0) : up.clone().setY(.25).normalize(); flatQ.setFromUnitVectors(up, t).multiply(c.q); c.q.slerp(flatQ, Math.min(1, dt * 9)); if (Math.hypot(c.v[0], c.v[2]) < .05) c.live = false; } }
    putCone(i); });
}

/* ---------- skid marks and smoke ---------- */
const SK = 2600, skPos = new Float32Array(SK * 18), skGeo = new T.BufferGeometry(); skGeo.setAttribute('position', new T.BufferAttribute(skPos, 3).setUsage(T.DynamicDrawUsage));
const skid = new T.Mesh(skGeo, new T.MeshBasicMaterial({ color: 0x0c0c0e, transparent: true, opacity: .34, depthWrite: false, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -1 })); skid.frustumCulled = false; scene.add(skid);
let skN = 0; const last = [null, null, null, null];
function mark(i, x, z, h, w, on) {
  if (!on) { last[i] = null; return; }
  const l = last[i], cx = Math.cos(h) * w / 2, cz = -Math.sin(h) * w / 2, n = [x + cx, z + cz, x - cx, z - cz];
  if (l && Math.hypot(x - l.x, z - l.z) < .22) return;
  if (l) { const a = l.n, y = .009; skPos.set([a[0],y,a[1], a[2],y,a[3], n[0],y,n[1], n[0],y,n[1], a[2],y,a[3], n[2],y,n[3]], (skN++ % SK) * 18); skGeo.attributes.position.needsUpdate = true; }
  last[i] = { x, z, n };
}
const puffT = canvasTex(64, 64, g => { const q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.7)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); });
const puffs = Array.from({ length: 46 }, () => { const s = new T.Sprite(new T.SpriteMaterial({ map: puffT, color: 0xe4e2de, transparent: true, opacity: 0, depthWrite: false })); s.visible = false; scene.add(s); return { s, t: 9, v: 0 }; }); let pN = 0;
function puff(x, z, k, c) { const p = puffs[pN++ % puffs.length]; p.t = 0; p.k = k; p.s.visible = true; p.s.material.color.set(c || 0xe4e2de); p.s.position.set(x + (Math.random() - .5) * .3, .2, z + (Math.random() - .5) * .3); }

/* ---------- cars ---------- */
const cache = {}; const getCar = id => cache[id] || (cache[id] = buildCar(CARS.find(c => c.id === id)));
let car, mesh, sim, ghost, ghostT;
const ghostMat = new T.MeshBasicMaterial({ color: 0x8fe3ff, transparent: true, opacity: .16, depthWrite: false });
function useCar(id) {
  if (mesh) scene.remove(mesh); if (ghost) { scene.remove(ghost); ghost = null; }
  car = CARS.find(c => c.id === id); mesh = getCar(id); scene.add(mesh); if (mesh.userData.shades) mesh.userData.shades.visible = pick.shades;
  sim = new Sim(car, { auto: pick.auto, clutchPedal: pick.clutch, abs: pick.abs, tc: pick.tc });
  sim.surface = (x, z) => Math.abs(x) < LOT.x && Math.abs(z) < LOT.z ? 1 : .5;
}
function makeGhost() {
  if (ghost) scene.remove(ghost); ghost = null; ghostT = best[key()]?.g; if (!ghostT) return;
  const keep = mesh.userData; mesh.userData = {}; ghost = mesh.clone(); mesh.userData = keep; ghost.traverse(o => { if (o.isMesh) { o.material = ghostMat; o.castShadow = o.receiveShadow = false; } }); ghost.visible = false; scene.add(ghost);
}
const vis = { roll: 0, pitch: 0 };
function pose(dt) {
  const u = mesh.userData; mesh.position.set(sim.x, 0, sim.z); mesh.rotation.y = sim.h;
  const k = 1 - Math.exp(-dt * 12), soft = car.id === 'gt3' ? .0022 : car.id === 'cayman' ? .0028 : car.id === '128i' || car.id === 'a5' ? .0046 : .0042;
  vis.roll += (sim.fay * soft - vis.roll) * k; vis.pitch += (-sim.fax * soft * .75 - vis.pitch) * k;
  u.body.rotation.set(vis.pitch, 0, vis.roll); u.body.position.y = sim.running ? Math.sin(performance.now() * .05) * .0006 : 0;
  u.wheels.forEach((w, i) => { w.steer.rotation.y = i < 2 ? sim.steer : 0; w.spin.rotation.x = sim.spin[i] % (Math.PI * 2); });
  if (u.sw) u.sw.rotation.z = sim.steer * -5; if (u.head) { u.head.rotation.y = clamp(sim.steer * 1.1, -.5, .5); u.head.rotation.z = clamp(-vis.roll * 2.5, -.15, .15); }
}

/* ---------- input ---------- */
const down = new Set(), pad = { steer: 0 };
const MAP = { KeyW: 'thr', ArrowUp: 'thr', KeyS: 'brk', ArrowDown: 'brk', KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r', Space: 'hb', ShiftLeft: 'clu', ShiftRight: 'clu' };
const act = { up: () => shift(1), dn: () => shift(-1), cam: () => { pick.cam = (pick.cam + 1) % 3; save(); }, reset: () => state !== 'menu' && grid(), menu: () => state !== 'menu' && menu(), line: () => { pick.line = !pick.line; save(); }, snd: () => toggleSound() };
const ONCE = { KeyE: 'up', KeyQ: 'dn', KeyC: 'cam', KeyR: 'reset', Escape: 'menu', KeyL: 'line', KeyM: 'snd' };
function shift(d) { if (!pick.auto && state !== 'menu') sim.shift(d); }
addEventListener('keydown', e => {
  if (e.ctrlKey && !e.code.startsWith('Control') || e.metaKey || e.altKey) return;
  if (state === 'menu') {
    const d = e.code === 'ArrowRight' ? 1 : e.code === 'ArrowLeft' ? -1 : 0, onBtn = document.activeElement && document.activeElement.tagName === 'BUTTON';
    if (d && scr === 'car') { e.preventDefault(); cycle('car', CARS, d); } else if (d && scr === 'track') { e.preventDefault(); cycle('course', COURSES, d); }
    else if (e.code === 'Enter' && (!onBtn || scr === 'car' || scr === 'track') && !(onBtn && document.activeElement.closest('#foot,#bar'))) { e.preventDefault(); scr === 'title' ? show('car') : $('start').click(); }
    else if (e.code === 'Escape' && scr !== 'title') $('back0').click(); else if (e.code === 'KeyM' && !e.repeat) toggleSound();
    return;
  }
  if (!$('res').hidden && (e.code === 'Enter' || e.code === 'Tab')) return;
  if (MAP[e.code]) { down.add(MAP[e.code]); e.preventDefault(); }
  if (e.repeat) return;
  if (ONCE[e.code]) { act[ONCE[e.code]](); e.preventDefault(); }
  const n = e.code.match(/^(?:Digit|Numpad)(\d)$/); if (n && !pick.auto && +n[1] <= car.gears.length) sim.setGear(+n[1]);
});
addEventListener('keyup', e => MAP[e.code] && down.delete(MAP[e.code])); addEventListener('blur', () => down.clear());
const padWas = {};
function readInput() {
  const i = { thr: down.has('thr') ? 1 : 0, brk: down.has('brk') ? 1 : 0, steer: (down.has('l') ? 1 : 0) - (down.has('r') ? 1 : 0), hb: down.has('hb'), clutch: down.has('clu') ? 1 : 0 };
  if (pad.steer) i.steer = pad.steer;
  let p = null; try { p = [...navigator.getGamepads()].find(g => g && g.connected && g.buttons.length > 9); } catch {}
  if (p) {
    const dz = v => Math.abs(v) < .1 ? 0 : (v - Math.sign(v) * .1) / .9, s = -dz(p.axes[0]); if (s) i.steer = Math.sign(s) * Math.pow(Math.abs(s), 1.35);
    i.thr = Math.max(i.thr, p.buttons[7].value); i.brk = Math.max(i.brk, p.buttons[6].value); i.clutch = Math.max(i.clutch, p.buttons[0].value); i.hb = i.hb || p.buttons[1].pressed;
    for (const [b, a] of [[5, 'up'], [4, 'dn'], [3, 'cam'], [9, 'reset'], [8, 'menu']]) { const on = p.buttons[b].pressed; if (on && !padWas[b]) act[a](); padWas[b] = on; }
  }
  return i;
}

/* touch: drag the left half to steer, hold the pedals on the right */
function touchOn() { touch = true; document.body.classList.add('touch'); if (pick.clutch) { pick.clutch = false; pick.auto = true; document.body.classList.add('auto'); } size(); }
addEventListener('pointerdown', e => { if (e.pointerType === 'touch' && !document.body.classList.contains('touch')) { touchOn(); if (state === 'menu') paintMenu(); } }, true);
{
  const w = $('wheel'), knob = $('knob'); let id = null, x0 = 0;
  const move = e => { const r = Math.max(56, Math.min(90, innerWidth * .11)), d = clamp((e.clientX - x0) / r, -1, 1); pad.steer = -Math.sign(d) * Math.pow(Math.abs(d), 1.25); knob.style.transform = `translate(${d * 58}px)`; };
  w.onpointerdown = e => { if (id !== null) return; id = e.pointerId; x0 = e.clientX; try { w.setPointerCapture(id); } catch {} move(e); e.preventDefault(); };
  w.onpointermove = e => e.pointerId === id && move(e);
  w.onpointerup = w.onpointercancel = w.onlostpointercapture = e => { if (e.pointerId !== id) return; id = null; pad.steer = 0; knob.style.transform = ''; };
  for (const b of document.querySelectorAll('#pads [data-hold]')) { const k = b.dataset.hold, up = () => { down.delete(k); b.classList.remove('on'); }; b.onpointerdown = e => { down.add(k); b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch {} e.preventDefault(); }; b.onpointerup = b.onpointercancel = b.onlostpointercapture = up; }
  for (const b of document.querySelectorAll('.pedal[data-tap]')) b.onpointerdown = e => { e.preventDefault(); act[b.dataset.tap](); };
  for (const b of document.querySelectorAll('#tools [data-tap]')) b.onclick = () => { act[b.dataset.tap](); b.blur(); };
  if (!document.fullscreenEnabled) $('full').remove(); else $('full').onclick = () => { const p = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(); p && p.catch && p.catch(() => {}); };
  document.addEventListener('contextmenu', e => touch && e.preventDefault());
}

/* ---------- sound ---------- */
/* One voice per engine. sub: uneven half-engine orders; mid: one bank of cylinders; edge: how slowly the overtones fade;
   body: exhaust resonances [Hz, dB]; open/shut: filter opening on and off the gas; air: intake hiss; whistle: turbo. */
const VOICE = {
  gti: { sub: .10, mid: .34, edge: 1.05, drive: 2.2, body: [[115, 8], [310, 4]], open: 1900, shut: 420, air: .07, whistle: .05, pop: .5, vol: 1.05 },
  '128i': { sub: .05, mid: .16, edge: 1.15, drive: 1.3, body: [[160, 4], [520, 5]], open: 2500, shut: 480, air: .09, whistle: 0, pop: .1, vol: 1 },
  a5: { sub: .07, mid: .26, edge: 1.2, drive: 1.7, body: [[105, 7], [260, 3]], open: 1500, shut: 380, air: .06, whistle: .04, pop: .25, vol: .95 },
  nb: { sub: .17, mid: .42, edge: .82, drive: 2.0, body: [[190, 6], [720, 5]], open: 2300, shut: 560, air: .13, whistle: 0, pop: .2, vol: .95 },
  nd3: { sub: .09, mid: .30, edge: .80, drive: 1.8, body: [[150, 6], [900, 6]], open: 2900, shut: 520, air: .12, whistle: 0, pop: .3, vol: 1 },
  cayman: { sub: .14, mid: .62, edge: .80, drive: 2.3, body: [[130, 6], [640, 7]], open: 3600, shut: 620, air: .15, whistle: 0, pop: .5, vol: 1.1 },
  gt3: { sub: .18, mid: .58, edge: .62, drive: 2.9, body: [[170, 5], [1150, 8]], open: 5200, shut: 900, air: .22, whistle: 0, pop: .35, vol: 1.15 },
};
function paintSound() { for (const b of document.querySelectorAll('.snd')) { b.textContent = pick.sound ? 'Sound on' : 'Sound off'; b.setAttribute('aria-pressed', !!pick.sound); } }
function toggleSound() { pick.sound = !pick.sound; save(); paintSound(); if (pick.sound) { sound(); voice(); au && au.x.resume && au.x.resume(); thud(660, .3, .12); } if (state === 'menu') paintMenu(); }
for (const b of document.querySelectorAll('.snd')) b.onclick = () => { toggleSound(); b.blur(); };
let au;
function sound() {
  if (au || !pick.sound) return; const A = window.AudioContext || window.webkitAudioContext; if (!A) return;
  try {
    const x = new A(), out = x.createGain(); out.gain.value = 0; const cmp = x.createDynamicsCompressor(); out.connect(cmp); cmp.connect(x.destination);
    const nb = x.createBuffer(1, x.sampleRate * 2, x.sampleRate), d = nb.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const noise = (type, f, q) => { const s = x.createBufferSource(); s.buffer = nb; s.loop = true; const b = x.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; const g = x.createGain(); g.gain.value = 0; s.connect(b); b.connect(g); g.connect(out); s.start(); return { g, b }; };
    const o1 = x.createOscillator(), o2 = x.createOscillator(), lp = x.createBiquadFilter(), g = x.createGain(), pre = x.createGain(), sh = x.createWaveShaper(), b1 = x.createBiquadFilter(), b2 = x.createBiquadFilter(), wh = x.createOscillator(), whg = x.createGain();
    const cv = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const v = i / 511.5 - 1; cv[i] = Math.tanh(v * 1.6 + .25) - Math.tanh(.25); } sh.curve = cv; sh.oversample = '2x';
    lp.type = 'lowpass'; lp.Q.value = 1.1; g.gain.value = 0; whg.gain.value = 0; b1.type = b2.type = 'peaking'; b1.Q.value = 1.2; b2.Q.value = 1.6;
    o1.connect(pre); o2.connect(pre); pre.connect(sh); sh.connect(b1); b1.connect(b2); b2.connect(lp); lp.connect(g); g.connect(out); wh.connect(whg); whg.connect(out); wh.start(); o1.start(); o2.start(); o2.detune.value = 9;
    au = { x, out, o1, o2, lp, g, pre, b1, b2, wh, whg, pop: 0, was: 0, air: noise('bandpass', 500, .6), sq: noise('bandpass', 1050, 7), sq2: noise('bandpass', 1480, 9), wind: noise('lowpass', 420, .3) };
  } catch { au = null; }
}
function voice() {  /* harmonics of half engine speed; the firing order depends on the cylinder count */
  if (!au) return; const n = 48, re = new Float32Array(n), im = new Float32Array(n), c = car.cyl, V = VOICE[car.id], r = [.0,.5,.9,.3,.6,.2,.8,.4,.35,.7];
  for (let k = 1; k < n; k++) im[k] = k % c === 0 ? 1 / Math.pow(k / c, V.edge) : (k % (c / 2) === 0 ? V.mid : V.sub * r[k % 10]) / Math.pow(1 + k / c, V.edge * .7);
  const w = au.x.createPeriodicWave(re, im); au.o1.setPeriodicWave(w); au.o2.setPeriodicWave(w); au.pre.gain.value = V.drive * .5;
  [au.b1, au.b2].forEach((b, i) => { b.frequency.value = V.body[i][0]; b.gain.value = V.body[i][1]; });
}
function hear(on) {
  if (!au) return; const t = au.x.currentTime, s = (p, v, k = .03) => p.setTargetAtTime(v, t, k), f = Math.max(8, sim.rpm / 120), L = sim.load || 0, rk = sim.rpm / car.redline;
  s(au.out.gain, on && pick.sound && !document.hidden ? .55 : 0, .08); s(au.o1.frequency, f, .015); s(au.o2.frequency, f, .015);
  const V = VOICE[car.id]; s(au.lp.frequency, V.shut + L * V.open * (.35 + .65 * rk) + rk * V.shut * 1.4); s(au.g.gain, sim.rpm > 250 ? V.vol * (.13 + .15 * L + .12 * rk) : 0);
  s(au.air.g.gain, L * rk * V.air); s(au.wh.frequency, 2600 + sim.rpm * .9 + sim.boost * 1400, .08); s(au.whg.gain, V.whistle * sim.boost * rk * .35, .08);
  /* a few pops when you come off the gas at high revs */
  if (on && au.was > .7 && L < .1 && rk > .6) au.pop = 3 + Math.random() * 4 | 0; au.was = L; if (on && au.pop > 0 && Math.random() < .25) { au.pop--; thud(150 + Math.random() * 90, V.pop * .5, .06); }
   s(au.air.b.frequency, 400 + rk * 1500);
  const q = clamp((sim.sat - .85) / .9, 0, 1) * clamp(sim.speed / 6, 0, 1); s(au.sq.g.gain, q * .55); s(au.sq2.g.gain, q * q * .35); s(au.sq.b.frequency, 900 + sim.speed * 9 - q * 130);
  s(au.wind.g.gain, Math.min(.16, sim.speed * sim.speed * .00022));
}
function thud(f, v, len) { if (!au || !pick.sound) return; const t = au.x.currentTime, o = au.x.createOscillator(), g = au.x.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .35, t + len); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(au.out); o.start(t); o.stop(t + len); }

/* ---------- a run ---------- */
let state = 'menu', clock = 0, gate = 0, hits = 0, missed = 0, rec = [], recT = 0, endT = 0, result = null, sayT = 0, runs = {}, accum = 0;
function say(t, s = '', d = 1.6) { const e = $('say'); e.textContent = t; if (s) { const m = document.createElement('small'); m.textContent = s; e.append(m); } e.style.opacity = 1; sayT = d; }
function grid() {
  sound(); au && au.x.resume && au.x.resume(); save();
  useCar(pick.car); voice(); const p = course.startPose; sim.reset(p.x, p.z, p.h); resetCones(); makeGhost();
  state = 'grid'; clock = 0; gate = 0; hits = 0; missed = 0; rec = []; recT = 0; result = null; accum = 0; last.fill(null); vis.roll = vis.pitch = 0; camH = p.h; camSnap = true; down.clear();
  $('menu').hidden = true; $('res').hidden = true; $('hud').hidden = false; document.activeElement && document.activeElement.blur && document.activeElement.blur();
  const ks = pick.auto ? [] : pick.clutch ? [['Shift', 'Clutch'], ['E Q', 'Gear up, down'], ['1–6', 'Pick a gear']] : [['E Q', 'Gear up, down'], ['1–6', 'Pick a gear']];
  $('keys').innerHTML = [['↑ ↓', pick.auto ? 'Gas, brake, reverse' : 'Gas, brake'], ['← →', 'Steer'], ...ks, ['Space', 'Handbrake'], ['C', 'Camera'], ['R', 'Restart'], ['M', 'Sound'], ['Esc', 'Menu']].map(k => `<div>${k[0].split(' ').map(x => `<kbd>${x}</kbd>`).join('')}${k[1]}</div>`).join('');
  say('Go when ready', pick.clutch ? 'Hold Shift, press E for first, add gas, ease off Shift' : touch ? 'Hold Gas. Drag on the left to steer.' : 'The clock starts at the line', 4); crew.signal('start', 1e9);
}
function finish(kind, why) {
  if (result) return; const k = key(), t = clock, total = t + hits * 2, prev = best[k];
  crew.signal(kind === 'ok' ? 'finish' : 'corner', 5);
  result = { kind, t, total, hits, why, missed }; state = 'done'; endT = 1.5;
  AX.track?.(kind === 'ok' ? 'finish-clean-gates' : sim.blown ? 'finish-blown-engine' : 'finish-dnf');
  (runs[k] = runs[k] || []).push(kind === 'ok' ? fmt(total) + (hits ? ' (+' + hits + ')' : '') : 'DNF');
  result.prev = prev?.t; result.pb = kind === 'ok' && (!prev || total < prev.t);
  if (result.pb) { best[k] = { t: total, raw: t, hits, g: rec }; store.set('best2', best); }
  if (kind === 'ok') say(fmt(total), hits ? hits + (hits > 1 ? ' cones' : ' cone') + ', +' + hits * 2 + ' s' : 'Clean run', 2); else say('DNF', missed && !sim.blown ? 'Finished in ' + fmt(total) + ', ' + why.toLowerCase() : why, 2.6);
}
function showResult() {
  const r = result, tg = TARGET[pick.course][pick.car]; $('res').hidden = false;
  $('rtitle').textContent = r.kind !== 'ok' ? r.why : r.pb ? (r.prev ? 'New personal best' : 'First time on the board') : 'Run complete';
  $('rtime').textContent = r.kind === 'ok' ? fmt(r.total) : 'DNF';
  const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`, sg = d => (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3);
  $('rrows').innerHTML = (r.kind === 'ok' ? row('Raw time', fmt(r.t)) + row('Cones', r.hits ? r.hits + ' × 2 s' : 'None') + (r.prev ? row('Against your best', sg(r.total - r.prev)) : '') + row('Target, ' + tg.toFixed(2), sg(r.total - tg)) : (r.missed && !sim.blown ? row('You finished in', fmt(r.total)) + row('Gates missed', r.missed) + row('Cones', r.hits ? r.hits + ' × 2 s' : 'None') : '') + (best[key()] ? row('Your best', fmt(best[key()].t)) : row('Target', tg.toFixed(2))));
  $('runs').textContent = 'This session: ' + runs[key()].slice(-6).join(', '); $('again').focus();
}
function tick(dt, inp) {
  const px = sim.x, pz = sim.z;
  if (state === 'done') inp = { thr: 0, brk: result.why === 'Engine blown' ? .2 : .75, steer: inp.steer, hb: false, clutch: pick.clutch ? 1 : 0, park: true };
  sim.step(dt, inp);
  for (const e of sim.events.splice(0)) {
    if (e[0] === 'grind') { say(e[1], '', 1); thud(190, .25, .16); } else if (e[0] === 'shift') thud(120, .12, .06);
    else if (e[0] === 'stall') say('Stalled', pick.clutch ? 'Hold Shift to restart' : 'Restarting', 2); else if (e[0] === 'blown') { thud(90, .9, .6); say('Money shift', 'The engine is done', 3); if (state !== 'done') finish('dnf', 'Engine blown'); }
  }
  if (state === 'run') { clock += dt; recT += dt; if (recT >= .05) { recT -= .05; rec.push(+sim.x.toFixed(2), +sim.z.toFixed(2), +sim.h.toFixed(3)); } }
  if (state === 'run' || state === 'grid') {
    /* Look a few gates ahead too, so that a skipped gate never leaves the driver stuck. Missing one marks the run DNF but the run goes on. */
    for (let n = gate; n < Math.min(course.gates.length, state === 'run' ? gate + 5 : 1); n++) {
      const g = course.gates[n], s = Math.sin(g.h), c = Math.cos(g.h), f = (x, z) => (x - g.x) * s + (z - g.z) * c;
      if (!(f(px, pz) < 0 && f(sim.x, sim.z) >= 0)) continue;
      const o = (sim.x - g.x) * c - (sim.z - g.z) * s, ok = o >= g.lo && o <= g.hi;
      if (!ok && Math.abs(o) > (n === gate ? 16 : 9)) continue;
      if (state === 'grid') { state = 'run'; AX.track?.('run-' + pick.course + '-' + pick.car); crew.calm(); crew.signal('start', 1.2); thud(880, .2, .12); rec.push(+sim.x.toFixed(2), +sim.z.toFixed(2), +sim.h.toFixed(3)); }
      const bad = n - gate + (ok ? 0 : 1); gate = n + 1;
      if (bad && n) { missed += bad; crew.signal('corner', 3.5, sim); thud(240, .3, .2); if (gate < course.gates.length) say(!ok && g.kind === 'slalom' ? 'Wrong side' : 'Missed a gate', 'DNF, but keep driving', 1.8); }
      if (gate === course.gates.length) { thud(880, .3, .3); missed ? finish('dnf', 'Missed ' + missed + (missed > 1 ? ' gates' : ' gate')) : finish('ok'); }
      break;
    }
  }
  /* cones */
  const u = mesh.userData, s = Math.sin(sim.h), c = Math.cos(sim.h);
  cones.forEach((k, i) => { if (k.y > .6) return; const X = k.x - sim.x, Z = k.z - sim.z; if (X * X + Z * Z > 9) return;
    const fw = X * s + Z * c - u.mid, lf = X * c - Z * s; if (Math.abs(fw) > u.half[0] + .07 || Math.abs(lf) > u.half[1] + .07 || sim.speed < .15) return;
    const ox = u.half[0] + .09 - Math.abs(fw), oy = u.half[1] + .09 - Math.abs(lf), vx = sim.vx * s + sim.vy * c, vz = sim.vx * c - sim.vy * s, side = oy < ox ? Math.sign(lf) : 0;
    if (side) { k.x += c * side * oy; k.z -= s * side * oy; } else { k.x += s * Math.sign(fw) * ox; k.z += c * Math.sign(fw) * ox; }
    if (!k.live || Math.hypot(k.v[0], k.v[2]) < sim.speed * .6) { const j = .75 + Math.random() * .4, sp = sim.speed; k.v = [vx * j + c * side * sp * .25, Math.min(4.5, .8 + sp * .16) * Math.random() + .5, vz * j - s * side * sp * .25]; k.w.set(vz, (Math.random() - .5) * 6, -vx).multiplyScalar(.5 + Math.random() * .5); k.live = true; }
    if (!k.hit) { k.hit = true; thud(170, .8, .14); if (state === 'run' || (state === 'grid' && !k.after)) { hits++; crew.signal('corner', 3.5, k); say('+' + hits * 2 + ' s', 'Cone down', 1); } }
  });
}

/* ---------- cameras ---------- */
let camH = 0, camSnap = true, menuA = .7; const look = new T.Vector3(), want = new T.Vector3();
function camera(dt) {
  const W = innerWidth, H = innerHeight, tall = H > W;
  if (state === 'menu') {
    crew.update(dt, { x: sim.x, z: sim.z, v: 0, live: false }); cam.near = scr === 'track' ? 8 : .1; menuA += dt * (scr === 'track' ? .07 : .12); cam.up.set(0, 1, 0);
    const low = H < 521 && !tall, narrow = W < 761 && !low;
    if (scr === 'track') { const a = Math.sin(menuA * .6) * .5, b = course.box, r = b.w * (tall ? 1.5 : low ? .62 : .72); cam.fov = 42; cam.position.set(b.x + Math.sin(a) * r, r * .85, b.z + Math.cos(a) * r); cam.lookAt(b.x, 0, b.z); cam.setViewOffset(W, H, 0, H * (low ? .17 : tall ? .1 : .19), W, H); return; }
    const r = narrow ? 14.5 : scr === 'title' ? 7 : 6.6; cam.fov = 38; cam.position.set(mesh.position.x + Math.sin(menuA) * r, scr === 'title' ? .85 : 1.35, mesh.position.z + Math.cos(menuA) * r); cam.lookAt(mesh.position.x, .6, mesh.position.z);
    cam.setViewOffset(W, H, narrow ? 0 : W * (low ? -.17 : scr === 'car' ? -.13 : -.17), narrow ? H * (scr === 'title' ? .2 : -.08) : H * (low || scr !== 'car' ? 0 : .05), W, H); return;
  }
  cam.clearViewOffset(); cam.near = .1;
  const u = mesh.userData, v = sim.speed, dir = sim.vx > 3 ? sim.h + Math.atan2(sim.vy, sim.vx) * .55 : sim.h;
  let d = dir - camH; d = Math.atan2(Math.sin(d), Math.cos(d)); camH += camSnap ? d : d * (1 - Math.exp(-dt * 7.5));
  const s = Math.sin(camH), c = Math.cos(camH); cam.up.set(0, 1, 0);
  if (pick.cam === 1) { const [y, z] = u.hood, hs = Math.sin(sim.h), hc = Math.cos(sim.h); cam.position.set(sim.x + hs * z, y, sim.z + hc * z); cam.up.set(Math.cos(sim.h) * -vis.roll * .5, 1, Math.sin(sim.h) * vis.roll * .5); const q = sim.h + sim.steer * .18; cam.lookAt(sim.x + hs * z + Math.sin(q) * 10, y - .75 - vis.pitch * 5, sim.z + hc * z + Math.cos(q) * 10); cam.fov = 66 + v * .25; }
  else if (pick.cam === 2) { cam.up.set(s, 0, c); cam.position.set(sim.x + s * 9, 42, sim.z + c * 9 - .01); cam.lookAt(sim.x + s * 9, 0, sim.z + c * 9); cam.fov = 48; }
  else { const r = 5.3 + v * .035; want.set(sim.x - s * r, 2.65, sim.z - c * r); cam.position.copy(want); look.set(sim.x + s * 4, .75, sim.z + c * 4); cam.lookAt(look); cam.fov = 58 + v * .25; }
  if (tall && pick.cam !== 2) cam.fov = Math.min(88, cam.fov * 1.28);
  camSnap = false;
}

/* ---------- instruments ---------- */
const dg = $('dash').getContext('2d'), mg = $('map').getContext('2d'); let gear0, clut = '';
function drawDash() {
  const g = dg, c = car, r = sim.rpm, max = Math.ceil((c.redline + 700) / 1000) * 1000, cx = 395, cy = 205, R = 190, a0 = Math.PI * .8, a1 = Math.PI * 2.2, A = v => a0 + (a1 - a0) * v / max;
  g.clearRect(0, 0, 600, 420); g.fillStyle = '#1d1f24'; g.beginPath(); g.arc(cx, cy, R + 12, 0, 7); g.fill(); g.lineCap = 'butt';
  g.lineWidth = 16; g.strokeStyle = '#3c4049'; g.beginPath(); g.arc(cx, cy, R - 10, a0, a1); g.stroke(); g.strokeStyle = '#e0222a'; g.beginPath(); g.arc(cx, cy, R - 10, A(c.redline), a1); g.stroke();
  const hot = r > c.redline - 450; g.strokeStyle = hot ? '#ff5a1f' : '#f6f2ea'; g.beginPath(); g.arc(cx, cy, R - 10, a0, A(clamp(r, 0, max))); g.stroke();
  g.fillStyle = '#c3bfb6'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 26px "Saira Condensed"'; for (let k = 0; k <= max; k += 1000) g.fillText(k / 1000, cx + Math.cos(A(k)) * (R - 40), cy + Math.sin(A(k)) * (R - 40));
  const gr = sim.nextGear ?? sim.gear; if (pick.auto) { g.fillStyle = '#c3bfb6'; g.font = '600 24px "Saira Condensed"'; g.fillText('auto', cx, cy - 88); } g.fillStyle = hot ? '#ff5a1f' : '#f6f2ea'; g.font = '900 130px "Saira Condensed"'; g.fillText(gr < 0 ? 'R' : gr || 'N', cx, cy - 8);
  g.fillStyle = '#f6f2ea'; g.font = '700 56px "Saira Condensed"'; g.fillText(Math.round(sim.speed * 2.237), cx, cy + 92); g.font = '600 24px "Saira Condensed"'; g.fillStyle = '#c3bfb6'; g.fillText('mph', cx, cy + 130);
  /* pedals */
  const P = [...(pick.clutch ? [['C', sim.pedal, '#8fc7ff']] : []), ['B', sim.brk, '#ff4a4a'], ['G', sim.thr, '#6fe08a']]; P.forEach((p, i) => { const x = 178 - (P.length - i) * 44 + 8; g.fillStyle = '#1d1f24'; g.fillRect(x - 4, 236, 36, 176); g.fillStyle = '#3c4049'; g.fillRect(x, 240, 28, 136); g.fillStyle = p[2]; g.fillRect(x, 376 - 136 * p[1], 28, 136 * p[1]); g.fillStyle = '#f6f2ea'; g.font = '600 24px "Saira Condensed"'; g.fillText(p[0], x + 14, 394); });
  /* grip meter */
  const q = 1.3 * 9.81, X = 96, Y = 124, S = 78; g.fillStyle = '#1d1f24'; g.beginPath(); g.arc(X, Y, S + 10, 0, 7); g.fill(); g.strokeStyle = '#565b66'; g.lineWidth = 3; for (const k of [.5, 1]) { g.beginPath(); g.arc(X, Y, S * k / 1.3, 0, 7); g.stroke(); }
  g.fillStyle = sim.sat > 1.15 ? '#ff5a1f' : '#f6f2ea'; g.beginPath(); g.arc(X + clamp(sim.fay / q, -1, 1) * S, Y + clamp(sim.fax / q, -1, 1) * S, 11, 0, 7); g.fill();
}
let mapFit;
function fitMap(c, w, h, pad) { const xs = c.line.map(p => p.x), zs = c.line.map(p => p.z), x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs), k = Math.min((w - pad * 2) / (x1 - x0), (h - pad * 2) / (z1 - z0)); return p => [w / 2 + (p.x - (x0 + x1) / 2) * k, h / 2 + (p.z - (z0 + z1) / 2) * k]; }
function drawMap() {
  const g = mg, f = mapFit; g.clearRect(0, 0, 460, 260); g.lineJoin = 'round'; g.strokeStyle = '#a9a69e'; g.lineWidth = 5; g.beginPath(); course.line.forEach((p, i) => { const q = f(p); i ? g.lineTo(...q) : g.moveTo(...q); }); g.stroke();
  const n = course.gates[Math.min(gate, course.gates.length - 1)], dot = (p, r, c) => { const q = f(p); g.fillStyle = c; g.beginPath(); g.arc(q[0], q[1], r, 0, 7); g.fill(); }; dot(course.finish, 8, '#f6f2ea'); dot(n, 8, '#ff5a1f'); if (ghost && ghost.visible) dot(ghost.position, 9, '#8fe3ff'); dot(sim, 12, '#fff'); dot(sim, 8, '#1d1f24');
}

/* ---------- menu ---------- */
const save = () => store.set('pick', pick);
const minis = Object.fromEntries(COURSES.map(d => { const c = makeCourse(d.id), f = fitMap(c, 84, 52, 5); return [d.id, c.line.filter((_, i) => i % 4 === 0).map(p => f(p).map(v => v.toFixed(1)).join()).join(' ')]; }));
let scr = 'title';
const NEXT = { car: 'track' }, PREV = { car: 'title', track: 'car', setup: 'track' }, track = () => COURSES.find(c => c.id === pick.course);
function show(n) { scr = n; $('menu').dataset.scr = n; for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.scr === n ? 'step' : 'false'); paintMenu(); if (n === 'track') seeCourse(); document.activeElement && document.activeElement.blur(); }
const seeCourse = () => { const b = $('courses').querySelector('[aria-pressed=true]'), c = $('courses'); if (b) c.scrollLeft = b.offsetLeft - 22; };
function cycle(k, list, d) { const i = list.findIndex(c => c.id === pick[k]); choose(k, list[(i + d + list.length) % list.length].id); if (k === 'course') seeCourse(); }
function paintMenu() {
    $('cname').textContent = car.name; $('mine').hidden = !car.yours; $('cspec').textContent = `${car.year} · ${car.hp} hp · ${car.lb.toLocaleString('en-US')} lb · ${car.drive}`; $('cnote').textContent = car.note;
  const st = [['Power', car.hp / 502], ['Lightness', 1 - (car.lb - 2299) / 1500], ['Grip', ((car.muF + car.muR) / 2 - .9) / .34]];
  if (!$('stats').children.length) $('stats').innerHTML = st.map(q => `<div class="stat"><span>${q[0]}</span><i><b></b></i></div>`).join(''); [...$('stats').querySelectorAll('b')].forEach((b, i) => b.style.width = Math.round(clamp(st[i][1], .08, 1) * 100) + '%');
  $('cars').innerHTML = CARS.map(c => `<button data-id="${c.id}" aria-pressed="${c.id === pick.car}" style="--c:${c.yours ? '#ff5a1f' : c.color}"><b>${c.name}</b><span>${c.yours ? 'Your car' : c.year}</span></button>`).join('');
  const sl = $('courses').scrollLeft;
  $('courses').innerHTML = COURSES.map(d => { const b = best[d.id + '_' + pick.car]; return `<button class="course" data-id="${d.id}" aria-pressed="${d.id === pick.course}"><svg viewBox="0 0 84 52" aria-hidden="true"><polyline points="${minis[d.id]}" fill="none" stroke="#ff5a1f" stroke-width="2" stroke-linejoin="round"/></svg><b>${d.name}</b><span>${d.blurb}</span><em>${b ? 'Your best ' + fmt(b.t) : 'Beat ' + TARGET[d.id][pick.car].toFixed(2)}</em></button>`; }).join(''); $('courses').scrollLeft = sl;
  for (const b of $('box').children) b.setAttribute('aria-pressed', b.dataset.v === (pick.auto ? 'a' : pick.clutch ? '1' : '0')); for (const b of $('aids').children) b.setAttribute('aria-pressed', !!pick[b.dataset.k]);
  $('hint').textContent = pick.auto ? (touch ? 'The car shifts for you. Just gas, brake and steering.' : 'The car shifts for you, so the four arrow keys are all you need. Hold the down arrow at a stop to reverse.') : touch ? 'You pick the gears with the + and − buttons. The clutch looks after itself.' : pick.clutch ? 'You work the clutch with Shift. You can stall it, and you can money shift it.' : 'You pick the gears with E and Q. The clutch looks after itself.';
  $('sum').innerHTML = `<b>${car.name} at ${track().name}</b>${pick.auto ? 'Shifts for you. No E or Q.' : pick.clutch ? 'You shift and use the clutch' : 'You shift with ' + (touch ? '+ and −' : 'E and Q')}`; for (const b of $('mode').children) b.setAttribute('aria-pressed', (b.dataset.v === 'a') === !!pick.auto); $('qsub').textContent = `${car.name} at ${track().name}`; $('start').textContent = scr === 'car' ? 'Choose track' : 'Race';
  document.body.classList.toggle('auto', pick.auto); paintSound();
}
function choose(k, v) { pick[k] = v; save(); thud(420, .15, .05); if (k === 'course') { layCourse(v); mapFit = fitMap(course, 460, 260, 28); } if (k !== 'line' && k !== 'sound') { useCar(pick.car); park(); } paintMenu(); }
function park() { const p = course.startPose; sim.reset(p.x, p.z, p.h); sim.steer = .32; vis.roll = vis.pitch = 0; last.fill(null); pose(0); }
function menu(to) { state = 'menu'; $('hud').hidden = true; $('res').hidden = true; $('menu').hidden = false; resetCones(); useCar(pick.car); park(); show(typeof to === 'string' ? to : 'car'); hear(false); }
const pickBtn = (id, k, after) => $(id).onclick = e => { const b = e.target.closest('button'); if (b) { const same = pick[k] === b.dataset.id; if (!same) choose(k, b.dataset.id); after && after(same); } };
pickBtn('cars', 'car'); pickBtn('courses', 'course');
$('prev').onclick = () => cycle('car', CARS, -1); $('next').onclick = () => cycle('car', CARS, 1);
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) show(b.dataset.scr); };
$('box').onclick = e => { const b = e.target.closest('button'); if (b) { pick.auto = b.dataset.v === 'a'; choose('clutch', b.dataset.v === '1'); } };
$('mode').onclick = e => { const b = e.target.closest('button'); if (b) { pick.auto = b.dataset.v === 'a'; choose('clutch', false); } };
$('aids').onclick = e => { const b = e.target.closest('button'); if (b) b.dataset.k === 'sound' ? toggleSound() : choose(b.dataset.k, !pick[b.dataset.k]); };
$('play').onclick = () => { sound(); show('car'); }; $('quick').onclick = grid; $('back0').onclick = () => show(PREV[scr] || 'title');
$('start').onclick = () => NEXT[scr] ? show(NEXT[scr]) : grid(); $('again').onclick = grid; $('back').onclick = () => menu('car'); $('back2').onclick = () => menu('track');
document.body.classList.toggle('touch', touch);

/* ---------- main loop ---------- */
let quality = 1, slow = 0, seen = 0;   // drop the resolution a step if the device cannot keep up
function size() { renderer.setPixelRatio(Math.min(devicePixelRatio, touch ? 1.5 : 1.75) * quality); renderer.setSize(innerWidth, innerHeight, false); cam.aspect = innerWidth / innerHeight; cam.updateProjectionMatrix(); }
addEventListener('resize', size); size();
const DT = 1 / 240; let t0 = performance.now(), smokeT = 0;
function update(dt) {
  if (state !== 'menu') {
    const inp = game.bot ? game.bot(sim, course, gate) : readInput(); accum += dt; while (accum >= DT) { accum -= DT; tick(DT, inp); }
    stepCones(dt); pose(dt); crew.update(dt, { x: sim.x, z: sim.z, v: sim.speed, live: sim.speed > .5 });
    const a = car.L * (1 - car.wf), s = Math.sin(sim.h), c = Math.cos(sim.h), off = Math.abs(sim.x) > LOT.x || Math.abs(sim.z) > LOT.z; smokeT += dt;
    for (let i = 0; i < 4; i++) { const px = i < 2 ? a : a - car.L, py = (i % 2 ? -1 : 1) * car.track / 2, x = sim.x + s * px + c * py, z = sim.z + c * px - s * py; mark(i, x, z, sim.h + (i < 2 ? sim.steer : 0), .2, sim.slip[i] > 1.12 && !off); if (smokeT > .045 && (sim.slip[i] > 2.1 || off && sim.speed > 4)) puff(x, z, clamp(sim.slip[i] / 5, .25, .8), off ? 0xb89a72 : 0); }
    if (smokeT > .045) smokeT = 0;
    if (ghost) { const n = ghostT.length / 3, q = clock / .05, i = q | 0, k = q - i; ghost.visible = state === 'run' && i < n - 1; if (ghost.visible) { const A = i * 3, B = A + 3; ghost.position.set(ghostT[A] + (ghostT[B] - ghostT[A]) * k, 0, ghostT[A+1] + (ghostT[B+1] - ghostT[A+1]) * k); ghost.rotation.y = ghostT[A+2] + (ghostT[B+2] - ghostT[A+2]) * k; } }
    if (state === 'done' && endT > 0 && (endT -= dt) <= 0) showResult();
    if (sayT > 0 && (sayT -= dt) <= 0) $('say').style.opacity = 0;
    $('time').textContent = fmt(result ? result.t : clock); const bt = best[key()], sb = missed ? `<i>DNF${hits ? ', ' + hits + (hits > 1 ? ' cones' : ' cone') : ''}</i>` : hits ? `<i>${hits} ${hits > 1 ? 'cones' : 'cone'}, +${hits * 2} s</i>` : bt ? 'Best ' + fmt(bt.t) : 'Beat ' + TARGET[pick.course][pick.car].toFixed(2); if (clut !== sb) $('sub').innerHTML = clut = sb;
    drawDash(); drawMap(); hear(true);
  }
  for (const p of puffs) if (p.s.visible) { p.t += dt; const k = p.t / 1.1; if (k >= 1) p.s.visible = false; else { p.s.scale.setScalar(.5 + k * 2.4); p.s.position.y += dt * .7; p.s.material.opacity = p.k * .5 * (1 - k); } }
  const g = course.gates[gate], m = course.mark; m.visible = pick.line && (state === 'run' || state === 'grid') && !!g; course.arrows.visible = pick.line && state !== 'menu'; course.ribbon.visible = state === 'menu' && scr === 'track';
  if (m.visible) { const lo = g.kind === 'slalom' ? (g.lo < 0 ? -3.4 : .3) : g.lo + .2, hi = g.kind === 'slalom' ? (g.hi > 0 ? 3.4 : -.3) : g.hi - .2, o = (lo + hi) / 2; m.position.set(g.x + Math.cos(g.h) * o, .016, g.z - Math.sin(g.h) * o); m.rotation.y = g.h; m.scale.x = hi - lo; }
  sun.target.position.copy(mesh.position); sun.position.set(mesh.position.x + 42, 48, mesh.position.z + 26);
  camera(dt); cam.updateProjectionMatrix(); sky.position.set(cam.position.x, 0, cam.position.z);
}
function frame(t) { requestAnimationFrame(frame); if (game.hold) return; const raw = t - t0; if (raw < 200 && ++seen > 40) { slow = slow ? slow * .97 + raw * .03 : raw; if (seen > 160 && slow > 25 && quality > .55) { quality -= .15; seen = 0; slow = 0; size(); } } const dt = Math.min(.05, Math.max(0, (t - t0) / 1000)); t0 = t; update(dt); renderer.render(scene, cam); }
const game = AX.game = { pick, update, choose, grid, menu, show, draw: () => renderer.render(scene, cam), cam, get mesh() { return mesh; }, get s() { return { state, clock, gate, hits, result, sim }; } };
const boot = () => { layCourse(pick.course); mapFit = fitMap(course, 460, 260, 28); useCar(pick.car); park(); show('title'); $('load').hidden = true; $('menu').hidden = false; requestAnimationFrame(frame); };
/* the 65 on the door needs its font first, but never wait long for it */
Promise.race([document.fonts ? document.fonts.load('900 40px "Saira Condensed"') : 0, new Promise(r => setTimeout(r, 1500))]).catch(() => {}).then(boot);
}
