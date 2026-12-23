/* Procedural 3D food. Every ingredient and every dish on the site is built here,
   so there are no photos to license and a new recipe gets its picture for free. */
import * as THREE from 'three';

export const Food = (() => {
  const T = THREE, PI = Math.PI;
  const mats = new Map();
  const M = (c, rough = .55, o = {}) => {
    const k = c + '|' + rough + '|' + JSON.stringify(o);
    if (!mats.has(k)) mats.set(k, new T.MeshStandardMaterial({ color: c, roughness: rough, ...o }));
    return mats.get(k);
  };
  const texMat = new Map();
  const TM = (key, draw, rough = .6) => {
    if (!texMat.has(key)) {
      const c = document.createElement('canvas'); c.width = c.height = 256;
      draw(c.getContext('2d'));
      const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.wrapS = T.RepeatWrapping;
      texMat.set(key, new T.MeshStandardMaterial({ map: t, roughness: rough }));
    }
    return texMat.get(key);
  };
  const rng = seed => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const V2 = (x, y) => new T.Vector2(x, y);
  const G = (...kids) => { const g = new T.Group(); kids.flat().forEach(k => k && g.add(k)); return g; };
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
    const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; return m;
  };
  const rot = (m, x = 0, y = 0, z = 0) => { m.rotation.set(x, y, z); return m; };
  const scl = (m, x, y = x, z = x) => { m.scale.set(x, y, z); return m; };
  const shared = new Map();
  const reuse = (key, build) => {
    if (!shared.has(key)) {
      const geo = build(); geo.userData.shared = true; shared.set(key, geo);
    }
    return shared.get(key);
  };
  const release = root => {
    const unique = new Set();
    root.traverse(m => {
      if (m.isInstancedMesh) m.dispose();
      if (m.geometry && !m.geometry.userData.shared) unique.add(m.geometry);
    });
    unique.forEach(g => g.dispose());
  };
  const ball = (r, mat, x, y, z, seg = 20) => mesh(reuse([r, seg].join(), () => new T.SphereGeometry(r, seg, Math.ceil(seg * .7))), mat, x, y, z);
  const disc = (r, h, mat, x, y, z, seg = 36) => mesh(reuse([r,h,seg].join(), () => new T.CylinderGeometry(r, r, h, seg)), mat, x, y, z);
  const lathe = (pts, mat, seg = 44) => mesh(new T.LatheGeometry(pts.map(p => V2(...p)), seg), mat);
  const smoothLathe = (pts, mat, seg = 36) =>
    mesh(new T.LatheGeometry(new T.SplineCurve(pts.map(p => V2(...p))).getPoints(28).map(p => V2(Math.max(p.x, 0), p.y)), seg), mat);
  /* rounded box, y up */
  const rbox = (w, h, d, r, mat, x = 0, y = 0, z = 0) => {
    const b = Math.min(h * .3, .05), W = w / 2 - b, D = d / 2 - b, s = new T.Shape(); r = Math.min(r, W, D);
    s.moveTo(-W + r, -D); s.lineTo(W - r, -D); s.quadraticCurveTo(W, -D, W, -D + r); s.lineTo(W, D - r);
    s.quadraticCurveTo(W, D, W - r, D); s.lineTo(-W + r, D); s.quadraticCurveTo(-W, D, -W, D - r);
    s.lineTo(-W, -D + r); s.quadraticCurveTo(-W, -D, -W + r, -D);
    const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelSize: b, bevelThickness: b, bevelSegments: 3, curveSegments: 6 });
    g.rotateX(-PI / 2); g.translate(0, -h / 2 + b, 0);
    return mesh(g, mat, x, y, z);
  };
  /* tapered tube along a flat arc */
  const sweep = (len, curve, rf, mat, seg = 14) => {
    const g = new T.CylinderGeometry(1, 1, 1, seg, 28), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const t = p.getY(i) + .5, a = (t - .5) * curve, r = rf(t), px = -p.getX(i) * r, pz = p.getZ(i) * r;
      const R = curve ? len / curve : 0;
      if (curve) p.setXYZ(i, Math.sin(a) * (R + pz), px, Math.cos(a) * (R + pz) - R);
      else p.setXYZ(i, (t - .5) * len, px, pz);
    }
    g.computeVertexNormals(); return mesh(g, mat);
  };
  const lobed = (r, n, depth, sy, mat, dimple = .12) => {
    const g = new T.SphereGeometry(r, 48, 28), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), a = Math.atan2(z, x), q = Math.hypot(x, z) / r;
      const k = 1 + Math.cos(a * n) * depth * q; let yy = y * sy;
      if (y > 0) yy -= dimple * r * Math.pow(1 - q, 2) * 2.2;
      p.setXYZ(i, x * k, yy, z * k);
    }
    g.computeVertexNormals(); return mesh(g, mat);
  };
  const lump = (r, amp, sx, sy, sz, mat, seed = 1) => {
    const g = new T.SphereGeometry(r, 26, 18), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = 1 + amp * (Math.sin(x * 7 / r * .4 + seed) + Math.sin(y * 6 / r * .4 + seed * 2) + Math.sin(z * 8 / r * .4 + seed * 3)) / 3;
      p.setXYZ(i, x * k * sx, y * k * sy, z * k * sz);
    }
    g.computeVertexNormals(); return mesh(g, mat);
  };
  const leaf = (l, c, x = 0, y = 0, z = 0, a = 0, tilt = .3) => {
    const geo = reuse('leaf', () => {
      const g = new T.SphereGeometry(1, 16, 10), p = g.attributes.position;
      for (let i=0; i<p.count; i++) {
        const u=p.getX(i), v=p.getZ(i);
        p.setXYZ(i,u,p.getY(i)*.48 + 2*u*u + 1.6*Math.abs(v),v*(1-.65*u*u));
      }
      g.computeVertexNormals(); return g;
    });
    const m = mesh(geo,M(c,.54),x,y,z); m.scale.set(l, l * .1, l * .52); m.rotation.set(tilt, a, tilt * .7); return m;
  };
  /* many small things on a dome or flat disc */
  const O = new T.Object3D();
  const scatter = (geo, mat, n, R, hf, r, o = {}) => {
    const im = new T.InstancedMesh(geo, mat, n); im.castShadow = im.receiveShadow = true;
    for (let i = 0; i < n; i++) {
      const q = R * Math.sqrt((i + .5) / n), a = i * 2.39996 + r() * .5;
      O.position.set(Math.cos(a) * q, hf(q) + r() * (o.jy ?? .03), Math.sin(a) * q);
      o.flat ? O.rotation.set(r() * .5 - .25, r() * 6, r() * .5 - .25) : O.rotation.set(r() * 6, r() * 6, r() * 6);
      O.scale.setScalar(.85 + r() * .35); O.updateMatrix(); im.setMatrixAt(i, O.matrix);
      if (o.tints) im.setColorAt(i, new T.Color(o.tints[i % o.tints.length]));
    }
    return im;
  };
  const grainGeo = new T.SphereGeometry(1, 7, 5);
  const grain = (l, w = l) => { return reuse('grain'+l+','+w, () => grainGeo.clone().scale(l,w,w)); };
  const dome = (R, h, mat, y = 0) => { const m = ball(1, mat, 0, y, 0, 32); m.scale.set(R, h, R); return m; };

  /* cooked rice: long slim grains lying loosely over each other; the core is shaded so gaps read as depth, not dough */
  const ricePile = (R, h, y, c, n, l, r, stray = 0) => {
    const geo = reuse('rice' + l, () => new T.LatheGeometry([[0, -1], [.2, -.78], [.31, 0], [.2, .78], [0, 1]].map(([x, y]) => V2(x * l, y * l)), 5).rotateZ(PI / 2)), base = new T.Color(c), col = new T.Color();
    const im = new T.InstancedMesh(geo, M('#ffffff', .42), n); im.receiveShadow = true;
    for (let i = 0; i < n; i++) {
      const loose = i < stray, q = loose ? R * (1 + r() * .14) : R * Math.sqrt((i + .5) / n), a = i * 2.39996 + r(), d = Math.min(1, q / R);
      const top = h * Math.sqrt(1 - d * d);
      O.position.set(Math.cos(a) * q, y + (loose ? l * .2 : top + (r() - .35) * l * .75), Math.sin(a) * q);
      O.rotation.set(0, r() * 6.283, (r() - .5) * (d > .85 ? .5 : 1.2)); O.scale.set(.82 + r() * .36, 1, 1); O.updateMatrix(); im.setMatrixAt(i, O.matrix);
      im.setColorAt(i, col.copy(base).multiplyScalar(.86 + r() * .14));
    }
    return G(dome(R * .95, h * .9, M('#' + base.clone().multiply(new T.Color('#ddceb4')).getHexString(), 1), y), im);
  };

  const crumb = '#f6ddb0', crust = '#b9702c';
  const bread = (s = 1, top = crumb) => {
    const sh = new T.Shape();
    sh.moveTo(-.38, -.42); sh.lineTo(.38, -.42); sh.quadraticCurveTo(.43, -.42, .43, -.36); sh.lineTo(.43, .1);
    sh.bezierCurveTo(.62, .2, .56, .52, .26, .5); sh.lineTo(-.26, .5); sh.bezierCurveTo(-.56, .52, -.62, .2, -.43, .1);
    sh.lineTo(-.43, -.36); sh.quadraticCurveTo(-.43, -.42, -.38, -.42);
    const g = new T.ExtrudeGeometry(sh, { depth: .13, bevelSize: .025, bevelThickness: .02, bevelSegments: 2 });
    g.rotateX(-PI / 2); g.translate(0, -.065, 0);
    const uv = g.attributes.uv;
    for (let i=0;i<uv.count;i++) uv.setXY(i,.5+uv.getX(i)*.85,.48+uv.getY(i)*.85);
    const toast = TM('toast'+top, x => {
      const r=rng(37), grad=x.createRadialGradient(130,125,42,130,125,157);
      grad.addColorStop(0,top); grad.addColorStop(.65,top); grad.addColorStop(1,'#ba6423');
      x.fillStyle=grad; x.fillRect(0,0,256,256);
      for(let i=0;i<440;i++){
        x.fillStyle=i%3?'#96421336':'#fff4ce77';
        x.beginPath(); x.ellipse(r()*256,r()*256,.6+r()*2,1+r()*2,r()*3,0,7); x.fill();
      }
    },.84);
    const m = mesh(g, [toast, M(crust, .7)]); m.scale.setScalar(s); return m;
  };
  const rotiMat = (c = '#e9c88f') => TM('roti' + c, x => {
    x.fillStyle = c; x.fillRect(0, 0, 256, 256); const r = rng(7);
    for (let i = 0; i < 93; i++) { x.fillStyle = `rgba(116,62,18,${.12 + r() * .4})`; x.beginPath(); x.ellipse(r() * 256, r() * 256, 1 + r() ** 3 * 15, 1 + r() ** 2 * 8, r() * 3, 0, 7); x.fill(); }
  }, .85);
  const roti = (R = .5, c) => { const m = mesh(reuse('flat'+R, () => {
      const geo=new T.CylinderGeometry(R,R*.99,.045,72), p=geo.attributes.position;
      for(let i=0;i<p.count;i++){
        const a=Math.atan2(p.getZ(i),p.getX(i)), f=1+.014*Math.sin(7*a)+.009*Math.sin(13*a);
        p.setXYZ(i,p.getX(i)*f,p.getY(i)+.007*Math.cos(9*a),p.getZ(i)*f);
      }
      geo.computeVertexNormals(); return geo;
    }), rotiMat(c)); return m; };
  const friedEgg = (s = 1) => {
    const g = new T.SphereGeometry(.42, 40, 14), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), k = 1 + .1 * Math.sin(a * 3 + 1) + .06 * Math.sin(a * 5); p.setXYZ(i, x * k, p.getY(i) * .13, z * k); }
    g.computeVertexNormals();
    const y = ball(.17, M('#ffae0d', .25), .03, .05, 0); y.scale.y = .7;
    const o = G(mesh(g, M('#fffdf6', .4)), y); o.scale.setScalar(s); return o;
  };
  const onionTex = () => TM('onion', x => {
    x.fillStyle = '#b23f78'; x.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 26; i++) { x.fillStyle = i % 2 ? 'rgba(122,28,84,.55)' : 'rgba(240,165,190,.35)'; x.fillRect(i * 10, 0, 3 + (i % 3) * 2, 256); }
  }, .35);
  const noodleNest = (R, n, c, r, h = .3) => {
    const g = G(), mat = M(c, .5);
    for (let i = 0; i < n; i++) {
      const pts = [], ph = r() * 6, q = R * (.35 + r() * .62), w = 2 + Math.floor(r() * 3), cx = (r() - .5) * R * .35, cz = (r() - .5) * R * .35;
      for (let k = 0; k < 26; k++) {
        const a = k / 26 * PI * 2 + ph, rr = Math.min(q * (1 + .22 * Math.sin(a * w)), R), X = cx + Math.cos(a) * rr, Z = cz + Math.sin(a) * rr, d = Math.min(Math.hypot(X, Z) / R, 1.05);
        pts.push(new T.Vector3(X, h * (1 - d * d * .8) + Math.sin(a * 5 + ph) * .035, Z));
      }
      g.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts, true), 70, R * .043, 6, true), mat));
    }
    return g;
  };
  const jarShell = () => smoothLathe([[0, 0], [.22, 0], [.4, .14], [.5, .34], [.47, .34], [.36, .2], [0, .14]], M('#6f35b5', .3));
  const jarBowl = (c, l = .05, w = l, tints) => {
    const r = rng(5), h = q => .28 + .2 * (1 - (q / .4) ** 2);
    return G(smoothLathe([[0, 0], [.22, 0], [.4, .14], [.5, .34], [.47, .34], [.36, .2], [0, .14]], M('#6f35b5', .3)),
      dome(.42, .2, M(c, .9), .24), scatter(grain(l, w), M(tints ? '#ffffff' : c, .7), 130, .4, h, r, { tints }));
  };
  const powder = c => G(smoothLathe([[0, 0], [.22, 0], [.4, .14], [.5, .34], [.47, .34], [.36, .2], [0, .14]], M('#6f35b5', .3)), dome(.44, .3, M(c, 1), .25));
  const bottle = (c, cap, label) => G(
    lathe([[0, 0], [.2, 0], [.22, .03], [.22, .55], [.19, .66], [.09, .8], [.09, .9], [0, .9]], M(c, .2)),
    disc(.115, .13, M(cap, .4), 0, .95, 0), disc(.224, .28, M(label, .7), 0, .32, 0));
  const sprig = (c, l = .17, n = 5) => {
    const g = G();
    for (let s = 0; s < n; s++) {
      const a = (s - (n - 1) / 2) * .36, len = .72 - Math.abs(a) * .2, st = mesh(new T.CylinderGeometry(.014, .02, len, 6), M('#6fae3a'));
      st.position.set(Math.sin(a) * len / 2, 0, -Math.cos(a) * len / 2 + .3); st.rotation.set(-PI / 2, 0, -a, 'YXZ'); st.rotation.set(PI / 2, 0, a); g.add(st);
      const tx = Math.sin(a) * len, tz = -Math.cos(a) * len + .3;
      g.add(leaf(l, c, tx, .04, tz - .05, PI / 2 - a), leaf(l * .85, c, tx - .12, .05, tz + .07, .5 - a), leaf(l * .85, c, tx + .12, .05, tz + .07, 2.6 - a), leaf(l * .7, c, tx * .55, .05, tz * .4, 1.2 + s, .5));
    }
    return g;
  };
  const cubes = (c, s, n, r) => G(...Array.from({ length: n }, (_, i) => rot(rbox(s, s, s, .03, M(c, .6), (i % 2 - .5) * s * 1.15, i > 2 ? s * 1.02 : 0, i > 2 ? 0 : (i > 1 ? .5 : -.5) * s * 1.1), 0, r() * .5, 0)));
  const peanut = () => G(
    sweep(.49,.32,t=>.123*Math.pow(Math.sin(PI*t),.38)*(1-.32*Math.exp(-95*(t-.5)**2)),M('#bc6035',.6)),
    sweep(.39,.32,t=>.009,M('#f4ad69')).translateY(.087));
  const chilli = () => G(
    sweep(1.05,1.38,t=>.128*Math.pow(1-t,.8)*Math.min(1,Math.sqrt(t*15)),M('#28982c',.24)),
    ball(.068,M('#548926'),-.451,0,-.16,12),
    G(rot(sweep(.22,.65,t=>.018+.011*t,M('#638f26')),0,-.69,-.28)).translateX(-.53).translateY(.03).translateZ(-.235));

  const ING = {
    onion: () => G(smoothLathe([[0, -.42], [.14, -.4], [.42, -.18], [.45, .06], [.26, .3], [.07, .42], [.045, .58], [0, .6]], onionTex()), ...[0, 1, 2, 3, 4].map(i => rot(sweep(.12, .5, t => .012, M('#d8b98a')), 0, i * 1.3, 0)).map(m => (m.position.y = -.42, m))),
    tomato: () => { const s = G(lobed(.45, 5, .035, .84, M('#e8301f', .22))); for (let i = 0; i < 5; i++) { const l = leaf(.15, '#3f9a35', Math.cos(i * 1.257) * .12, .31, Math.sin(i * 1.257) * .12, -i * 1.257, .1); s.add(l); } s.add(disc(.025, .14, M('#3f8a30'), 0, .36, 0, 8)); return s; },
    egg: () => { const m = smoothLathe([[0, -.42], [.2, -.37], [.35, -.12], [.3, .2], [.15, .43], [0, .5]], M('#efcfa6', .5)); const n = m.clone(); m.rotation.z = -.25; n.position.set(.5, -.08, .28); n.rotation.set(1.2, 0, .5); n.material = M('#fbeedd', .5); return G(m, n); },
    rice: () => G(jarShell(), ricePile(.42, .24, .25, '#fffdf6', 460, .054, rng(5))),
    bread: () => { const a = bread(), b = bread(); a.rotation.set(PI / 2.5, 0, 0); b.rotation.set(PI / 2.5, 0, .12); b.position.set(.16, -.06, -.24); return G(a, b); },
    'maggi-noodles': () => { const r = rng(3), g = G(); for (let i = 0; i < 8; i++) for (let k = 0; k < 2; k++) { const pts = []; for (let j = 0; j <= 14; j++) pts.push(new T.Vector3((j / 14 - .5) * .92, k * .13 + (r() - .5) * .02, (i / 7 - .5) * .8 + Math.sin(j * 1.57 + i) * .055)); g.add(mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 50, .042, 6), M('#f3c14a', .6))); } return g; },
    'green-chilli': () => rot(chilli(),0,.23),
    lemon: () => { const a = smoothLathe([[0, -.5], [.07, -.46], [.3, -.28], [.37, 0], [.3, .28], [.07, .46], [0, .5]], M('#ffd21c', .4)); a.rotation.z = 1.25; const h = lemonHalf(.34); h.position.set(.12, -.2, .5); h.rotation.set(1.1, 0, -.2); return G(a, h); },
    roti: () => { const g = G(); [0, 1, 2].forEach(i => { const m = roti(.52); m.position.set(i * .03, i * .055, 0); m.rotation.y = i; g.add(m); }); return g; },
    peanuts: () => G([[0, 0, 0, .3], [.25, 0, .26, 1.6], [-.27, 0, .2, 2.4], [.05, .2, .12, .9], [-.05, 0, -.26, 2.9]].map(([x, y, z, a]) => { const p = peanut(); p.position.set(x, y, z); p.rotation.y = a; return p; })),
    butter: () => G(rbox(.8, .3, .46, .05, M('#ffdf66', .4), .06, 0, 0), rot(rbox(.09, .3, .46, .03, M('#ffe88c', .4), -.5, -.05, .02), 0, 0, .45), rbox(1.2, .05, .7, .1, M('#ffffff', .3), 0, -.19, 0)),
    coriander: () => sprig('#3f9f3a', .15), mint: () => sprig('#2f9a55', .19, 4), 'curry-leaves': () => sprig('#1f7a36', .16, 5), spinach: () => sprig('#2c8336', .27, 4),
    curd: () => G(smoothLathe([[0, 0], [.25, 0], [.48, .2], [.46, .42], [.34, .54], [.42, .62], [.37, .62], [.3, .53], [0, .5]], M('#c4683a', .85)), dome(.33, .07, M('#ffffff', .3), .53)),
    ghee: () => G(disc(.34, .5, M('#ffc83a', .25), 0, .25, 0), disc(.36, .16, M('#d2491f', .4), 0, .56, 0), disc(.345, .2, M('#fff6dd', .7), 0, .26, 0)),
    milk: () => G(lathe([[0, 0], [.25, 0], [.27, .03], [.27, .55], [.14, .78], [.14, .92], [0, .92]], M('#ffffff', .2)), disc(.17, .12, M('#4cbdf7', .4), 0, .96, 0), disc(.274, .24, M('#4cbdf7', .6), 0, .3, 0)),
    capsicum: () => G(lobed(.44, 4, .09, .98, M('#38a03a', .2), .3), rot(sweep(.24, .6, t => .05 - t * .01, M('#5f8f35')), 0, 0, 1.4).translateX(.3)),
    banana: () => { const g = G(); [0, 1].forEach(i => { const b = sweep(1.1, 1.5, t => .13 * Math.pow(Math.sin(PI * (.06 + t * .88)), .45), M('#ffd02e', .45), 7); b.position.set(0, i * .09, i * .2); b.rotation.x = i * .35; g.add(b); }); g.add(ball(.06, M('#6b4a1f'), -.5, 0, -.22, 8), ball(.05, M('#6b4a1f'), .5, 0, -.22, 8)); return g; },
    garlic: () => G(lobed(.4, 7, .07, .8, M('#f7f0ea', .5), -.2), smoothLathe([[.17, .22], [.07, .4], [.05, .58], [0, .6]], M('#eadfd2', .6))),
    'mixed-vegetables': () => { const r = rng(2); return G(smoothLathe([[0, 0], [.22, 0], [.4, .14], [.5, .34], [.47, .34], [.36, .2], [0, .14]], M('#6f35b5', .3)), dome(.42, .18, M('#6db33f'), .22), scatter(new T.SphereGeometry(.07, 10, 8), M('#ffffff', .4), 26, .4, q => .3 + .14 * (1 - (q / .4) ** 2), r, { tints: ['#58b03a', '#ff8a1f', '#58b03a', '#ffd33d'] }), scatter(new T.BoxGeometry(.11, .11, .11), M('#ff8a1f', .5), 9, .36, q => .36 + .1 * (1 - (q / .4) ** 2), r)); },
    'cheese-slice': () => { const g = G(); [0, 1, 2].forEach(i => g.add(rot(rbox(.8, .06, .8, .04, M(i % 2 ? '#ffb51f' : '#ffc63d', .4), i * .05, i * .07, 0), 0, i * .22, 0))); return g; },
    potato: () => G(lump(.42, .12, 1.1, .78, .85, M('#cf9e5c', .85), 2), lump(.28, .14, 1.1, .85, .9, M('#d9ac6c', .85), 4).translateX(.46).translateZ(.32).translateY(-.1)),
    carrot: () => { const g = G(sweep(1, .12, t => .16 * Math.pow(1 - t, .6) + .012, M('#ff7a1a', .45))); [-.5, 0, .5].forEach(a => { const l = leaf(.2, '#3f9f3a', -.64, 0, a * .22, a, 0); g.add(l); }); return g; },
    cucumber: () => { const g = G(sweep(.9, .25, t => .165 * Math.pow(Math.sin(PI * (.05 + t * .9)), .25), M('#2f8a3a', .4))); [0, 1].forEach(i => { const c = coin('cucumber'); c.scale.setScalar(1.4); c.position.set(.1 + i * .26, -.12, .34); g.add(c); }); return g; },
    peas: () => { const g = G(rot(sweep(1, .5, t => .15 * Math.pow(Math.sin(PI * (.04 + t * .92)), .5), M('#58a836', .4)), 0, 0, 0)); g.children[0].scale.y = .6; for (let i = 0; i < 5; i++) g.add(ball(.1, M('#83d048', .3), (i - 2) * .17, .08, -.02 - Math.abs(i - 2) ** 2 * .016, 14)); return g; },
    paneer: () => cubes('#fff6e4', .36, 4, rng(4)),
    papad: () => { const m = roti(.52, '#f2d38c'), n = roti(.52, '#f2d38c'); n.position.set(.08, .06, .06); n.rotation.set(.08, 1, .08); return G(m, n); },
    ginger: () => G(lump(.26, .2, 1.4, .75, .9, M('#cfa264', .8), 1), lump(.18, .2, 1, .9, 1.3, M('#cfa264', .8), 3).translateX(.3).translateZ(.24), lump(.17, .2, 1.3, .9, 1, M('#d8ae72', .8), 5).translateX(-.36).translateZ(-.16)),
    eggplant: () => G(rot(sweep(1, .35, t => .27 * Math.pow(Math.sin(PI * (.05 + t * .87)), .55) * (.62 + t * .5), M('#4a1b62', .16)), 0, 0, 0), ball(.14, M('#4f9a3a'), -.46, 0, -.04, 12), sweep(.2, 0, () => .035, M('#4f8a34')).translateX(-.62)),
    'spring-onion': () => { const g = G(); [-.12, 0, .12].forEach((z, i) => { g.add(sweep(.5, 0, t => .035 + (1 - t) * .03, M('#f8f6e6')).translateX(-.35).translateZ(z)); g.add(sweep(.75, .3 + i * .15, t => .035 * (1 - t * .5), M('#4bab3e')).translateX(.2).translateZ(z)); }); return g; },
    biscuits: () => { const g = G(); [0, 1, 2].forEach(i => g.add(rot(rbox(.72, .1, .5, .07, M('#dda04c', .8), i * .06 - .05, i * .11, 0), 0, i * .3, 0))); return g; },
    rusks: () => { const g = G(); [0, 1, 2].forEach(i => g.add(rot(rbox(.85, .16, .34, .12, M(i % 2 ? '#d08c3c' : '#de9f4f', .95), 0, i * .16, (i % 2) * .08), 0, i * .35, 0))); return g; },
    jaggery: () => G(lump(.34, .16, 1.2, .7, 1, M('#a85a17', .6), 2), lump(.2, .2, 1, .8, 1, M('#bd6b1e', .6), 5).translateX(.4).translateZ(.28).translateY(-.08)),
    honey: () => G(smoothLathe([[0, 0], [.3, 0], [.38, .12], [.38, .45], [.3, .56], [0, .56]], M('#f09a12', .12)), disc(.29, .13, M('#fdcf00', .5), 0, .62, 0), disc(.384, .2, M('#fff6dd', .7), 0, .28, 0)),
    'peanut-butter': () => G(disc(.34, .54, M('#b9762f', .4), 0, .27, 0), disc(.36, .14, M('#d63a3f', .4), 0, .6, 0), disc(.345, .24, M('#fdcf00', .7), 0, .28, 0)),
    'coconut-milk': () => { const g = G(smoothLathe([[0, -.42], [.3, -.32], [.46, 0], [.42, .16], [.36, .16], [.36, 0], [0, -.1]], M('#74451f', 1)), disc(.375, .04, M('#ffffff', .2), 0, .1, 0)); g.rotation.x = .2; return G(g); },
    'soy-sauce': () => bottle('#2c1510', '#d63a3f', '#fff3d6'), ketchup: () => bottle('#d8261c', '#ffffff', '#fdcf00'), 'chilli-sauce': () => bottle('#e2521a', '#2f8a3a', '#fff3d6'),
    'banana-chips': () => jarBowl('#ffc93d', .1, .03), 'leftover-sabzi': () => ING['mixed-vegetables'](),
    makhana: () => jarBowl('#fff3df', .09), 'popcorn-kernels': () => jarBowl('#f7a81b', .055), 'puffed-rice': () => jarBowl('#fff5de', .075, .035),
    poha: () => jarBowl('#fff3d4', .07, .022), 'rolled-oats': () => jarBowl('#e6c592', .065, .028), dalia: () => jarBowl('#c98f4c', .035), vermicelli: () => jarBowl('#f0c878', .13, .012),
    'moong-dal': () => jarBowl('#ffd447', .04, .028), 'toor-dal': () => jarBowl('#f7a62d', .045, .032), 'boiled-chickpeas': () => jarBowl('#e9bd78', .07), rajma: () => jarBowl('#8c2a22', .085, .05), 'sprouted-moong': () => jarBowl('#7dac3e', .05, .036),
    atta: () => powder('#eed9b4'), besan: () => powder('#f8d565'), sooji: () => powder('#fdeec5'), 'cocoa-powder': () => powder('#5e301a'), 'tea-leaves': () => jarBowl('#3a2015', .035, .015), 'desiccated-coconut': () => powder('#ffffff'),
  };

  function lemonHalf(R) {
    const m = TM('lemon', x => { x.fillStyle = '#fff6c8'; x.fillRect(0, 0, 256, 256); x.translate(128, 128); for (let i = 0; i < 9; i++) { x.rotate(PI * 2 / 9); x.fillStyle = '#ffdc3a'; x.beginPath(); x.moveTo(0, -10); x.lineTo(33, -104); x.quadraticCurveTo(0, -122, -33, -104); x.fill(); } }, .35);
    return G(disc(R, .02, [M('#ffd21c'), m, m], 0, .01, 0), rot(mesh(new T.SphereGeometry(R, 24, 10, 0, PI * 2, 0, PI / 2), M('#ffd21c', .4)), PI, 0, 0));
  }
  const slice = (key, rim, face, seeds) => TM('s' + key, x => {
    x.fillStyle = rim; x.fillRect(0, 0, 256, 256); x.fillStyle = face; x.beginPath(); x.arc(128, 128, 108, 0, 7); x.fill();
    if (seeds) for (let i = 0; i < 6; i++) { x.save(); x.translate(128, 128); x.rotate(i * PI / 3); x.fillStyle = seeds; x.beginPath(); x.ellipse(0, -62, 20, 32, 0, 0, 7); x.fill(); x.restore(); }
  }, .4);
  const COIN = { cucumber: ['#2f8a3a', '#dcf1b6', '#c4e494'], tomato: ['#d62718', '#f2563f', '#ff9a5c'], banana: ['#fff0bd', '#ffe9a3', '#f0cf78'], carrot: ['#f06d12', '#ff8f33', '#ffa552'], 'banana-chips': ['#f5b52a', '#ffd25a', null] };
  function coin(k) { const c = COIN[k], m = slice(k, c[0], c[1], c[2]); const R = k === 'tomato' ? .17 : k === 'carrot' ? .1 : .135; return disc(R, .04, [M(c[0]), m, m], 0, 0, 0, 24); }
  const tor = (R, r, c, arc = PI * 2) => { const m = mesh(new T.TorusGeometry(R, r, 8, 22, arc), M(c, .35)); m.rotation.x = PI / 2; return G(m); };

  /* small cut pieces used on plated dishes: [builder, how many] */
  const PIECE = {
    onion: [() => tor(.12, .02, '#c2548a'), 5], tomato: [() => coin('tomato'), 4], cucumber: [() => coin('cucumber'), 5], carrot: [() => coin('carrot'), 6], banana: [() => coin('banana'), 7], 'banana-chips': [() => coin('banana-chips'), 14],
    'green-chilli': [() => tor(.045, .02, '#3aa335'), 6], capsicum: [() => tor(.13, .025, '#3aa33a', PI * 1.1), 5], coriander: [() => G(leaf(.09, '#3f9f3a', 0, 0, 0, 0), leaf(.07, '#4dae45', .07, .01, .05, 1.3)), 7],
    mint: [() => leaf(.12, '#2f9a55'), 5], 'curry-leaves': [() => leaf(.12, '#1f7a36'), 7], spinach: [() => leaf(.2, '#2c8336'), 8], 'spring-onion': [() => tor(.045, .018, '#5dba4a'), 12],
    peanuts: [() => scl(ball(.05, M('#d99a4e', .6), 0, 0, 0, 10), 1.4, 1, 1), 12], peas: [() => ball(.06, M('#64b83c', .35), 0, 0, 0, 12), 14], 'boiled-chickpeas': [() => ball(.075, M('#e6b566', .55), 0, 0, 0, 12), 20], rajma: [() => scl(ball(.08, M('#8c2a22', .35), 0, 0, 0, 12), 1.4, .9, .9), 16],
    paneer: [() => rbox(.16, .16, .16, .02, M('#fff4dd', .6)), 7], potato: [() => rbox(.16, .15, .16, .04, M('#f2c75e', .6)), 7], butter: [() => rbox(.2, .08, .18, .03, M('#ffe27a', .3)), 1], 'cheese-slice': [() => rbox(.42, .03, .42, .03, M('#ffc02e', .3)), 2],
    egg: [() => { const g = G(rot(mesh(new T.SphereGeometry(.17, 20, 10, 0, PI * 2, 0, PI / 2), M('#ffffff', .35)), PI, 0, 0), disc(.17, .01, M('#ffffff', .35)), disc(.09, .02, M('#ffae0d', .4), 0, .01, 0)); g.scale.x = 1.25; return g; }, 2],
    lemon: [() => lemonHalf(.15), 1], garlic: [() => scl(ball(.045, M('#fff1cf', .6), 0, 0, 0, 8), 1, .6, 1.5), 9], papad: [() => { const m = roti(.26, '#f2d38c'); m.rotation.x = .9; return G(m); }, 2], biscuits: [() => rbox(.3, .06, .2, .04, M('#dda04c', .8)), 2], rusks: [() => rbox(.4, .1, .16, .06, M('#d08c3c', .9)), 2],
    'mixed-vegetables': [i => i % 3 ? ball(.055, M('#64b83c', .35), 0, 0, 0, 10) : rbox(.1, .1, .1, .02, M('#ff8a1f', .5)), 18], 'leftover-sabzi': [i => i % 2 ? rbox(.12, .1, .12, .03, M('#e9b94a')) : ball(.06, M('#64b83c', .35), 0, 0, 0, 10), 12],
    ketchup: [() => scl(ball(.07, M('#d8261c', .2), 0, 0, 0, 12), 1, .4, 1), 5], honey: [() => scl(ball(.06, M('#f09a12', .1), 0, 0, 0, 12), 1.5, .3, 1), 6], jaggery: [() => scl(ball(.06, M('#a85a17', .6), 0, 0, 0, 8), 1.2, .8, 1), 6], 'desiccated-coconut': [() => rbox(.09, .02, .03, .01, M('#ffffff', .9)), 16], ginger: [() => rbox(.1, .03, .03, .01, M('#e8c98c')), 6],
    'peanut-butter': [() => scl(ball(.2, M('#b9762f', .35), 0, 0, 0, 14), 1.2, .2, 1), 2],
  };

  const bowlV = (c = '#ffffff') => G(smoothLathe([[0, -.05], [.4, -.05], [.45, .02], [.85, .28], [1.08, .72], [1.063,.75],[1.03, .74], [.8, .36], [.4, .16], [0, .13]], M(c, .23), 96));
  const plateV = (c = '#ffffff') => G(smoothLathe([[0, 0], [.7, 0], [.95, .06], [1.25, .17], [1.24, .2], [.92, .1], [.7, .06], [0, .06]], M(c, .23), 96));
  const RIMS = ['#9035c0', '#4cbdf7', '#fdcf00', '#2a1f4d'];

  function dish(rec, lite) {
    const r = rng(rec.n * 97 + 11), t = rec.t.toLowerCase(), k = rec.k, has = x => k.includes(x), g = G(), is = re => re.test(t);
    const rim = RIMS[rec.n % 4];
    let skip = new Set(), top, R, extra = [];
    const bowl = () => { g.add(bowlV(rim)); R = .78; };
    const plate = () => { g.add(plateV()); const e = mesh(new T.TorusGeometry(1.225, .025, 10, 96), M(rim, .3), 0, .195, 0); e.rotation.x = PI / 2; g.add(e); R = .72; };
    const mound = (c, l, w, n = 330, h = .34, base = .45, tints) => { g.add(dome(.92, h, M(c, .8), base)); top = q => base + h * Math.sqrt(Math.max(0, 1 - (q / .92) ** 2)); g.add(scatter(grain(l, w), M(tints ? '#ffffff' : c, .7), n, .9, top, r, { tints })); };
    const rice = c => { const R = .84, h = .33, y = .5; top = q => y + h * Math.sqrt(Math.max(0, 1 - (q / R) ** 2)); g.add(ricePile(R, h, y, c, lite ? 700 : 1100, lite ? .078 : .066, r)); };
    const liquid = (c, y = .58, rough = .22) => { g.add(disc(.965, .03, M(c, rough), 0, y, 0, 48)); top = () => y + .03;
      if(is(/curry|dal|matar|kadhi|stew|soup|bharta/)){
        g.add(scatter(grain(.064,.026),M('#ffffff',.24),54,.88,()=>y+.004,r,
          {flat:true,jy:.012,tints:[c,c,'#f9ac32','#ad5121']}));
      } };
    const glass = c => { g.add(lathe([[0, 0], [.42, 0], [.46, .05], [.56, 1.1], [.52, 1.1], [.43, .1], [0, .1]], M(rim, .2)), disc(.51, .03, M(c, .25), 0, .98, 0)); top = () => 1.0; R = .3; };
    const flat = (R0, c, n = 1, th) => { for (let i = 0; i < n; i++) { const m = roti(R0, c); if (th) m.scale.y = th; m.position.set((r() - .5) * .05, .1 + i * .045 * (th || 1), 0); m.rotation.y = r() * 6; g.add(m); } const y = .1 + n * .045 * (th || 1) - .01; top = () => y; R = R0 * .8; };
    const rolls = (c, fill) => {
      [-.245,.245].forEach((z,i)=>{
        const roll=G();
        const skin=mesh(new T.CylinderGeometry(.205,.228,1.22,40,1,true,.45,5.98),rotiMat(c));
        skin.rotation.z=PI/2; roll.add(skin);
        const core=disc(.197,1.24,M(fill)); core.rotation.z=PI/2; roll.add(core);
        for(const side of [-1,1]){
          const edge=mesh(new T.TorusGeometry(side>0?.214:.192,.017,8,36),M('#d49a54'),side*.61,0,0);
          edge.rotation.y=PI/2; roll.add(edge);
          for(let j=0;j<9;j++){
            const a=j*2.4,q=.145*Math.sqrt(j/8);
            roll.add(rot(rbox(.14,.085,.09,.015,M(['#c73920','#549532',fill,'#fff1bd'][j%4]),
              side*(.625+r()*.055),Math.cos(a)*q,Math.sin(a)*q),a,.15,.2));
          }
        }
        roll.position.set(i*.16-.08,.29,z); roll.rotation.y=-.09; g.add(roll);
      });
      g.rotation.y=-.85; top=()=>.1; R=1;
    };

    if (is(/lassi|chai|milk with/)) { plate(); glass(is(/chai/) ? '#c98246' : is(/lassi/) ? '#fff9ec' : '#ffe3a1'); [0, 1, 2].forEach(i => { if (has('biscuits') || has('rusks')) { const b = PIECE[has('biscuits') ? 'biscuits' : 'rusks'][0](); b.position.set(.82, .15 + i * .07, .1); b.rotation.y = i * .4; g.add(b); } }); skip = new Set(k); }
    else if (is(/mug cake/)) { plate(); glass('#6a371d'); g.add(dome(.5, .3, M('#6a371d', .9), .95)); top = () => 1.24; skip = new Set(['milk', 'atta', 'cocoa-powder']); }
    else if (is(/sandwich|cheese toast melt/)) { plate(); [[-.33, .1], [.36, -.12]].forEach(([x, z], i) => { const s = G(bread(.95, '#eebd76')); s.children[0].position.y = .16; let y = .27; k.filter(f => PIECE[f] && f !== 'butter').slice(0, 4).forEach(f => { for (let j = 0; j < 5; j++) { const p = PIECE[f][0](j); p.position.set((r() - .5) * .6, y, (r() - .5) * .6); s.add(p); } y += .05; }); const b = bread(.95, '#eebd76'); b.position.y = y + .08; b.rotation.y = .06; s.add(b); s.position.set(x, 0, z); s.rotation.y = i ? .4 : -.3; if (i) s.position.y = .1; g.add(s); }); skip = new Set(k); top = () => .12; R = .9; }
    else if (is(/toast|roll-up|pakora|bread uttapam|curry with bread/) && has('bread') && !is(/pakora|omelette|curry/)) { plate(); const n = is(/uttapam/) ? 2 : 2; for (let i = 0; i < n; i++) { const b = bread(1.12, has('peanut-butter') ? '#c78a45' : '#f0c27c'); b.position.set(i ? .42 : -.4, .15 + i * .09, i ? -.05 : .1); b.rotation.set(0, i ? .3 : -.25, i ? .13 : 0); g.add(b); } top = q => .3; R = .55; skip.add('bread'); }
    else if (is(/omelette|chilla|paratha|uttapam|frittata/)) { plate(); const c = is(/chilla|besan/) ? '#f2c14a' : is(/uttapam/) ? '#fbeac4' : '#ffd061'; flat(.86, c, is(/chilla/) ? 2 : 1, 1.8); if (has('bread')) { const b = bread(.8, '#eebd76'); b.position.set(.78, .32, -.42); b.rotation.set(.5, -.5, .2); g.add(b); } skip = new Set(['egg', 'bread', 'roti', 'maggi-noodles', 'curd']); if (has('maggi-noodles')) { const m = noodleNest(.7, 9, '#f3c14a', r, .12); m.position.y = .16; g.add(m); top = () => .3; } }
    else if (is(/fried egg$/)) { plate(); [[-.38, .12], [.4, -.1]].forEach(([x, z]) => { const e = friedEgg(1.15); e.position.set(x, .12, z); e.rotation.y = x * 4; g.add(e); }); top = () => .16; R = .9; skip.add('egg'); extra = [['coriander', 5]]; }
    else if (is(/boiled egg chaat/)) { plate(); top = () => .14; R = .85; extra = [['egg', 3], ['onion', 4]]; }
    else if (is(/pancake/)) { plate(); flat(.62, '#dd9a45', 5, 2); skip = new Set(['atta', 'milk']); }
    else if (is(/pizza/)) { plate(); flat(.92, '#e9c88f', 1, 1.4); g.add(disc(.78, .02, M('#dd3a22', .4), 0, .165, 0)); extra = [['cheese-slice', 2]]; top = () => .19; skip = new Set(['roti', 'ketchup']); }
    else if (is(/wrap|roll\b|roti roll/)) { plate(); rolls('#ecca92', '#e2a043'); skip = new Set(k); }
    else if (is(/roti chips|nachos/)) { plate(); for (let i = 0; i < 18; i++) { const m = mesh(new T.CylinderGeometry(.24, .24, .03, 3), rotiMat(is(/nachos/) ? '#f2d38c' : '#e5b36a')); const a = i * 2.4, q = .7 * Math.sqrt(i / 18); m.position.set(Math.cos(a) * q, .16 + (1 - q) * .28 + r() * .08, Math.sin(a) * q); m.rotation.set(r() - .5, r() * 6, r() - .5); g.add(m); } top = q => .46 - q * .3; skip = new Set(['roti', 'papad', 'curd', 'ketchup']); extra = [['ketchup', 5]]; }
    else if (is(/pakora|bites/)) { plate(); for (let i = 0; i < 11; i++) { const a = i * 2.4, q = i < 8 ? .62 * Math.sqrt((i + .5) / 8) : .25, m = lump(.21, .25, 1.15, .85, 1, M(is(/bites/) ? '#b8752c' : ['#d98a24', '#c87619', '#e39a35'][i % 3], .85), i); m.position.set(Math.cos(a) * q, i < 8 ? .22 : .5, Math.sin(a) * q); g.add(m); } top = () => .2; R = 1; skip = new Set(['besan', 'bread', 'onion', 'peanuts', 'jaggery']); extra = [['coriander', 5]]; }
    else if (is(/stuffed capsicum/)) { plate(); [-.42, .42].forEach((x, i) => { const c = lobed(.42, 4, .08, .8, M('#38a03a', .2), 0); c.position.set(x, .4, i * .2 - .1); g.add(c); const f = dome(.3, .2, M('#f2c75e', .8), .66); f.position.x = x; f.position.z = i * .2 - .1; g.add(f); }); top = () => .12; R = 1; skip = new Set(['capsicum', 'potato']); extra = [['coriander', 6]]; }
    else if (is(/roti|paratha/) && !is(/aloo matar/)) { plate(); flat(.88, '#e9c88f', 3, 1.2); skip = new Set(['roti', 'atta', 'besan']); }
    else if (is(/maggi|noodle/) && !is(/bhel/)) { bowl(); if (is(/soup/)) liquid('#f0a93c', .5); const c = is(/chilli|tomato|schezwan/) ? '#ec9440' : is(/fried/) ? '#d9993f' : '#f6c544'; g.add(dome(.9, .28, M(c, .6), .4)); const n = noodleNest(.84, 20, c, r, .34); n.position.y = .42; g.add(n); top = q => .5 + .32 * (1 - (q / .9) ** 2); skip = new Set(['maggi-noodles', 'soy-sauce', 'butter']); }
    else if (is(/drop soup|dal\b|dal-chawal|kadhi|stew|bharta|egg curry|rajma rice|chana masala|aloo matar|steamed egg/)) {
      bowl(); const c = is(/soup/) ? '#ffe08a' : is(/palak/) ? '#8f9f34' : is(/kadhi/) ? '#ffd257' : is(/stew/) ? '#fff0d2' : is(/dal/) ? '#f7b52f' : is(/bharta/) ? '#a4562c' : is(/steamed/) ? '#ffdf7c' : '#d9541f';
      if (has('rice')) { rice('#fffdf6'); const s = dome(.62, .3, M(c, .25), .47); s.position.set(.26, .49, .16); g.add(s); const old = top; top = q => old(q) + .05; skip.add('rice'); } else liquid(c, .58, is(/bharta/) ? .8 : .22);
      skip = new Set([...skip, 'toor-dal', 'besan', 'curd', 'coconut-milk', 'eggplant', 'ghee', 'bread', 'roti', 'soy-sauce']); if (is(/egg curry/)) extra = [['egg', 2]]; if (is(/dal/)) skip.delete('spinach');
      if (has('roti') || has('bread')) { const b = has('roti') ? roti(.62) : bread(.85, '#eebd76'); b.position.set(1.0, .62, -.4); b.rotation.set(.2, .4, .95); g.add(b); }
    }
    else if (has('rice') || is(/khichdi/)) { bowl(); const c = is(/lemon/) ? '#ffe05c' : is(/tomato/) ? '#f28a45' : is(/khichdi/) ? '#ffd873' : is(/schezwan/) ? '#e9763a' : is(/fried/) ? '#e6bd7a' : is(/masala/) ? '#efa94c' : is(/pulao/) ? '#fff0c4' : '#fffaf0'; is(/khichdi/) ? mound(c, .065, .03) : rice(c === '#fffaf0' ? '#fffdf6' : c); skip = new Set(['rice', 'moong-dal', 'ghee', 'curd', 'soy-sauce', 'chilli-sauce', 'ketchup']); }
    else {
      bowl();
      if (is(/bhurji|scramble|egg mash|chaat/) && has('egg') && !is(/boiled egg/)) { const curd=lump(.106,.65,1.45,.55,.77,M('#ffcf48'),4);
        const surface=q=>.46+.27*Math.sqrt(Math.max(0,1-(q/.94)**2));
        g.add(dome(.91,.27,M('#edac27'),.46),scatter(curd.geometry,M('#ffffff',.65),152,.84,surface,r,
          {flat:true,jy:.07,tints:['#ffca35','#ffe189','#f4ad23','#ffda58']}));
        top=q=>surface(q)+.04; skip.add('egg'); }
      else if (is(/poha/) && !is(/bowl/)) { mound('#ffd95c', .075, .025); skip.add('poha'); }
      else if (is(/oats/)) { mound('#eed3a4', .07, .035, 260, .16, .5); }
      else if (is(/dalia/)) mound('#e0b273', .05, .04, 260, .16, .5);
      else if (is(/bread upma|bread halwa/)) { mound(is(/halwa/) ? '#c9812f' : '#e6ab58', .1, .1, 120); }
      else if (is(/semiya/)) { g.add(dome(.9, .28, M('#f0c878'), .4)); const n = noodleNest(.84, 18, '#f3cf86', r, .32); n.position.y = .42; g.add(n); top = q => .5 + .3 * (1 - (q / .9) ** 2); }
      else if (is(/suji halwa/)) mound('#f0b545', .045, .04);
      else if (is(/makhana/)) mound('#ffeccb', .13, .12, 80);
      else if (is(/popcorn/)) mound('#fff1c4', .13, .1, 110);
      else if (is(/muri|bhel/)) mound(is(/bhel/) ? '#f3c14a' : '#fff0cd', .1, .045, 200);
      else if (is(/chickpea|chana/)) { mound('#e2ab55', .085, .08, 120); skip.add('boiled-chickpeas'); }
      else if (is(/peanut chaat/)) { mound('#d99a4e', .075, .055, 170); skip.add('peanuts'); }
      else if (is(/moong/)) mound('#8fbb48', .06, .045, 200);
      else if (is(/paneer/)) { mound('#ffd98a', .1, .09, 120); }
      else if (is(/banana chips/)) { mound('#ffc93d', .14, .04, 110); skip.add('banana-chips'); }
      else if (is(/sabzi/)) mound('#dba33a', .1, .09, 90);
      else liquid('#fffaf2', .6);
      ['curd', 'milk', 'honey', 'rolled-oats', 'dalia', 'poha', 'bread', 'ghee', 'sooji', 'maggi-noodles', 'puffed-rice', 'makhana', 'sprouted-moong', 'vermicelli'].forEach(x => skip.add(x)); if (is(/honey/)) skip.delete('honey');
    }
    /* toppings, spread by golden angle so they never clump */
    let idx = r() * 9; const put = (id, max) => {
      if (!PIECE[id]) return; const [f, n] = PIECE[id];
      for (let i = 0; i < Math.min(n, max); i++) { idx++; const q = n === 1 ? R * .45 : R * Math.sqrt(.06 + .9 * r()), a = idx * 2.39996, p = f(i); p.position.set(Math.cos(a) * q, top(q) + .045, Math.sin(a) * q); p.rotation.y += r() * 6; p.rotation.x += (r() - .5) * .35; p.rotation.z += (r() - .5) * .35; g.add(p); }
    };
    k.filter(x => !skip.has(x)).forEach(x => put(x, 20)); extra.forEach(([x, n]) => put(x, n));
    if (!k.some(x => !skip.has(x)) && !extra.length && R < .8 && !is(/lassi|chai|milk/)) put('coriander', 4);
    return g;
  }

  /* centre and scale to a known size; returns wrapper with .hh (half height) */
  const norm = (o, size = 1, precise = false) => {
    const b = new T.Box3().setFromObject(o, precise), s = b.getSize(new T.Vector3()), c = b.getCenter(new T.Vector3()), k = size / Math.max(s.x, s.y, s.z);
    const w = new T.Group(); o.position.sub(c); w.add(o); w.scale.setScalar(k); const out = new T.Group(); out.add(w);
    out.hh = s.y * k / 2; out.hr = Math.max(s.x, s.z) * k / 2; return out;
  };
  const ingredient = id => norm((ING[id] || (() => powder('#d9b27a')))());
  /* what the ingredient looks like once it lands in the pan */
  const inPan = (id, cooked=false) => {
    const r = rng(id.length * 31);
    const pile = (c, l, w, n = 90) => norm(G(dome(.5, .2, M(c, .9)), scatter(grain(l, w), M(c, .7), n, .52, q => .2 * Math.sqrt(Math.max(0, 1 - (q / .5) ** 2)), r)));
    if (cooked && id !== 'egg') {
      const cuts = PIECE[id] || ({
        eggplant:[()=>disc(.13,.085,[M('#502449'),M('#eed59a'),M('#eed59a')]),4],
        'soy-sauce':[()=>dome(.18,.03,M('#562913')),1],
        'chilli-sauce':[()=>dome(.18,.03,M('#c83a19')),1]
      })[id];
      if(cuts){
        const n=Math.min(5,cuts[1]), group=G();
        for(let i=0;i<n;i++){
          const a=i*2.4,q=.155*Math.sqrt(i);
          const piece=cuts[0](i);
          piece.position.set(q*Math.cos(a),i*.012,q*Math.sin(a));
          piece.rotation.y=a; group.add(piece);
        }
        return norm(group);
      }
      if(['milk','ghee','coconut-milk'].includes(id)) return norm(dome(.4,.065,M(id==='ghee'?'#ffbf24':'#fff6da',.2)));
      if(ING[id] && !['bread','rice','maggi-noodles','roti','curd'].includes(id)){
        const raw=ING[id]();
        if(raw.children[0]?.material===M('#6f35b5',.3)){
          const vessel=raw.children[0]; raw.remove(vessel); release(vessel); return norm(raw);
        }
        release(raw);
      }
    }
    if (id === 'egg') return norm(friedEgg());
    if (id === 'rice') return norm(ricePile(.5, .23, 0, '#fffdf6', 560, .062, r, 22));
    if (id === 'maggi-noodles') return norm(noodleNest(.5, 12, '#f6c544', r, .3));
    if (id === 'bread') return norm(bread());
    if (id === 'butter') return norm(rbox(.7, .28, .5, .06, M('#ffe27a', .3)), .7);
    if (id === 'curd') return norm(lump(.45, .1, 1, .35, 1, M('#ffffff', .25)));
    if (id === 'paneer') return norm(cubes('#fff6e4', .36, 4, r));
    const P = { atta: '#eed9b4', besan: '#f8d565', sooji: '#fdeec5' };
    if (P[id]) return pile(P[id], .025, .025, 60);
    return ingredient(id);
  };
  return { release, ingredient, inPan, dish, norm, M, G, mesh, lathe, smoothLathe, disc, ball, bowlV, sweep, tor };
})();
