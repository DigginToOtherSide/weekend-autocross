/* Course workers with flags, a starter, a finish flagger, timing crew and a few people in the paddock. */
(function (root) {
const T = THREE;
function merge(parts) {
  const P = [], N = [], C = [], c = new T.Color(), m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
  for (const [g0, col, pos, rot, scl] of parts) {
    const g = g0.toNonIndexed(); m.compose(new T.Vector3(...pos), q.setFromEuler(e.set(...(rot || [0, 0, 0]))), new T.Vector3(...(scl || [1, 1, 1]))); g.applyMatrix4(m);
    P.push(...g.attributes.position.array); N.push(...g.attributes.normal.array); c.set(col); for (let i = 0; i < g.attributes.position.count; i++) C.push(c.r, c.g, c.b);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); return g;
}
const cap = (r, l) => new T.CapsuleGeometry(r, l, 3, 7), ball = r => new T.SphereGeometry(r, 9, 7), box = (x, y, z) => new T.BoxGeometry(x, y, z);
const SKIN = ['#f0c9a4', '#c68f63', '#8a5a3a', '#e2b48c', '#5f3d28'];
/* arms: how each one hangs; the flag arm is a separate mesh so that it can move */
function person(o) {
  const s = SKIN[o.skin % SKIN.length], p = [
    [cap(.075, .62), o.pants, [.1, .44, 0]], [cap(.075, .62), o.pants, [-.1, .44, 0]], [box(.11, .07, .24), '#22201e', [.1, .035, .04]], [box(.11, .07, .24), '#22201e', [-.1, .035, .04]],
    [cap(.16, .34), o.top, [0, 1.13, 0], null, [1.15, 1, .8]], [cap(.05, .46), o.top, [.25, 1.12, 0], [0, 0, .12]], [ball(.055), s, [.285, .83, 0]], [ball(.115), s, [0, 1.60, 0], null, [.92, 1.1, 1]], [cap(.05, .05), s, [0, 1.47, 0]] ];
  if (o.vest) p.push([cap(.166, .26), o.vest, [0, 1.15, 0], null, [1.16, 1, .84]], [new T.CylinderGeometry(.196, .196, .05, 12, 1, true), '#f2f2ea', [0, 1.10, 0], null, [1, 1, .74]]);
  if (o.hat === 'bucket') p.push([new T.CylinderGeometry(.10, .13, .10, 12), o.hatc, [0, 1.70, 0]], [new T.CylinderGeometry(.13, .19, .05, 14), o.hatc, [0, 1.655, 0]]);
  else if (o.hat) p.push([ball(.125), o.hatc, [0, 1.64, -.01], null, [1, .8, 1.05]], [box(.15, .018, .12), o.hatc, [0, 1.645, .15]]);
  else p.push([ball(.122), o.hair || '#2a1d14', [0, 1.635, -.02], null, [.98, .95, 1]]);
  if (!o.flag) p.push([cap(.05, .46), o.top, [-.25, 1.12, 0], [0, 0, -.12]], [ball(.055), s, [-.285, .83, 0]]);
  return merge(p);
}
const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: .9 });
const cloth = new T.PlaneGeometry(.62, .46, 8, 2); cloth.translate(.31, 0, 0); const rest = cloth.attributes.position.array.slice();
const flagMat = {};
function flag(kind) {
  if (flagMat[kind]) return flagMat[kind];
  const c = document.createElement('canvas'); c.width = 96; c.height = 72; const g = c.getContext('2d');
  if (kind === 'check') for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { g.fillStyle = (i + j) % 2 ? '#111' : '#f7f5ee'; g.fillRect(i * 12, j * 12, 12, 12); }
  else { g.fillStyle = { red: '#d9151c', green: '#16a34a' }[kind]; g.fillRect(0, 0, 96, 72); }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return flagMat[kind] = new T.MeshStandardMaterial({ map: t, side: T.DoubleSide, roughness: .85 });
}
const arms = {};
function armGeo(top, skin) { return arms[top + skin] || (arms[top + skin] = merge([[cap(.05, .46), top, [0, -.27, 0]], [ball(.055), SKIN[skin % 5], [0, -.58, 0]], [new T.CylinderGeometry(.011, .011, .95, 6), '#d8cfae', [0, -.60, .32], [Math.PI / 2, 0, 0]]])); }
const VEST = ['#ff6a13', '#d4ee1f'], TOPS = ['#f1efe9', '#2c4a78', '#7b2f35', '#3c3f46', '#50714f'];

class Crew {
  constructor(course, lot) {
    this.group = new T.Group(); this.list = []; this.t = 0;
    const far = (x, z) => { let d = 1e9; for (const p of course.line) d = Math.min(d, Math.hypot(p.x - x, p.z - z)); return d; };
    const inLot = (x, z) => Math.abs(x) < lot.x + 8 && Math.abs(z) < lot.z - 3;
    const beside = (g, tries, min) => { for (const o of tries) { const x = g.x + Math.cos(g.h) * o, z = g.z - Math.sin(g.h) * o; if (far(x, z) > min && inLot(x, z)) return [x, z]; } return null; };
    const G = course.gates, n = G.length, first = G[0], end = G[n - 1];
    const sp = beside(first, [5.4, -5.4], 4.2); if (sp) this.add(sp, { flag: 'green', role: 'start', vest: VEST[1], top: '#2b2d33', pants: '#3a3d45', hat: 'cap', hatc: '#16181c', skin: 1 }, first);
    const ep = beside(end, [6.4, -6.4], 5); if (ep) this.add(ep, { flag: 'check', role: 'finish', vest: VEST[1], top: '#f1efe9', pants: '#2f3e57', hat: 'bucket', hatc: '#ff5a1f', skin: 3 }, end);
    let k = 0; for (let i = 3; i < n - 2; i += 4) {
      const p = beside(G[i], k % 2 ? [-9, 9, -11, 11, -13, 13] : [9, -9, 11, -11, 13, -13], 7.6); if (!p) continue;
      this.add(p, { flag: 'red', role: 'corner', vest: VEST[k % 2], top: TOPS[k % 5], pants: ['#3b4a63', '#8b7a5c', '#2b2d33'][k % 3], hat: ['bucket', 'cap', ''][k % 3], hatc: ['#f3efe6', '#1f4fa0', ''][k % 3], skin: k }, G[i]);
      if (k % 2 === 0) { const d = Math.atan2(G[i].x - p[0], G[i].z - p[1]), q = [p[0] - Math.cos(d) * 1.3 - Math.sin(d) * .6, p[1] + Math.sin(d) * 1.3 - Math.cos(d) * .6]; if (far(...q) > 7) this.add(q, { role: 'helper', vest: VEST[(k + 1) % 2], top: TOPS[(k + 2) % 5], pants: '#4a4d55', hat: 'cap', hatc: '#c22a2a', skin: k + 2 }, G[i]); }
      k++;
    }
    /* timing table by the start */
    const tp = beside(first, [13, -13, 16, -16], 11); if (tp) {
      const t = new T.Mesh(merge([[box(2.2, .05, .8), '#e9e5da', [0, .76, 0]], ...[[-1, -.3], [1, -.3], [-1, .3], [1, .3]].map(q => [box(.05, .75, .05), '#55585e', [q[0], .38, q[1]]]), [box(.4, .27, .03), '#16181c', [.3, .93, .05], [-.2, 0, 0]], [box(.4, .02, .28), '#2a2c31', [.3, .80, .2]], [box(.3, .24, .22), '#ff5a1f', [-.6, .90, 0]]]), mat);
      const a = Math.atan2(first.x - tp[0], first.z - tp[1]); t.position.set(tp[0], 0, tp[1]); t.rotation.y = a; t.castShadow = true; this.group.add(t);
      for (const [i, o] of [[0, .45], [1, -.45]]) this.add([tp[0] - Math.sin(a) * .8 + Math.cos(a) * o, tp[1] - Math.cos(a) * .8 - Math.sin(a) * o], { role: 'still', vest: i ? '' : VEST[0], top: TOPS[i + 1], pants: '#3a3d45', hat: i ? '' : 'cap', hatc: '#16181c', skin: i * 3 }, first);
    }
    /* paddock */
    const d = new T.Object3D(), spots = Array.from({ length: 24 }, (_, i) => [-72 + i * 6.3 + Math.sin(i * 7) * 1.6, lot.z - 10.5 - (i % 3) * .9]).filter(p => far(...p) > 9);
    for (let v = 0; v < 4; v++) { const l = spots.filter((_, i) => i % 4 === v), m = new T.InstancedMesh(person({ top: TOPS[v], pants: ['#3b4a63', '#2b2d33', '#8b7a5c', '#4d4438'][v], hat: ['', 'cap', 'bucket', ''][v], hatc: ['', '#b3122a', '#ff5a1f', ''][v], skin: v + 1 }), mat, Math.max(1, l.length)); l.forEach((p, i) => { d.position.set(p[0], 0, p[1]); d.rotation.y = Math.PI + Math.sin(i * 5 + v) * 1.1; d.scale.setScalar(.94 + (i + v) % 3 * .05); d.updateMatrix(); m.setMatrixAt(i, d.matrix); }); m.frustumCulled = false; this.group.add(m); }
  }
  add(p, o, g) {
    const r = new T.Group(), m = new T.Mesh(person(o), mat); m.castShadow = true; r.add(m); r.position.set(p[0], 0, p[1]);
    const w = { r, o, x: p[0], z: p[1], face: Math.atan2(g.x - p[0], g.z - p[1]), wave: 0, up: 0, ph: this.list.length * 1.7 }; r.rotation.y = w.face;
    if (o.flag) { const a = new T.Group(); a.position.set(-.22, 1.36, 0); const am = new T.Mesh(armGeo(o.top, o.skin), mat); am.castShadow = true; const f = new T.Mesh(cloth, flag(o.flag)); f.position.set(0, -.60, .56); f.rotation.set(0, -Math.PI / 2, Math.PI / 2); f.rotation.order = 'YXZ'; f.castShadow = true; a.add(am, f); r.add(a); w.arm = a; }
    this.group.add(r); this.list.push(w);
  }
  signal(role, secs, near) {
    let l = this.list.filter(w => w.o.role === role); if (near) l = l.sort((a, b) => Math.hypot(a.x - near.x, a.z - near.z) - Math.hypot(b.x - near.x, b.z - near.z)).slice(0, 1);
    for (const w of l) w.wave = secs;
  }
  calm() { for (const w of this.list) { w.wave = 0; w.r.position.set(w.x, 0, w.z); } }
  update(dt, car) {
    this.t += dt; const a = cloth.attributes.position.array; for (let i = 0; i < a.length; i += 3) { const u = rest[i] / .62; a[i + 2] = Math.sin(u * 5 - this.t * 9) * .07 * u; a[i + 1] = rest[i + 1] + Math.sin(u * 3 - this.t * 6) * .03 * u; } cloth.attributes.position.needsUpdate = true;
    for (const w of this.list) {
      const p = w.r.position, dx = p.x - car.x, dz = p.z - car.z, d = Math.hypot(dx, dz) || 1;
      if (car.live && d < 8) { const k = d < 3.4 ? 3.4 - d : Math.min(1, (8 - d) / 3) * Math.min(6, 2 + car.v) * dt; p.x += dx / d * k; p.z += dz / d * k; w.r.rotation.y = Math.atan2(dx, dz) + .5; p.y = Math.abs(Math.sin(this.t * 13)) * .06; }
      else { const hx = w.x - p.x, hz = w.z - p.z, h = Math.hypot(hx, hz); p.y = 0; if (h > .1 && d > 12) { const k = Math.min(h, 1.7 * dt); p.x += hx / h * k; p.z += hz / h * k; w.r.rotation.y = Math.atan2(hx, hz); p.y = Math.abs(Math.sin(this.t * 9)) * .03; } else if (h <= .1) w.r.rotation.y += Math.sin((d < 60 ? Math.atan2(-dx, -dz) : w.face) - w.r.rotation.y) * Math.min(1, dt * 3); }
      if (w.arm) { w.wave = Math.max(0, w.wave - dt); w.up += ((w.wave > 0 ? 1 : 0) - w.up) * Math.min(1, dt * 7); w.arm.rotation.x = -.12 - 2.25 * w.up; w.arm.rotation.z = -.14 + w.up * Math.sin(this.t * 9 + w.ph) * .55; }
    }
  }
}
root.AX = Object.assign(root.AX || {}, { Crew });
})(window);
