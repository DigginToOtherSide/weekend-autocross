/* Cars are lofted from a few measured outlines, then lights and trim are projected onto the body.
   Model space: z forward, y up, x left, z = 0 midway between the axles. */
(function (root) {
const T = THREE, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
/* smooth curve through points given nose to tail as [z, value] */
function curve(pts) {
  const p = pts.slice().sort((a, b) => a[0] - b[0]), n = p.length, d = [], m = [];
  for (let i = 0; i < n - 1; i++) d[i] = (p[i+1][1] - p[i][1]) / (p[i+1][0] - p[i][0]);
  for (let i = 0; i < n; i++) m[i] = i === 0 ? d[0] : i === n - 1 ? d[n-2] : d[i-1] * d[i] <= 0 ? 0 : 2 * d[i-1] * d[i] / (d[i-1] + d[i]);
  return z => {
    if (z <= p[0][0]) return p[0][1]; if (z >= p[n-1][0]) return p[n-1][1];
    let i = 0; while (z > p[i+1][0]) i++;
    const h = p[i+1][0] - p[i][0], t = (z - p[i][0]) / h, u = t * t, w = u * t;
    return p[i][1]*(2*w-3*u+1) + m[i]*h*(w-2*u+t) + p[i+1][1]*(3*u-2*w) + m[i+1]*h*(w-u);
  };
}
const SHAPE = {
  gti: { ax: 1.316, base: .20, tireW: .235, arch: .375, H: 1.455,
    top: [[2.19,.66],[2.13,.77],[1.95,.845],[1.5,.935],[.95,1.03],[0,1.04],[-1.9,1.03],[-2.1,.97]],
    belt: [[2.19,.64],[2.08,.72],[1.7,.80],[1.3,.87],[.8,.93],[-1.3,1.0],[-2.1,.96]],
    hw: [[2.19,.60],[2.13,.73],[1.95,.82],[1.55,.885],[0,.885],[-1.4,.895],[-1.9,.84],[-2.1,.74]],
    roof: [[1.12,1.0],[.28,1.385],[-.25,1.455],[-1.1,1.43],[-1.75,1.335],[-2.03,1.0]], head: .24, back: -1.78, wB: .80, wR: .60, pillar: -1.42, cab: [1.04, -1.72], seat: -.40, eye: 1.18, door: [.72,-.38,-1.22] },
  a5: { ax: 1.4125, base: .19, tireW: .245, arch: .385, H: 1.385,
    top: [[2.19,.79],[2.12,.845],[1.9,.885],[1.4,.935],[.95,.985],[0,1.0],[-1.5,1.02],[-2.1,1.03],[-2.35,.95]],
    belt: [[2.19,.745],[2.05,.80],[1.6,.865],[1.1,.90],[.2,.915],[-1.2,.96],[-1.7,.965],[-2.35,.90]],
    hw: [[2.19,.66],[2.1,.79],[1.85,.87],[1.4,.915],[.2,.895],[-.5,.90],[-1.4,.92],[-1.95,.87],[-2.35,.74]],
    roof: [[1.16,.96],[.34,1.325],[-.2,1.385],[-.85,1.345],[-1.5,1.19],[-2.12,1.015]], head: .32, back: -1.02, wB: .79, wR: .57, pillar: -1.42, cab: [1.06, -1.75], seat: -.40, eye: 1.11, door: [.82,-.14,-1.04], darkRoof: [.3, -.95] },
  '128i': { ax: 1.33, base: .20, tireW: .215, arch: .365, H: 1.39,
    top: [[2.12,.70],[2.05,.80],[1.85,.865],[1.3,.94],[.75,.99],[0,1.0],[-1.3,1.0],[-2.0,.99],[-2.24,.93]],
    belt: [[2.12,.66],[2.0,.76],[1.5,.85],[.9,.90],[-1.3,.945],[-2.24,.90]],
    hw: [[2.12,.60],[2.05,.73],[1.85,.81],[1.4,.865],[0,.855],[-1.35,.875],[-1.95,.82],[-2.24,.70]],
    open: [.42,-1.28], ws: [.86,.16,1.0,1.37], wB: .74, wR: .60, rear: true, door: [.66,-.62] },
  nb: { ax: 1.1325, base: .19, tireW: .20, arch: .345, H: 1.21,
    top: [[1.93,.56],[1.86,.64],[1.6,.73],[1.0,.82],[.55,.86],[-1.0,.865],[-1.7,.84],[-2.0,.76]],
    belt: [[1.93,.54],[1.8,.63],[1.13,.77],[.5,.765],[-.3,.77],[-1.13,.84],[-1.8,.80],[-2.0,.72]],
    hw: [[1.93,.46],[1.86,.60],[1.65,.73],[1.2,.825],[.3,.80],[-.4,.80],[-1.15,.84],[-1.7,.77],[-2.0,.58]],
    open: [.28,-.66], ws: [.70,.14,.86,1.19], wB: .68, wR: .57, door: [.52,-.52] },
  nd3: { ax: 1.155, base: .18, tireW: .215, arch: .36, H: 1.21,
    top: [[1.94,.52],[1.88,.62],[1.6,.74],[1.1,.83],[.5,.89],[-1.0,.90],[-1.6,.89],[-1.97,.82]],
    belt: [[1.94,.50],[1.82,.62],[1.35,.79],[1.1,.81],[.45,.76],[-.3,.79],[-1.15,.875],[-1.7,.84],[-1.97,.74]],
    hw: [[1.94,.58],[1.87,.70],[1.65,.79],[1.15,.865],[.3,.82],[-.4,.83],[-1.15,.867],[-1.7,.79],[-1.97,.62]],
    open: [.22,-.70], ws: [.66,.06,.89,1.19], wB: .70, wR: .57, door: [.45,-.55] },
  cayman: { ax: 1.2375, base: .16, tireW: .25, tireR: .285, arch: .385, H: 1.28,
    top: [[2.16,.50],[2.10,.58],[1.85,.67],[1.4,.77],[.85,.90],[0,.93],[-1.2,.95],[-1.9,.93],[-2.24,.84]],
    belt: [[2.16,.48],[2.02,.60],[1.6,.80],[1.25,.84],[.7,.82],[-.3,.85],[-1.25,.93],[-1.8,.88],[-2.24,.78]],
    hw: [[2.16,.60],[2.10,.72],[1.9,.81],[1.3,.90],[.4,.86],[-.3,.865],[-1.25,.915],[-1.8,.86],[-2.24,.70]],
    roof: [[1.0,.88],[.22,1.215],[-.25,1.28],[-.8,1.215],[-1.45,1.05],[-2.0,.915]], head: .2, back: -.62, wB: .76, wR: .54, pillar: -.78, cab: [.92, -1.05], seat: -.42, eye: 1.02, door: [.58,-.62] },
  gt3: { ax: 1.2285, base: .14, tireW: .26, tireR: .32, arch: .40, H: 1.28,
    top: [[2.24,.50],[2.17,.58],[1.9,.66],[1.4,.76],[.95,.90],[0,.93],[-1.2,.98],[-1.8,.93],[-2.3,.78]],
    belt: [[2.24,.48],[2.1,.60],[1.65,.83],[1.25,.865],[.7,.83],[-.3,.86],[-1.3,.96],[-1.8,.90],[-2.3,.74]],
    hw: [[2.24,.64],[2.17,.76],[1.95,.85],[1.25,.925],[.4,.87],[-.3,.875],[-1.25,.945],[-1.8,.90],[-2.3,.74]],
    roof: [[1.08,.88],[.34,1.215],[-.12,1.28],[-.7,1.235],[-1.4,1.06],[-1.98,.90]], head: .32, back: -.62, wB: .77, wR: .55, pillar: -.95, cab: [1.0, -1.15], seat: -.36, eye: 1.02, door: [.62,-.55] },
};
const mats = {};
const M = (k, o, P) => mats[k] || (mats[k] = new (P ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)(Object.assign({ side: T.DoubleSide }, o)));
const black = () => M('black', { color: 0x0b0b0c, roughness: .55 });
const trim = () => M('trim', { color: 0x17181a, roughness: .7 });
const glass = () => M('glass', { color: 0x0a0f13, roughness: .04, metalness: .6, envMapIntensity: 1.5 });
const tint = () => M('tint', { color: 0x1c2a30, roughness: .03, metalness: .3, transparent: true, opacity: .34, depthWrite: false });
const clear = () => M('clear', { color: 0xbfd6de, roughness: .03, metalness: .2, transparent: true, opacity: .25, depthWrite: false });
const red = () => M('red', { color: 0xc10f16, roughness: .25, emissive: 0x6a0206 });
const lamp = () => M('lamp', { color: 0xd6dde2, roughness: .08, metalness: .7 });
const drl = () => M('drl', { color: 0xffffff, emissive: 0xf4f8ff, emissiveIntensity: .9 });
const silver = () => M('silver', { color: 0xc4c7ca, roughness: .28, metalness: .85 });
const amber = () => M('amber', { color: 0xff7a1a, emissive: 0x7a2a00, roughness: .3 });
const stripe = () => M('stripe', { color: 0xd0141c, roughness: .35, emissive: 0x3a0003 });

function grid(rows, keep) {
  const n = rows.length, m = rows[0].length, pos = new Float32Array(n * m * 3), idx = [];
  rows.forEach((r, i) => r.forEach((p, j) => pos.set(p, (i * m + j) * 3)));
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) if (!keep || keep(i, j)) {
    const a = i * m + j, b = a + 1, c = a + m, d = c + 1; idx.push(a, c, b, b, c, d);
  }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
function buildCar(car) {
  const S = SHAPE[car.id], A = S.ax, R = car.R, grp = new T.Group(), body = new T.Group(); grp.add(body);
  const paint = new T.MeshPhysicalMaterial({ color: car.color, roughness: .32, metalness: .25, clearcoat: 1, clearcoatRoughness: .04, side: T.DoubleSide, envMapIntensity: car.id === 'gti' || car.id === '128i' ? .95 : .7 });
  const top = curve(S.top), belt = curve(S.belt), hw = curve(S.hw), zf = S.top[0][0], zr = S.top[S.top.length - 1][0];
  const bottom = z => { let y = S.base + .03; for (const w of [A, -A]) { const d = Math.abs(z - w); if (d < S.arch) y = Math.max(y, R + Math.sqrt(S.arch ** 2 - d * d)); } return Math.min(y, belt(z) - .07); };
  /* stations, denser round the wheel arches */
  let zs = []; for (let i = 0; i <= 90; i++) zs.push(zf + (zr - zf) * i / 90);
  for (const w of [A, -A]) for (let i = 0; i <= 26; i++) zs.push(w + S.arch * .9999 * Math.cos(Math.PI * i / 26));
  const gap = S.open || S.cab; zs.push(...gap);
  zs = zs.sort((a, b) => b - a).filter((z, i, l) => !i || l[i-1] - z > .002);
  const SN = 14, TN = 12;
  const section = z => {
    const w = hw(z), y0 = bottom(z), yb = belt(z), yt = top(z), half = [];
    for (let j = 0; j <= SN; j++) { const t = j / SN, y = Math.max(y0, S.base + .03 + (yb - S.base - .03) * t), q = (y - S.base) / (yb - S.base); half.push([w * (1 - .16 * (q - .58) ** 2 - (q > .9 ? (q - .9) * .28 : 0)), y, z]); }
    const x0 = half[SN][0];
    for (let j = 1; j <= TN; j++) { const u = j / TN, x = x0 * (1 - u); half.push([x, yb + (yt - yb) * (1 - Math.pow(1 - u, 2.1)) + .018 * Math.sin(Math.PI * Math.min(1, u * 3)) , z]); }
    return half.concat(half.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]]));
  };
  /* nose and tail wrap round to the centre line, so the loft closes on itself */
  const wrap = (z, dir, d) => Array.from({ length: 12 }, (_, i) => { const a = (i + 1) / 12 * Math.PI / 2; return section(z).map(p => [p[0] * Math.cos(a), p[1] - (p[1] > .45 ? .035 * (1 - Math.cos(a)) : 0), z + dir * d * Math.sin(a)]); });
  const nose = wrap(zf, 1, .13), tail = wrap(zr, -1, .09), mid = zs.map(section), rows = [...nose.reverse(), ...mid, ...tail], C = rows[0].length;
  const rz = rows.map(r => r[0][2]);
  const hole = ((i, j) => { const z = (rz[i] + rz[i+1]) / 2, k = Math.min(j, C - 2 - j); return !(z < gap[0] && z > gap[1] && k >= SN + 2); });
  const shell = new T.Mesh(grid(rows, hole), paint); body.add(shell);
  for (const w of [A, -A]) for (const e of [1, -1]) {             // dark liners inside the arches
    const x1 = hw(w) * .97, g = new T.CylinderGeometry(S.arch + .004, S.arch + .004, x1 - .5, 28, 1, true, 0, Math.PI), l = new T.Mesh(g, black());
    l.rotation.set(0, 0, Math.PI / 2); l.position.set(e * (x1 + .5) / 2, R, w); body.add(l);
  }
  const solid = new T.Group(); shell.updateMatrixWorld();
  const box = (w, h, l, x, y, z, m, rx) => { const b = new T.Mesh(new T.BoxGeometry(w, h, l), m); b.position.set(x, y, z); if (rx) b.rotation.x = rx; body.add(b); return b; };
  const pipe = (pts, r, m) => { const t = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), 24, r, 6), m); body.add(t); return t; };
  box(1.16, .30, zf - zr - .35, 0, .36, (zf + zr) / 2, black());
  box(car.track + .1, .05, 2 * A - 2 * S.arch - .02, 0, S.base + .02, 0, black());

  /* project a strip between two edges onto the body. view: f front, r rear, s side, t top */
  const ray = new T.Raycaster(), targets = [shell];
  const strip = (view, a, b, mat, o = {}) => {
    const nx = o.nx || Math.max(6, a.length * 4), ny = o.ny || 4, off = o.off ?? .009;
    const at = (l, t) => { const f = t * (l.length - 1), i = Math.min(l.length - 2, f | 0), k = f - i; return [l[i][0] + (l[i+1][0] - l[i][0]) * k, l[i][1] + (l[i+1][1] - l[i][1]) * k]; };
    for (const side of o.one ? [1] : [1, -1]) {
      const out = []; let last = null;
      for (let i = 0; i <= nx; i++) { const row = []; for (let j = 0; j <= ny; j++) {
        const p = at(a, i / nx), q = at(b, i / nx), u = p[0] + (q[0] - p[0]) * j / ny, v = p[1] + (q[1] - p[1]) * j / ny;
        const org = view === 's' ? [3 * side, v, u] : view === 't' ? [u * side, 3, v] : [u * side, v, view === 'f' ? 4 : -4];
        const dir = view === 's' ? [-side, 0, 0] : view === 't' ? [0, -1, 0] : [0, 0, view === 'f' ? -1 : 1];
        if (view !== 's' && Math.abs(org[0]) < .002) org[0] = .002;
        ray.set(new T.Vector3(...org), new T.Vector3(...dir));
        const h = ray.intersectObjects(targets, false)[0], k = view === 's' ? 0 : view === 't' ? 1 : 2;
        const e = org.slice(); e[k] = h ? h.point.getComponent(k) : last ?? 0; last = e[k]; e[k] -= dir[k] * off; row.push(e);
      } out.push(row); }
      const g = grid(out);
      if (o.uv) { const uv = []; for (let i = 0; i <= nx; i++) for (let j = 0; j <= ny; j++) uv.push(side > 0 ? 1 - i / nx : i / nx, 1 - j / ny); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); }
      solid.add(new T.Mesh(g, mat));
    }
  };
  const disc = (view, x, y, rx, ry, mat, off, inner = 0) => { const a = [], b = []; for (let i = 0; i <= 24; i++) { const t = i / 24 * 2 * Math.PI; a.push([x + rx * Math.cos(t), y + ry * Math.sin(t)]); b.push([x + rx * inner * Math.cos(t), y + ry * inner * Math.sin(t)]); } strip(view, a, b, mat, { off, nx: 24, ny: 3 }); };
  const rect = (view, x0, x1, y0, y1, mat, o) => strip(view, [[x0, y1], [x1, y1]], [[x0, y0], [x1, y0]], mat, o);

  /* cabin */
  if (S.roof) {
    const roof = curve(S.roof), z0 = S.roof[0][0], z1 = S.roof[S.roof.length - 1][0], n = 46, rr = [], K = 6, Q = 10, gz = [];
    for (let i = 0; i <= n; i++) gz.push(z0 + (z1 - z0) * i / n);
    for (const z of gz) {
      const y1 = roof(z), y0 = Math.min(belt(z) - .01, y1), f = clamp((y1 - y0) / (S.H - belt(0)), 0, 1), taper = clamp(1 - Math.max(0, -z - .6) * .16, .6, 1);
      const wb = Math.min(S.wB, hw(z) * .93) * taper, wr = wb + (S.wR * taper - wb) * f, half = [], ys = y1 - .055 * f;
      for (let j = 0; j <= K; j++) { const t = j / K; half.push([wb + (wr - wb) * Math.pow(t, 1.25), y0 + (ys - y0) * t, z]); }
      for (let j = 1; j <= Q; j++) { const u = j / Q; half.push([wr * (1 - u), ys + (y1 - ys) * (1 - (1 - u) ** 3), z]); }
      rr.push(half.concat(half.slice(0, -1).reverse().map(p => [-p[0], p[1], p[2]])));
    }
    const cc = rr[0].length, k = j => Math.min(j, cc - 2 - j), zi = i => (gz[i] + gz[i+1]) / 2;
    const isGlass = (i, j) => { const z = zi(i); if (k(j) < K) return z > S.pillar; return z > S.head || (z < S.back && k(j) > K); };
    const four = S.door.length > 2, dark = (i, j) => !!S.darkRoof && k(j) > K && zi(i) < S.darkRoof[0] && zi(i) > S.darkRoof[1];
    const openSide = (i, j) => k(j) < K && zi(i) > S.door[1] - (four ? 0 : .1);     // windows down
    const panes = new T.Mesh(grid(rr, (i, j) => isGlass(i, j) && !openSide(i, j)), tint()); panes.renderOrder = 3; body.add(panes, new T.Mesh(grid(rr, (i, j) => !isGlass(i, j) && !dark(i, j)), paint)); if (S.darkRoof) body.add(new T.Mesh(grid(rr, (i, j) => !isGlass(i, j) && dark(i, j)), glass()));
    for (const s of [1, -1]) {
      const edge = rr.filter((_, i) => i % 3 === 0 && gz[i] > S.pillar - .1).map(r => { const p = r[K + 1]; return [p[0] * s, p[1] - .004, p[2]]; });
      pipe(edge, .026, car.id === 'gti' ? black() : paint);
      if (S.door[1]) { const i = gz.findIndex(z => z < S.door[1] - (four ? 0 : .1)); const r = rr[i]; if (gz[i] > S.pillar) pipe([r[0], r[3], r[K]].map(p => [p[0] * s * 1.005, p[1], p[2]]), .03, black()); }
    }
  } else {
    const [wz0, wz1, wy0, wy1] = S.ws, w = [];
    for (let i = 0; i <= 8; i++) { const t = i / 8, r = []; for (let j = -8; j <= 8; j++) { const u = j / 8, x = (S.wB + (S.wR - S.wB) * t) * u; r.push([x, wy0 - .02 + (wy1 - wy0 + .02) * t, wz0 + (wz1 - wz0) * t - u * u * .17]); } w.push(r); }
    const pane = new T.Mesh(grid(w), clear()); pane.renderOrder = 3; body.add(pane);
    const L = w.map(r => r[0]), Rr = w.map(r => r[16]);
    pipe([...L, ...w[8].slice(1, 16), ...Rr.reverse()], .026, car.id === 'nd3' ? black() : paint);
  }
  {
    const [o0, o1] = gap, shut = !!S.cab, rim = shut ? belt(0) - .03 : .88, fz = shut ? Math.min(o0, A - R - .03) : o0, tub = new T.Mesh(new T.BoxGeometry(1.34, rim - .32, fz - o1 + .04), M('tub', { color: 0x111214, roughness: .9, side: T.BackSide })); tub.position.set(0, (rim + .32) / 2, (fz + o1) / 2);
    tub.geometry.setIndex([...tub.geometry.index.array].filter((_, i) => i < 12 || i > 17)); body.add(tub);
    const back = S.seat ?? (car.id === '128i' ? -.42 : o1 + .22), y = S.eye || (car.id === '128i' ? 1.13 : 1.03), z = back + .17;
    if (shut) { const d = o0 - (z + .60); box(1.50, .20, d, 0, belt(.5) - .05, o0 - d / 2 + .03, trim()); box(1.2, .03, .34, 0, top(o1) - .01, o1 + .06, trim()); }
    else box(1.30, .17, .30, 0, top(o0) - .07, o0 - .10, trim());
    for (const x of [.36, -.36]) {                              // rounded seats with headrests
      const pad = (w, h, l, py, pz, rx) => { const g = new T.CapsuleGeometry(l / 2, h - l, 5, 14), m = new T.Mesh(g, trim()); m.scale.x = w / l; m.position.set(x, py, pz); m.rotation.x = rx; body.add(m); };
      pad(.47, .66, .15, y - .40, back, -.2); pad(.27, .20, .11, y - .01, back - .085, -.12); box(.46, .14, .48, x, y - .62, back + .28, trim());
    }
    if (car.id === 'gti' || car.id === 'a5') { box(1.2, .46, .16, 0, .76, -1.18, trim(), -.25); }
    if (S.rear) { box(1.1, .40, .16, 0, .80, -1.10, trim(), -.25); for (const x of [.3, -.3]) box(.24, .16, .09, x, 1.05, -1.15, trim()); }
    if (!shut) { const fold = new T.Mesh(new T.CapsuleGeometry(.085, car.id === '128i' ? 1.0 : .95, 6, 12), M('cloth', { color: 0x1b1b1d, roughness: .95 })); fold.rotation.z = Math.PI / 2; fold.scale.z = 1.5; fold.position.set(0, top(o1) + .0, o1 - .02); body.add(fold); }
    if (car.id === 'nb' || car.id === 'nd3') for (const x of [.36, -.36]) pipe([[x-.17,.85,o1+.08],[x-.15,1.10,o1+.06],[x+.15,1.10,o1+.06],[x+.17,.85,o1+.08]], .022, black());
    /* driver */
    const you = driver(); you.position.set(.36, y, z); body.add(you); grp.userData.head = you.userData.head; grp.userData.shades = you.userData.shades;
    const sw = new T.Mesh(new T.TorusGeometry(.17, .016, 8, 28), black()); const wy = y - .20; sw.position.set(.36, wy, z + .50); sw.rotation.x = -.35; body.add(sw); grp.userData.sw = sw;
    const shirt = shirtMat(), skin = M('skin', { color: SKIN, roughness: .6 });
    for (const s of [1, -1]) { const sh = [.36 + s * .205, y - .265, z - .01], el = [.36 + s * .285, y - .44, z + .20], ha = [.36 + s * .155, wy + .035, z + .475];
      limb(body, sh, sh.map((v, i) => v + (el[i] - v) * .72), .062, .056, shirt); limb(body, sh.map((v, i) => v + (el[i] - v) * .66), el, .046, .042, skin); limb(body, el, ha, .042, .031, skin);
      const h = new T.Mesh(new T.SphereGeometry(.043, 12, 9), skin); h.position.set(...ha); h.scale.set(.85, 1.1, 1.15); body.add(h); }
  }
  /* shared trim */
  for (const s of [1, -1]) {
    const mz = S.door[0] - .10, mx = hw(mz), my = belt(mz) + .10;
    const m = new T.Mesh(new T.SphereGeometry(.1, 16, 10), car.id === 'gti' || car.id === 'nd3' ? black() : paint); m.scale.set(1.05, .68, .62); m.position.set(s * (mx + .055), my, mz); body.add(m);
    box(.12, .03, .05, s * (mx - .03), my - .06, mz, black());
  }
  const seam = M('seam', { color: 0x050506, roughness: 1 });
  S.door.forEach(z => strip('s', [[z + .006, belt(z) - .01], [z + .006, S.base + .12]], [[z - .006, belt(z) - .01], [z - .006, S.base + .12]], seam, { off: .003, nx: 10, ny: 1 }));
  const hz = S.door[1] + .20; rect('s', hz - .09, hz + .09, belt(hz) - .125, belt(hz) - .095, car.id === 'nb' || car.id === '128i' ? paint : trim(), { off: .02 });
  rect('s', -A + S.arch + .02, A - S.arch - .02, S.base + .03, S.base + .09, trim(), { nx: 20, off: .012 });

  const py = { gti: .56, a5: .60, '128i': .56, nb: .44, nd3: .46, cayman: .50, gt3: .52 }[car.id]; rect('r', -.27, .27, py - .07, py + .07, trim(), { one: true, nx: 10 });
  strip('r', [[-.62, .415], [.62, .415]], [[-.62, .409], [.62, .409]], seam, { one: true, nx: 24, ny: 1, off: .005 });
  DETAIL[car.id]({ disc, strip, rect, box, pipe, body, S, A, paint, hw, belt, top, zf, zr });
  body.add(solid);

  /* wheels: FL FR RL RR */
  const wheels = [], RS = RIMS[car.id];
  for (let i = 0; i < 4; i++) {
    const s = i % 2 ? -1 : 1, front = i < 2, w = front ? S.tireW : S.tireR || S.tireW, steer = new T.Group(), spin = new T.Group();
    const x = Math.min(car.track / 2 + .02, hw(front ? A : -A) - w / 2 - .012); steer.position.set(s * x, R, front ? A : -A); steer.add(spin);
    const rr = R * RS.rim, prof = [[rr, -w/2+.02],[R-.035, -w/2],[R-.008, -w/2+.02],[R, -w/2+.05],[R, w/2-.05],[R-.008, w/2-.02],[R-.035, w/2],[rr, w/2-.02]].map(p => new T.Vector2(...p));
    const tire = new T.Mesh(new T.LatheGeometry(prof, 44), M('tire', { color: 0x141416, roughness: .92 })); tire.rotation.z = Math.PI / 2;
    const rim = RS.m(), barrel = new T.Mesh(new T.CylinderGeometry(rr, rr, w - .05, 36, 1, true), rim); barrel.rotation.z = Math.PI / 2;
    const lip = new T.Mesh(new T.TorusGeometry(rr - .006, .011, 8, 44), rim); lip.rotation.y = Math.PI / 2; lip.position.x = s * (w / 2 - .018);
    spin.add(tire, barrel, lip);
    for (let k = 0; k < RS.n; k++) for (const t of RS.pair ? [-RS.pair, RS.pair] : [0]) {
      const a = k / RS.n * 2 * Math.PI + t, sp = new T.Mesh(new T.BoxGeometry(.028, rr - .02, RS.w), rim);
      const h = new T.Group(); sp.position.y = (rr - .02) / 2 + .02; sp.rotation.z = s * -.06; h.add(sp); h.rotation.x = a; h.position.x = s * (w / 2 - .04); spin.add(h);
    }
    const hub = new T.Mesh(new T.CylinderGeometry(.045, .055, .035, 16), rim); hub.rotation.z = Math.PI / 2; hub.position.x = s * (w / 2 - .03); spin.add(hub);
    const disc = new T.Mesh(new T.CylinderGeometry(rr * .78, rr * .78, .02, 32), M('disc', { color: 0x8d9196, metalness: .8, roughness: .4 })); disc.rotation.z = Math.PI / 2; disc.position.x = s * (w / 2 - .10); spin.add(disc);
    const cal = new T.Mesh(new T.BoxGeometry(.06, rr * .62, .075), RS.cal ? M('cal' + RS.cal, { color: RS.cal, roughness: .4 }) : silver()); cal.position.set(s * (w / 2 - .085), .0, (front ? -1 : 1) * rr * .66); steer.add(cal);
    grp.add(steer); wheels.push({ steer, spin });
  }
  grp.traverse(o => { if (o.isMesh) { o.castShadow = o.material !== clear(); o.receiveShadow = o.material === paint; } });
  /* move the origin from mid-wheelbase to the centre of gravity */
  const shift = car.L * (1 - car.wf) - car.L / 2; for (const c of grp.children) c.position.z += shift;
  Object.assign(grp.userData, { body, wheels, shift, half: [(zf - zr) / 2, hw(0) + .03], mid: (zf + zr) / 2 + shift, paint, zf, zr, hood: [top(.9) + .33, .55 + shift] });
  return grp;
}
/* ---------- the driver: shaved head, dark brows, salt-and-pepper beard, big smile, mirrored sunglasses, camp-collar shirt ---------- */
/* mauve ribbed knit */
const shirtMat = () => { if (mats.shirt) return mats.shirt; const c = document.createElement('canvas'); c.width = 256; c.height = 8; const g = c.getContext('2d'); g.fillStyle = '#9a7a74'; g.fillRect(0, 0, 256, 8); for (let x = 0; x < 256; x += 8) { g.fillStyle = 'rgba(70,50,48,.38)'; g.fillRect(x, 0, 3, 8); g.fillStyle = 'rgba(214,186,178,.25)'; g.fillRect(x + 4, 0, 2, 8); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping; t.repeat.x = 1.5; return M('shirt', { map: t, roughness: .95 }); };
const SKIN = 0xcf9773;
function limb(to, a, b, r0, r1, m) {
  const A = new T.Vector3(...a), B = new T.Vector3(...b), d = B.clone().sub(A), c = new T.Mesh(new T.CylinderGeometry(r1, r0, d.length(), 12), m);
  c.position.copy(A).addScaledVector(d, .5); c.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize()); to.add(c);
  for (const [p, r] of [[A, r0], [B, r1]]) { const s = new T.Mesh(new T.SphereGeometry(r, 12, 9), m); s.position.copy(p); to.add(s); }
}
function faceTexture() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 1024; const g = c.getContext('2d'); g.scale(2, 2);
  let sd = 11; const rnd = () => (sd = sd * 16807 % 2147483647) / 2147483647, X = 256;          // the face looks out at u = 1/4
  g.fillStyle = '#cf9773'; g.fillRect(0, 0, 1024, 512);
  const glow = (x, y, r, col) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, col); q.addColorStop(1, col.replace(/[\d.]+\)$/, '0)')); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); };
  glow(X - 30, 130, 120, 'rgba(240,196,158,.6)'); for (const s of [-1, 1]) { glow(X + s * 62, 296, 46, 'rgba(226,140,112,.5)'); glow(X + s * 46, 250, 40, 'rgba(160,104,76,.35)'); }
  /* beard: full along the jaw, clear on the cheeks, greyer towards the chin */
  const inBeard = (x, y) => { const d = Math.abs(x - X); if (y > 452 || d > 236) return 0; const top = d > 196 ? 236 + (236 - d) * .4 : d > 74 ? 334 + Math.pow((d - 74) / 122, 2.2) * -92 : d > 56 ? 322 + (d - 56) * .7 : 316 - (1 - d / 56) * 3; if (y < top) return 0; return Math.min(1, (y - top) / 10); };
  for (let y = 226; y < 452; y += 1) for (let x = X - 236; x < X + 236; x += 1) { const k = inBeard(x, y), d = Math.abs(x - X); if (k) { g.fillStyle = `rgba(48,36,31,${k * (d > 150 ? .42 : .6)})`; g.fillRect(x, y, 1, 1); } }
  for (let i = 0; i < 34000; i++) {
    const x = X + (rnd() - .5) * 476, y = 226 + rnd() * 226, k = inBeard(x, y); if (!k || rnd() > k) continue;
    const d = Math.abs(x - X), chin = Math.max(0, 1 - Math.hypot(d / 92, (y - 418) / 58)), side = y > 360 ? .22 : .07, grey = rnd() < chin * .55 + side;
    g.strokeStyle = grey ? `rgba(${196 + rnd() * 50 | 0},${190 + rnd() * 48 | 0},${184 + rnd() * 46 | 0},.75)` : `rgba(${24 + rnd() * 22 | 0},${18 + rnd() * 16 | 0},${16 + rnd() * 14 | 0},${d > 150 ? .5 : .78})`;
    g.lineWidth = grey ? .9 : 1; const a = (x - X) * .006, l = 3 + rnd() * 3; g.beginPath(); g.moveTo(x, y); g.lineTo(x + a * l, y + l); g.stroke();
  }
  /* a proper smile */
  const lip = (t, b, col) => { g.fillStyle = col; g.beginPath(); g.moveTo(X - 62, 333); g.quadraticCurveTo(X - 24, t, X, t + 3); g.quadraticCurveTo(X + 24, t, X + 62, 333); g.quadraticCurveTo(X, b, X - 62, 333); g.fill(); };
  lip(338, 412, '#b8705f'); g.save(); g.beginPath(); g.moveTo(X - 54, 338); g.quadraticCurveTo(X, 349, X + 54, 338); g.quadraticCurveTo(X, 396, X - 54, 338); g.fillStyle = '#5a2620'; g.fill(); g.clip();
  g.fillStyle = '#fbf8f2'; g.beginPath(); g.moveTo(X - 52, 336); g.lineTo(X + 52, 336); g.quadraticCurveTo(X, 384, X - 52, 336); g.fill(); g.strokeStyle = 'rgba(150,130,118,.35)'; g.lineWidth = .8; for (let i = -4; i <= 4; i++) { g.beginPath(); g.moveTo(X + i * 10.5, 338); g.lineTo(X + i * 10, 366); g.stroke(); } g.restore();
  g.strokeStyle = 'rgba(128,74,54,.55)'; g.lineWidth = 2.4; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(X + s * 46, 292); g.quadraticCurveTo(X + s * 76, 306, X + s * 76, 330); g.stroke(); g.beginPath(); g.arc(X + s * 64, 332, 5, s > 0 ? -1.2 : 1.9, s > 0 ? 1.2 : 4.3); g.stroke(); }
  for (const s of [-1, 1]) {
    g.save(); g.translate(X + s * 54, 256); g.scale(1.28, 1.28);
    g.fillStyle = '#efe9e2'; g.beginPath(); g.moveTo(-24, 2); g.quadraticCurveTo(0, -15, 24, 1); g.quadraticCurveTo(0, 9, -24, 2); g.fill();
    g.save(); g.clip(); g.fillStyle = '#1a0f0b'; g.beginPath(); g.arc(0, -1, 9.6, 0, 7); g.fill(); g.restore();
    g.fillStyle = '#fff'; g.beginPath(); g.arc(3, -4, 2.1, 0, 7); g.fill();
    g.strokeStyle = '#2a1710'; g.lineWidth = 2.8; g.beginPath(); g.moveTo(-25, 2); g.quadraticCurveTo(0, -15, 25, 1); g.stroke();
    g.strokeStyle = 'rgba(84,46,30,.75)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-23, -5); g.quadraticCurveTo(0, -22, 25, -5); g.stroke(); g.beginPath(); g.moveTo(-20, 12); g.quadraticCurveTo(0, 20, 20, 11); g.stroke();
    g.restore();
    g.strokeStyle = 'rgba(26,18,15,.9)';
    for (let i = 0; i < 620; i++) { const t = rnd(), bx = X + s * (18 + t * 84), by = 212 - Math.sin(t * Math.PI * .72) * 11 + t * t * 9, w = t < .12 ? 4 : 6.4 * (1 - Math.max(0, t - .45) * 1.25), o = (rnd() - .5) * 2 * w; g.lineWidth = 1.5; g.beginPath(); g.moveTo(bx, by + o); g.lineTo(bx + s * 8, by + o - 1.5); g.stroke(); }
  }
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return t;
}
/* Head centre is the origin of the group. */
function driver() {
  const g = new T.Group(), head = new T.Group(), skin = M('skin', { color: SKIN, roughness: .6 }), shirt = shirtMat();
  const sk = new T.SphereGeometry(.122, 48, 36), p = sk.attributes.position;
  for (let i = 0; i < p.count; i++) {                          // round crown, narrower jaw, flatter face and a firm chin
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i); const lo = Math.max(0, -y / .122), hi = Math.max(0, y / .122);
    x *= .90 - .02 * lo * lo; y *= y < 0 ? 1.15 : .96; z *= z > 0 ? .98 + .05 * lo : 1.06 + .05 * hi; if (z > 0) z += lo * lo * .018; p.setXYZ(i, x, y, z);
  }
  sk.computeVertexNormals(); head.add(new T.Mesh(sk, mats.face || (mats.face = new T.MeshStandardMaterial({ map: faceTexture(), roughness: .55, envMapIntensity: .6 }))));
  const blob = (r, x, y, z, sx, sy, sz, rx = 0, rz = 0) => { const b = new T.Mesh(new T.SphereGeometry(r, 16, 12), skin); b.position.set(x, y, z); b.scale.set(sx, sy, sz); b.rotation.set(rx, 0, rz); head.add(b); };
  blob(.026, 0, -.010, .113, .50, 1.3, .48, -.24); blob(.0155, 0, -.035, .121, 1.0, .74, .70); for (const s of [1, -1]) { blob(.0078, s * .0125, -.0385, .1165, 1, .8, .9); blob(.027, s * .112, -.012, -.006, .36, 1.15, .78, 0, s * -.12); }
  /* mirrored sunglasses */
  const sh = new T.Group(), navy = M('frame', { color: 0x1d2733, roughness: .45 }), mir = M('mirror', { color: 0xff8a30, metalness: 1, roughness: .06, emissive: 0xa83a00, envMapIntensity: 1.5 }), arm = M('temple', { color: 0xf3f3ef, roughness: .35 });
  const lens = k => { const q = new T.Shape(), w = .0295 * k, h = .0195 * k; q.moveTo(-w * .92, h * .55); q.quadraticCurveTo(-w * .9, h, -w * .3, h); q.lineTo(w * .7, h * 1.02); q.quadraticCurveTo(w * 1.12, h * 1.02, w * 1.08, h * .35); q.quadraticCurveTo(w, -h, w * .1, -h * 1.05); q.quadraticCurveTo(-w * .85, -h, -w * .92, h * .55); return q; };
  for (const e of [1, -1]) { const f = new T.Group(); f.position.set(e * .0375, .002, .1175); f.rotation.y = e * .24; f.scale.x = e;
    const fr = new T.Mesh(new T.ExtrudeGeometry(lens(1.15), { depth: .006, bevelEnabled: true, bevelSize: .0015, bevelThickness: .0015, bevelSegments: 2, curveSegments: 14 }), navy), gl = new T.Mesh(new T.ExtrudeGeometry(lens(.97), { depth: .004, bevelEnabled: true, bevelSize: .001, bevelThickness: .0016, bevelSegments: 2, curveSegments: 14 }), mir); gl.position.z = .0055; f.add(fr, gl); sh.add(f);
    limb(sh, [e * .078, .019, .108], [e * .117, .012, .004], .0052, .0045, arm); limb(sh, [e * .116, .012, .008], [e * .116, -.006, -.022], .0045, .004, navy);
    const st = new T.Mesh(new T.SphereGeometry(.0042, 10, 8), silver()); st.position.set(e * .121, -.034, .008); head.add(st); }
  const br = new T.Mesh(new T.BoxGeometry(.02, .009, .008), navy); br.position.set(0, .012, .1245); sh.add(br); head.add(sh); g.userData.shades = sh;
  g.add(head); limb(g, [0, -.24, -.02], [0, -.09, -.012], .070, .063, skin);
  const torso = new T.Mesh(new T.CapsuleGeometry(.15, .30, 8, 20), shirt); torso.scale.set(1.34, 1, .86); torso.position.set(0, -.50, -.02); g.add(torso);
  /* open camp collar */
  const vee = new T.Mesh(new T.SphereGeometry(.05, 14, 10), skin); vee.scale.set(.72, 1.35, .9); vee.position.set(0, -.255, .047); g.add(vee);
  for (const e of [1, -1]) { const q = new T.Shape(); q.moveTo(0, 0); q.lineTo(.062, .028); q.lineTo(.078, -.022); q.lineTo(.018, -.075); q.closePath(); const f = new T.Mesh(new T.ExtrudeGeometry(q, { depth: .006, bevelEnabled: true, bevelSize: .002, bevelThickness: .002, bevelSegments: 1 }), shirt); f.scale.x = e; f.position.set(e * .020, -.222, .078); f.rotation.set(-.62, e * .34, e * -.10); g.add(f); }
  const back = new T.Mesh(new T.CylinderGeometry(.074, .088, .03, 24, 1, true, Math.PI * .5, Math.PI), M('shirt2', { color: 0x9a7a74, roughness: .95 })); back.position.set(0, -.205, -.02); g.add(back);
  const belt = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3([[.15, -.24, -.02], [.09, -.33, .105], [-.03, -.48, .122], [-.16, -.66, .09]].map(q => new T.Vector3(...q))), 18, .02, 6), black()); belt.scale.z = 1.02; g.add(belt);
  g.userData.head = head; return g;
}
const RIMS = {
  a5: { n: 5, w: .042, pair: .16, rim: .74, m: silver },
  gti: { n: 5, w: .05, pair: .17, rim: .76, m: () => M('rimB', { color: 0x101113, roughness: .3, metalness: .5 }), cal: 0xd0141c },
  '128i': { n: 5, w: .085, rim: .70, m: silver }, nb: { n: 5, w: .10, rim: .68, m: silver },
  nd3: { n: 5, w: .035, pair: .13, rim: .72, m: () => M('rimG', { color: 0x3a3c40, roughness: .3, metalness: .7 }) },
  cayman: { n: 5, w: .045, pair: .2, rim: .77, m: () => M('rimS', { color: 0x1b1c1f, roughness: .3, metalness: .6 }), cal: 0xc9141a },
  gt3: { n: 10, w: .032, rim: .78, m: () => M('rimA', { color: 0xb9975a, roughness: .3, metalness: .8 }), cal: 0xe8b400 },
};
function numberMat(txt, color) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 220; const g = c.getContext('2d');
  g.fillStyle = color; g.font = '900 230px "Saira Condensed", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 128, 120, 246);
  const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
  return new T.MeshStandardMaterial({ map: t, transparent: true, roughness: .5, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
}
const DETAIL = {
  gti({ strip, rect, box, A, paint }) {
    strip('f', [[.24,.735],[.46,.755],[.66,.785],[.79,.815]], [[.24,.665],[.42,.625],[.62,.645],[.79,.77]], glass(), { ny: 6 });
    strip('f', [[.24,.742],[.46,.762],[.66,.792],[.80,.824]], [[.24,.728],[.46,.748],[.66,.778],[.80,.808]], drl(), { off: .016, ny: 1 });
    for (const x of [.38, .56]) strip('f', [[x-.045,.715],[x+.045,.725]], [[x-.045,.665],[x+.045,.672]], lamp(), { off: .014 });
    strip('f', [[-.24,.735],[.24,.735]], [[-.24,.72],[.24,.72]], stripe(), { one: true, off: .018, ny: 1 });
    strip('f', [[-.24,.718],[.24,.718]], [[-.24,.675],[.24,.675]], black(), { one: true, off: .012 });
    strip('f', [[-.70,.40],[-.5,.46],[.5,.46],[.70,.40]], [[-.62,.25],[-.5,.235],[.5,.235],[.62,.25]], black(), { one: true, nx: 24, off: .012 });
    for (const y of [.30,.345,.39]) for (const x of [.50,.585]) rect('f', x - .026, x + .026, y - .012, y + .012, lamp(), { off: .02, nx: 2, ny: 1 });
    strip('f', [[-.72,.222],[.72,.222]], [[-.72,.20],[.72,.20]], trim(), { one: true, nx: 24, off: .03 });
    rect('s', A + .44, A + .56, .655, .69, amber(), { off: .012 });
    rect('s', .74, .98, .775, .792, stripe(), { off: .012, ny: 1 });
    strip('r', [[.34,.93],[.62,.93],[.80,.915]], [[.34,.83],[.62,.80],[.80,.79]], red(), { ny: 5 });
    rect('r', -.60, .60, .25, .36, black(), { one: true, nx: 16 });
    box(1.04, .03, .26, 0, 1.325, -1.90, paint, -.14);
    for (const x of [.52, -.52]) { const e = new T.Mesh(new T.CylinderGeometry(.045, .045, .30, 18, 1, true), silver()); e.rotation.x = Math.PI / 2; e.position.set(x, .28, -2.06); box(.001, .001, .001, x, .28, -2, black()).add(e); e.position.set(0, 0, -.07); }
    strip('s', [[.12,.79],[-.20,.79]].reverse().map(p => p), [[-.20,.53],[.12,.53]], numberMat('65', '#d8141d'), { uv: true, off: .012 });
  },
  '128i'({ disc, strip, rect, box, pipe }) {
    strip('f', [[.30,.778],[.5,.80],[.74,.825]], [[.30,.66],[.5,.645],[.76,.70]], lamp(), { ny: 6 });
    for (const x of [.375, .55]) { disc('f', x, .728, .062, .056, black(), .014); disc('f', x, .728, .05, .045, drl(), .019, .62); disc('f', x, .728, .026, .024, lamp(), .02); }
    strip('f', [[.72,.823],[.80,.832]], [[.72,.69],[.80,.735]], amber(), { off: .014 });
    strip('f', [[.022,.775],[.06,.795],[.17,.795],[.205,.77]], [[.022,.665],[.05,.645],[.15,.645],[.195,.675]], silver(), { off: .016 });
    strip('f', [[.036,.768],[.066,.783],[.164,.783],[.19,.764]], [[.036,.672],[.058,.657],[.144,.657],[.18,.68]], black(), { off: .024 });
    strip('f', [[-.40,.42],[.40,.42]], [[-.36,.30],[.36,.30]], black(), { one: true, nx: 16 });
    strip('f', [[.50,.42],[.70,.44]], [[.52,.31],[.66,.31]], black()); strip('f', [[.56,.395],[.62,.395]], [[.56,.34],[.62,.34]], lamp(), { off: .016 });
    strip('r', [[.36,.86],[.60,.86],[.74,.85]], [[.36,.74],[.60,.70],[.74,.70]], red(), { ny: 5 });
    rect('r', -.40, .40, .24, .32, trim(), { one: true, nx: 12 });
    for (const x of [.47, .36]) { const e = new T.Mesh(new T.CylinderGeometry(.035, .035, .30, 16, 1, true), silver()); e.rotation.x = Math.PI / 2; const h = box(.001,.001,.001, x, .27, -2.24, black()); h.add(e); }
    for (const s of [1, -1]) pipe([[s * .76, .955, .62], [s * .775, .985, -.3], [s * .74, 1.0, -1.25]], .011, silver());
    rect('s', .84, .93, .72, .745, drl(), { off: .012, ny: 1 });
  },
  a5({ strip, rect, box, A, pipe, S, belt }) {
    strip('f', [[.45,.765],[.62,.80],[.78,.825]], [[.47,.685],[.62,.68],[.80,.73]], glass(), { ny: 6 });
    strip('f', [[.45,.772],[.62,.807],[.79,.833]], [[.45,.755],[.62,.789],[.79,.815]], drl(), { off: .016, ny: 1 });
    for (const x of [.55, .66]) strip('f', [[x-.045,.755],[x+.045,.768]], [[x-.045,.705],[x+.045,.712]], lamp(), { off: .014 });
    strip('f', [[.76,.80],[.82,.815]], [[.77,.735],[.82,.745]], amber(), { off: .015 });
    /* six-sided grille with a silver frame and a mesh of light bars */
    strip('f', [[-.45,.60],[-.36,.715],[0,.72],[.36,.715],[.45,.60]], [[-.45,.57],[-.33,.36],[0,.355],[.33,.36],[.45,.57]], silver(), { one: true, nx: 36, ny: 8, off: .012 });
    strip('f', [[-.428,.60],[-.348,.695],[0,.70],[.348,.695],[.428,.60]], [[-.428,.572],[-.318,.38],[0,.375],[.318,.38],[.428,.572]], black(), { one: true, nx: 36, ny: 8, off: .020 });
    for (let i = 0; i < 5; i++) { const y = .43 + i * .062, w = y < .585 ? .33 + (y - .38) * .48 : .42 - (y - .585) * .55; rect('f', -w, w, y - .004, y + .004, M('mesh', { color: 0x4b4f55, metalness: .6, roughness: .4 }), { one: true, nx: 28, ny: 1, off: .026 }); }
    strip('f', [[.53,.50],[.80,.53]], [[.57,.28],[.78,.31]], silver(), { ny: 5, off: .012 }); strip('f', [[.56,.478],[.79,.505]], [[.59,.30],[.77,.33]], black(), { ny: 5, off: .020 });
    rect('f', -.50, .50, .235, .29, black(), { one: true, nx: 20 });
    strip('r', [[.34,.885],[.6,.905],[.80,.895]], [[.36,.80],[.6,.765],[.80,.785]], red(), { ny: 5 });
    rect('r', -.34, .34, .846, .858, silver(), { one: true, nx: 16, ny: 1 });
    rect('r', -.62, .62, .24, .37, black(), { one: true, nx: 18 });
    for (const x of [.50, -.50]) box(.19, .07, .24, x, .30, -2.34, silver());
    strip('s', [[-1.35,belt(-1.35)+.02],[.72,belt(.72)+.01]], [[-1.35,belt(-1.35)+.006],[.72,belt(.72)-.004]], silver(), { nx: 30, ny: 1, off: .004 });
    rect('s', .86, 1.0, .80, .815, silver(), { off: .012, ny: 1 });
  },
  nb({ disc, strip, rect, box, body }) {
    strip('f', [[.34,.685],[.47,.735],[.62,.745],[.71,.72]], [[.34,.60],[.46,.575],[.60,.595],[.71,.655]], lamp(), { ny: 6 });
    strip('f', [[.42,.70],[.50,.718],[.57,.70]], [[.42,.62],[.50,.60],[.57,.62]], drl(), { off: .016 });
    strip('f', [[.60,.735],[.70,.715]], [[.60,.61],[.70,.66]], amber(), { off: .013 });
    strip('f', [[-.34,.40],[-.24,.44],[0,.45],[.24,.44],[.34,.40]], [[-.30,.30],[-.2,.275],[0,.27],[.2,.275],[.30,.30]], black(), { one: true, nx: 20 });
    strip('r', [[.34,.72],[.50,.745],[.66,.72]], [[.34,.64],[.50,.60],[.66,.62]], red(), { ny: 5 });
    strip('r', [[.34,.715],[.42,.732]], [[.34,.645],[.42,.62]], amber(), { off: .014 });
    const e = new T.Mesh(new T.CylinderGeometry(.035, .035, .30, 16, 1, true), silver()); e.rotation.x = Math.PI / 2; box(.001,.001,.001, -.42, .25, -1.95, black()).add(e);
  },
  nd3({ strip, rect, box }) {
    strip('f', [[.42,.655],[.60,.70],[.76,.735]], [[.42,.622],[.60,.632],[.76,.68]], glass(), { ny: 5 });
    for (const x of [.52, .63]) strip('f', [[x-.035,.67],[x+.035,.685]], [[x-.035,.64],[x+.035,.648]], drl(), { off: .015 });
    strip('f', [[-.46,.43],[-.34,.50],[0,.51],[.34,.50],[.46,.43]], [[-.52,.27],[-.3,.24],[0,.235],[.3,.24],[.52,.27]], black(), { one: true, nx: 24 });
    strip('f', [[.66,.46],[.70,.46]], [[.66,.30],[.70,.30]], drl(), { off: .014 });
    strip('f', [[-.68,.222],[.68,.222]], [[-.68,.195],[.68,.195]], trim(), { one: true, nx: 24, off: .03 });
    const ring = (x, r0, r1, m, off) => { const a = [], b = []; for (let i = 0; i <= 20; i++) { const t = i / 20 * 2 * Math.PI; a.push([x + r1 * Math.cos(t), .69 + r1 * Math.sin(t)]); b.push([x + r0 * Math.cos(t), .69 + r0 * Math.sin(t)]); } strip('r', a, b, m, { off, nx: 40, ny: 2 }); };
    ring(.50, 0, .078, black(), .009); ring(.50, .045, .072, red(), .016); strip('r', [[.56,.715],[.68,.72]], [[.56,.675],[.68,.67]], red(), { off: .014 });
    rect('r', -.46, .46, .22, .34, black(), { one: true, nx: 12 });
    for (const x of [-.34, -.44]) { const e = new T.Mesh(new T.CylinderGeometry(.036, .036, .30, 16, 1, true), silver()); e.rotation.x = Math.PI / 2; box(.001,.001,.001, x, .28, -1.95, black()).add(e); }
  },
  cayman({ disc, strip, rect, box }) {
    disc('f', .675, .70, .135, .10, black(), .010); disc('f', .675, .70, .135, .10, silver(), .013, .93);
    for (const [x, y] of [[.625,.735],[.725,.735],[.625,.672],[.725,.672]]) disc('f', x, y, .026, .02, drl(), .018);
    strip('f', [[.36,.43],[.74,.47]], [[.38,.25],[.70,.27]], black(), { ny: 5 });
    strip('f', [[.42,.445],[.74,.475]], [[.42,.425],[.74,.455]], drl(), { off: .016, ny: 1 });
    rect('f', -.32, .32, .22, .29, black(), { one: true, nx: 12 });
    strip('s', [[-.46,.74],[-.72,.80]], [[-.50,.50],[-.72,.46]], black(), { ny: 5 });
    strip('r', [[.34,.775],[.6,.80],[.78,.80]], [[.34,.735],[.6,.73],[.78,.69]], red(), { ny: 5 });
    rect('r', -.34, .34, .757, .768, red(), { one: true, nx: 14, ny: 1 });
    rect('r', -.56, .56, .20, .36, black(), { one: true, nx: 14 });
    box(1.14, .03, .13, 0, .895, -2.12, black(), -.16);
    for (const x of [.11, -.11]) { const e = new T.Mesh(new T.CylinderGeometry(.05, .05, .30, 18, 1, true), black()); e.rotation.x = Math.PI / 2; box(.001,.001,.001, x, .27, -2.24, black()).add(e); }
  },
  gt3({ disc, strip, rect, box, pipe, body }) {
    disc('f', .70, .735, .13, .108, black(), .010); disc('f', .70, .735, .13, .108, silver(), .013, .93);
    for (const [x, y] of [[.65,.77],[.745,.77],[.65,.70],[.745,.70]]) disc('f', x, y, .025, .021, drl(), .018);
    strip('f', [[-.74,.42],[-.4,.44],[.4,.44],[.74,.42]], [[-.66,.24],[-.4,.22],[.4,.22],[.66,.24]], black(), { one: true, nx: 24 });
    strip('f', [[-.80,.17],[.80,.17]], [[-.80,.13],[.80,.13]], black(), { one: true, nx: 24, off: .07 });
    for (const x of [.22]) strip('t', [[x-.12,1.72],[x+.14,1.70]], [[x-.10,1.52],[x+.12,1.50]], black(), { off: .006 });
    rect('r', -.82, .82, .735, .765, red(), { one: true, nx: 26, ny: 2, off: .014 });
    rect('r', -.70, .70, .18, .36, black(), { one: true, nx: 16 });
    strip('r', [[.60,.60],[.76,.62]], [[.60,.45],[.76,.47]], black());
    for (const x of [.10, -.10]) { const e = new T.Mesh(new T.CylinderGeometry(.055, .055, .30, 18, 1, true), silver()); e.rotation.x = Math.PI / 2; box(.001,.001,.001, x, .29, -2.28, black()).add(e); }
    box(1.20, .03, .16, 0, .865, -2.14, black(), -.25);
    const wing = new T.Mesh(new T.BoxGeometry(1.72, .028, .30, 1, 1, 1), black()); wing.position.set(0, 1.235, -2.22); wing.rotation.x = .10; body.add(wing);
    for (const s of [1, -1]) { box(.018, .16, .34, s * .86, 1.20, -2.22, black()); pipe([[s * .42, .90, -1.92], [s * .42, 1.16, -1.98], [s * .42, 1.33, -2.10], [s * .42, 1.25, -2.20]], .02, black()); }
    strip('t', [[-.16,-1.45],[.16,-1.45]], [[-.14,-1.85],[.14,-1.85]], black(), { one: true, off: .02 });
  },
};
root.AX = Object.assign(root.AX || {}, { buildCar });
})(window);
