import * as THREE from './libs/three.module.js';

/* ---------- أدوات صغيرة ---------- */
const $ = (id) => document.getElementById(id);
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const num = (n) => String(n).replace(/\d/g, (d) => AR_DIGITS[d]);
const params = new URLSearchParams(location.search);
const TEST = params.has('test'); // للاختبار الآلي فقط

function shuffle(a) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/* عبارات العدد بحسب كتاب المدرسة: وجه واحد، وجهان، ٦ أوجه، ١٢ حرفاً، ٨ رؤوس */
const FORMS = { face: ['وجه', 'وجهان', 'أوجه', 'وجهاً', 'أوجه'], edge: ['حرف', 'حرفان', 'أحرف', 'حرفاً', 'أحرف'], vertex: ['رأس', 'رأسان', 'رؤوس', 'رأساً', 'رؤوس'] };
function phrase(attr, n) {
  const f = FORMS[attr];
  if (n === 1) return f[0] + ' واحد';
  if (n === 2) return f[1];
  return num(n) + ' ' + (n <= 10 ? f[2] : f[3]);
}
const KEY_OF = { face: 'F', edge: 'E', vertex: 'V' };
const ATTR_NAME = { face: 'الأوجه', edge: 'الأحرف', vertex: 'الرؤوس' };
const lam = (name) => (name.startsWith('ال') ? 'لل' + name.slice(2) : 'ل' + name);
// جملة عن عدد الأجزاء: للهرم ٥ أوجه / الكرة بلا أوجه
function has(s, attr) {
  const n = s[KEY_OF[attr]];
  return n === 0 ? s.name + ' بلا ' + FORMS[attr][4] : lam(s.name) + ' ' + phrase(attr, n);
}
const hz = (s) => (s.fem ? 'هذه' : 'هذا');

/* ---------- المجسمات والقيم المعتمدة (مكعب 6/12/8، متوازي المستطيلات 6/12/8، هرم 5/8/5، مخروط 1/0/1، أسطوانة 2/0/0، كرة 0/0/0) ---------- */
function boxData(w, h, d) {
  const x = w / 2, y = h / 2, z = d / 2;
  return {
    verts: [[-x, -y, -z], [x, -y, -z], [x, y, -z], [-x, y, -z], [-x, -y, z], [x, -y, z], [x, y, z], [-x, y, z]],
    faces: [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [3, 2, 6, 7], [0, 3, 7, 4], [1, 2, 6, 5]],
  };
}
function pyramidData(s, h0, h1) {
  return {
    verts: [[-s, h0, -s], [s, h0, -s], [s, h0, s], [-s, h0, s], [0, h1, 0]],
    faces: [[0, 1, 2, 3], [0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4]],
  };
}
const SOLIDS = {
  cube:     { name: 'المكعب',           color: 0x3d8bff, F: 6, E: 12, V: 8, poly: boxData(1.3, 1.3, 1.3) },
  prism:    { name: 'متوازي المستطيلات', color: 0x8e5cf0, F: 6, E: 12, V: 8, poly: boxData(1.8, 1.0, 1.2) },
  pyramid:  { name: 'الهرم',            color: 0xf2a33a, F: 5, E: 8,  V: 5, poly: pyramidData(0.85, -0.7, 0.9) },
  cylinder: { fem: true, name: 'الأسطوانة', color: 0x2fbf71, F: 2, E: 0, V: 0 },
  cone:     { name: 'المخروط',          color: 0xe94b7d, F: 1, E: 0,  V: 1, verts: [[0, 0.8, 0]] },
  sphere:   { fem: true, name: 'الكرة', color: 0xff8a3d, F: 0, E: 0, V: 0 },
};
const TABLE_ORDER = ['cube', 'prism', 'pyramid', 'cylinder', 'cone', 'sphere']; // ترتيب جدول الكتاب
const COUNT_ORDER = ['cylinder', 'cone', 'cube', 'prism', 'pyramid', 'sphere']; // المخروط والأسطوانة معاً أولاً

/* هندسة متعددة الأوجه: كل وجه مجموعة مستقلة بمادة مستقلة، والأحرف تُشتق من الأوجه */
function polyInfo(P) {
  const v = P.verts.map((a) => new THREE.Vector3(...a));
  const c = v.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(v.length);
  const faces = P.faces.map((f) => {
    const a = v[f[0]], b = v[f[1]], d = v[f[2]];
    const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(d, a));
    const fc = f.reduce((s, i) => s.add(v[i]), new THREE.Vector3()).divideScalar(f.length);
    return n.dot(fc.sub(c)) < 0 ? f.slice().reverse() : f; // اتجاه الوجه إلى الخارج
  });
  const seen = new Set(), edges = [];
  for (const f of faces) for (let i = 0; i < f.length; i++) {
    const p = f[i], q = f[(i + 1) % f.length], key = Math.min(p, q) + '-' + Math.max(p, q);
    if (!seen.has(key)) { seen.add(key); edges.push([p, q]); }
  }
  return { v, faces, edges };
}
function polyGeometry(info) {
  const pos = [], geo = new THREE.BufferGeometry();
  info.faces.forEach((f, fi) => {
    const start = pos.length / 3;
    for (let i = 1; i < f.length - 1; i++) for (const k of [f[0], f[i], f[i + 1]]) pos.push(info.v[k].x, info.v[k].y, info.v[k].z);
    geo.addGroup(start, pos.length / 3 - start, fi);
  });
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.computeVertexNormals();
  return geo;
}
// المجموعات المستوية في هندسة جاهزة (الأسطوانة والمخروط): عموديّة على المحور
function flatGroups(geo) {
  const nrm = geo.attributes.normal, idx = geo.index, out = [];
  for (const g of geo.groups) {
    const i = idx ? idx.getX(g.start) : g.start;
    if (Math.abs(nrm.getX(i)) < 1e-3 && Math.abs(Math.abs(nrm.getY(i)) - 1) < 1e-3 && Math.abs(nrm.getZ(i)) < 1e-3) out.push(g.materialIndex);
  }
  return out;
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);
function makeRig(key) {
  const s = SOLIDS[key];
  const rig = new THREE.Group();
  let geo, edgePairs = [], verts = [], flat = [];
  if (s.poly) {
    const info = polyInfo(s.poly);
    geo = polyGeometry(info);
    verts = info.v; edgePairs = info.edges.map(([p, q]) => [info.v[p], info.v[q]]);
    flat = info.faces.map((_, i) => i);
  } else {
    if (key === 'cylinder') geo = new THREE.CylinderGeometry(0.75, 0.75, 1.5, 48);
    else if (key === 'cone') geo = new THREE.ConeGeometry(0.85, 1.6, 48);
    else geo = new THREE.SphereGeometry(0.85, 48, 32);
    flat = flatGroups(geo);
    if (s.verts) verts = s.verts.map((a) => new THREE.Vector3(...a));
  }
  const mk = () => new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.45, metalness: 0.05 });
  // مصفوفة المواد تحتاج رقم المجموعة الأكبر، والكرة بلا مجموعات فتأخذ مادة واحدة
  const nMat = geo.groups.reduce((a, g) => Math.max(a, g.materialIndex + 1), 0);
  const mats = nMat ? Array.from({ length: nMat }, mk) : mk();
  const mesh = new THREE.Mesh(geo, mats);
  rig.add(mesh);

  const items = { face: [], edge: [], vertex: [] };
  const proxies = { edge: [], vertex: [] };
  flat.forEach((idx) => items.face.push({ idx, mat: Array.isArray(mats) ? mats[idx] : mats, base: s.color, caught: false }));

  const eGroup = new THREE.Group(), vGroup = new THREE.Group();
  eGroup.visible = vGroup.visible = false;
  rig.add(eGroup, vGroup);
  const hiddenMat = new THREE.MeshBasicMaterial({ visible: false });
  edgePairs.forEach(([a, b]) => {
    const dir = new THREE.Vector3().subVectors(b, a), len = dir.length();
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, emissive: 0x000000 });
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, len, 10), mat);
    const proxy = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.13, len, 8), hiddenMat);
    for (const o of [tube, proxy]) { o.position.copy(a).add(b).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(Y_AXIS, dir.clone().normalize()); }
    eGroup.add(tube, proxy);
    const it = { mat, obj: tube, base: 0xffffff, caught: false };
    proxy.userData.item = it; items.edge.push(it); proxies.edge.push(proxy);
  });
  verts.forEach((p) => {
    if (!s.verts && !s.poly) return;
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, emissive: 0x000000 });
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), mat);
    const proxy = new THREE.Mesh(new THREE.SphereGeometry(0.2, 8, 6), hiddenMat);
    dot.position.copy(p); proxy.position.copy(p);
    vGroup.add(dot, proxy);
    const it = { mat, obj: dot, base: 0xffffff, caught: false };
    proxy.userData.item = it; items.vertex.push(it); proxies.vertex.push(proxy);
  });
  // خطوط داكنة رفيعة تفصل الأوجه في المجسمات متعددة الأوجه
  if (edgePairs.length) {
    const pts = [];
    edgePairs.forEach(([a, b]) => pts.push(a.x, a.y, a.z, b.x, b.y, b.z));
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    rig.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0x16324f })));
  }
  rig.userData = {
    key, mesh, items, proxies, eGroup, vGroup, spin: true,
    qUser: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, 0.6, 0)), us: 1, tdBase: 100,
    cx: 0, cy: 0, cd: 100, tx: 0, ty: 0, td: 100, // موضع المجسم على الشاشة بالبكسل وقطره
    pulse: 0, shake: 0, placed: null, labelEl: null,
  };
  return rig;
}
function showAttr(rig, attr) {
  rig.userData.eGroup.visible = attr === 'edge';
  rig.userData.vGroup.visible = attr === 'vertex';
}
function markItem(attr, it) {
  it.caught = true;
  if (it.obj) it.obj.visible = true; // الحرف أو الرأس المعدود يظهر مضيئاً
  it.mat.color.setHex(0xffd23f); it.mat.emissive.setHex(0xffb300); it.mat.emissiveIntensity = 0.7;
  if (attr === 'edge') it.obj.scale.set(1.9, 1, 1.9);
  if (attr === 'vertex') it.obj.scale.setScalar(1.7);
  it.pulse = 1;
}
function resetItems(rig) {
  for (const a of ['face', 'edge', 'vertex']) for (const it of rig.userData.items[a]) {
    it.caught = false; it.hintUntil = 0;
    it.mat.color.setHex(it.base); it.mat.emissive.setHex(0x000000); it.mat.emissiveIntensity = 1;
    if (it.obj) { it.obj.scale.set(1, 1, 1); it.obj.visible = false; } // الأحرف والرؤوس مخفية حتى يلمسها التلميذ أو تأتي المساعدة
  }
  rig.userData.revealed = false;
}

/* ---------- المشهد ---------- */
const canvas = $('gl');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: TEST });
} catch (e) {
  window.__showErr && window.__showErr('جهازك لا يشغّل الرسوم ثلاثية الأبعاد. جرّب متصفحاً آخر أو جهازاً آخر.');
  throw e;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setClearColor(0x000000, 0);
renderer.xr.enabled = true; // يعمل كالمعتاد خارج جلسة الواقع المعزز
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(24, 1, 1, 100); // زاوية رؤية ضيقة حتى لا تتشوه المجسمات عند حافة الشاشة
const CAM_Z = 20;
camera.position.set(0, 0, CAM_Z);
scene.add(new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.6));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(2, 4, 5);
scene.add(sun);
const world = new THREE.Group();
scene.add(world);

/* ---------- الواقع المعزز ----------
   xr: WebXR immersive-ar مع hit-test (أندرويد Chrome): يثبَّت المجسم على سطح حقيقي ويمشي التلميذ حوله.
   gyro: احتياط للأجهزة بلا WebXR (الآيفون مثلاً): صورة الكاميرا مع منظور يتبع دوران الجهاز (محاكاة، لا تتبع حقيقي للمكان).
   screen: بلا كاميرا، يظهر المجسم على الشاشة. */
const XR_SIZE = 0.45; // القطر الاسمي للمجسم في الواقع المعزز بالمتر
const xr = { supported: false, active: false, session: null, refSpace: null, hitSource: null, placed: false, root: new THREE.Group(), reticle: null };
scene.add(xr.root);
xr.reticle = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.13, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff }));
xr.reticle.matrixAutoUpdate = false; xr.reticle.visible = false;
scene.add(xr.reticle);
const gyro = { on: false, q0: null, qcam: new THREE.Quaternion(), got: false };
let view = 'screen'; // xr | gyro | screen
const _v = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion();
const _e = new THREE.Euler(), _qx = new THREE.Quaternion(-Math.sqrt(0.5), 0, 0, Math.sqrt(0.5)), _zee = new THREE.Vector3(0, 0, 1);
function xrCam() { const c = renderer.xr.getCamera(); return c.cameras && c.cameras.length ? c.cameras[0] : c; }
function onOrient(e) {
  if (e.alpha == null || e.beta == null || e.gamma == null) return;
  gyro.got = true;
  const D = Math.PI / 180, orient = (screen.orientation ? screen.orientation.angle : (window.orientation || 0)) * D;
  _e.set(e.beta * D, e.alpha * D, -e.gamma * D, 'YXZ');
  gyro.qcam.setFromEuler(_e).multiply(_qx).multiply(_q2.setFromAxisAngle(_zee, -orient));
  if (!gyro.q0) gyro.q0 = gyro.qcam.clone();
}
// دوران المنظور حول المجسم: عكس دوران الجهاز منذ لحظة المعايرة
function orbitQuat(out) {
  out.identity();
  if (view === 'gyro' && gyro.on && gyro.q0) out.copy(gyro.q0).invert().multiply(gyro.qcam).invert();
  return out;
}

const D0 = 2.4; // القطر الاسمي للمجسم بوحدات المشهد
let W = 1, H = 1, worldPerPx = 0.01;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  if (!renderer.xr.isPresenting) renderer.setSize(W, H, false);
  camera.aspect = W / H;
  camera.updateProjectionMatrix();
  worldPerPx = (2 * CAM_Z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) / H;
  layout();
}
window.addEventListener('resize', resize);

/* ---------- الصوت (اختياري، يبدأ بعد لمسة المستخدم) ---------- */
let actx = null;
function beep(freqs, dur = 0.12) {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    let t = actx.currentTime;
    for (const f of freqs) {
      const o = actx.createOscillator(), g = actx.createGain();
      o.frequency.value = f; o.type = 'sine';
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.25, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(actx.destination);
      o.start(t); o.stop(t + dur + 0.02);
      t += dur * 0.8;
    }
  } catch (e) { /* لا شيء */ }
}
const sfx = { good: () => beep([660, 880]), bad: () => beep([220, 180], 0.15), win: () => beep([523, 659, 784, 1046]), tick: () => beep([740], 0.07) };

/* ---------- الكاميرا ---------- */
async function startCamera() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    const v = $('cam');
    v.srcObject = stream;
    await v.play();
    v.classList.add('on');
    $('bg').classList.add('off');
    return true;
  } catch (e) {
    return false;
  }
}

/* ---------- الحالة والواجهة ---------- */
const state = { phase: 'start', mode: 'idle', mistakes: 0, hints: 0, wrongInRound: 0, rec: {}, cIdx: 0, aIdx: 0, rIdx: 0, selected: null };
const ATTRS = ['face', 'edge', 'vertex'];
let rig = null;       // المجسم الحالي في مرحلة العدّ
let classRigs = [];   // المجسمات الستة في مرحلة التصنيف
let groups = [];      // مجموعات التصنيف الحالية
let btnAction = null;
const msg = $('msg'), btn = $('btn'), card = $('card');

function say(text, kind) {
  msg.textContent = text;
  card.classList.remove('good', 'bad');
  if (kind) card.classList.add(kind);
  card.scrollTop = 0;
}
function setBtn(label, fn) {
  if (!label) { btn.classList.add('hidden'); btnAction = null; return; }
  btn.textContent = label; btn.classList.remove('hidden'); btnAction = fn;
}
btn.addEventListener('click', () => { if (btnAction) btnAction(); });

function clearScene() {
  for (const m of [...world.children]) world.remove(m);
  $('labels').innerHTML = '';
  $('groups').innerHTML = '';
  rig = null; classRigs = []; groups = []; state.selected = null;
}
function pop(text, x, y, bad) {
  const d = document.createElement('div');
  d.className = 'pop' + (bad ? ' bad' : '');
  d.textContent = text; d.style.left = x + 'px'; d.style.top = y + 'px';
  $('pops').appendChild(d);
  setTimeout(() => d.remove(), 1000);
}
function wrong() { state.mistakes++; state.wrongInRound++; sfx.bad(); }

/* ---------- جدول التسجيل ---------- */
function fillTable(tbody, withBlank) {
  tbody.innerHTML = '';
  for (const k of TABLE_ORDER) {
    const s = SOLIDS[k], r = state.rec[k] || {}, tr = document.createElement('tr');
    const cells = [s.name, ...ATTRS.map((a) => (r[a] === undefined ? (withBlank ? '؟' : num(s[KEY_OF[a]])) : num(r[a])))];
    for (const v of cells) { const td = document.createElement('td'); td.textContent = v; tr.appendChild(td); }
    tbody.appendChild(tr);
  }
}
$('tableBtn').addEventListener('click', () => { fillTable($('tableRows'), true); $('tableWrap').classList.remove('hidden'); });
$('tableClose').addEventListener('click', () => $('tableWrap').classList.add('hidden'));

/* ---------- التخطيط: يحوّل مواضع الشاشة إلى مجسمات ومجموعات ---------- */
function sceneRect() {
  const top = Math.ceil($('hud').getBoundingClientRect().bottom) + 4;
  const bottom = H - 180 - 6;
  return { top, bottom: Math.max(bottom, top + 200), left: 8, right: W - 8 };
}
function layout() {
  if (state.phase === 'count' && rig) {
    const r = sceneRect(), u = rig.userData;
    u.tx = (r.left + r.right) / 2; u.ty = (r.top + r.bottom) / 2;
    u.tdBase = Math.min((r.right - r.left) * 0.86, (r.bottom - r.top) * 0.82);
    u.td = u.tdBase * u.us;
  } else if (state.phase === 'classify' && groups.length) layoutClassify();
}
function layoutClassify() {
  const r = sceneRect(), wide = W / H > 1.2;
  const n = groups.length, gap = 8;
  const gh = (r.bottom - r.top) * (wide ? 0.44 : n === 4 ? 0.54 : 0.42);
  // صف واحد، أو شبكة 2×2 عند أربع مجموعات على الشاشة الضيقة
  const cols = n === 4 && !wide ? 2 : n, rows = Math.ceil(n / cols);
  const bw = (r.right - r.left - gap * (cols - 1)) / cols, bh = (gh - gap * (rows - 1)) / rows;
  const maxCap = Math.max(...groups.map((g) => g.cap));
  let cell = 84;
  for (; cell > 36; cell -= 4) {
    const c = Math.max(1, Math.floor((bw - 8) / cell)), rw = Math.ceil(maxCap / c);
    if (rw * (cell + 30) <= bh - 30) break;
  }
  groups.forEach((g, i) => {
    const row = Math.floor(i / cols), col = i % cols;
    const x = r.right - (col + 1) * bw - col * gap; // من اليمين إلى اليسار
    const y = r.top + row * (bh + gap);
    Object.assign(g.el.style, { left: x + 'px', top: y + 'px', width: bw + 'px', height: bh + 'px' });
    g.rect = { x, y, w: bw, h: bh };
    const c = Math.max(1, Math.floor((bw - 8) / cell));
    g.items.forEach((rg, j) => {
      const rr = Math.floor(j / c), cc = j % c, used = Math.min(c, g.items.length - rr * c);
      const x0 = x + bw / 2 + ((used - 1) / 2 - cc) * cell; // الأول عند اليمين
      rg.userData.tx = x0; rg.userData.ty = y + 30 + rr * (cell + 30) + cell / 2; rg.userData.td = cell * 0.9;
      if (rg.userData.labelEl) rg.userData.labelEl.style.maxWidth = (cell - 2) + 'px';
    });
  });
  // المجسمات التي لم توضع بعد: شبكة ثابتة تحت المجموعات
  const sTop = r.top + gh + 12, sh = r.bottom - sTop;
  const sc = wide ? 6 : 3, sr = Math.ceil(classRigs.length / sc);
  const cw = (r.right - r.left) / sc, ch = sh / sr;
  classRigs.forEach((rg, i) => {
    if (rg.userData.placed || rg.userData.dragging) return;
    const row = Math.floor(i / sc), col = i % sc;
    rg.userData.tx = r.right - (col + 0.5) * cw;
    rg.userData.ty = sTop + row * ch + (ch - 20) / 2;
    rg.userData.td = Math.max(40, Math.min(cw, ch - 22) * 0.92);
    if (rg.userData.labelEl) { rg.userData.labelEl.style.maxWidth = (cw - 6) + 'px'; rg.userData.labelEl.style.whiteSpace = 'normal'; rg.userData.labelEl.style.textAlign = 'center'; }
  });
}

/* ---------- المرحلة ١: العدّ ---------- */
function startCount() {
  state.phase = 'count'; state.cIdx = 0;
  state.rec = {};
  startSolid();
}
function startSolid() {
  const key = COUNT_ORDER[state.cIdx], s = SOLIDS[key];
  clearScene();
  rig = makeRig(key);
  rig.quaternion.copy(rig.userData.qUser);
  (xr.active ? xr.root : world).add(rig);
  rig.visible = !xr.active || xr.placed;
  const el = document.createElement('div');
  el.className = 'label'; el.textContent = s.name;
  $('labels').appendChild(el);
  rig.userData.labelEl = el;
  state.aIdx = 0; state.mode = 'count';
  if (xr.active && !xr.placed) el.style.display = 'none';
  layout(); snapRig(rig);
  $('stage').textContent = 'العدّ ' + num(state.cIdx + 1) + ' من ' + num(6);
  beginAttr(true);
}
const PLACE_MSG = 'وجّه كاميرا جهازك إلى الأرض أو الطاولة، وحرّكه ببطء حتى تظهر حلقة بيضاء، ثم المس الشاشة لتثبيت المجسم. وإن لم تظهر الحلقة فالمس الشاشة وسيظهر المجسم أمامك.';
function beginAttr(first) {
  const attr = ATTRS[state.aIdx], s = SOLIDS[rig.userData.key];
  resetItems(rig); showAttr(rig, attr);
  state.mode = 'count'; state.wrongInRound = 0;
  updateCounter();
  const how = {
    face: 'عدّ أوجه ' + s.name + '. الوجه سطح مستوٍ. المس كل وجه مستوٍ مرة واحدة.',
    edge: 'عدّ أحرف ' + s.name + '. الحرف مكان التقاء وجهين. ابحث عن كل حرف والمسه مرة واحدة.',
    vertex: 'عدّ رؤوس ' + s.name + '. ابحث عن كل رأس والمسه مرة واحدة.',
  }[attr];
  const intro = first ? (hz(s) + ' ' + s.name + '. ') : '';
  const firstOfAll = state.cIdx === 0 && state.aIdx === 0;
  const help = !firstOfAll ? ' دوّر المجسم بإصبع واحد.' : {
    xr: ' امشِ حول المجسم لتراه من كل الجهات، ودوّره بإصبع واحد، وكبّره أو صغّره بإصبعين.',
    gyro: ' حرّك جهازك حول المجسم ليتغير منظورك، ودوّره بإصبع واحد، وكبّره أو صغّره بإصبعين.',
    screen: ' دوّر المجسم بإصبع واحد، وكبّره أو صغّره بإصبعين.',
  }[view];
  state.ask = intro + how + help + ' وعندما تنتهي اضغط انتهيت، وإن لم تجد شيئاً تعدّه فاضغط انتهيت أيضاً.';
  if (xr.active && !xr.placed) { say(PLACE_MSG); setBtn(null); return; }
  say(state.ask);
  setBtn('انتهيت', finishAttr);
}
function caughtCount() { return rig.userData.items[ATTRS[state.aIdx]].filter((i) => i.caught).length; }
function updateCounter() { $('counter').textContent = ATTR_NAME[ATTRS[state.aIdx]] + ': ' + num(caughtCount()); }
// مساعدة الأحرف والرؤوس: بعد ثلاثة أخطاء في العدّ نفسه تظهر العناصر التي لم تُعدّ
function revealMissing(attr) {
  const miss = rig.userData.items[attr].filter((i) => !i.caught);
  miss.forEach((i) => { i.obj.visible = true; i.hintUntil = performance.now() + 4000; });
  rig.userData.revealed = true; state.hints++;
  const w = attr === 'edge' ? 'الأحرف' : 'الرؤوس';
  return miss.length
    ? ' مساعدة: ظهرت ' + w + ' التي لم تعدّها باللون الأبيض على المجسم. المسها.'
    : ' ليس في هذا المجسم ' + (attr === 'edge' ? 'أحرف' : 'رؤوس') + ' أخرى تُعدّ. اضغط انتهيت.';
}
function hintMissing() {
  const miss = rig.userData.items[ATTRS[state.aIdx]].find((i) => !i.caught);
  if (miss) { miss.hintUntil = performance.now() + 3500; state.hints++; }
}
function onCountTap(res, x, y) {
  const attr = ATTRS[state.aIdx];
  if (res.type === attr && res.item) {
    if (res.item.caught) { pop('عددته من قبل', x, y, true); return; }
    markItem(attr, res.item);
    sfx.tick(); pop(num(caughtCount()), x, y);
    updateCounter();
    say('عددت ' + phrase(attr, caughtCount()) + '. تابع البحث، واسحب المجسم لترى الجهات الأخرى.');
    return;
  }
  wrong();
  pop('ليس هذا', x, y, true);
  let t;
  if (res.type === 'face' && attr === 'face') t = 'هذا سطح منحنٍ وليس وجهاً. الوجه سطح مستوٍ فقط.';
  else if (res.type === 'face' && attr === 'edge') t = 'هذا ليس حرفاً. الحرف هو المكان الذي يلتقي فيه وجهان مستويان.';
  else if (res.type === 'face') t = 'هذا ليس رأساً. الرأس نقطة في المجسم، فابحث عنها وجرّب مرة أخرى.';
  else t = 'اللمسة لم تصب. جرّب مرة أخرى.';
  if (attr === 'face') {
    if (state.wrongInRound >= 2) { t += ' تلميح: انظر إلى العنصر الذي يومض.'; hintMissing(); }
  } else if (state.wrongInRound >= 3 && !rig.userData.revealed) t += revealMissing(attr);
  say(t, 'bad');
}
const EXTRA = {
  'cylinder-face': ' سطحها الجانبي منحنٍ وليس وجهاً.',
  'cylinder-edge': ' فلا يلتقي فيها وجهان مستويان، لأن سطحها الجانبي منحنٍ.',
  'cone-face': ' وهو القاعدة، أما السطح الجانبي فمنحنٍ.',
  'cone-edge': ' فلا يلتقي فيه وجهان مستويان.',
  'sphere-face': ' سطح الكرة كله منحنٍ.',
  'sphere-edge': ' فسطحها كله منحنٍ.',
  'sphere-vertex': ' فسطحها كله منحنٍ.',
  'cylinder-vertex': ' فلا نقطة فيها تلتقي عندها أحرف.',
};
function finishAttr() {
  if (state.mode !== 'count') return;
  const attr = ATTRS[state.aIdx], key = rig.userData.key, s = SOLIDS[key];
  const total = s[KEY_OF[attr]], got = caughtCount();
  if (got < total) {
    wrong();
    let t = 'ما زال هناك شيء لم تعدّه. اسحب المجسم لتراه من كل الجهات.';
    if (attr === 'face') {
      if (state.wrongInRound >= 2) { t += ' تلميح: انظر إلى العنصر الذي يومض.'; hintMissing(); }
    } else if (state.wrongInRound >= 3 && !rig.userData.revealed) t += revealMissing(attr);
    say(t, 'bad');
    return;
  }
  sfx.win();
  (state.rec[key] = state.rec[key] || {})[attr] = total;
  state.mode = 'count-done';
  let text = 'أحسنت! ' + has(s, attr) + '.' + (EXTRA[key + '-' + attr] || '');
  const lastAttr = state.aIdx === 2, lastSolid = state.cIdx === COUNT_ORDER.length - 1;
  if (lastAttr && key === 'cone') {
    text += ' قارن الآن بين الأسطوانة والمخروط: للأسطوانة وجهان ولا رأس لها، وللمخروط وجه واحد ورأس واحد. تحدث بكلماتك عن الفرق بينهما.';
  } else if (lastAttr && key === 'prism') {
    text += ' للمكعب ولمتوازي المستطيلات العدد نفسه من الأوجه والأحرف والرؤوس.';
  }
  say(text, 'good');
  const label = !lastAttr ? 'التالي: عدّ ' + ATTR_NAME[ATTRS[state.aIdx + 1]] : (lastSolid ? 'اعرض جدول أعدادي' : 'المجسم التالي');
  setBtn(label, () => {
    if (!lastAttr) { state.aIdx++; beginAttr(false); }
    else if (!lastSolid) { state.cIdx++; startSolid(); }
    else endCount();
  });
}
function endCount() {
  state.mode = 'count-end';
  $('counter').textContent = '';
  fillTable($('tableRows'), false);
  $('tableWrap').classList.remove('hidden');
  say('أنهيتَ عدّ المجسمات الستة. اكتب أعدادك في جدول التسجيل في الكتاب، ثم ابدأ التصنيف. يمكنك فتح جدولك بزر جدولي في أي وقت.', 'good');
  setBtn('ابدأ تصنيف المجسمات', startClassify);
}

/* ---------- المرحلة ٢: التصنيف في مجموعات ---------- */
const ROUNDS = [
  { attr: 'face', title: 'بحسب عدد الأوجه', groups: [
    { label: '٦ أوجه', test: (s) => s.F === 6 },
    { label: 'أقل من ٦ أوجه', test: (s) => s.F < 6 }] },
  { attr: 'edge', title: 'بحسب عدد الأحرف', groups: [
    { label: '١٢ حرفاً', test: (s) => s.E === 12 },
    { label: '٨ أحرف', test: (s) => s.E === 8 },
    { label: 'بلا أحرف', test: (s) => s.E === 0 }] },
  { attr: 'vertex', title: 'بحسب عدد الرؤوس', groups: [
    { label: '٨ رؤوس', test: (s) => s.V === 8 },
    { label: '٥ رؤوس', test: (s) => s.V === 5 },
    { label: 'رأس واحد', test: (s) => s.V === 1 },
    { label: 'بلا رؤوس', test: (s) => s.V === 0 }] },
];
async function startClassify() {
  if (xr.active) await endXR(); // التصنيف لوحة على الشاشة، فينتهي الواقع المعزز هنا
  $('recenter').classList.add('hidden');
  $('tableWrap').classList.add('hidden');
  state.phase = 'classify'; state.rIdx = 0;
  startClassRound();
}
function startClassRound() {
  const R = ROUNDS[state.rIdx];
  clearScene();
  state.mode = 'classify'; state.wrongInRound = 0;
  state.wrongBySolid = {};
  groups = R.groups.map((g) => {
    const el = document.createElement('div');
    el.className = 'group';
    const lb = document.createElement('span'); lb.className = 'gl'; lb.textContent = g.label;
    el.appendChild(lb);
    $('groups').appendChild(el);
    const o = { ...g, el, items: [], cap: TABLE_ORDER.filter((k) => g.test(SOLIDS[k])).length, rect: null };
    el.addEventListener('click', () => { if (state.selected && state.mode === 'classify') tryPlace(state.selected, o); });
    return o;
  });
  classRigs = shuffle(TABLE_ORDER).map((k) => {
    const r = makeRig(k);
    r.rotation.set(0.45, 0.5, 0);
    world.add(r);
    const el = document.createElement('div');
    el.className = 'label'; el.textContent = SOLIDS[k].name;
    $('labels').appendChild(el);
    r.userData.labelEl = el;
    return r;
  });
  $('stage').textContent = 'التصنيف ' + num(state.rIdx + 1) + ' من ' + num(3);
  updateClassCounter();
  say('صنّف المجسمات ' + R.title + '. اسحب كل مجسم إلى مجموعته، أو المس المجسم ثم المس مجموعته. ' + (state.rIdx === 0 ? 'يمكنك فتح جدولك بزر جدولي.' : 'فكّر في العدد.'));
  setBtn(null);
  layoutClassify();
  classRigs.forEach(snapRig);
}
function updateClassCounter() {
  const n = classRigs.filter((r) => r.userData.placed).length;
  $('counter').textContent = 'وضعت: ' + num(n) + ' من ' + num(classRigs.length);
}
function selectRig(rg) {
  if (!rg || rg.userData.placed) return;
  state.selected = rg;
  classRigs.forEach((r) => r.userData.labelEl.classList.toggle('sel', r === rg));
  rg.userData.pulse = 1; sfx.tick();
}
function tryPlace(rg, g) {
  const R = ROUNDS[state.rIdx], key = rg.userData.key, s = SOLIDS[key];
  if (rg.userData.placed) return;
  if (g.test(s)) {
    rg.userData.placed = g; g.items.push(rg);
    rg.userData.labelEl.classList.add('small'); rg.userData.labelEl.classList.remove('sel');
    state.selected = null;
    sfx.good(); rg.userData.pulse = 1;
    const c = rg.userData;
    pop('صحيح', c.cx, c.cy, false);
    say(has(s, R.attr) + '، ف' + (s.fem ? 'مكانها' : 'مكانه') + ' في مجموعة ' + g.label + '.', 'good');
    updateClassCounter();
    layoutClassify();
    if (classRigs.every((r) => r.userData.placed)) setTimeout(finishClassRound, 700);
  } else {
    wrong();
    state.wrongBySolid[key] = (state.wrongBySolid[key] || 0) + 1;
    rg.userData.shake = 1; rg.userData.dragging = false;
    const c = rg.userData;
    pop('جرّب مرة أخرى', c.cx, c.cy, true);
    let t = has(s, R.attr) + '، وهذه المجموعة ليست ' + (s.fem ? 'لها' : 'له') + '. عدّ مرة أخرى وجرّب مجموعة أخرى.';
    if (state.wrongBySolid[key] >= 2) {
      t += ' تلميح: انظر إلى المجموعة التي تومض.';
      state.hints++;
      const right = groups.find((q) => q.test(s));
      right.el.classList.remove('hint'); void right.el.offsetWidth; right.el.classList.add('hint');
    }
    say(t, 'bad');
    layoutClassify();
  }
}
function finishClassRound() {
  sfx.win();
  state.mode = 'classify-done';
  const R = ROUNDS[state.rIdx];
  const parts = groups.map((g) => g.label + ': ' + g.items.map((r) => SOLIDS[r.userData.key].name).join('، '));
  say('أحسنت! صنّفتَ المجسمات ' + R.title + '. ' + parts.join('. ') + '. اشرح بكلماتك لماذا وُضع كل مجسم في مجموعته.', 'good');
  const last = state.rIdx === ROUNDS.length - 1;
  setBtn(last ? 'أنهِ المختبر' : 'التصنيف التالي', () => (last ? startDone() : (state.rIdx++, startClassRound())));
}

/* ---------- النهاية ---------- */
function startDone() {
  state.phase = 'done'; state.mode = 'done';
  const w = state.mistakes;
  const nStars = w <= 6 ? 3 : w <= 14 ? 2 : 1;
  $('stars').textContent = '★'.repeat(nStars) + '☆'.repeat(3 - nStars);
  $('doneText').textContent = 'عددت أوجه المجسمات الستة وأحرفها ورؤوسها، وصنّفتها في مجموعات بحسب الأعداد.';
  fillTable($('doneRows'), false);
  $('done').classList.remove('hidden');
  $('card').classList.add('hidden');
  $('hud').classList.add('hidden');
  try { window.parent.postMessage({ type: 'solid-lab-done', stars: nStars, mistakes: w, hints: state.hints }, '*'); } catch (e) { /* لا شيء */ }
}
$('again').addEventListener('click', async () => {
  $('done').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('card').classList.remove('hidden');
  state.mistakes = 0; state.hints = 0;
  if (view === 'xr') { // جلسة جديدة تحتاج لمسة جديدة من التلميذ
    const ok = await startXR();
    if (!ok) view = 'screen';
  }
  $('recenter').classList.toggle('hidden', view !== 'gyro');
  startCount();
});

/* ---------- اللمس: نقرة للعدّ أو الاختيار، سحب للتدوير أو للنقل ---------- */
const ray = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let drag = null;
function nearestUnplaced(x, y) {
  let best = null, bd = 1e9;
  for (const r of classRigs) {
    const u = r.userData;
    if (u.placed) continue;
    const d = Math.hypot(u.cx - x, u.cy - y);
    if (d < u.cd * 0.62 && d < bd) { best = r; bd = d; }
  }
  return best;
}
function groupAt(x, y) {
  for (const el of document.elementsFromPoint(x, y)) {
    const g = groups.find((q) => q.el === el || q.el.contains(el));
    if (g) return g;
  }
  return null;
}
const touch = $('touch');
const ptrs = new Map();
let pinch = null;
const dist2 = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
function rotateRig(dx, dy) {
  const u = rig.userData;
  if (xr.active) { // تدوير حول المحور الرأسي ثم حول يمين الكاميرا
    _q.setFromAxisAngle(Y_AXIS, dx * 0.012);
    _v.setFromMatrixColumn(xrCam().matrixWorld, 0).normalize();
    _q2.setFromAxisAngle(_v, dy * 0.012);
    u.qUser.premultiply(_q).premultiply(_q2);
  } else {
    u.qUser.premultiply(_q.setFromEuler(_e.set(dy * 0.012, dx * 0.012, 0, 'XYZ')));
  }
}
touch.addEventListener('beforexrselect', (e) => e.preventDefault());
touch.addEventListener('pointerdown', (e) => {
  try { touch.setPointerCapture(e.pointerId); } catch (err) { /* لا شيء */ }
  ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (ptrs.size === 2) {
    if (drag) { drag.pinched = true; if (drag.rig) { drag.rig.userData.dragging = false; drag.rig = null; layoutClassify(); } }
    if (rig && state.mode.startsWith('count')) pinch = { d0: Math.max(dist2(), 1), s0: rig.userData.us };
    return;
  }
  if (ptrs.size > 2) return;
  drag = { lx: e.clientX, ly: e.clientY, moved: 0, rig: null, dragging: false, pinched: false };
  if (rig) rig.userData.spin = false;
  if (state.mode === 'classify') drag.rig = nearestUnplaced(e.clientX, e.clientY);
});
touch.addEventListener('pointermove', (e) => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && ptrs.size >= 2) {
    rig.userData.us = Math.min(3, Math.max(0.4, pinch.s0 * dist2() / pinch.d0));
    return;
  }
  if (!drag || drag.pinched) return;
  const dx = e.clientX - drag.lx, dy = e.clientY - drag.ly;
  drag.lx = e.clientX; drag.ly = e.clientY;
  drag.moved += Math.abs(dx) + Math.abs(dy);
  if (drag.rig) {
    if (drag.moved > 12 && !drag.dragging) { drag.dragging = true; drag.rig.userData.dragging = true; selectRig(drag.rig); }
    if (drag.dragging) {
      const u = drag.rig.userData;
      u.cx = u.tx = e.clientX; u.cy = u.ty = e.clientY - 30;
      const g = groupAt(e.clientX, e.clientY);
      groups.forEach((q) => q.el.classList.toggle('over', q === g));
    }
    return;
  }
  if (rig && drag.moved > 8 && ['count', 'count-done'].includes(state.mode) && !(xr.active && !xr.placed)) rotateRig(dx, dy);
});
function pointerEnd(e, cancelled) {
  ptrs.delete(e.pointerId);
  if (ptrs.size < 2) pinch = null;
  if (ptrs.size > 0) return;
  const d = drag; drag = null;
  groups.forEach((q) => q.el.classList.remove('over'));
  if (!d) return;
  if (cancelled) { if (d.rig) { d.rig.userData.dragging = false; layoutClassify(); } return; }
  if (d.pinched) return;
  if (d.rig) {
    if (d.dragging) {
      d.rig.userData.dragging = false;
      const g = groupAt(e.clientX, e.clientY);
      if (g && state.mode === 'classify') tryPlace(d.rig, g); else layoutClassify();
    } else selectRig(d.rig);
    return;
  }
  if (d.moved > 10) return;
  handleTap(e.clientX, e.clientY);
}
touch.addEventListener('pointerup', (e) => pointerEnd(e, false));
touch.addEventListener('pointercancel', (e) => pointerEnd(e, true));
touch.addEventListener('wheel', (e) => {
  if (!rig || !state.mode.startsWith('count')) return;
  e.preventDefault();
  rig.userData.us = Math.min(3, Math.max(0.4, rig.userData.us * (e.deltaY < 0 ? 1.1 : 0.9)));
}, { passive: false });

// يحدد ما لُمس في المجسم: وجه أو حرف أو رأس، مع تفضيل الأقرب إلى الكاميرا
function pickRig(r, attr) {
  const meshHit = ray.intersectObject(r.userData.mesh, false)[0];
  let pHit = null;
  if (attr === 'edge' || attr === 'vertex') pHit = ray.intersectObjects(r.userData.proxies[attr], false)[0] || null;
  if (pHit && (!meshHit || pHit.distance <= meshHit.distance + 0.25 * r.scale.x)) return { type: attr, item: pHit.object.userData.item };
  if (meshHit) {
    const idx = meshHit.face.materialIndex || 0;
    return { type: 'face', item: r.userData.items.face.find((f) => f.idx === idx) };
  }
  return null;
}
function handleTap(x, y) {
  if (xr.active && !xr.placed) { placeXR(); return; }
  if (state.mode !== 'count' || !rig) return;
  ndc.set((x / W) * 2 - 1, -(y / H) * 2 + 1);
  const cam = xr.active ? xrCam() : camera;
  cam.updateMatrixWorld();
  // نبني الشعاع يدوياً: كاميرا الواقع المعزز ليست كاميرا عادية
  ray.ray.origin.setFromMatrixPosition(cam.matrixWorld);
  ray.ray.direction.set(ndc.x, ndc.y, 0.5).unproject(cam).sub(ray.ray.origin).normalize();
  rig.updateMatrixWorld(true);
  const res = pickRig(rig, ATTRS[state.aIdx]);
  if (res) onCountTap(res, x, y);
}

/* ---------- حلقة الرسم ---------- */
let lastT = performance.now(), elapsed = 0;
function snapRig(r) { const u = r.userData; u.cx = u.tx; u.cy = u.ty; u.cd = u.td; }
function animateItems(r, now) {
  for (const a of ['face', 'edge', 'vertex']) for (const it of r.userData.items[a]) {
    if (it.caught) {
      if (it.pulse > 0) { it.pulse = Math.max(0, it.pulse - 0.03); it.mat.emissiveIntensity = 0.7 + Math.sin(it.pulse * 12) * 0.3; }
    } else if (it.hintUntil && now < it.hintUntil) {
      it.mat.emissive.setHex(0x2a7fff); it.mat.emissiveIntensity = 0.5 + 0.5 * Math.sin(now / 120);
    } else if (it.hintUntil) {
      it.hintUntil = 0; it.mat.emissive.setHex(0x000000); it.mat.emissiveIntensity = 1;
    }
  }
}
function applyRig(r, dt, t, bob) {
  const u = r.userData, k = Math.min(1, dt * 10);
  u.cx += (u.tx - u.cx) * k; u.cy += (u.ty - u.cy) * k; u.cd += (u.td - u.cd) * k;
  let s = (u.cd * worldPerPx) / D0;
  if (u.pulse > 0) { s *= 1 + Math.sin(u.pulse * Math.PI * 4) * 0.08 * Math.min(u.pulse, 1); u.pulse = Math.max(0, u.pulse - dt * 0.8); }
  let sx = 0;
  if (u.shake > 0) { sx = Math.sin(t * 60) * 12 * u.shake; u.shake = Math.max(0, u.shake - dt * 3); }
  r.scale.setScalar(s);
  r.position.set((u.cx + sx - W / 2) * worldPerPx, -(u.cy + (bob ? Math.sin(t * 1.3) * 3 : 0) - H / 2) * worldPerPx, 0);
}
function updateLabel(r) {
  const u = r.userData, el = u.labelEl;
  if (!el) return;
  el.style.left = u.cx + 'px';
  el.style.top = (u.cy + u.cd * 0.42) + 'px';
}
// وضع الواقع المعزز: المجسم ثابت في العالم الحقيقي فوق الجذر، ويتغير حجمه بإصبعين فقط
function applyCountRigXR(r) {
  const u = r.userData, k = XR_SIZE * u.us;
  r.scale.setScalar(k / D0);
  r.position.set(0, k / 2, 0);
  r.quaternion.copy(u.qUser);
  r.visible = xr.placed;
}
function updateLabelXR(r) {
  const u = r.userData, el = u.labelEl;
  if (!el) return;
  if (!xr.placed) { el.style.display = 'none'; return; }
  const c = xrCam(); c.updateMatrixWorld();
  r.getWorldPosition(_v);
  const p = _v.clone().project(c);
  const up = new THREE.Vector3().setFromMatrixColumn(c.matrixWorld, 1);
  const p2 = _v.clone().addScaledVector(up, (XR_SIZE * u.us) / 2).project(c);
  const rpx = Math.abs(p2.y - p.y) / 2 * H;
  const ok = p.z < 1 && Math.abs(p.x) < 1.2 && Math.abs(p.y) < 1.2;
  el.style.display = ok ? '' : 'none';
  el.style.left = ((p.x + 1) / 2 * W) + 'px';
  el.style.top = ((1 - p.y) / 2 * H + rpx + 8) + 'px';
}
function frame(_t, xrFrame) {
  const now = performance.now(), dt = Math.min((now - lastT) / 1000, 0.05);
  lastT = now; elapsed += dt;
  const t = elapsed;
  if (xr.active && xrFrame && xr.hitSource && !xr.placed) {
    const res = xrFrame.getHitTestResults(xr.hitSource);
    const pose = res.length ? res[0].getPose(xr.refSpace) : null;
    if (pose) { xr.reticle.visible = true; xr.reticle.matrix.fromArray(pose.transform.matrix); } else xr.reticle.visible = false;
  }
  if (rig) {
    animateItems(rig, now);
    if (xr.active) { applyCountRigXR(rig); updateLabelXR(rig); }
    else {
      const u = rig.userData;
      u.td = u.tdBase * u.us;
      rig.quaternion.copy(orbitQuat(_q)).multiply(u.qUser);
      applyRig(rig, dt, t, true);
      updateLabel(rig);
    }
  }
  for (const r of classRigs) {
    if (!r.userData.dragging) r.rotation.y += dt * 0.5;
    applyRig(r, dt, t, !r.userData.placed && !r.userData.dragging);
    updateLabel(r);
  }
  renderer.render(scene, camera);
}

/* ---------- جلسة الواقع المعزز (WebXR) ---------- */
function placeXR() {
  const c = xrCam(); c.updateMatrixWorld();
  if (xr.reticle.visible) xr.root.position.setFromMatrixPosition(xr.reticle.matrix);
  else { // لم يُكتشف سطح: نضعه أمام الكاميرا بمسافة متر وتحت مستوى العين
    const f = new THREE.Vector3(0, 0, -1).transformDirection(c.matrixWorld);
    f.y = 0; if (f.lengthSq() < 1e-4) f.set(0, 0, -1); f.normalize();
    const p = new THREE.Vector3().setFromMatrixPosition(c.matrixWorld);
    xr.root.position.copy(p).addScaledVector(f, 1.0); xr.root.position.y = p.y - 0.5;
  }
  xr.placed = true; xr.reticle.visible = false;
  sfx.good();
  if (rig) { rig.visible = true; }
  $('recenter').textContent = 'أعد التثبيت';
  $('recenter').classList.remove('hidden');
  if (state.mode === 'count') { say(state.ask); setBtn('انتهيت', finishAttr); }
}
function replaceXR() {
  xr.placed = false; xr.reticle.visible = false;
  if (rig) { rig.visible = false; if (rig.userData.labelEl) rig.userData.labelEl.style.display = 'none'; }
  $('recenter').classList.add('hidden');
  if (state.mode === 'count') { say(PLACE_MSG); setBtn(null); }
}
async function startXR() {
  try {
    const session = await navigator.xr.requestSession('immersive-ar', {
      requiredFeatures: ['hit-test'], optionalFeatures: ['dom-overlay'], domOverlay: { root: $('ui') },
    });
    // بلا طبقة DOM لا تظهر أزرار النشاط داخل الواقع المعزز، فلا نكمل
    if (!session.domOverlayState && !TEST) { await session.end().catch(() => {}); return false; }
    renderer.xr.setReferenceSpaceType('local');
    await renderer.xr.setSession(session);
    xr.session = session; xr.active = true; xr.placed = false;
    document.documentElement.classList.add('xr');
    xr.refSpace = renderer.xr.getReferenceSpace();
    const viewer = await session.requestReferenceSpace('viewer');
    xr.hitSource = await session.requestHitTestSource({ space: viewer });
    session.addEventListener('end', onXrEnd);
    return true;
  } catch (e) {
    console.warn('xr failed', e);
    try { if (xr.session) await xr.session.end(); } catch (e2) { /* لا شيء */ }
    onXrEnd();
    return false;
  }
}
function onXrEnd() {
  const was = xr.active;
  xr.active = false; xr.session = null; xr.hitSource = null; xr.placed = false; xr.reticle.visible = false;
  document.documentElement.classList.remove('xr');
  camera.position.set(0, 0, CAM_Z); camera.quaternion.identity(); camera.updateMatrixWorld();
  resize();
  if (!was) return;
  $('recenter').classList.add('hidden');
  if (rig) { world.add(rig); rig.visible = true; if (rig.userData.labelEl) rig.userData.labelEl.style.display = ''; layout(); snapRig(rig); }
  if (state.phase === 'count' && state.mode.startsWith('count') && view === 'xr') { view = 'screen'; say('انتهى الواقع المعزز، فتابع العدّ على الشاشة. ' + (state.ask || '')); }
}
function endXR() {
  return new Promise((res) => {
    if (!xr.session) { res(); return; }
    xr.session.addEventListener('end', () => res(), { once: true });
    xr.session.end().catch(() => res());
    setTimeout(res, 1500);
  });
}

/* ---------- الانطلاق ---------- */
function begin(mode) {
  view = mode;
  $('start').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('card').classList.remove('hidden');
  $('recenter').textContent = 'ثبّت من جديد';
  $('recenter').classList.toggle('hidden', mode !== 'gyro');
  try { beep([440], 0.05); } catch (e) { /* لا شيء */ }
  state.mistakes = 0; state.hints = 0;
  resize();
  startCount();
}
async function askOrientation() {
  try {
    if (typeof DeviceOrientationEvent !== 'undefined' && DeviceOrientationEvent.requestPermission) {
      if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return false;
    }
    gyro.on = true; gyro.q0 = null; gyro.got = false;
    window.addEventListener('deviceorientation', onOrient);
    return true;
  } catch (e) { return false; }
}
$('startXr').addEventListener('click', async () => {
  const ok = await startXR();
  if (ok) begin('xr');
  else $('capMsg').textContent = 'تعذّر تشغيل الواقع المعزز على هذا الجهاز. اضغط ادخل المختبر مع الكاميرا بدلاً من ذلك.';
});
$('startCam').addEventListener('click', async () => {
  const gy = await askOrientation();
  const ok = await startCamera();
  if (!(ok && gy)) { gyro.on = false; window.removeEventListener('deviceorientation', onOrient); }
  begin(ok && gy ? 'gyro' : 'screen');
  if (!ok) say('تعذّرت الكاميرا، فسندخل المختبر على خلفية ملونة. اسمح للمتصفح باستعمال الكاميرا إن أردت. ' + msg.textContent);
  else if (!gy) say('لم يُسمح بقراءة دوران الجهاز، فيبقى المجسم أمامك ويمكنك تدويره بإصبعك. ' + msg.textContent);
  else setTimeout(() => { if (!gyro.got && state.mode === 'count') say('جهازك لا يرسل بيانات الدوران، فدوّر المجسم بإصبعك. ' + msg.textContent); }, 3000);
});
$('startNoCam').addEventListener('click', () => begin('screen'));
$('recenter').addEventListener('click', () => {
  if (view === 'xr') replaceXR();
  else if (view === 'gyro' && rig) { gyro.q0 = null; rig.userData.us = 1; rig.userData.qUser.setFromEuler(new THREE.Euler(0.5, 0.6, 0)); }
});
// ما يدعمه الجهاز يحدد الأزرار والرسالة
(async () => {
  try { xr.supported = !!(navigator.xr && (await navigator.xr.isSessionSupported('immersive-ar'))); } catch (e) { xr.supported = false; }
  const cap = $('capMsg');
  if (xr.supported) {
    $('startXr').classList.remove('hidden');
    $('startCam').classList.add('alt');
    cap.textContent = 'جهازك يدعم الواقع المعزز: يُثبَّت المجسم على سطح أمامك، فتمشي حوله وتراه من كل الجهات.';
  } else if (matchMedia('(pointer:coarse)').matches) {
    $('startCam').classList.remove('alt');
    cap.textContent = 'متصفح جهازك لا يدعم تثبيت المجسم في المكان (مثل الآيفون). مع الكاميرا يظهر المجسم أمامك، وحين تحرك جهازك حوله يتغير منظورك، لكنه لا يبقى ثابتاً في الغرفة. ولتجربة أقوى استعمل هاتف أندرويد بمتصفح Chrome.';
  } else {
    cap.textContent = 'على الحاسوب يظهر المجسم على الشاشة: اسحب لتدويره، وكبّره بعجلة الفأرة.';
  }
})();
window.addEventListener('error', () => {
  try { say('حدثت مشكلة صغيرة. حدّث الصفحة بالضغط على Ctrl وF5 معاً.', 'bad'); } catch (e) { /* لا شيء */ }
});

resize();
renderer.setAnimationLoop(frame);
window.__labReady = true;

// واجهة للاختبار الآلي فقط (?test)
if (TEST) {
  window.__THREE = THREE;
  window.__t = {
    state, SOLIDS, ROUNDS, COUNT_ORDER, TABLE_ORDER, camera, xr, gyro, begin, startXR, startClassify, xrCam, renderer, THREE, get view() { return view; }, get rig2() { return rig; },
    jump(ci, ai) { state.phase = 'count'; state.cIdx = ci; startSolid(); state.aIdx = ai; beginAttr(false); },
    get rig() { return rig; }, get classRigs() { return classRigs; }, get groups() { return groups; },
    project(obj, local) {
      const v = (local || new THREE.Vector3()).clone();
      const cam = xr.active ? xrCam() : camera; cam.updateMatrixWorld();
      obj.updateWorldMatrix(true, false); obj.localToWorld(v); v.project(cam);
      return [(v.x + 1) / 2 * innerWidth, (1 - v.y) / 2 * innerHeight];
    },
  };
}
