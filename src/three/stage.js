/* One WebGL stage that lives behind the whole cooking flow. */
import * as THREE from 'three';
import { Food } from './models.js';
import { Still, studio, lights } from './studio.js';

/* ---------- the stage ---------- */
export const Stage = (() => {
  const { M, G, mesh, lathe, disc, sweep } = Food, V = THREE.Vector3, PI = Math.PI;
  let R, scene, cam, el, mode = 'pan', w = 1, h = 1, t = 0, last = 0, heat = 0, level = 0, spin = 0, spinV = 0, lookY = .2, dead = false, paused = false;
  const bodies = [], ghosts = [];
  let pan, bowl, mat, dishG, stove, flames, liquid, items, dishNow = null, wantBowl = false;
  const VIEW = { intro: [0, 4.7, 5.9, -.42, 4.95], pan: [0, 4.7, 5.9, .2, 5.1], dish: [0, 4.0, 5.4, .3, 4.1], cook: [0, 4.65, 6.1, .48, 5.3] };

  const init = canvas => {
    el = canvas;
    try { R = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true }); } catch (e) { dead = true; return false; }
    R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFShadowMap;
    scene = new THREE.Scene(); scene.environment = studio(R); lights(scene, 1024); cam = new THREE.PerspectiveCamera(30, 1, .1, 60);
    cam.position.set(...VIEW.pan.slice(0, 3));
    const ground = mesh(new THREE.PlaneGeometry(40, 40), new THREE.ShadowMaterial({ opacity: .13 }), 0, -.13, 0); ground.rotation.x = -PI / 2; ground.castShadow = false;
    mat = disc(2.95, .1, M('#ffcb00', .85), 0, -.07, 0, 96); mat.castShadow = false;
    const steel=M('#b6aeca',.28,{metalness:.65});
    // Feather the contact at the foot without another shadow pass.
    const contactGeo=new THREE.RingGeometry(.01,1.63,64,12);
    const pos=contactGeo.attributes.position, colors=[];
    for(let i=0;i<pos.count;i++){
      const radius=Math.hypot(pos.getX(i),pos.getY(i));
      colors.push(1,1,1,.24*Math.max(0,Math.min(1,(1.62-radius)*1.55))**2);
    }
    contactGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,4));
    const contact=new THREE.Mesh(contactGeo,new THREE.MeshBasicMaterial({
      color:'#612707',transparent:true,vertexColors:true,depthWrite:false
    }));
    contact.rotation.x=-PI/2; contact.position.y=-.017; scene.add(contact);
    mat.userData.contact=contact;
    pan = G(
      lathe([[0,-.02],[.94,-.02],[1.14,.01],[1.36,.09],[1.57,.25],[1.73,.46],[1.85,.74],[1.86,.8]],M('#752aa5',.26,{metalness:.18}),112),
      lathe([[1.86,.8],[1.83,.852],[1.77,.85],[1.74,.79],[1.69,.61],[1.57,.39],[1.42,.23],[1.26,.13],[1.1,.08],[.91,.06],[0,.06]],M('#302839',.42,{metalness:.16}),112));
    const lip=mesh(new THREE.TorusGeometry(1.8,.064,12,112),steel,0,.807,0);
    lip.rotation.x=PI/2; pan.add(lip);
    /* each handle is one loop: both ends sink into the outer wall behind a round steel mount */
    for (const side of [-1, 1]) {
      const at = (r, a, y) => new V(side * r * Math.cos(a), y, r * Math.sin(a));
      const path = new THREE.CatmullRomCurve3([at(1.79, -.25, .6), at(1.93, -.255, .61), at(2.12, -.2, .65), at(2.21, -.09, .68), at(2.21, .09, .68), at(2.12, .2, .65), at(1.93, .255, .61), at(1.79, .25, .6)]);
      pan.add(mesh(new THREE.TubeGeometry(path, 64, .078, 16), M('#30b6ee', .28)));
      for (const a of [-.25, .25]) {
        const lug = disc(.125, .07, steel, 0, 0, 0, 28); lug.position.copy(at(1.835, a, .6));
        lug.quaternion.setFromUnitVectors(new V(0, 1, 0), new V(side * Math.cos(a), -.25, Math.sin(a)).normalize()); pan.add(lug);
      }
    }
    bowl = Food.bowlV('#4cbdf7'); bowl.scale.set(1.62, 1.1, 1.62); bowl.visible = false;
    items = G(); liquid = disc(1, .012, new THREE.MeshStandardMaterial({ color: '#ffcf4a', transparent: true, opacity: .55, roughness: .05 }), 0, .07, 0, 48); liquid.scale.setScalar(.001); liquid.castShadow = false;
    const glint=new THREE.MeshBasicMaterial({color:'#fffbe0',transparent:true,opacity:.63});
    for(const angle of [.32,3.55]){
      const arc=new THREE.Mesh(new THREE.TorusGeometry(.93,.011,5,24,.86),glint);
      arc.rotation.set(-PI/2,0,angle); arc.position.y=.009; liquid.add(arc);
    }
    dishG = G(); dishG.position.x = 7;
    flames = G(); const fg = new THREE.LatheGeometry([[0,0],[.061,.025],[.078,.095],[.062,.19],[.021,.34],[0,.46]].map(([x,y])=>new THREE.Vector2(x,y)),10);
    const f1 = new THREE.MeshBasicMaterial({ color: '#1f8bff', transparent: true, opacity: .85 }), f2 = new THREE.MeshBasicMaterial({ color: '#bfe9ff' });
    const jets=26, jet=new THREE.Object3D();
    flames.add(new THREE.InstancedMesh(fg,f1,jets),new THREE.InstancedMesh(fg,f2,jets));
    flames.userData.update=(time,power)=>{
      for(let i=0;i<jets;i++){
        const a=i*2*PI/jets,x=Math.cos(a),z=Math.sin(a);
        jet.position.set(x*1.02,0,z*1.02); jet.rotation.set(z*.49,0,-x*.49);
        jet.scale.set(.85,power*(1+.095*Math.sin(time*20+i*2.4)),.85);
        jet.updateMatrix(); flames.children[0].setMatrixAt(i,jet.matrix);
        jet.position.x+=x*.052; jet.position.z+=z*.052; jet.scale.multiplyScalar(.58);
        jet.updateMatrix(); flames.children[1].setMatrixAt(i,jet.matrix);
      }
      flames.children.forEach(m=>{m.instanceMatrix.needsUpdate=true; m.frustumCulled=false;});
    };
    stove = G(disc(1.0, .12, M('#3a3344', .5), 0, 0, 0, 48), flames); for (let i = 0; i < 4; i++) { const b = mesh(new THREE.BoxGeometry(.95, .07, .1), M('#1d1825', .4)); const a = i * PI / 2 + PI / 4; b.position.set(Math.cos(a) * 1.25, .36, Math.sin(a) * 1.25); b.rotation.y = -a; stove.add(b); const c = mesh(new THREE.BoxGeometry(.1, .4, .1), b.material); c.position.set(Math.cos(a) * 1.68, .18, Math.sin(a) * 1.68); c.rotation.y = -a; stove.add(c); }
    stove.scale.setScalar(.001);
    scene.add(ground, mat, pan, bowl, items, liquid, dishG, stove);
    new ResizeObserver(size).observe(el); size();
    let px = null, moved = 0;
    el.addEventListener('pointerdown', e => { px = e.clientX; moved = 0; el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => { if (px === null) return; const d = e.clientX - px; px = e.clientX; moved += Math.abs(d); spinV = d * .012; spin += spinV; });
    const up = e => { if (px !== null && moved < 6 && e.type === 'pointerup' && mode !== 'dish') toss(); px = null; };
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    requestAnimationFrame(loop);
    return true;
  };
  const size = () => { w = el.clientWidth; h = el.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; const m = 1 + Math.max(0, w / h - 1.25) * 1.1; mat.scale.set(m, 1, m); draw(0); };

  // Pack concentric rings. Preserve body order as the pantry changes.
  const discard = b => { items.remove(b.g); Food.release(b.g); };
  const set = ids => {
    if(dead) return;
    const next=[...new Set(ids)].slice(0,18), cooked=mode==='cook';
    for(let i=bodies.length-1;i>=0;i--){
      const b=bodies[i];
      if(next.includes(b.id) && b.cooked===cooked) continue;
      bodies.splice(i,1);
      if(Still.matches || b.cooked!==cooked) discard(b);
      else { b.life=.32; b.v.set(b.p.x,5,b.p.z); ghosts.push(b); }
    }
    const n=next.length, inner=n<6?0:n<=9?1:n<=12?3:n<=16?5:6;
    const outer=n-inner, radius=n<=1?0:n===2?.65:n<=5?.825:n<=9?.975:1.12;
    const inside=inner<=1?0:inner===3?.355:.535;
    const cell=Math.min(1.48-radius,outer>1?radius*Math.sin(PI/outer):.74,
      inner?(radius-inside)/2:1,inner>1?inside*Math.sin(PI/inner):1);
    let delay=0;
    for(const id of next){
      if(bodies.some(b=>b.id===id)) continue;
      const g=Food.inPan(id,cooked);
      items.add(g);
      bodies.push({id,g,cooked,p:new V(0,2.55+delay++*.24,0),v:new V(),s:0,r:g.hr,hh:g.hh,
        a:0,w:2.2,tx:.8,tz:-.55});
    }
    bodies.forEach((b,i)=>{
      const q=i<inner?inside:radius, a=i<inner?i*2*PI/inner:(i-inner)*2*PI/outer+.55;
      b.x=q*Math.cos(a); b.z=q*Math.sin(a);
      const wide=['bread','cheese-slice','maggi-noodles','paneer'].includes(b.id);
      b.size=cell*(wide?1.55:1.92);
      if(!b.s){ b.p.x=b.x; b.p.z=b.z; b.a=a; }
    });
    if(Still.matches) draw(0);
  };
  const toss = () => {
    if(Still.matches) return;
    bodies.forEach(b=>{ b.v.y=5.3+Math.random()*1.6; b.w=(Math.random()-.5)*11; b.tx=.7; b.tz=-.45; });
  };
  const step = dt => {
    const k=Still.matches?1:1-Math.exp(-dt*13);
    for(const b of bodies){
      b.s+=(b.size-b.s)*k;
      b.p.x+=(b.x-b.p.x)*k; b.p.z+=(b.z-b.p.z)*k;
      const q=Math.hypot(b.p.x,b.p.z), edge=q+b.s*b.r;
      const flat=['bread','egg','roti','cheese-slice'].includes(b.id) || (b.cooked && b.hh<.18);
      const support=flat ? edge : q+.24*b.s*b.r;
      const rise=.67*Math.max(0,support-.94)**2;
      const slope=flat ? rise/Math.max(.01,b.s*b.r) : 1.12*Math.max(0,q-.94);
      const floor=wantBowl ? .145+.22*q*q : .061+rise*(flat ? .5 : 1);
      const y=pan.position.y+floor+b.hh*b.s;
      b.v.y-=22*dt; b.p.y+=b.v.y*dt;
      if(Still.matches || b.p.y<=y){
        b.p.y=y; b.v.y=!Still.matches && b.v.y < -2 ? -b.v.y*.19 : 0;
        b.w*=1-k; b.tx*=1-k; b.tz*=1-k;
      }
      b.a+=b.w*dt;
      b.tx*=1-k*.24; b.tz*=1-k*.24;
      const tilt=Math.atan(wantBowl ? .4*q : slope);
      b.g.rotation.set(b.tx-tilt*b.p.z/(q||1),b.a,b.tz+tilt*b.p.x/(q||1),'ZXY');
    }
    for (let i = ghosts.length - 1; i >= 0; i--) { const b = ghosts[i]; b.life -= dt; b.v.y -= 12 * dt; b.p.addScaledVector(b.v, dt); b.s *= 1 - dt * 4; if (b.life <= 0 || Still.matches) { discard(b); ghosts.splice(i, 1); } }
  };

  const show = (m, arg) => {
    if (dead) return;
    if (mode !== m) { spinV=0; cameraSpeed=0; }
    mode = m;
    if (m === 'dish' && dishNow !== arg.n) { Food.release(dishG); dishG.clear(); const d = Food.dish(arg); d.scale.setScalar(1.32); dishG.add(d); dishNow = arg.n; dishG.position.x = Still.matches ? 0 : 6; spin = -.3; }
    if (m !== 'cook') { cooking(null); wantBowl = false; }
    if (Still.matches) draw(0);
  };
  const LV = { off: 0, low: .4, medium: .7, high: 1.05 };
  const cooking = s => { level = s ? LV[s.flame] || 0 : 0; wantBowl = !!s && s.vessel === 'bowl'; liquid.userData = { to: s && s.water ? 1.32 : s && s.oil && !wantBowl ? .85 : .001, c: s && s.water ? '#bfe3f2' : '#ffcf4a', y: s && s.water ? (wantBowl ? .53 : .31) : .075 }; };

  let cameraSpeed=0;
  const draw = dt => {
    if (!w || !h) return; t += dt; const k = Still.matches ? 1 : 1 - Math.exp(-dt * 8), L = (a, b) => a + (b - a) * k;

    heat = L(heat, level); const cook = mode === 'cook', dish = mode === 'dish';
    if (!Still.matches && dish && Math.abs(spinV) < .002) spin += dt * .14; spinV = Still.matches ? 0 : spinV * Math.exp(-dt*6); if (Math.abs(spinV) > .0005) spin += spinV * .5;
    if (!dish && Math.abs(spinV) < .002) spin = L(spin, Math.round(spin / (PI * 2)) * PI * 2);
    const px = dish ? -7 : 0;
    const slide=x=>Still.matches ? 1 : 1-Math.exp(-dt*(5+4*Math.min(1,Math.abs(x)/4)));
    pan.position.x+=(px-pan.position.x)*slide(px-pan.position.x); bowl.position.x = pan.position.x; items.position.x = liquid.position.x = stove.position.x = pan.position.x;
    mat.userData.contact.position.x=Math.abs(pan.position.x)<Math.abs(dishG.position.x)?pan.position.x:dishG.position.x;
    pan.position.y = L(pan.position.y, cook && !wantBowl ? .52 : 0); const dx=(dish?0:7)-dishG.position.x; dishG.position.x+=dx*slide(dx);
    step(Math.min(dt,.05));
    const ps = Math.max(.001, L(pan.scale.x, wantBowl ? 0 : 1)); pan.scale.setScalar(ps); pan.visible = ps > .02;
    const bs = Math.max(.001, L(bowl.userData.k ?? 0, wantBowl ? 1 : 0)); bowl.userData.k = bs; bowl.scale.set(1.62 * bs, 1.1 * bs, 1.62 * bs); bowl.visible = bs > .02;
    const ss = Math.max(.001, L(stove.scale.x, cook && !wantBowl ? 1 : 0)); stove.scale.setScalar(ss); stove.visible = ss > .02;
    pan.rotation.y = items.rotation.y = dishG.rotation.y = spin;
    const u = liquid.userData; if (u.c) { liquid.material.color.set(u.c);
      liquid.material.opacity=u.y>.1 ? .46 : .68;
      const q = Math.max(.001, L(liquid.scale.x, u.to)); liquid.scale.set(q, 1, q*(u.y>.1?1:.82)); liquid.position.y = pan.position.y + u.y; } liquid.visible = liquid.scale.x > .02;
    flames.position.y=.06; flames.visible=heat>.03;
    if(flames.visible) flames.userData.update(Still.matches?0:t,heat);
    for (const b of [...bodies, ...ghosts]) { b.g.position.copy(b.p); b.g.scale.setScalar(Math.max(.001, b.s)); }
    /* keep the subject inside the frame whatever the aspect */
    const v = VIEW[mode] || VIEW.pan, need = v[4], tan = Math.tan(15 * PI / 180), dist = Math.max(need / 2 / (tan * cam.aspect), need * .8 / 2 / tan), dir = new V(v[0], v[1], v[2]).normalize().multiplyScalar(dist);
    cameraSpeed+=(10-cameraSpeed)*k;
    const blend=Still.matches || !dt ? 1 : 1-Math.exp(-dt*cameraSpeed);
    cam.position.lerp(dir,blend); lookY+=(v[3]-lookY)*blend; cam.lookAt(0, lookY, 0); cam.updateProjectionMatrix();
    R.render(scene, cam);
  };
  const loop = now => { const dt = Math.min((now - last) / 1000, .05); last = now; const covered = innerWidth < 960 && (paused || scrollY > h); if (!covered && !document.hidden) draw(dt); requestAnimationFrame(loop); };
  /* phones hide the stage on list screens; don't spend battery drawing it there */
  const pause = on => { paused = on; };
  return { init, set, toss, show, cooking, pause };
})();
