import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { MONKEYS, type ForestWord, type MonkeyProfile } from './words';

export type ForestEvents = {
  onWord: (monkey: MonkeyProfile, word: ForestWord) => void;
  onBananaEaten: () => void;
};

export type ForestHandle = {
  setNight: (night: boolean) => void;
  dispose: () => void;
};

const GROUND_RADIUS = 60;
const VINE_LENGTH = 7;

type Rig = {
  group: THREE.Group;
  body: THREE.Object3D;
  head: THREE.Object3D;
  armL: THREE.Object3D;
  armR: THREE.Object3D;
  legL: THREE.Object3D;
  legR: THREE.Object3D;
  tail: THREE.Object3D[];
  hand: THREE.Object3D;
};

type Monkey = {
  id: number;
  profile: MonkeyProfile;
  rig: Rig;
  mode: 'swing' | 'fly' | 'walk' | 'eat';
  taught: number;
  phase: number;
  // swinging
  vine: number;
  swingT: number;
  flyFrom: THREE.Vector3;
  flyTo: THREE.Vector3;
  flyT: number;
  nextVine: number;
  // walking
  target: THREE.Vector3;
  banana: Banana | null;
  eatT: number;
  // reaction to a click
  jumpT: number;
};

type Banana = {
  mesh: THREE.Mesh;
  vy: number;
  landed: boolean;
  claimed: boolean;
};

type Vine = {
  anchor: THREE.Vector3;
  yaw: number;
  line: THREE.Line;
  rider: Monkey | null;
};

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function makeMonkey(fur: number): Rig {
  const furMat = new THREE.MeshStandardMaterial({ color: fur, roughness: 0.9 });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe8c39e, roughness: 0.8 });
  const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3 });
  const eyeDark = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.2 });

  const group = new THREE.Group();
  const body = new THREE.Group();
  body.position.y = 1.2;
  group.add(body);

  const torso = new THREE.Mesh(new THREE.SphereGeometry(0.62, 20, 16), furMat);
  torso.scale.set(1, 1.18, 0.9);
  torso.castShadow = true;
  body.add(torso);
  const belly = new THREE.Mesh(new THREE.SphereGeometry(0.45, 16, 12), skinMat);
  belly.position.set(0, -0.05, 0.32);
  belly.scale.set(1, 1.15, 0.6);
  body.add(belly);

  const head = new THREE.Group();
  head.position.y = 0.95;
  body.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.5, 20, 16), furMat);
  skull.castShadow = true;
  head.add(skull);
  const face = new THREE.Mesh(new THREE.SphereGeometry(0.36, 16, 12), skinMat);
  face.position.set(0, -0.08, 0.28);
  face.scale.set(1.1, 0.9, 0.7);
  head.add(face);
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 12, 10), skinMat);
    ear.position.set(side * 0.5, 0.05, 0);
    ear.scale.set(0.6, 1, 1);
    head.add(ear);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), eyeWhite);
    eye.position.set(side * 0.15, 0.08, 0.44);
    head.add(eye);
    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 6), eyeDark);
    pupil.position.set(side * 0.15, 0.08, 0.52);
    head.add(pupil);
  }
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), eyeDark);
  nose.position.set(0, -0.06, 0.55);
  head.add(nose);

  const limb = (x: number, y: number, len: number) => {
    const pivot = new THREE.Group();
    pivot.position.set(x, y, 0);
    const mesh = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, len, 6, 10), furMat);
    mesh.position.y = -len / 2 - 0.1;
    mesh.castShadow = true;
    pivot.add(mesh);
    const paw = new THREE.Mesh(new THREE.SphereGeometry(0.15, 10, 8), skinMat);
    paw.position.y = -len - 0.2;
    pivot.add(paw);
    body.add(pivot);
    return { pivot, paw };
  };
  const armL = limb(-0.62, 0.35, 0.9);
  const armR = limb(0.62, 0.35, 0.9);
  const legL = limb(-0.3, -0.55, 0.55);
  const legR = limb(0.3, -0.55, 0.55);

  const tail: THREE.Object3D[] = [];
  let parent: THREE.Object3D = body;
  for (let i = 0; i < 9; i++) {
    const seg = new THREE.Group();
    seg.position.set(0, i === 0 ? -0.5 : -0.02, i === 0 ? -0.5 : -0.22);
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.1 - i * 0.006, 8, 6), furMat);
    seg.add(ball);
    parent.add(seg);
    tail.push(seg);
    parent = seg;
  }

  // an invisible, generous hit area: moving monkeys are hard to click exactly
  const hit = new THREE.Mesh(
    new THREE.SphereGeometry(1.7, 10, 8),
    new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  );
  hit.position.y = 1.1;
  body.add(hit);

  return {
    group,
    body,
    head,
    armL: armL.pivot,
    armR: armR.pivot,
    legL: legL.pivot,
    legR: legR.pivot,
    tail,
    hand: armR.paw,
  };
}

function makeBananaGeometry() {
  const geo = new THREE.TorusGeometry(0.45, 0.13, 10, 20, Math.PI * 0.8);
  geo.rotateZ(Math.PI * 0.6);
  return geo;
}

export function mountForest(container: HTMLElement, events: ForestEvents): ForestHandle {
  const mobile = container.clientWidth < 700;
  const renderer = new THREE.WebGLRenderer({ antialias: !mobile });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.touchAction = 'none';
  renderer.domElement.setAttribute('aria-label', 'Обезьяний лес, 3D-сцена');
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const daySky = new THREE.Color(0x9fd8ff);
  const nightSky = new THREE.Color(0x0b1530);
  scene.background = daySky.clone();
  scene.fog = new THREE.Fog(daySky.clone(), 30, 95);

  // portrait screens get a wider lens so the clearing still fits across
  const fovFor = (aspect: number) => (aspect < 1 ? 80 : 55);
  const aspect0 = container.clientWidth / container.clientHeight;
  const camera = new THREE.PerspectiveCamera(fovFor(aspect0), aspect0, 0.1, 300);
  camera.position.set(0, 9, 25);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 4, 0);
  controls.enableDamping = true;
  controls.maxPolarAngle = Math.PI / 2.08;
  controls.minDistance = 8;
  controls.maxDistance = 36;
  controls.autoRotate = true;
  controls.autoRotateSpeed = 0.35;
  controls.update();

  const hemi = new THREE.HemisphereLight(0xdff6ff, 0x2d4a1e, 1.1);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff2d0, 2.2);
  sun.position.set(25, 40, 15);
  sun.castShadow = true;
  sun.shadow.mapSize.set(mobile ? 1024 : 2048, mobile ? 1024 : 2048);
  const sc = sun.shadow.camera;
  sc.left = -45;
  sc.right = 45;
  sc.top = 45;
  sc.bottom = -45;
  sc.far = 120;
  scene.add(sun);
  const moon = new THREE.PointLight(0x8fb4ff, 0, 80);
  moon.position.set(-20, 30, -10);
  scene.add(moon);

  // ground with soft hills
  const groundGeo = new THREE.CircleGeometry(GROUND_RADIUS, 96, 0, Math.PI * 2);
  groundGeo.rotateX(-Math.PI / 2);
  const gp = groundGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < gp.count; i++) {
    const x = gp.getX(i);
    const z = gp.getZ(i);
    const r = Math.hypot(x, z);
    const hill = r > 8 ? Math.sin(x * 0.18) * Math.cos(z * 0.15) * 0.8 : 0;
    gp.setY(i, hill);
  }
  groundGeo.computeVertexNormals();
  const ground = new THREE.Mesh(
    groundGeo,
    new THREE.MeshStandardMaterial({ color: 0x4f8a2f, roughness: 1 })
  );
  ground.receiveShadow = true;
  scene.add(ground);

  // trees: instanced trunks and leafy crowns
  const treeCount = mobile ? 45 : 80;
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.6, 1, 8);
  trunkGeo.translate(0, 0.5, 0);
  const crownGeo = new THREE.IcosahedronGeometry(1, 1);
  const trunks = new THREE.InstancedMesh(
    trunkGeo,
    new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 1 }),
    treeCount
  );
  const crowns = new THREE.InstancedMesh(
    crownGeo,
    new THREE.MeshStandardMaterial({ color: 0x2f7d32, roughness: 0.85, flatShading: true }),
    treeCount * 2
  );
  trunks.castShadow = crowns.castShadow = true;
  crowns.receiveShadow = true;
  const trees: { pos: THREE.Vector3; height: number; crown: number; sway: number }[] = [];
  const m4 = new THREE.Matrix4();
  const tmpQ = new THREE.Quaternion();
  const tmpS = new THREE.Vector3();
  const tmpP = new THREE.Vector3();
  const crownColor = new THREE.Color();
  for (let i = 0; i < treeCount; i++) {
    const angle = rand(0, Math.PI * 2);
    // inner grove for the vines, outer wall of forest; the ring between stays
    // clear so the orbiting camera never ends up inside a crown
    const r = i < 12 ? rand(11, 15) : rand(38, GROUND_RADIUS - 4);
    const pos = new THREE.Vector3(Math.cos(angle) * r, 0, Math.sin(angle) * r);
    const height = r > 30 ? rand(12, 20) : rand(14, 17);
    const crown = r > 30 ? rand(3, 4.5) : rand(2, 3.2);
    trees.push({ pos, height, crown, sway: rand(0, Math.PI * 2) });
    m4.compose(pos, tmpQ.identity(), tmpS.set(1, height, 1));
    trunks.setMatrixAt(i, m4);
    for (let k = 0; k < 2; k++) {
      crownColor.setHSL(rand(0.26, 0.36), rand(0.45, 0.65), rand(0.22, 0.34));
      crowns.setColorAt(i * 2 + k, crownColor);
    }
  }
  scene.add(trunks, crowns);

  // vines hang from the closest ring of trees
  const vines: Vine[] = [];
  const vineMat = new THREE.LineBasicMaterial({ color: 0x3b5d1a });
  for (let i = 0; i < 12; i++) {
    const t = trees[i];
    const anchor = new THREE.Vector3(t.pos.x * 0.88, t.height - 0.8, t.pos.z * 0.88);
    const geo = new THREE.BufferGeometry().setFromPoints([anchor.clone(), anchor.clone()]);
    const line = new THREE.Line(geo, vineMat);
    scene.add(line);
    vines.push({ anchor, yaw: Math.atan2(-t.pos.x, -t.pos.z), line, rider: null });
  }
  vines.sort((a, b) => Math.atan2(a.anchor.z, a.anchor.x) - Math.atan2(b.anchor.z, b.anchor.x));

  // fireflies
  const flyCount = mobile ? 120 : 260;
  const flyPos = new Float32Array(flyCount * 3);
  const flySeed = new Float32Array(flyCount * 3);
  for (let i = 0; i < flyCount; i++) {
    flySeed[i * 3] = rand(-35, 35);
    flySeed[i * 3 + 1] = rand(1, 10);
    flySeed[i * 3 + 2] = rand(-35, 35);
  }
  const flyGeo = new THREE.BufferGeometry();
  flyGeo.setAttribute('position', new THREE.BufferAttribute(flyPos, 3));
  const glowCanvas = document.createElement('canvas');
  glowCanvas.width = glowCanvas.height = 64;
  const gctx = glowCanvas.getContext('2d');
  if (gctx) {
    const grad = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    grad.addColorStop(0, 'rgba(255,255,255,1)');
    grad.addColorStop(0.25, 'rgba(255,245,150,0.9)');
    grad.addColorStop(1, 'rgba(255,240,120,0)');
    gctx.fillStyle = grad;
    gctx.fillRect(0, 0, 64, 64);
  }
  const glow = new THREE.CanvasTexture(glowCanvas);
  const flyMat = new THREE.PointsMaterial({
    color: 0xfff27a,
    map: glow,
    size: 0.6,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(flyGeo, flyMat);
  scene.add(fireflies);

  // monkeys: half swing on vines, half wander the clearing
  const monkeys: Monkey[] = MONKEYS.map((profile, id) => {
    const rig = makeMonkey(profile.fur);
    rig.group.userData.monkeyId = id;
    scene.add(rig.group);
    const swinging = id % 2 === 0;
    const vine = swinging ? (id * 4) % vines.length : -1;
    const m: Monkey = {
      id,
      profile,
      rig,
      mode: swinging ? 'swing' : 'walk',
      taught: 0,
      phase: rand(0, Math.PI * 2),
      vine,
      swingT: rand(0, 10),
      flyFrom: new THREE.Vector3(),
      flyTo: new THREE.Vector3(),
      flyT: 0,
      nextVine: vine,
      target: new THREE.Vector3(rand(-6, 6), 0, rand(-6, 6)),
      banana: null,
      eatT: 0,
      jumpT: -1,
    };
    if (swinging) vines[vine].rider = m;
    else rig.group.position.set(rand(-5, 5), 0, rand(-5, 5));
    return m;
  });

  const bananaGeo = makeBananaGeometry();
  const bananaMat = new THREE.MeshStandardMaterial({ color: 0xffd23f, roughness: 0.5 });
  const bananas: Banana[] = [];

  const vinePoint = (vine: Vine, theta: number, out: THREE.Vector3) => {
    const dx = Math.sin(vine.yaw);
    const dz = Math.cos(vine.yaw);
    return out.set(
      vine.anchor.x + dx * Math.sin(theta) * VINE_LENGTH,
      vine.anchor.y - Math.cos(theta) * VINE_LENGTH,
      vine.anchor.z + dz * Math.sin(theta) * VINE_LENGTH
    );
  };

  // night / day blend
  let nightTarget = 0;
  let night = 0;

  // pointer: a click (not a drag) picks a monkey or drops a banana
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downAt: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent) => {
    downAt = { x: e.clientX, y: e.clientY };
    controls.autoRotate = false;
  };
  const onUp = (e: PointerEvent) => {
    if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 6) return;
    downAt = null;
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(
      monkeys.map((m) => m.rig.group),
      true
    );
    if (hits.length) {
      let o: THREE.Object3D | null = hits[0].object;
      while (o && o.userData.monkeyId === undefined) o = o.parent;
      if (o) {
        talk(monkeys[o.userData.monkeyId as number]);
        return;
      }
    }
    const groundHit = raycaster.intersectObject(ground, false)[0];
    if (groundHit) dropBanana(groundHit.point);
  };
  // the monkey under the cursor notices you and stands still
  let hovered: Monkey | null = null;
  const onMove = (e: PointerEvent) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster.intersectObjects(
      monkeys.map((m) => m.rig.group),
      true
    )[0];
    let o: THREE.Object3D | null = hit ? hit.object : null;
    while (o && o.userData.monkeyId === undefined) o = o.parent;
    hovered = o ? monkeys[o.userData.monkeyId as number] : null;
    renderer.domElement.style.cursor = hovered ? 'pointer' : 'grab';
  };
  renderer.domElement.addEventListener('pointerdown', onDown);
  renderer.domElement.addEventListener('pointerup', onUp);
  renderer.domElement.addEventListener('pointermove', onMove);
  const onLeave = () => {
    hovered = null;
  };
  renderer.domElement.addEventListener('pointerleave', onLeave);

  const talk = (m: Monkey) => {
    m.jumpT = 0;
    controls.autoRotate = false;
    const word = m.profile.words[m.taught];
    m.taught += 1;
    events.onWord(m.profile, word);
    if (word && 'speechSynthesis' in window) {
      const u = new SpeechSynthesisUtterance(word.en);
      u.lang = 'en-US';
      u.rate = 0.9;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    }
  };

  const dropBanana = (point: THREE.Vector3) => {
    if (bananas.length >= 6) return;
    const mesh = new THREE.Mesh(bananaGeo, bananaMat);
    mesh.position.set(point.x, 9, point.z);
    mesh.castShadow = true;
    scene.add(mesh);
    bananas.push({ mesh, vy: 0, landed: false, claimed: false });
  };

  const removeBanana = (b: Banana) => {
    scene.remove(b.mesh);
    bananas.splice(bananas.indexOf(b), 1);
  };

  const pose = (m: Monkey, t: number, walking: number, hanging: boolean) => {
    const r = m.rig;
    const s = Math.sin(t * 9 + m.phase) * walking;
    if (hanging) {
      r.armR.rotation.set(Math.PI, 0, 0);
      r.armL.rotation.set(Math.PI * 0.2 + Math.sin(t * 3 + m.phase) * 0.4, 0, -0.4);
      r.legL.rotation.set(Math.sin(t * 2.4) * 0.5, 0, 0);
      r.legR.rotation.set(-Math.sin(t * 2.4) * 0.5, 0, 0);
    } else {
      r.armL.rotation.set(s * 0.8, 0, -0.15);
      r.armR.rotation.set(-s * 0.8, 0, 0.15);
      r.legL.rotation.set(-s * 0.7, 0, 0);
      r.legR.rotation.set(s * 0.7, 0, 0);
    }
    r.head.rotation.set(Math.sin(t * 1.3 + m.phase) * 0.12, Math.sin(t * 0.7 + m.phase) * 0.4, 0);
    r.tail.forEach((seg, i) => {
      seg.rotation.x = 0.35 + Math.sin(t * 2.2 + i * 0.6 + m.phase) * 0.18;
      seg.rotation.y = Math.sin(t * 1.7 + i * 0.5 + m.phase) * 0.25;
    });
    r.body.position.y = 1.2 + (walking ? Math.abs(Math.sin(t * 9 + m.phase)) * 0.12 : 0);
  };

  const handWorld = new THREE.Vector3();
  const tmpV = new THREE.Vector3();
  const timer = new THREE.Timer();
  timer.connect(document);

  const animate = () => {
    timer.update();
    const dt = Math.min(timer.getDelta(), 0.05);
    const t = timer.getElapsed();

    // sky, lights and fireflies follow the day/night switch
    night += (nightTarget - night) * Math.min(1, dt * 2);
    (scene.background as THREE.Color).copy(daySky).lerp(nightSky, night);
    scene.fog!.color.copy(scene.background as THREE.Color);
    hemi.intensity = 1.1 - night * 0.85;
    sun.intensity = 2.2 * (1 - night) + 0.05;
    moon.intensity = night * 60;
    flyMat.opacity = night;
    for (let i = 0; i < flyCount; i++) {
      const k = i * 3;
      flyPos[k] = flySeed[k] + Math.sin(t * 0.5 + i) * 1.5;
      flyPos[k + 1] = flySeed[k + 1] + Math.sin(t * 0.9 + i * 1.7) * 0.8;
      flyPos[k + 2] = flySeed[k + 2] + Math.cos(t * 0.4 + i) * 1.5;
    }
    flyGeo.attributes.position.needsUpdate = true;

    // crowns breathe in the wind
    for (let i = 0; i < trees.length; i++) {
      const tr = trees[i];
      const sway = Math.sin(t * 0.8 + tr.sway) * 0.25;
      for (let k = 0; k < 2; k++) {
        const s = tr.crown * (k === 0 ? 1 : 0.72);
        tmpP.set(tr.pos.x + sway * (k + 1), tr.height + k * tr.crown * 0.9, tr.pos.z + sway * 0.5);
        m4.compose(tmpP, tmpQ.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, tr.sway + t * 0.05 * k), tmpS.set(s, s * 0.85, s));
        crowns.setMatrixAt(i * 2 + k, m4);
      }
    }
    crowns.instanceMatrix.needsUpdate = true;

    // bananas fall and land
    for (const b of bananas) {
      if (b.landed) continue;
      b.vy -= 22 * dt;
      b.mesh.position.y += b.vy * dt;
      b.mesh.rotation.x += dt * 6;
      if (b.mesh.position.y <= 0.25) {
        b.mesh.position.y = 0.25;
        b.landed = true;
        b.mesh.rotation.set(Math.PI / 2, 0, rand(0, Math.PI));
      }
    }

    for (const m of monkeys) {
      const g = m.rig.group;
      if (m.mode === 'swing') {
        const vine = vines[m.vine];
        m.swingT += hovered === m ? dt * 0.15 : dt;
        const amp = 0.9;
        const theta = Math.sin(m.swingT * 1.6) * amp;
        vinePoint(vine, theta, g.position);
        g.position.y -= 3.2;
        g.rotation.set(0, vine.yaw, -theta * 0.25);
        pose(m, t, 0, true);
        // at the forward peak, sometimes let go and fly to the next vine
        if (m.swingT > 4 && Math.cos(m.swingT * 1.6) < 0.05 && theta > amp * 0.95 && Math.random() < 0.02) {
          const next = (m.vine + 1) % vines.length;
          if (!vines[next].rider) {
            m.mode = 'fly';
            m.flyFrom.copy(g.position);
            vinePoint(vines[next], -amp, m.flyTo);
            m.flyTo.y -= 3.2;
            m.flyT = 0;
            m.nextVine = next;
            vine.rider = null;
            vines[next].rider = m;
          }
        }
      } else if (m.mode === 'fly') {
        m.flyT = Math.min(1, m.flyT + dt / 1.3);
        g.position.lerpVectors(m.flyFrom, m.flyTo, m.flyT);
        g.position.y += Math.sin(m.flyT * Math.PI) * 4;
        g.rotation.x = m.flyT * Math.PI * 2;
        pose(m, t, 1, false);
        if (m.flyT >= 1) {
          m.mode = 'swing';
          m.vine = m.nextVine;
          m.swingT = (Math.PI * 1.5) / 1.6;
          g.rotation.x = 0;
        }
      } else {
        // walkers: go for the nearest free banana, otherwise wander
        if (!m.banana) {
          const free = bananas.filter((b) => b.landed && !b.claimed);
          if (free.length) {
            free.sort(
              (a, b) => a.mesh.position.distanceTo(g.position) - b.mesh.position.distanceTo(g.position)
            );
            m.banana = free[0];
            m.banana.claimed = true;
          }
        }
        if (m.mode === 'eat' && m.banana) {
          m.eatT += dt;
          m.banana.mesh.scale.setScalar(Math.max(0.01, 1 - m.eatT / 1.2));
          m.banana.mesh.position.copy(m.rig.hand.getWorldPosition(handWorld));
          pose(m, t, 0, false);
          m.rig.armR.rotation.set(-2.2, 0, 0.2);
          if (m.eatT >= 1.2) {
            removeBanana(m.banana);
            m.banana = null;
            m.mode = 'walk';
            m.eatT = 0;
            events.onBananaEaten();
          }
        } else {
          const goal = m.banana ? m.banana.mesh.position : m.target;
          tmpV.set(goal.x - g.position.x, 0, goal.z - g.position.z);
          const dist = tmpV.length();
          const speed = hovered === m ? 0 : m.banana ? 6 : 2.2;
          if (dist < (m.banana ? 0.9 : 0.4)) {
            if (m.banana) {
              m.mode = 'eat';
              m.eatT = 0;
            } else {
              m.target.set(rand(-9, 9), 0, rand(-9, 9));
            }
          } else {
            tmpV.normalize();
            g.position.addScaledVector(tmpV, Math.min(dist, speed * dt));
            const yaw = Math.atan2(tmpV.x, tmpV.z);
            g.rotation.y += (((yaw - g.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 8);
          }
          pose(m, t, hovered === m ? 0 : 1, false);
        }
        g.position.y = 0;
      }

      // a clicked monkey hops and spins with joy
      if (m.jumpT >= 0) {
        m.jumpT += dt / 0.9;
        const k = Math.min(1, m.jumpT);
        m.rig.body.position.y += Math.sin(k * Math.PI) * 2.2;
        m.rig.body.rotation.y = k * Math.PI * 2;
        m.rig.armL.rotation.set(Math.PI * 0.9, 0, -0.5);
        if (m.mode !== 'swing') m.rig.armR.rotation.set(Math.PI * 0.9, 0, 0.5);
        if (m.jumpT >= 1) {
          m.jumpT = -1;
          m.rig.body.rotation.y = 0;
        }
      }
    }

    // vines follow their riders' hands, or hang and drift
    for (const vine of vines) {
      const arr = (vine.line.geometry.attributes.position as THREE.BufferAttribute).array as Float32Array;
      if (vine.rider && vine.rider.mode === 'swing') {
        vine.rider.rig.hand.getWorldPosition(handWorld);
      } else {
        vinePoint(vine, Math.sin(t * 0.7 + vine.yaw) * 0.12, handWorld);
      }
      arr[0] = vine.anchor.x;
      arr[1] = vine.anchor.y;
      arr[2] = vine.anchor.z;
      arr[3] = handWorld.x;
      arr[4] = handWorld.y;
      arr[5] = handWorld.z;
      vine.line.geometry.attributes.position.needsUpdate = true;
    }

    controls.update();
    renderer.render(scene, camera);
  };
  renderer.setAnimationLoop(animate);

  const resize = new ResizeObserver(() => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    if (!w || !h) return;
    camera.aspect = w / h;
    camera.fov = fovFor(camera.aspect);
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  });
  resize.observe(container);

  return {
    setNight: (on) => {
      nightTarget = on ? 1 : 0;
    },
    dispose: () => {
      renderer.setAnimationLoop(null);
      timer.dispose();
      resize.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onDown);
      renderer.domElement.removeEventListener('pointerup', onUp);
      renderer.domElement.removeEventListener('pointermove', onMove);
      renderer.domElement.removeEventListener('pointerleave', onLeave);
      controls.dispose();
      scene.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.geometry) mesh.geometry.dispose();
        const mat = mesh.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      glow.dispose();
      if ('speechSynthesis' in window) window.speechSynthesis.cancel();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
