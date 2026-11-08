
/* ============================================================
   玻璃立方微景观 · Glass Diorama
   ------------------------------------------------------------
   浮空圆形岛 + 雪山瀑布 + 池塘森林 + 悬空发光云，
   封存在一个透明玻璃方盒里。
   ============================================================ */
(function () {
  'use strict';

  const T = globalThis.THREE;
  const OrbitControls = globalThis.OrbitControls;

  /* ---------- 0. 基础工具 ---------- */
  const TAU = Math.PI * 2;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  };
  const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
  function rng(seed) {
    let s = seed >>> 0;
    return function () {
      s = (s + 0x6d2b79f5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const R = rng(20261017);

  // 3D simplex noise（短版）
  const Noise = (function () {
    const grad3 = [
      [1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0],
      [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1],
      [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1],
    ];
    const perm = new Uint8Array(512);
    const p = new Uint8Array(256);
    const nr = rng(7);
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = Math.floor(nr() * (i + 1));
      const t = p[i]; p[i] = p[j]; p[j] = t;
    }
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const F3 = 1 / 3, G3 = 1 / 6;
    return function noise3(xin, yin, zin) {
      let n0, n1, n2, n3;
      const s = (xin + yin + zin) * F3;
      const i = Math.floor(xin + s), j = Math.floor(yin + s), k = Math.floor(zin + s);
      const t = (i + j + k) * G3;
      const x0 = xin - (i - t), y0 = yin - (j - t), z0 = zin - (k - t);
      let i1, j1, k1, i2, j2, k2;
      if (x0 >= y0) {
        if (y0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
        else if (x0 >= z0) { i1 = 1; j1 = 0; k1 = 0; i2 = 1; j2 = 0; k2 = 1; }
        else { i1 = 0; j1 = 0; k1 = 1; i2 = 1; j2 = 0; k2 = 1; }
      } else {
        if (y0 < z0) { i1 = 0; j1 = 0; k1 = 1; i2 = 0; j2 = 1; k2 = 1; }
        else if (x0 < z0) { i1 = 0; j1 = 1; k1 = 0; i2 = 0; j2 = 1; k2 = 1; }
        else { i1 = 0; j1 = 1; k1 = 0; i2 = 1; j2 = 1; k2 = 0; }
      }
      const x1 = x0 - i1 + G3, y1 = y0 - j1 + G3, z1 = z0 - k1 + G3;
      const x2 = x0 - i2 + 2 * G3, y2 = y0 - j2 + 2 * G3, z2 = z0 - k2 + 2 * G3;
      const x3 = x0 - 1 + 3 * G3, y3 = y0 - 1 + 3 * G3, z3 = z0 - 1 + 3 * G3;
      const ii = i & 255, jj = j & 255, kk = k & 255;
      let t0 = 0.6 - x0 * x0 - y0 * y0 - z0 * z0;
      if (t0 < 0) n0 = 0; else {
        const gi = perm[ii + perm[jj + perm[kk]]] % 12;
        const g = grad3[gi];
        t0 *= t0; n0 = t0 * t0 * (g[0] * x0 + g[1] * y0 + g[2] * z0);
      }
      let t1 = 0.6 - x1 * x1 - y1 * y1 - z1 * z1;
      if (t1 < 0) n1 = 0; else {
        const gi = perm[ii + i1 + perm[jj + j1 + perm[kk + k1]]] % 12;
        const g = grad3[gi];
        t1 *= t1; n1 = t1 * t1 * (g[0] * x1 + g[1] * y1 + g[2] * z1);
      }
      let t2 = 0.6 - x2 * x2 - y2 * y2 - z2 * z2;
      if (t2 < 0) n2 = 0; else {
        const gi = perm[ii + i2 + perm[jj + j2 + perm[kk + k2]]] % 12;
        const g = grad3[gi];
        t2 *= t2; n2 = t2 * t2 * (g[0] * x2 + g[1] * y2 + g[2] * z2);
      }
      let t3 = 0.6 - x3 * x3 - y3 * y3 - z3 * z3;
      if (t3 < 0) n3 = 0; else {
        const gi = perm[ii + 1 + perm[jj + 1 + perm[kk + 1]]] % 12;
        const g = grad3[gi];
        t3 *= t3; n3 = t3 * t3 * (g[0] * x3 + g[1] * y3 + g[2] * z3);
      }
      return 32 * (n0 + n1 + n2 + n3);
    };
  })();
  const fbm = (x, y, z, oct = 4) => {
    let v = 0, a = 0.5, f = 1;
    for (let i = 0; i < oct; i++) { v += a * Noise(x * f, y * f, z * f); f *= 2.03; a *= 0.5; }
    return v;
  };

/* ---------- 1. 世界常量 ---------- */
  const WORLD = {
    baseY: -1.45,        // 岛底（悬空）
    radius: 1.72,        // 岛半径
    ground: 0.0,         // 草地基准高度
    boxHalf: 2.55,       // 玻璃方盒半边长
    boxBottom: -2.55,    // 方盒底面
  };
  const peakCenter = new T.Vector3(-0.36, 0, -0.32);
  const pondCenter = new T.Vector3(0.56, 0, 0.54);

/* ---------- 2. 地形高度函数（其他模块共用） ---------- */
  const Terrain = (function () {
    // 地面：只做柔和的丘陵起伏（山体交给独立的岩石尖峰网格）
    const m1 = { x: peakCenter.x, z: peakCenter.z, h: 0.16, r: 1.05 };
    const m2 = { x: 0.20, z: -0.60, h: 0.30, r: 0.52 };
    const m3 = { x: -0.92, z: 0.14, h: 0.26, r: 0.54 };
    const m4 = { x: -0.58, z: 0.50, h: 0.17, r: 0.37 };
    const m5 = { x: 0.06, z: 0.10, h: 0.13, r: 0.34 };

    function hill(dx, dz, h, r, p) {
      const d = Math.sqrt(dx * dx + dz * dz) / r;
      if (d > 1) return 0;
      return h * Math.pow(1 - d, p === undefined ? 1.3 : p);
    }

    const pondR = 0.58;
    function pondDepth(x, z) {
      const d = Math.hypot(x - pondCenter.x, z - pondCenter.z) / pondR;
      if (d > 1.4) return 0;
      return -0.17 * smoothstep(1.4, 0.2, d);
    }

    function height(x, z) {
      let y = 0.012;
      y += 0.058 * fbm(x * 1.6 + 11.3, 0.4, z * 1.6 - 4.1, 3);
      y += 0.030 * fbm(x * 3.6 + 21.0, 1.7, z * 3.6 - 9.0, 2);
      y += hill(x - m1.x, z - m1.z, m1.h, m1.r, 1.5);
      y += hill(x - m2.x, z - m2.z, m2.h, m2.r, 1.5);
      y += hill(x - m3.x, z - m3.z, m3.h, m3.r, 1.5);
      y += hill(x - m4.x, z - m4.z, m4.h, m4.r, 1.5);
      y += hill(x - m5.x, z - m5.z, m5.h, m5.r, 1.5);
      y += pondDepth(x, z);
      const rr = Math.hypot(x, z) / WORLD.radius;
      y *= 1 - 0.28 * smoothstep(0.74, 1.0, rr);
      return y;
    }

    function radiusAt(theta) {
      return WORLD.radius * (1 + 0.042 * Noise(Math.cos(theta) * 1.7, 0.33, Math.sin(theta) * 1.7));
    }

    function normalAt(x, z, e) {
      e = e || 0.012;
      const hL = height(x - e, z), hR = height(x + e, z);
      const hD = height(x, z - e), hU = height(x, z + e);
      return new T.Vector3(hL - hR, 2 * e, hD - hU).normalize();
    }

    function snowAmount(x, z, y, ny) {
      const n = fbm(x * 6.5 + 40, 3.1, z * 6.5, 2);
      const line = 1.28 + n * 0.16;
      let s = smoothstep(line, line + 0.28, y);
      s *= lerp(0.6, 1.0, smoothstep(0.35, 0.85, ny));
      return clamp(s, 0, 1);
    }

    return { height, radiusAt, normalAt, snowAmount, pondCenter, pondR, hills: [m1, m2, m3, m4, m5] };
  })();

  /* ---------- 2b. 岩石尖峰网格（低多边形切面山体） ---------- */
  const SPIRES = [
    // 主峰
    { x: -0.36, z: -0.30, baseY: 0.08, topY: 2.05, R0: 0.82, skew: 0.13, seed: 11, snowFrom: 0.46, twist: 0.34 },
    // 右后次峰
    { x: 0.34, z: -0.42, baseY: 0.05, topY: 1.18, R0: 0.50, skew: -0.08, seed: 27, snowFrom: 0.58, twist: -0.28 },
    // 左侧山脊
    { x: -0.92, z: 0.10, baseY: 0.03, topY: 0.92, R0: 0.46, skew: 0.05, seed: 43, snowFrom: 0.72, twist: 0.22 },
    // 前方小尖峰
    { x: -0.05, z: 0.20, baseY: 0.01, topY: 0.62, R0: 0.30, skew: 0.03, seed: 61, snowFrom: 0.80, twist: 0.16 },
  ];

  // 某座尖峰在半径 d 处的高度（解析近似）
  function spireHeightAt(s, d) {
    const v = 1 - Math.pow(clamp(d / s.R0, 0, 1), 1 / 1.12);
    return s.baseY + (s.topY - s.baseY) * v;
  }

  const surfaceAt = function (x, z) {
    let y = Terrain.height(x, z);
    for (let i = 0; i < SPIRES.length; i++) {
      const s = SPIRES[i];
      const d = Math.hypot(x - s.x, z - s.z);
      if (d < s.R0) y = Math.max(y, spireHeightAt(s, d));
    }
    return y;
  };
  // 瀑布路径（供植被避让），在 buildWaterfall 里填充
  let waterfallPath = null;

  /* ---------- 3. 渲染器 / 场景 / 相机 ---------- */
  const app = document.getElementById('app');
  const renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  renderer.toneMapping = T.NoToneMapping; // 交给后期做 ACES
  renderer.outputColorSpace = T.SRGBColorSpace;
  app.appendChild(renderer.domElement);

  const scene = new T.Scene();
  scene.fog = new T.FogExp2(0x060a12, 0.032);

  const camera = new T.PerspectiveCamera(26, window.innerWidth / window.innerHeight, 0.1, 100);
  const CAM_START = new T.Vector3(2.6, 5.4, 15.0);
  const CAM_END = new T.Vector3(3.15, 1.95, 8.55);
  camera.position.copy(CAM_START);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, 0.50, 0);
  controls.enableDamping = true;
  controls.dampingFactor = 0.055;
  controls.minDistance = 4.2;
  controls.maxDistance = 20;
  controls.minPolarAngle = Math.PI * 0.06;
  controls.maxPolarAngle = Math.PI * 0.56;
  controls.enablePan = false;
  controls.autoRotateSpeed = 0.3;
  controls.enabled = false; // 开场动画结束后启用

  /* ---------- 4. 灯光 ---------- */
  const hemi = new T.HemisphereLight(0x9dbcf0, 0x1c2618, 0.42);
  scene.add(hemi);

  const ambient = new T.AmbientLight(0x6d84b0, 0.16);
  scene.add(ambient);

  // 主光：左后上方冷白月光
  const key = new T.DirectionalLight(0xeaf2ff, 4.0);
  key.position.set(-4.6, 7.2, 3.4);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  const sc = key.shadow.camera;
  sc.left = -2.9; sc.right = 2.9; sc.top = 2.9; sc.bottom = -2.9; sc.near = 1.0; sc.far = 20;
  key.shadow.bias = -0.0016;
  key.shadow.normalBias = 0.055;
  key.shadow.radius = 1.4;
  scene.add(key);
  scene.add(key.target);

  // 补光：右前暖色，模拟罩外的一点温暖反光
  const fill = new T.DirectionalLight(0xffdcb8, 0.38);
  fill.position.set(5.0, 2.4, 4.0);
  scene.add(fill);

  // 云内部光源（给瀑布和山顶打亮）
  const cloudLight = new T.PointLight(0xfff2d8, 3.4, 7, 2);
  cloudLight.position.set(0.25, 2.0, 0.30);
  scene.add(cloudLight);

  // 水面反射的青色补光
  const pondLight = new T.PointLight(0x7fd4c8, 1.2, 2.6, 2);
  pondLight.position.set(pondCenter.x, 0.35, pondCenter.z);
  scene.add(pondLight);

  /* ---------- 5. 背景：深蓝夜空渐晕 ---------- */
  const skyUniforms = {
    uTop: { value: new T.Color(0x02040a) },
    uBottom: { value: new T.Color(0x0b1622) },
    uGlow: { value: new T.Color(0x24405c) },
    uGlowPos: { value: new T.Vector2(0.5, 0.62) },
  };
  const sky = new T.Mesh(
    new T.SphereGeometry(40, 32, 24),
    new T.ShaderMaterial({
      uniforms: skyUniforms,
      side: T.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */`
        varying vec3 vDir;
        void main(){
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uTop; uniform vec3 uBottom; uniform vec3 uGlow; uniform vec2 uGlowPos;
        varying vec3 vDir;
        void main(){
          float h = clamp(vDir.y * 0.5 + 0.5, 0.0, 1.0);
          vec3 col = mix(uBottom, uTop, smoothstep(0.25, 0.95, h));
          // 背后柔和的弥散辉光
          vec2 uv = vec2(vDir.x, vDir.y) * 0.5 + 0.5;
          float d = distance(uv, uGlowPos);
          col += uGlow * pow(clamp(1.0 - d * 1.25, 0.0, 1.0), 2.6) * 0.55;
          // 地面以下压暗
          col *= mix(0.35, 1.0, smoothstep(-0.55, 0.15, vDir.y));
          gl_FragColor = vec4(col, 1.0);
        }`,
    })
  );
  sky.frustumCulled = false;
  scene.add(sky);

  /* ---------- 6. 几何拼装缓冲 ---------- */
  // 把一堆小几何体（已应用 matrix）合并成一个 geometry
  class GeoBucket {
    constructor() { this.items = []; }
    push(geo, color, matrix) {
      const g = geo.index ? geo : geo;
      const c = geo.attributes.position.count;
      const col = new Float32Array(c * 3);
      const cc = new T.Color(color);
      for (let i = 0; i < c; i++) { col[i * 3] = cc.r; col[i * 3 + 1] = cc.g; col[i * 3 + 2] = cc.b; }
      const gg = g.clone();
      gg.setAttribute('color', new T.BufferAttribute(col, 3));
      if (matrix) gg.applyMatrix4(matrix);
      if (!gg.index) {
        const idx = new Uint32Array(c); for (let i = 0; i < c; i++) idx[i] = i;
        gg.setIndex(new T.BufferAttribute(idx, 1));
      }
      // 统一属性集合，便于合并
      for (const k of Object.keys(gg.attributes)) {
        if (k !== 'position' && k !== 'normal' && k !== 'color') gg.deleteAttribute(k);
      }
      this.items.push(gg);
      return this;
    }
    build() {
      if (!this.items.length) return null;
      const merged = mergeGeos(this.items);
      this.items.length = 0;
      return merged;
    }
  }

  function mergeGeos(list) {
    let totalV = 0, totalI = 0;
    for (const g of list) { totalV += g.attributes.position.count; totalI += g.index.count; }
    const pos = new Float32Array(totalV * 3);
    const nor = new Float32Array(totalV * 3);
    const col = new Float32Array(totalV * 3);
    const idx = totalV > 65535 ? new Uint32Array(totalI) : new Uint16Array(totalI);
    let vo = 0, io = 0;
    for (const g of list) {
      const p = g.attributes.position.array, n = g.attributes.normal.array, c = g.attributes.color.array;
      pos.set(p, vo * 3); nor.set(n, vo * 3); col.set(c, vo * 3);
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
      vo += g.attributes.position.count;
      io += gi.length;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('color', new T.BufferAttribute(col, 3));
    out.setIndex(new T.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  }

  // 清洗 NaN 法线：极少数退化三角形会让 computeVertexNormals 产出 NaN，进而整片渲染成黑块
  function sanitize(geo) {
    const n = geo.attributes.normal;
    if (n) {
      const a = n.array;
      let fixed = 0;
      for (let i = 0; i < a.length; i += 3) {
        const L2 = a[i] * a[i] + a[i + 1] * a[i + 1] + a[i + 2] * a[i + 2];
        if (!isFinite(L2) || L2 < 1e-12) { a[i] = 0; a[i + 1] = 1; a[i + 2] = 0; fixed++; }
        else {
          const L = Math.sqrt(L2);
          a[i] /= L; a[i + 1] /= L; a[i + 2] /= L;
        }
      }
      n.needsUpdate = true;
      geo.userData._fixedNormals = fixed;
    }
    const cAttr = geo.attributes.color;
    if (cAttr) {
      const ca = cAttr.array;
      for (let i = 0; i < ca.length; i++) if (!isFinite(ca[i])) ca[i] = 0.5;
      cAttr.needsUpdate = true;
    }
    const p = geo.attributes.position;
    if (p) {
      const pa = p.array;
      for (let i = 0; i < pa.length; i++) if (!isFinite(pa[i])) pa[i] = 0;
      p.needsUpdate = true;
    }
    return geo;
  }

  function hash2(a, b) {
    const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453123;
    return s - Math.floor(s);
  }

  const M4 = new T.Matrix4();
  const Q = new T.Quaternion();
  const V3 = new T.Vector3();
  const E = new T.Euler();
  function TRS(x, y, z, rx, ry, rz, sx, sy, sz) {
    Q.setFromEuler(E.set(rx || 0, ry || 0, rz || 0));
    return new T.Matrix4().compose(new T.Vector3(x, y, z), Q.clone(), new T.Vector3(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz));
  }

  /* ---------- 7. 岛屿主体 ---------- */
  const islandGroup = new T.Group();
  scene.add(islandGroup);

  const PALETTE = {
    grassHi: new T.Color(0x4f7d3c),
    grassLo: new T.Color(0x2c4f27),
    grassDry: new T.Color(0x8a9a4e),
    soil: new T.Color(0x5a3b26),
    soilDeep: new T.Color(0x2b1a12),
    rockLight: new T.Color(0x8e8b84),
    rockMid: new T.Color(0x5d5b56),
    rockDark: new T.Color(0x33333a),
    rockMoss: new T.Color(0x44513f),
    snow: new T.Color(0xdfe9f2),
    snowShade: new T.Color(0xa9bccf),
    rockShade: new T.Color(0x2b3550),
    pineDark: new T.Color(0x112e1f),
    pineMid: new T.Color(0x1a4529),
    pineLight: new T.Color(0x265c33),
    leafA: new T.Color(0x1c4c26),
    leafB: new T.Color(0x2d5c29),
    leafC: new T.Color(0x193f32),
    trunk: new T.Color(0x4a3120),
    fruit: new T.Color(0xd9741f),
    water: new T.Color(0x2b6f75),
  };

  function buildIslandSurface() {
    // 极坐标网格生成岛面
    const RINGS = 96, SEG = 150;
    const positions = [], colors = [], indices = [];
    const cTmp = new T.Color();
    const dTh = TAU / SEG;
    for (let ri = 0; ri <= RINGS; ri++) {
      const t = ri / RINGS;
      for (let si = 0; si < SEG; si++) {
        // 每个顶点独立抖动（哈希随机），彻底打散极坐标环带，形成不规则切面
        const h1 = hash2(si, ri);
        const h2 = hash2(si + 917, ri * 3 + 53);
        const h3 = hash2(si * 7 + 311, ri * 11 + 7);
        const jth = (h1 - 0.5) * dTh * 0.42;
        const jr = (h2 - 0.5) * (1 / RINGS) * 0.40;
        const isRim = (ri === RINGS);
        const th = (si / SEG) * TAU + (isRim || ri === 0 ? 0 : jth);
        const maxR = Terrain.radiusAt(th);
        const r = clamp(Math.pow(t, 1.06) + (isRim || ri === 0 ? 0 : jr), 0, 1) * maxR;
        const x = Math.cos(th) * r;
        const z = Math.sin(th) * r;
        const y = Terrain.height(x, z);
        positions.push(x, y, z);

// 顶点颜色：草地 -> 苔藓岩坡 -> 裸岩 -> 积雪
        const slope = 1 - Terrain.normalAt(x, z).y;
        const hN = clamp((y - 0.06) / 1.55, 0, 1);
        const gN = fbm(x * 3.2 + 5, 0.7, z * 3.2 - 2, 3);
        const snow = Terrain.snowAmount(x, z, y, 1 - slope);
        let col;
        const rockLine = 0.16 + gN * 0.045;
        if (hN > rockLine) {
          const u = smoothstep(rockLine, rockLine + 0.30, hN);
          col = cTmp.copy(PALETTE.rockMoss).lerp(PALETTE.rockMid, u);
          const band = fbm(x * 5.2, y * 2.4, z * 5.2, 2);
          col.offsetHSL(0, 0, band * 0.045);
          col.lerp(PALETTE.rockDark, smoothstep(0.32, 0.86, slope) * 0.62);
          col.lerp(PALETTE.rockLight, smoothstep(0.46, 0.92, hN) * 0.70);
          col.lerp(PALETTE.snow, snow * 0.92);
        } else {
          col = cTmp.copy(PALETTE.grassLo).lerp(PALETTE.grassHi, smoothstep(-0.5, 0.55, gN));
          col.lerp(PALETTE.grassDry, smoothstep(0.50, 0.85, fbm(x * 6 + 1, 3, z * 6, 2)) * 0.35);
          col.multiplyScalar(lerp(1.0, 0.70, smoothstep(0.5, 0.95, slope)));
        }
        // 池塘岸边的湿土
        const pd = Math.hypot(x - pondCenter.x, z - pondCenter.z) / Terrain.pondR;
        if (pd < 1.40) col.lerp(new T.Color(0x4e5c40), smoothstep(1.40, 1.02, pd) * 0.6);
        // 岛缘压暗
        col.multiplyScalar(lerp(1.0, 0.70, smoothstep(0.84, 1.0, t)));
        colors.push(col.r, col.g, col.b);
        colors.push(col.r, col.g, col.b);
      }
    }
    for (let ri = 0; ri < RINGS; ri++) {
      for (let si = 0; si < SEG; si++) {
        const a = ri * SEG + si;
        const b = ri * SEG + ((si + 1) % SEG);
        const c = (ri + 1) * SEG + si;
        const d = (ri + 1) * SEG + ((si + 1) % SEG);
        indices.push(a, c, b, b, c, d);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    sanitize(geo); geo.computeVertexNormals(); sanitize(geo);
    const mat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.95, metalness: 0.0, flatShading: true, envMapIntensity: 0.35,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }


// 岛的下半部分：从地表边缘向下收成倒锥，断面露出草根/土层/岩层
  function buildIslandUnderside() {
    const RINGS = 46, SEG = 160;
    const positions = [], colors = [], indices = [];
    const cTmp = new T.Color();
    const rimY = [];
    // 先算出边缘一圈的地表高度，保证与岛面严丝合缝
    for (let si = 0; si < SEG; si++) {
      const th = (si / SEG) * TAU;
      const mr = Terrain.radiusAt(th);
      rimY.push(Terrain.height(Math.cos(th) * mr, Math.sin(th) * mr));
    }

    for (let ri = 0; ri <= RINGS; ri++) {
      const t = ri / RINGS;                 // 0 = 地表边缘, 1 = 底部
      // 碗形截面：上半段近乎垂直，下半段收圆
      for (let si = 0; si < SEG; si++) {
        const th = (si / SEG) * TAU;
        const mr = Terrain.radiusAt(th);
        const r = mr * (Math.sqrt(Math.max(0, 1 - Math.pow(t, 1.75))) * 0.975 + 0.025) * (1 + 0.018 * Math.sin(t * Math.PI * 1.6));
        const x = Math.cos(th) * r;
        const z = Math.sin(th) * r;
        const y = lerp(rimY[si], WORLD.baseY, Math.pow(t, 0.98));
        positions.push(x, y, z);

        // 断面分层：草根 -> 表土 -> 深土 -> 岩层，并叠上横向岩层与裂隙
        const n = fbm(x * 4.5 + 20, y * 3.2, z * 4.5, 3);
        const band = fbm(x * 2.0 + 7.0, y * 13.5, z * 2.0, 2);      // 横向岩层
        const crack = 1 - Math.abs(fbm(x * 9.0, y * 3.0, z * 9.0, 2)); // 纵向裂隙
        let col;
        if (t < 0.075) {
          col = cTmp.copy(PALETTE.grassLo).lerp(new T.Color(0x4a3a22), t / 0.075);
        } else if (t < 0.42) {
          const u = (t - 0.075) / 0.345;
          col = cTmp.copy(new T.Color(0x4a3a22)).lerp(PALETTE.soil, smoothstep(0, 0.6, u));
          col.lerp(PALETTE.soilDeep, smoothstep(0.45, 1.0, u));
          col.offsetHSL(0, 0, band * 0.05);
        } else {
          const u = (t - 0.42) / 0.58;
          col = cTmp.copy(PALETTE.soilDeep).lerp(PALETTE.rockDark, smoothstep(0.0, 0.45, u));
          col.lerp(PALETTE.rockMid, smoothstep(0.45, 1.0, u) * 0.75);
          col.offsetHSL(0, 0, band * 0.085 - Math.pow(crack, 5.0) * 0.06);
        }
        col.offsetHSL(0, 0, n * 0.045);
        colors.push(col.r, col.g, col.b);
      }
    }
    for (let ri = 0; ri < RINGS; ri++) {
      for (let si = 0; si < SEG; si++) {
        const a = ri * SEG + si;
        const b = ri * SEG + ((si + 1) % SEG);
        const c = (ri + 1) * SEG + si;
        const d = (ri + 1) * SEG + ((si + 1) % SEG);
        indices.push(a, b, c, b, d, c);
      }
    }

    // 底部封口（一圈三角扇）
    const capBase = (RINGS + 1) * SEG;
    const capCenterIdx = positions.length / 3;
    positions.push(0, WORLD.baseY - 0.03, 0);
    colors.push(0.055, 0.045, 0.04);
    for (let si = 0; si < SEG; si++) {
      const a = capBase + si;
      const b = capBase + ((si + 1) % SEG);
      indices.push(capCenterIdx, a, b);
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    sanitize(geo); geo.computeVertexNormals(); sanitize(geo);
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0.0, flatShading: true, envMapIntensity: 0.3 });
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }

  const islandSurface = buildIslandSurface();
  islandGroup.add(islandSurface);
  buildIslandUnderside();

/* ---------- 7b. 岩石尖峰：低多边形、垂直岩层、切面感 ---------- */
  function buildSpire(s, mat) {
    const SEG = 40;               // 角向分段
    const LV = 20;                // 垂直分段
    const positions = [], colors = [], indices = [];
    const cTmp = new T.Color();
    const seedA = s.seed;

    // 角向高频扰动 -> 锯齿轮廓
    function radialNoise(th, v) {
      return fbm(Math.cos(th) * 6.2 + seedA * 1.7, v * 2.6 + seedA * 0.31, Math.sin(th) * 6.2 - seedA, 3);
    }

    for (let vi = 0; vi <= LV; vi++) {
      const v = vi / LV;
      const yBase = lerp(s.baseY, s.topY, Math.pow(v, 0.92));
      const prof = Math.pow(1 - v, 1.06) * (1 + 0.20 * Math.sin(v * Math.PI));
      const sway = s.skew * Math.pow(v, 1.5);
      for (let si = 0; si < SEG; si++) {
        const th0 = (si / SEG) * TAU;
        const thTwist = th0 + s.twist * v * v;
        const n1 = radialNoise(th0, v);
        const n2 = fbm(Math.cos(th0) * 15.0 + seedA * 3.1, v * 8.0, Math.sin(th0) * 15.0, 2);
        let rr = s.R0 * prof * (1 + 0.34 * n1 + 0.10 * n2);
        // 每顶点抖一点，破掉规则性
        rr *= 1 + (hash2(si * 3 + seedA, vi * 7) - 0.5) * 0.10;
        rr = Math.max(0.004, rr);
        const x = s.x + Math.cos(thTwist) * rr + s.swayDirX * sway;
        const z = s.z + Math.sin(thTwist) * rr + s.swayDirZ * sway;
        // 垂直方向的岩层锯齿
        const stepN = fbm(th0 * 3.9 + seedA, v * 9.5, seedA * 2.0, 2);
        const y = yBase + stepN * 0.055 * (1 - v * 0.45);
        positions.push(x, y, z);

        // 颜色：底部深苔岩 -> 灰岩 -> 顶部积雪
        const rockN = fbm(th0 * 5.3 + seedA * 3, v * 4.2, seedA, 2);
        const strobe = fbm(Math.cos(th0) * 12 + seedA, v * 1.2, Math.sin(th0) * 12, 2);
        const isSnow = smoothstep(s.snowFrom, s.snowFrom + 0.30, v + rockN * 0.16);
        const col = cTmp;
        col.copy(PALETTE.rockMoss).lerp(PALETTE.rockMid, smoothstep(0.0, 0.42, v));
        col.lerp(PALETTE.rockLight, smoothstep(0.36, 0.86, v) * 0.62);
        col.offsetHSL(0, 0, rockN * 0.075 + strobe * 0.05);
        col.lerp(PALETTE.rockDark, smoothstep(0.35, 1.0, -rockN) * 0.40);
        col.lerp(PALETTE.snow, isSnow * 0.88);
        col.lerp(PALETTE.rockShade, (1 - isSnow) * (1 - v) * 0.22);
        col.multiplyScalar(0.82 + strobe * 0.36);
        // 底部压暗，与草坡衔接
        col.multiplyScalar(lerp(1.0, 0.60, smoothstep(0.14, 0.0, v)));
        colors.push(col.r, col.g, col.b);
      }
    }
    for (let vi = 0; vi < LV; vi++) {
      for (let si = 0; si < SEG; si++) {
        const a = vi * SEG + si;
        const b = vi * SEG + ((si + 1) % SEG);
        const c = (vi + 1) * SEG + si;
        const d = (vi + 1) * SEG + ((si + 1) % SEG);
        indices.push(a, c, b, b, c, d);
      }
    }
    // 尖顶
    const tipIdx = positions.length / 3;
    positions.push(s.x + s.swayDirX * s.skew, s.topY + 0.02, s.z + s.swayDirZ * s.skew);
    colors.push(PALETTE.snow.r * 0.98, PALETTE.snow.g * 0.98, PALETTE.snow.b);
    for (let si = 0; si < SEG; si++) {
      const a = LV * SEG + si;
      const b = LV * SEG + ((si + 1) % SEG);
      indices.push(a, tipIdx, b);
    }
    // 底部封口
    const capIdx = positions.length / 3;
    positions.push(s.x, s.baseY - 0.06, s.z);
    colors.push(0.05, 0.06, 0.05);
    for (let si = 0; si < SEG; si++) {
      const a = si;
      const b = ((si + 1) % SEG);
      indices.push(capIdx, b, a);
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    geo.setIndex(indices);
    sanitize(geo);
    geo.computeVertexNormals();
    sanitize(geo);
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function buildMountains() {
    const mat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.97, metalness: 0.0, flatShading: true, envMapIntensity: 0.22,
    });
    const group = new T.Group();
    for (let i = 0; i < SPIRES.length; i++) {
      const s = SPIRES[i];
      const dir = new T.Vector2(s.x - peakCenter.x, s.z - peakCenter.z);
      if (dir.lengthSq() < 1e-6) dir.set(1, 0);
      dir.normalize();
      s.swayDirX = dir.x;
      s.swayDirZ = dir.y;
      group.add(buildSpire(s, mat));
    }
    islandGroup.add(group);
    return group;
  }
  const mountains = buildMountains();
/* ---------- 8. 池塘水面 ---------- */
  const pondUniforms = { uTime: { value: 0 }, uCenter: { value: new T.Vector2() }, uRipples: { value: new T.Vector4(0, 0, 0, 0) }, uRain: { value: 0 } };
  let pondMesh = null;

  function buildPond() {
    const R = Terrain.pondR;
    const geo = new T.CircleGeometry(R * 0.94, 96, 0, TAU);
    geo.rotateX(-Math.PI / 2);
    const mat = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: pondUniforms.uTime,
        uWaterColor: { value: new T.Color(0x2a7d84) },
        uDeepColor: { value: new T.Color(0x0b2c38) },
        uSkyColor: { value: new T.Color(0x8fb8d8) },
        uRipples: { value: new T.Vector4(0, 0, 0, 0) },
        uRain: pondUniforms.uRain,
        uR: { value: R * 0.94 },
      },
      vertexShader: /* glsl */`
        varying vec2 vP;
        varying vec3 vW;
        void main(){
          vP = position.xz;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform vec3 uWaterColor; uniform vec3 uDeepColor; uniform vec3 uSkyColor;
        uniform vec4 uRipples; uniform float uR; uniform float uRain;
        varying vec2 vP; varying vec3 vW;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
        }
        // 雨点打在水面上的同心圆
        float rainRings(vec2 p, float t){
          float acc = 0.0;
          for (int i = 0; i < 3; i++){
            float sc = 9.0 + float(i) * 7.0;
            vec2 q = p * sc;
            vec2 id = floor(q);
            vec2 f = fract(q) - 0.5;
            float h = hash(id + float(i) * 37.13);
            float ph = fract(t * (0.55 + h * 0.5) + h * 7.31);
            vec2 c = (vec2(hash(id + 7.1), hash(id + 13.3)) - 0.5) * 0.55;
            float r = length(f - c);
            float w = abs(r - ph * 0.42);
            acc += smoothstep(0.055, 0.0, w) * (1.0 - ph) * (0.55 + 0.45 * h);
          }
          return acc;
        }
        void main(){
          float d = length(vP) / uR;
          float edge = smoothstep(1.0, 0.72, d);
          // 水面细纹
          float n = noise(vP * 9.0 + vec2(uTime*0.10, uTime*0.07)) * 0.6
                  + noise(vP * 21.0 - vec2(uTime*0.16, -uTime*0.11)) * 0.4;
          // 落水点的同心涟漪
          vec2 rp = uRipples.xy;
          float rd = length(vP - rp) / max(uR, 1e-4) * 5.5;
          float ring = sin(rd * 9.0 - uTime * 3.4) * exp(-rd * 0.55) * 0.5 + 0.5;
          ring *= exp(-rd * 0.28);

          float rr = rainRings(vP, uTime) * uRain;

          // 视角相关的天光反射
          vec3 V = normalize(cameraPosition - vW);
          float fres = pow(1.0 - clamp(V.y, 0.0, 1.0), 2.6);
          vec3 col = mix(uDeepColor, uWaterColor, 0.55 + n * 0.25);
          col = mix(col, uSkyColor, clamp(fres * 0.85 + ring * 0.30 + rr * 0.25, 0.0, 1.0));
          col += vec3(0.55, 0.78, 0.82) * ring * 0.30;
          col += vec3(0.72, 0.88, 1.0) * rr * 0.55;
          float a = mix(0.58, 0.94, edge) * (0.80 + n * 0.14);
          gl_FragColor = vec4(col, a * edge);
        }`,
    });
    const m = new T.Mesh(geo, mat);
    const y = Terrain.height(pondCenter.x, pondCenter.z) + 0.062;
    m.position.set(pondCenter.x, y, pondCenter.z);
    m.userData.baseY = y;
    m.renderOrder = 2;
    islandGroup.add(m);
    pondMesh = m;
    return m;
  }
  buildPond();

  /* ---------- 9. 瀑布：贴着岩壁流下的水带 + 水花 ---------- */
  const waterUniforms = { uTime: { value: 0 } };

  // 在含山体的表面上找一个指定高度的点（沿某个方向）
  function findPointAtHeight(dirX, dirZ, targetY) {
    let lo = 0.05, hi = 1.55;
    for (let i = 0; i < 46; i++) {
      const mid = (lo + hi) / 2;
      const h = surfaceAt(peakCenter.x + dirX * mid, peakCenter.z + dirZ * mid);
      if (h > targetY) lo = mid; else hi = mid;
    }
    const r = (lo + hi) / 2;
    return new T.Vector3(peakCenter.x + dirX * r, 0, peakCenter.z + dirZ * r);
  }

function buildWaterfall() {
    // 水流方向：从主峰朝池塘
    let dx = pondCenter.x - peakCenter.x;
    let dz = pondCenter.z - peakCenter.z;
    const L = Math.hypot(dx, dz);
    dx /= L; dz /= L;
    const nx = -dz, nz = dx;   // 水平法线

    // 发源口：主峰岩壁上的一处凹槽
    const notchR = 0.30;
    const notch = new T.Vector3(
      peakCenter.x + dx * notchR + nx * 0.04,
      1.38,
      peakCenter.z + dz * notchR + nz * 0.04
    );

    // 明确的控制点：贴着岩壁垂直跌落，再沿地面流向池塘
    const endP = new T.Vector3(pondCenter.x - dx * 0.26, 0.045, pondCenter.z - dz * 0.26);
    const ctrl = [
      notch.clone(),
      new T.Vector3(notch.x + dx * 0.10 + nx * 0.03, 1.12, notch.z + dz * 0.10 + nz * 0.03),
      new T.Vector3(notch.x + dx * 0.26 + nx * 0.06, 0.72, notch.z + dz * 0.26 + nz * 0.06),
      new T.Vector3(notch.x + dx * 0.46 + nx * 0.08, 0.34, notch.z + dz * 0.46 + nz * 0.08),
      new T.Vector3(notch.x + dx * 0.66 + nx * 0.05, 0.12, notch.z + dz * 0.66 + nz * 0.05),
      endP.clone(),
    ];

    const baseCurve = new T.CatmullRomCurve3(ctrl, false, 'catmullrom', 0.5);
    const NP = 96;
    const pts = [];
    for (let i = 0; i <= NP; i++) {
      const t = i / NP;
      const p = baseCurve.getPoint(t);
      const sway = Math.sin(t * Math.PI * 1.6 + 0.5) * 0.028 * (1 - t * 0.55);
      const bx = p.x + nx * sway;
      const bz = p.z + nz * sway;
      // 先按原始位置取岩面高度，再把点沿背离山心的方向推出去，水带就挂在岩面外侧
      let py = surfaceAt(bx, bz) + 0.028;
      const ox = bx - peakCenter.x, oz = bz - peakCenter.z;
      const ol = Math.hypot(ox, oz) || 1;
      const push = lerp(0.10, 0.045, Math.pow(t, 1.6));
      const px = bx + (ox / ol) * push;
      const pz = bz + (oz / ol) * push;
      if (t > 0.88) {
        const k = smoothstep(0.88, 1.0, t);
        py = lerp(py, endP.y, k);
      }
      pts.push(new T.Vector3(px, py, pz));
    }
    // 保证单调下降
    for (let i = 1; i < pts.length; i++) {
      if (pts[i].y > pts[i - 1].y) pts[i].y = pts[i - 1].y - 0.0006;
    }

    const curve = new T.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);

    const SEGS = 150;
    const RAD = 12;
    const pos = [], uv = [], idx = [];
    const tangent = new T.Vector3();
    const nrm = new T.Vector3();
    const bin = new T.Vector3();
    const up = new T.Vector3(0, 1, 0);
    for (let i = 0; i <= SEGS; i++) {
      const t = i / SEGS;
      const p = curve.getPoint(t);
      curve.getTangent(t, tangent);
      bin.crossVectors(tangent, up).normalize();
      if (bin.lengthSq() < 1e-6) bin.set(1, 0, 0);
      nrm.crossVectors(bin, tangent).normalize();
      // 越往下越宽、越扁
      const w = (0.060 + 0.095 * smoothstep(0, 1, t)) * (1 - 0.58 * smoothstep(0.90, 1.0, t));
      const flat = 0.30;
      for (let j = 0; j <= RAD; j++) {
        const a = (j / RAD) * TAU;
        const ca = Math.cos(a) * w, sa = Math.sin(a) * w * flat;
        pos.push(p.x + bin.x * ca + nrm.x * sa, p.y + bin.y * ca + nrm.y * sa, p.z + bin.z * ca + nrm.z * sa);
        uv.push(j / RAD, t);
      }
    }
    for (let i = 0; i < SEGS; i++) {
      for (let j = 0; j < RAD; j++) {
        const a = i * (RAD + 1) + j;
        const b = i * (RAD + 1) + j + 1;
        const c = (i + 1) * (RAD + 1) + j;
        const d = (i + 1) * (RAD + 1) + j + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    geo.setIndex(idx);
    geo.computeVertexNormals(); sanitize(geo);

    const mat = new T.ShaderMaterial({
      uniforms: {
        uTime: waterUniforms.uTime,
        uColorA: { value: new T.Color(0xf2fcff) },
        uColorB: { value: new T.Color(0x74c8da) },
        uOpacity: { value: 0.95 },
      },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: /* glsl */`
        varying vec2 vUv; varying float vFres; varying vec3 vW;
        void main(){
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vW = wp.xyz;
          vec4 mv = viewMatrix * wp;
          vFres = 1.0 - abs(dot(normalize((viewMatrix * vec4(normalMatrix * normal, 0.0)).xyz), normalize(-mv.xyz)));
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; uniform vec3 uColorA; uniform vec3 uColorB; uniform float uOpacity;
        varying vec2 vUv; varying float vFres; varying vec3 vW;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
        float noise(vec2 p){
          vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f);
          return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y);
        }
        float fbm2(vec2 p){
          float v = 0.0, a = 0.5;
          for(int i=0;i<4;i++){ v += a*noise(p); p *= 2.02; a *= 0.5; }
          return v;
        }
        void main(){
          vec2 uv = vUv;
          float flow = uTime * 1.55;
          // 拉长成水流条纹
          float s1 = fbm2(vec2(uv.x * 6.0, uv.y * 15.0 - flow));
          float s2 = fbm2(vec2(uv.x * 15.0, uv.y * 34.0 - flow * 1.8));
          float streak = s1 * 0.62 + s2 * 0.38;

          float edge = smoothstep(0.0, 0.26, uv.x) * smoothstep(1.0, 0.74, uv.x);
          float head = smoothstep(0.0, 0.05, uv.y);
          float tail = smoothstep(1.0, 0.93, uv.y);
          float foam = smoothstep(0.55, 0.92, streak) * 0.8;

          vec3 col = mix(uColorB, uColorA, clamp(streak * 1.05 + vFres * 0.6, 0.0, 1.0));
          col += vec3(0.95, 1.0, 1.0) * foam * 0.65;
          // 水柱中心的高光核心
          float core = smoothstep(0.34, 0.5, uv.x) * smoothstep(0.66, 0.5, uv.x);
          col += vec3(0.7, 0.85, 0.95) * core * (0.25 + streak * 0.35);

          float a = (0.22 + streak * 0.55) * edge * head * tail * uOpacity;
          a = clamp(a + foam * 0.30 + core * 0.10, 0.0, 1.0);
          gl_FragColor = vec4(col, a);
        }`,
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.renderOrder = 3;
    islandGroup.add(mesh);

    // 落水处的水花与雾气
    const sprayGroup = new T.Group();
    const sprayGeo = new T.IcosahedronGeometry(1, 2);
    const sprayMat = new T.MeshBasicMaterial({
      color: 0xcfeeff, transparent: true, opacity: 0.05, depthWrite: false, blending: T.AdditiveBlending,
    });
    for (let i = 0; i < 0; i++) {
      const s = new T.Mesh(sprayGeo, sprayMat);
      s.position.set(
        endP.x + (R() - 0.5) * 0.10,
        0.045 + R() * 0.05,
        endP.z + (R() - 0.5) * 0.10
      );
      const sc = 0.028 + R() * 0.030;
      s.scale.set(sc * 1.5, sc * 0.75, sc * 1.5);
      s.userData.phase = R() * TAU;
      sprayGroup.add(s);
    }
    sprayGroup.userData.endP = endP;
    islandGroup.add(sprayGroup);
    mesh.userData.spray = sprayGroup;

    // 记录水平路径，供植被避让
    const wfXZ = pts.map((p) => ({ x: p.x, z: p.z }));
    waterfallPath = function (x, z) {
      let best = 1e9;
      for (let i = 0; i < wfXZ.length; i++) {
        const ddx = x - wfXZ[i].x, ddz = z - wfXZ[i].z;
        const d = ddx * ddx + ddz * ddz;
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    };

    // 记录落水点给水面涟漪用
    pondUniforms.uRipples.value.set(endP.x - pondCenter.x, endP.z - pondCenter.z, 0, 0);
    return mesh;
  }
  const waterfall = buildWaterfall();
/* ---------- 8b. 荷叶与荷花 ---------- */
  const lotusUniforms = { uTime: { value: 0 }, uWind: { value: 0.0 } };
  const lotusBobbers = [];
  let lotusPadsMesh = null;

  // 这片叶：圆盘咬一个 V 形缺口，边缘微微上卷
  function makePadGeometry(R) {
    const SEG = 34;
    const NOTCH = 0.16 * TAU;
    const pos = [], col = [], idx = [];
    const cCenter = new T.Color(0x1b4220);
    const cMid = new T.Color(0x22512a);
    const cRim = new T.Color(0x3a7a35);
    const cVein = new T.Color(0x59993f);
    const tmp = new T.Color();
    // 圆心
    pos.push(0, 0.012, 0);
    tmp.copy(cCenter);
    col.push(tmp.r, tmp.g, tmp.b);
    for (let i = 0; i <= SEG; i++) {
      const th = NOTCH * 0.5 + (i / SEG) * (TAU - NOTCH);
      const rr = R * (1 + 0.035 * Math.sin(th * 7.0));
      const x = Math.cos(th) * rr;
      const z = Math.sin(th) * rr;
      // 上卷：外圈抬高
      const curl = Math.pow(rr / R, 3.0) * R * 0.16;
      pos.push(x, curl, z);
      // 叶脉：沿角向的起伏
      const vein = 0.5 + 0.5 * Math.cos(th * 26.0);
      tmp.copy(cMid).lerp(cRim, Math.pow(rr / R, 2.0));
      tmp.lerp(cVein, vein * 0.22);
      col.push(tmp.r, tmp.g, tmp.b);
    }
    for (let i = 1; i <= SEG; i++) {
      idx.push(0, i, i + 1);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals(); sanitize(g);
    return g;
  }

  // 一片花瓣：沿长度收尖、横向内凹
  function makePetalGeometry(len, wid, cup, colBase, colTip) {
    const NU = 8, NV = 5;
    const pos = [], col = [], idx = [];
    for (let iu = 0; iu <= NU; iu++) {
      const u = iu / NU;
      const w = Math.sin(Math.pow(u, 0.72) * Math.PI) * wid * (1 - u * 0.18);
      // 沿长度的弯曲：先上扬再回收
      const y = Math.sin(u * Math.PI * 0.92) * len * 0.42;
      const x = u * len;
      for (let iv = 0; iv <= NV; iv++) {
        const v = (iv / NV) * 2 - 1;
        const cz = v * w;
        const cy = -Math.abs(v) * cup * wid * 0.9;
        pos.push(x, y + cy, cz);
        const c = new T.Color().copy(colBase).lerp(colTip, Math.pow(u, 1.25) * (0.55 + 0.45 * Math.abs(v)));
        col.push(c.r, c.g, c.b);
      }
    }
    for (let iu = 0; iu < NU; iu++) {
      for (let iv = 0; iv < NV; iv++) {
        const a = iu * (NV + 1) + iv;
        const b = a + 1;
        const c = (iu + 1) * (NV + 1) + iv;
        const d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals(); sanitize(g);
    return g;
  }

  function buildLotusFlower(scale) {
    const parts = [];
    const petalMat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.62, metalness: 0.0, side: T.DoubleSide,
      emissive: 0xffb9d0, emissiveIntensity: 0.16, flatShading: false,
    });
    const cBase = new T.Color(0xc93f78);
    const cTip = new T.Color(0xffdceb);

    const rings = [
      { n: 9, len: 0.072, wid: 0.030, cup: 0.55, pitch: 1.16, yOff: 0.0, sc: 1.0, rot: 0.0 },
      { n: 8, len: 0.062, wid: 0.026, cup: 0.62, pitch: 0.92, yOff: 0.008, sc: 0.95, rot: 0.35 },
      { n: 6, len: 0.050, wid: 0.022, cup: 0.70, pitch: 0.62, yOff: 0.016, sc: 0.88, rot: 0.8 },
      { n: 4, len: 0.038, wid: 0.018, cup: 0.80, pitch: 0.34, yOff: 0.024, sc: 0.80, rot: 1.2 },
    ];
    for (const r of rings) {
      for (let i = 0; i < r.n; i++) {
        const a = (i / r.n) * TAU + r.rot;
        const g = makePetalGeometry(r.len * scale * r.sc, r.wid * scale * r.sc, r.cup, cBase, cTip);
        // 花瓣沿 +X 生长，绕 Y 旋转到对应角度，再按 pitch 抬头
        const m = new T.Matrix4();
        m.makeRotationY(a);
        const tilt = new T.Matrix4().makeRotationZ(r.pitch);
        m.multiply(tilt);
        m.setPosition(Math.cos(a) * 0.006 * scale, r.yOff * scale, Math.sin(a) * 0.006 * scale);
        g.applyMatrix4(m);
        parts.push(g);
      }
    }
    const merged = mergeColored([parts]);
    const mesh = new T.Mesh(merged, petalMat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  }

  function mergeColored(groups) {
    const list = groups.flat();
    let totalV = 0, totalI = 0;
    for (const g of list) { totalV += g.attributes.position.count; totalI += g.index.count; }
    const pos = new Float32Array(totalV * 3);
    const nor = new Float32Array(totalV * 3);
    const col = new Float32Array(totalV * 3);
    const idx = totalV > 65535 ? new Uint32Array(totalI) : new Uint16Array(totalI);
    let vo = 0, io = 0;
    for (const g of list) {
      pos.set(g.attributes.position.array, vo * 3);
      nor.set(g.attributes.normal.array, vo * 3);
      col.set(g.attributes.color.array, vo * 3);
      const gi = g.index.array;
      for (let i = 0; i < gi.length; i++) idx[io + i] = gi[i] + vo;
      vo += g.attributes.position.count;
      io += gi.length;
    }
    const out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    out.setAttribute('color', new T.BufferAttribute(col, 3));
    out.setIndex(new T.BufferAttribute(idx, 1));
    out.computeBoundingSphere();
    return out;
  }

  function buildLotusBuds(scale) {
    // 花苞：几片合拢的花瓣 + 花萼
    const parts = [];
    const cBase = new T.Color(0xc84a7c);
    const cTip = new T.Color(0xffd0e0);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * TAU;
      const g = makePetalGeometry(0.062 * scale, 0.019 * scale, 0.95, cBase, cTip);
      const m = new T.Matrix4();
      m.makeRotationY(a);
      m.multiply(new T.Matrix4().makeRotationZ(1.30));
      g.applyMatrix4(m);
      parts.push(g);
    }
    return mergeColored([parts]);
  }

  function buildLotus() {
    const waterY = pondMesh ? pondMesh.userData.baseY : 0;
    const pondRad = Terrain.pondR * 0.86;
    const padMat = new T.MeshStandardMaterial({
      vertexColors: true, roughness: 0.62, metalness: 0.0, side: T.DoubleSide,
      emissive: 0x123014, emissiveIntensity: 0.10, envMapIntensity: 0.06,
    });

    // --- 荷叶：散布在水面 ---
    const padGeos = [];
    const padSpots = [];
    let guard = 0;
    while (padSpots.length < 17 && guard < 1400) {
      guard++;
      const a = R() * TAU;
      const d = 0.10 + Math.sqrt(R()) * pondRad * 0.94;
      const x = pondCenter.x + Math.cos(a) * d;
      const z = pondCenter.z + Math.sin(a) * d;
      // 避开瀑布落点
      if (Math.hypot(x - pondCenter.x + 0.2, z - pondCenter.z + 0.2) < 0.10) continue;
      if (padSpots.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 0.0075)) continue;
      padSpots.push({ x, z });
      const r = 0.070 + R() * 0.085;
      const g = makePadGeometry(r);
      const m = new T.Matrix4();
      m.makeRotationY(R() * TAU);
      m.setPosition(x, waterY + 0.020 + R() * 0.006, z);
      g.applyMatrix4(m);
      padGeos.push(g);
    }
    if (padGeos.length) {
      const merged = mergeColored([padGeos]);
      const pads = new T.Mesh(merged, padMat);
      pads.castShadow = false;
      pads.receiveShadow = true;
      pads.renderOrder = 4;
      islandGroup.add(pads);
      lotusPadsMesh = pads;
    }

    // --- 荷花：两三朵开着的 + 两个花苞 ---
    const flowerSpots = [
      { x: pondCenter.x - 0.26, z: pondCenter.z + 0.18, s: 1.15 },
      { x: pondCenter.x + 0.20, z: pondCenter.z - 0.24, s: 0.95 },
      { x: pondCenter.x + 0.02, z: pondCenter.z + 0.32, s: 0.80 },
    ];
    for (const f of flowerSpots) {
      const holder = new T.Group();
      const bloom = buildLotusFlower(f.s);
      holder.add(bloom);
      // 花心
      const core = new T.Mesh(
        new T.CylinderGeometry(0.010 * f.s, 0.013 * f.s, 0.014 * f.s, 8, 1),
        new T.MeshStandardMaterial({ color: 0xf2d872, roughness: 0.6, emissive: 0x6a5210, emissiveIntensity: 0.3 })
      );
      core.position.y = 0.014 * f.s;
      holder.add(core);
      // 花茎
      const stem = new T.Mesh(
        new T.CylinderGeometry(0.0042 * f.s, 0.0055 * f.s, 0.055 * f.s, 6, 1),
        new T.MeshStandardMaterial({ color: 0x3d6b32, roughness: 0.85 })
      );
      stem.position.y = -0.026 * f.s;
      holder.add(stem);

      const y = waterY + 0.070 * f.s;
      holder.position.set(f.x, y, f.z);
      holder.rotation.y = R() * TAU;
      islandGroup.add(holder);
      lotusBobbers.push({ obj: holder, baseY: y, phase: R() * TAU, amp: 0.005, rotAmp: 0.05 });
    }

    // 花苞
    const budSpots = [
      { x: pondCenter.x + 0.26, z: pondCenter.z + 0.20, s: 0.9 },
      { x: pondCenter.x - 0.28, z: pondCenter.z - 0.14, s: 0.75 },
    ];
    for (const b of budSpots) {
      const holder = new T.Group();
      const bud = new T.Mesh(buildLotusBuds(b.s), new T.MeshStandardMaterial({
        vertexColors: true, roughness: 0.62, metalness: 0, side: T.DoubleSide,
        emissive: 0xffb9d0, emissiveIntensity: 0.12,
      }));
      holder.add(bud);
      const stem = new T.Mesh(
        new T.CylinderGeometry(0.0040 * b.s, 0.0052 * b.s, 0.050 * b.s, 6, 1),
        new T.MeshStandardMaterial({ color: 0x3d6b32, roughness: 0.85 })
      );
      stem.position.y = -0.026 * b.s;
      holder.add(stem);
      const y = waterY + 0.055 * b.s;
      holder.position.set(b.x, y, b.z);
      holder.rotation.y = R() * TAU;
      islandGroup.add(holder);
      lotusBobbers.push({ obj: holder, baseY: y, phase: R() * TAU, amp: 0.004, rotAmp: 0.04 });
    }
  }
  if (pondMesh) buildLotus();
/* ---------- 10. 树木 ---------- */
  const treeGeo = {
    trunk: new T.CylinderGeometry(0.5, 0.75, 1, 5, 1),
    cone: new T.ConeGeometry(1, 1, 7, 1),
    coneLow: new T.ConeGeometry(1, 1, 6, 1),
    icoBig: new T.IcosahedronGeometry(1, 1),
    icoSmall: new T.IcosahedronGeometry(1, 0),
    berry: new T.IcosahedronGeometry(1, 0),
  };

  // 针叶树：总高约 0.34 * s
  function makePine(bucket, x, y, z, s, col) {
    bucket.push(treeGeo.trunk, PALETTE.trunk, TRS(x, y + 0.055 * s, z, 0, R() * TAU, 0, 0.020 * s, 0.13 * s, 0.020 * s));
    const tiers = 5 + Math.floor(R() * 3);
    const c = new T.Color().copy(col);
    for (let i = 0; i < tiers; i++) {
      const t = i / (tiers - 1);
      const ry = y + (0.065 + i * 0.036) * s;
      const rad = lerp(0.098, 0.026, t) * s * (0.9 + R() * 0.2);
      const hh = lerp(0.098, 0.062, t) * s;
      const cc = c.clone().offsetHSL(0, (R() - 0.5) * 0.05, t * 0.06 + (R() - 0.5) * 0.05);
      bucket.push(treeGeo.cone, cc, TRS(x, ry + hh * 0.5, z, 0, R() * TAU, 0, rad, hh, rad));
    }
  }

  // 阔叶树：圆冠，总高约 0.33 * s
  function makeBroadleaf(bucket, x, y, z, s, col, withFruit) {
    bucket.push(treeGeo.trunk, PALETTE.trunk, TRS(x, y + 0.062 * s, z, 0, R() * TAU, 0, 0.022 * s, 0.13 * s, 0.022 * s));
    const base = new T.Color().copy(col);
    const n = 4 + Math.floor(R() * 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU + R() * 0.8;
      const rr = (i === 0 ? 0 : 0.036 * s * (0.6 + R() * 0.9));
      const px = x + Math.cos(a) * rr;
      const pz = z + Math.sin(a) * rr;
      const py = y + (0.185 + (i === 0 ? 0.035 : 0) + R() * 0.03) * s;
      const rad = (i === 0 ? 0.062 : 0.040 + R() * 0.024) * s;
      const cc = base.clone().offsetHSL((R() - 0.5) * 0.045, (R() - 0.5) * 0.10, (R() - 0.5) * 0.10 + (i === 0 ? 0.03 : 0));
      bucket.push(treeGeo.icoBig, cc, TRS(px, py, pz, R() * TAU, R() * TAU, R() * TAU, rad, rad * (0.78 + R() * 0.3), rad));
    }
    if (withFruit) {
      const fn = 7 + Math.floor(R() * 8);
      for (let i = 0; i < fn; i++) {
        const a = R() * TAU, rr = R() * 0.062 * s, py = y + (0.16 + R() * 0.09) * s;
        const fr = 0.0052 * s * (0.8 + R() * 0.7);
        bucket.push(treeGeo.berry, PALETTE.fruit, TRS(x + Math.cos(a) * rr, py, z + Math.sin(a) * rr, 0, 0, 0, fr, fr, fr));
      }
    }
  }

  function buildTrees() {
    const bucket = new GeoBucket();
    const pineColors = [PALETTE.pineDark, PALETTE.pineMid, PALETTE.pineLight];
    const leafColors = [PALETTE.leafA, PALETTE.leafB, PALETTE.leafC];
    const spots = [];
    let placed = 0, tries = 0;
    const MAXT = 460;
    while (placed < MAXT && tries < 26000) {
      tries++;
      const a = R() * TAU;
      const rr = Math.sqrt(R()) * Terrain.radiusAt(a) * 0.968;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const y = Terrain.height(x, z);
      if (y < 0.008) continue;                       // 水面上不长
      const n = Terrain.normalAt(x, z);
      if (n.y < 0.56) continue;                      // 极陡岩壁不长
      const snow = Terrain.snowAmount(x, z, y, n.y);
      if (snow > 0.22 + 0.10 * fbm(x * 9 + 3, 2, z * 9, 2)) continue;  // 交错的高低树线
      const pd = Math.hypot(x - pondCenter.x, z - pondCenter.z);
      if (pd < Terrain.pondR * 1.06) continue;
      const wf = waterfallPath ? waterfallPath(x, z) : 999;
      if (wf < 0.22) continue;                       // 瀑布两侧留空
      const dens = fbm(x * 2.6 + 30, 1.1, z * 2.6 - 7, 3);
      if (dens < -0.20) continue;
      if (spots.some((p) => (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z) < 0.00125)) continue;
      spots.push({ x, z });

      const distToPeak = Math.hypot(x - peakCenter.x, z - peakCenter.z);
      const isPine = R() < 0.72;
      const dwarf = lerp(1.0, 0.62, smoothstep(0.16, 0.62, y));
      let s = lerp(0.70, 1.10, R()) * (isPine ? 1.0 : 0.92) * dwarf;
      if (distToPeak < 0.62) s *= 0.88;

      if (isPine) makePine(bucket, x, y, z, s, pineColors[Math.floor(R() * 3)]);
      else makeBroadleaf(bucket, x, y, z, s, leafColors[Math.floor(R() * 3)], R() < 0.62);
      placed++;
    }
    const geo = bucket.build();
    const mat = new T.MeshStandardMaterial({ vertexColors: true, color: new T.Color(0.66, 0.72, 0.66), roughness: 0.88, metalness: 0.0, flatShading: true, envMapIntensity: 0.08 });
    const mesh = new T.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    islandGroup.add(mesh);
    return mesh;
  }

  function buildGrass() {
    const bladePos = [], bladeCol = [];
    const bladeCount = 5;
    for (let b = 0; b < bladeCount; b++) {
      const a = (b / bladeCount) * TAU + (b % 2) * 0.5;
      const w = 0.0055, h = 0.045 + 0.016 * (b % 3);
      const lean = 0.016 + 0.010 * (b % 3);
      const cx = Math.cos(a), cz = Math.sin(a);
      bladePos.push(-w * cz, 0, w * cx);
      bladePos.push(w * cz, 0, -w * cx);
      bladePos.push(cx * lean, h, cz * lean);
      const g = 0.78 + 0.22 * (b / (bladeCount - 1));
      bladeCol.push(0.34, g * 0.86, 0.24);
      bladeCol.push(0.34, g * 0.86, 0.24);
      bladeCol.push(0.62, 0.86, 0.34);
    }
    const idx = [];
    for (let b = 0; b < bladeCount; b++) idx.push(b * 3, b * 3 + 1, b * 3 + 2);

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(bladePos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(bladeCol, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals(); sanitize(geo);

    const COUNT = 11000;
    const mat = new T.MeshStandardMaterial({ vertexColors: true, color: new T.Color(0.62, 0.70, 0.60), side: T.DoubleSide, roughness: 0.92, metalness: 0, envMapIntensity: 0.08 });
    const inst = new T.InstancedMesh(geo, mat, COUNT);
    inst.castShadow = false;
    inst.receiveShadow = true;
    inst.frustumCulled = false;
    const m = new T.Matrix4();
    const q = new T.Quaternion();
    const col = new T.Color();
    let i = 0, guard = 0;
    while (i < COUNT && guard < COUNT * 40) {
      guard++;
      const a = R() * TAU;
      const rr = Math.sqrt(R()) * Terrain.radiusAt(a) * 0.988;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const y = Terrain.height(x, z);
      if (y > 0.30 || y < -0.02) continue;
      const n = Terrain.normalAt(x, z);
      if (n.y < 0.52) continue;
      const pd = Math.hypot(x - pondCenter.x, z - pondCenter.z);
      if (pd < Terrain.pondR * 0.99) continue;
      if (waterfallPath && waterfallPath(x, z) < 0.09) continue;
      const dens = fbm(x * 4.5 + 60, 0.5, z * 4.5, 2);
      if (dens < -0.25 && R() < 0.55) continue;
      const s = 0.70 + R() * 0.85;
      q.setFromEuler(E.set((R() - 0.5) * 0.35, R() * TAU, (R() - 0.5) * 0.35));
      m.compose(new T.Vector3(x, y - 0.003, z), q.clone(), new T.Vector3(s, s * (0.85 + R() * 0.5), s));
      inst.setMatrixAt(i, m);
      col.setHSL(0.245 + (R() - 0.5) * 0.045, 0.34 + R() * 0.22, 0.14 + R() * 0.13);
      inst.setColorAt(i, col);
      i++;
    }
    inst.count = i;
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
    islandGroup.add(inst);
    return inst;
  }
  buildTrees();
  buildGrass();
  /* ---------- 12. 岩石 ---------- */
  function buildRocks() {
    const bucket = new GeoBucket();
    const geo = new T.DodecahedronGeometry(1, 0);
    // 扁平化扰动成块状

    // 岛上零散岩块
    for (let i = 0; i < 26; i++) {
      const a = R() * TAU;
      const rr = Math.sqrt(R()) * Terrain.radiusAt(a) * 0.9;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const y = Terrain.height(x, z);
      if (y < -0.01) continue;
      const s = 0.03 + Math.pow(R(), 2) * 0.075;
      const c = new T.Color().copy(PALETTE.rockMid).offsetHSL(0, 0, (R() - 0.5) * 0.14);
      bucket.push(geo, c, TRS(x, y + s * 0.35, z, R() * TAU, R() * TAU, R() * TAU, s * (1 + R() * 0.5), s * (0.5 + R() * 0.4), s * (1 + R() * 0.5)));
    }
    // 山体上的裸露岩块
    for (let i = 0; i < 34; i++) {
      const a = R() * TAU;
      const d = 0.10 + R() * 0.95;
      const x = peakCenter.x + Math.cos(a) * d;
      const z = peakCenter.z + Math.sin(a) * d;
      const y = surfaceAt(x, z);
      if (y < 0.25 || y > 1.55) continue;
      const s = 0.022 + R() * 0.040;
      const c = new T.Color().copy(PALETTE.rockLight).offsetHSL(0, 0, (R() - 0.5) * 0.18);
      bucket.push(geo, c, TRS(x, y - s * 0.1, z, R() * TAU, R() * TAU, R() * TAU, s * 1.2, s * 0.7, s * 1.1));
    }
    const g = bucket.build();
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0.0, flatShading: true });
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = true; mesh.receiveShadow = true;
    islandGroup.add(mesh);
    return mesh;
  }
  buildRocks();

  /* ---------- 13. 蘑菇 ---------- */
  function buildMushrooms() {
    const bucket = new GeoBucket();
    const stem = new T.CylinderGeometry(0.008, 0.011, 0.05, 6, 1);
    const cap = new T.SphereGeometry(1, 10, 6, 0, TAU, 0, Math.PI * 0.55);
    const caps = [0xe8503a, 0xf08a3c, 0xd94a6a, 0xf0e0c0];
    for (let i = 0; i < 34; i++) {
      const a = R() * TAU;
      const rr = Math.sqrt(R()) * Terrain.radiusAt(a) * 0.9;
      const x = Math.cos(a) * rr, z = Math.sin(a) * rr;
      const y = Terrain.height(x, z);
      if (y < 0.02 || y > 0.3) continue;
      const s = 0.7 + R() * 0.9;
      bucket.push(stem, new T.Color(0xe8dcc0), TRS(x, y + 0.025 * s, z, 0, 0, 0, s, s, s));
      const c = new T.Color(caps[Math.floor(R() * caps.length)]);
      bucket.push(cap, c, TRS(x, y + 0.045 * s, z, 0, R() * TAU, 0, 0.032 * s, 0.024 * s, 0.032 * s));
    }
    const g = bucket.build();
    if (!g) return null;
    const mesh = new T.Mesh(g, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0, emissiveIntensity: 0.2 }));
    mesh.castShadow = true;
    islandGroup.add(mesh);
    return mesh;
  }
  buildMushrooms();

  /* ---------- 13b. 浮空碎石 ---------- */
  function buildFloatingDebris() {
    const bucket = new GeoBucket();
    const geo = new T.DodecahedronGeometry(1, 0);
    const n = 26;
    for (let i = 0; i < n; i++) {
      const a = R() * TAU;
      const d = 0.55 + Math.pow(R(), 0.7) * 0.85;
      const x = peakCenter.x + Math.cos(a) * d;
      const z = peakCenter.z + Math.sin(a) * d;
      const y = 0.45 + Math.pow(R(), 0.75) * 1.45;
      const s = 0.014 + Math.pow(R(), 2.2) * 0.055;
      const c = new T.Color().copy(PALETTE.rockMid).offsetHSL(0, 0, (R() - 0.5) * 0.24);
      bucket.push(geo, c, TRS(x, y, z, R() * TAU, R() * TAU, R() * TAU, s * (1 + R() * 0.6), s * (0.7 + R() * 0.5), s * (1 + R() * 0.5)));
    }
    const g = bucket.build();
    const mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0.0, flatShading: true, envMapIntensity: 0.4 });
    const mesh = new T.Mesh(g, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
    return mesh;
  }
  buildFloatingDebris();

  /* ---------- 14. 悬空的发光云 ---------- */
  const clouds = [];
  function buildCloud(x, y, z, s, glowColor) {
    const group = new T.Group();
    const puffs = [];
    const geo = new T.IcosahedronGeometry(1, 3);
    // 云团：多个球叠成一条水平云
    const parts = [];
    // 底部一条扁平的云带 + 上方几个圆鼓的云包
    const n = 9;
    for (let i = 0; i < n; i++) {
      const t = (i / (n - 1)) * 2 - 1;
      const px = t * 0.40 * s;
      const py = -0.030 * s + Math.cos(t * 2.1) * 0.022 * s + (R() - 0.5) * 0.012;
      const pz = (R() - 0.5) * 0.11 * s;
      const pr = (0.115 + 0.055 * Math.cos(t * 1.55)) * s * (0.9 + R() * 0.2);
      parts.push({ px, py, pz, pr, squash: 0.62 });
    }
    const n2 = 5;
    for (let i = 0; i < n2; i++) {
      const t = (i / (n2 - 1)) * 2 - 1;
      const px = t * 0.26 * s + (R() - 0.5) * 0.05 * s;
      const py = 0.028 * s + Math.cos(t * 1.7) * 0.030 * s;
      const pz = (R() - 0.5) * 0.075 * s;
      const pr = (0.085 + 0.045 * Math.cos(t * 1.3)) * s * (0.9 + R() * 0.25);
      parts.push({ px, py, pz, pr, squash: 0.78 });
    }
    const mat = new T.MeshStandardMaterial({
      color: 0xe8eef5,
      emissive: 0xfff2d6,
      emissiveIntensity: 0.72,
      roughness: 0.95,
      metalness: 0.0,
      transparent: true,
      opacity: 0.96,
      flatShading: true,
    });
    const bucket = new GeoBucket();
    for (const p of parts) {
      bucket.push(geo, new T.Color(0xffffff), TRS(p.px, p.py, p.pz, (R() - 0.5) * 0.4, R() * TAU, (R() - 0.5) * 0.4, p.pr, p.pr * p.squash, p.pr * 0.86));
    }
    const g = bucket.build();
    // 用顶点色做明暗（底部偏暖偏暗）
    const posA = g.attributes.position;
    const colA = new Float32Array(posA.count * 3);
    const cLo = new T.Color(0x9a8f80), cHi = new T.Color(0xfffdf6);
    const tmp = new T.Color();
    for (let i = 0; i < posA.count; i++) {
      const yy = posA.getY(i) / (0.16 * s * 2);
      tmp.copy(cLo).lerp(cHi, clamp(yy * 0.5 + 0.62, 0, 1));
      colA[i * 3] = tmp.r; colA[i * 3 + 1] = tmp.g; colA[i * 3 + 2] = tmp.b;
    }
    g.setAttribute('color', new T.BufferAttribute(colA, 3));
    const mesh = new T.Mesh(g, mat.clone());
    mesh.material.vertexColors = true;
    group.add(mesh);

    // 底下柔光（模拟云在发光照亮下方）
    const halo = new T.Mesh(
      new T.PlaneGeometry(1, 1),
      new T.ShaderMaterial({
        transparent: true, depthWrite: false, blending: T.AdditiveBlending,
        uniforms: { uColor: { value: new T.Color(glowColor || 0xffeec8) } },
        vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
        fragmentShader: `uniform vec3 uColor; varying vec2 vUv; void main(){ float d=distance(vUv,vec2(0.5))*2.0; float a=pow(clamp(1.0-d,0.0,1.0),2.2); gl_FragColor=vec4(uColor, a*0.14);} `,
      })
    );
    halo.rotation.copy(camera.rotation);
    group.add(halo);

    group.position.set(x, y, z);
    group.userData = { baseY: y, phase: R() * TAU, halo, mesh, mat, s };
    clouds.push(group);
    scene.add(group);
    return group;
  }
  buildCloud(-0.44, 2.02, -0.14, 0.54);
  buildCloud(0.76, 1.88, 0.42, 0.44);
  buildCloud(-0.12, 1.62, 0.88, 0.34);

  /* ---------- 15. 罩内浮尘 / 微粒 ---------- */
  function buildMotes() {
    const COUNT = 520;
    const pos = new Float32Array(COUNT * 3);
    const sizes = new Float32Array(COUNT);
    const phases = new Float32Array(COUNT);
    const half = WORLD.boxHalf - 0.25;
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (R() * 2 - 1) * half;
      pos[i * 3 + 1] = lerp(WORLD.boxBottom + 0.4, WORLD.boxHalf - 0.2, Math.pow(R(), 0.8));
      pos[i * 3 + 2] = (R() * 2 - 1) * half;
      sizes[i] = 0.006 + Math.pow(R(), 3) * 0.02;
      phases[i] = R() * TAU;
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new T.BufferAttribute(sizes, 1));
    geo.setAttribute('aPhase', new T.BufferAttribute(phases, 1));
    const mat = new T.ShaderMaterial({
      uniforms: { uTime: waterUniforms.uTime, uPR: { value: renderer.getPixelRatio() }, uColor: { value: new T.Color(0xcfe8ff) } },
      transparent: true, depthWrite: false, blending: T.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float aSize; attribute float aPhase;
        uniform float uTime; uniform float uPR;
        varying float vA;
        void main(){
          vec3 p = position;
          p.y += sin(uTime * 0.35 + aPhase) * 0.06;
          p.x += cos(uTime * 0.24 + aPhase * 1.7) * 0.05;
          p.z += sin(uTime * 0.21 + aPhase * 2.3) * 0.05;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = aSize * uPR * 900.0 / max(-mv.z, 0.1);
          vA = 0.35 + 0.65 * (0.5 + 0.5 * sin(uTime * 1.3 + aPhase * 3.0));
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; varying float vA;
        void main(){
          vec2 d = gl_PointCoord - 0.5;
          float a = smoothstep(0.5, 0.0, length(d));
          gl_FragColor = vec4(uColor * 1.6, a * a * vA * 0.75);
        }`,
    });
    const pts = new T.Points(geo, mat);
    pts.frustumCulled = false;
    scene.add(pts);
    return pts;
  }
  buildMotes();

  /* ---------- 16. 光柱（从云中洒下的柔光） ---------- */
  function buildLightShaft(x, y, z, r0, r1, h, color, opacity) {
    const geo = new T.CylinderGeometry(r0, r1, h, 24, 1, true);
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending,
      uniforms: {
        uColor: { value: new T.Color(color) }, uOpacity: { value: opacity },
      },
      vertexShader: /* glsl */`
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){ vUv = uv; vN = normalize(normalMatrix * normal);
          vec4 mv = modelViewMatrix * vec4(position,1.0); vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv; }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform float uOpacity;
        varying vec2 vUv; varying vec3 vN; varying vec3 vV;
        void main(){
          float edge = pow(abs(dot(vN, vV)), 1.4);
          float fade = smoothstep(0.0, 0.45, vUv.y) * smoothstep(1.0, 0.55, vUv.y);
          gl_FragColor = vec4(uColor, edge * fade * uOpacity);
        }`,
    });
    const m = new T.Mesh(geo, mat);
    m.position.set(x, y + h / 2, z);
    m.renderOrder = 2;
    scene.add(m);
    return m;
  }
  buildLightShaft(-0.52, -0.6, -0.18, 0.45, 0.16, 2.4, 0xffe9c2, 0.045);
  buildLightShaft(0.72, -0.6, 0.42, 0.36, 0.13, 2.0, 0xffe2b8, 0.035);

/* ---------- 15b. 雨 ---------- */
  const rainUniforms = {
    uTime: { value: 0 },
    uRain: { value: 0 },        // 0..1 淡入淡出
    uTop: { value: WORLD.boxHalf - 0.12 },
    uBot: { value: 0.02 },
    uWind: { value: new T.Vector2(0.06, 0.03) },
    uColor: { value: new T.Color(0xcfe6ff) },
  };
  let rainMesh = null;

  function buildRain() {
    const COUNT = 1200;
    const pos = [];
    const aEnd = [];
    const aPhase = [];
    const aSpeed = [];
    const half = WORLD.radius * 1.14;
    for (let i = 0; i < COUNT; i++) {
      // 只在岛的上方落雨（避免穿过岛体下方）
      const x = (R() * 2 - 1) * half;
      const z = (R() * 2 - 1) * half;
      const phase = R();
      const speed = 0.55 + R() * 0.55;
      pos.push(x, 0, z, x, 0, z);
      aEnd.push(0, 1);
      aPhase.push(phase, phase);
      aSpeed.push(speed, speed);
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('aEnd', new T.Float32BufferAttribute(aEnd, 1));
    geo.setAttribute('aPhase', new T.Float32BufferAttribute(aPhase, 1));
    geo.setAttribute('aSpeed', new T.Float32BufferAttribute(aSpeed, 1));

    const mat = new T.ShaderMaterial({
      uniforms: rainUniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: /* glsl */`
        attribute float aEnd;
        attribute float aPhase;
        attribute float aSpeed;
        uniform float uTime;
        uniform float uTop;
        uniform float uBot;
        uniform vec2 uWind;
        varying float vA;

        void main(){
          float span = uTop - uBot;
          float t = fract(aPhase + uTime * aSpeed * 0.42);
          float y = uTop - t * span;
          float drop = uTop - y;
          vec3 p = position;
          p.x += uWind.x * drop;
          p.z += uWind.y * drop;
          // 雨丝长度随下落略微拉长
          float len = 0.07 + 0.11 * t;
          p.y = y - aEnd * len;

          // 上下两端淡出
          vA = smoothstep(0.0, 0.06, t) * smoothstep(1.0, 0.80, t);
          vA *= 0.55 + 0.45 * fract(aPhase * 7.3);

          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */`
        uniform vec3 uColor;
        uniform float uRain;
        varying float vA;
        void main(){
          gl_FragColor = vec4(uColor, vA * uRain * 0.26);
        }`,
    });

    const mesh = new T.LineSegments(geo, mat);
    mesh.frustumCulled = false;
    mesh.renderOrder = 9;
    scene.add(mesh);
    rainMesh = mesh;
    return mesh;
  }
  buildRain();

  // 雨幕：一层极淡的水汽，让雨天的空气有厚度
  let rainMist = null;
  function buildRainMist() {
    const mat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: { uRain: rainUniforms.uRain, uColor: { value: new T.Color(0x6d90b8) } },
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: /* glsl */`
        uniform float uRain; uniform vec3 uColor; varying vec2 vUv;
        void main(){
          vec2 d = vUv - 0.5;
          float a = pow(clamp(1.0 - length(d) * 1.7, 0.0, 1.0), 2.0);
          gl_FragColor = vec4(uColor, a * uRain * 0.055);
        }`,
    });
    const m = new T.Mesh(new T.PlaneGeometry(WORLD.boxHalf * 2.2, WORLD.boxHalf * 2.2), mat);
    m.position.set(0, 0.9, 0);
    m.rotation.x = -Math.PI / 2.6;
    m.renderOrder = 5;
    scene.add(m);
    rainMist = m;
    return m;
  }
  buildRainMist();
  /* ---------- 17. 玻璃方盒 ---------- */
  const glassGroup = new T.Group();
  scene.add(glassGroup);
  const H = WORLD.boxHalf;
  const GLASS = { half: H, bottom: WORLD.boxBottom };

  function buildGlassBox() {
    // --- 面：内层折射 + 外层反射 ---
    const panelGeo = new T.BoxGeometry(H * 2, H - GLASS.bottom, H * 2);
    panelGeo.translate(0, (H + GLASS.bottom) / 2, 0);

    const refractMat = new T.MeshPhysicalMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.055,
      roughness: 0.04,
      metalness: 0.0,
      ior: 1.5,
      transmission: 0.0,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 2.4,
      side: T.FrontSide,
      depthWrite: false,
      blending: T.NormalBlending,
    });
    refractMat.fresnelColor = undefined;
    // 用 onBeforeCompile 加菲涅尔增亮
    refractMat.onBeforeCompile = (shader) => {
      shader.uniforms.uGlassRim = { value: 1.0 };
      shader.fragmentShader = 'uniform float uGlassRim;\n' + shader.fragmentShader;
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `{
          float f = 1.0 - abs(dot(normalize(vNormal), normalize(vViewPosition)));
          float rim = pow(clamp(f, 0.0, 1.0), 3.2) * 1.15;
          gl_FragColor.rgb += vec3(0.55, 0.70, 0.88) * rim * uGlassRim;
          gl_FragColor.a = clamp(gl_FragColor.a + rim * 0.28, 0.0, 1.0);
        }
        #include <opaque_fragment>`
      );
    };
    const panels = new T.Mesh(panelGeo, refractMat);
    panels.renderOrder = 6;
    glassGroup.add(panels);

    // --- 棱边：细亮的亚克力边条 ---
    const edgeMat = new T.MeshStandardMaterial({
      color: 0xdff0ff, emissive: 0x9cc8ff, emissiveIntensity: 1.35,
      roughness: 0.25, metalness: 0.0, transparent: true, opacity: 0.85,
    });
    const t = 0.020;
    const y0 = GLASS.bottom, y1 = H;
    const hgt = y1 - y0;
    const bucket = new GeoBucket();
    const edgeGeo = new T.BoxGeometry(1, 1, 1);
    const corners = [[-H, -H], [-H, H], [H, -H], [H, H]];
    for (const [x, z] of corners) {
      bucket.push(edgeGeo, new T.Color(0xffffff), TRS(x, (y0 + y1) / 2, z, 0, 0, 0, t, hgt, t));
    }
    for (const y of [y0, y1]) {
      // 四个底/顶边
      bucket.push(edgeGeo, new T.Color(0xffffff), TRS(0, y, -H, 0, 0, 0, H * 2, t, t));
      bucket.push(edgeGeo, new T.Color(0xffffff), TRS(0, y, H, 0, 0, 0, H * 2, t, t));
      bucket.push(edgeGeo, new T.Color(0xffffff), TRS(-H, y, 0, 0, 0, 0, t, t, H * 2));
      bucket.push(edgeGeo, new T.Color(0xffffff), TRS(H, y, 0, 0, 0, 0, t, t, H * 2));
    }
    const edgeMesh = new T.Mesh(bucket.build(), edgeMat);
    edgeMesh.renderOrder = 7;
    glassGroup.add(edgeMesh);

// --- 面上柔和的白色高光条纹（模拟玻璃反光）+ 雨天玻璃挂水 ---
    const streakMat = new T.ShaderMaterial({
      transparent: true, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide,
      uniforms: {
        uColor: { value: new T.Color(0xbcd8ff) },
        uStrength: { value: 0.11 },
        uTime: rainUniforms.uTime,
        uRain: rainUniforms.uRain,
        uTint: { value: new T.Color(0x9ec2ea) },
      },
      vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: /* glsl */`
        uniform vec3 uColor; uniform vec3 uTint; uniform float uStrength;
        uniform float uTime; uniform float uRain;
        varying vec2 vUv;
        float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }

        // 玻璃上挂的水珠 + 拖尾
        float wetGlass(vec2 uv, float t){
          float acc = 0.0;
          for (int layer = 0; layer < 2; layer++){
            float sc = (layer == 0) ? 46.0 : 78.0;
            vec2 q = uv * vec2(sc, sc * 1.45);
            vec2 id = floor(q);
            vec2 f = fract(q) - 0.5;
            float h = hash(id + float(layer) * 19.7);
            float life = fract(t * (0.10 + h * 0.16) + h * 5.1);
            // 水珠本身
            vec2 c = vec2((hash(id + 3.7) - 0.5) * 0.55, 0.42 - life * 1.55);
            float d = length((f - c) * vec2(1.0, 0.82));
            float bead = smoothstep(0.15, 0.02, d);
            // 拖尾
            float trail = smoothstep(0.055, 0.0, abs(f.x - c.x)) *
                          smoothstep(c.y, c.y - 0.06, f.y) *
                          smoothstep(c.y - 0.55, c.y - 0.10, f.y);
            acc += bead * 0.85 + trail * 0.22 * (0.4 + 0.6 * h);
          }
          return acc;
        }

        void main(){
          float a = 0.0;
          // 斜向条带
          float s = vUv.x * 0.8 + vUv.y * 1.6;
          a += smoothstep(0.42, 0.5, s) * smoothstep(0.62, 0.5, s) * 0.9;
          a += smoothstep(0.70, 0.74, s) * smoothstep(0.80, 0.74, s) * 0.6;
          float yFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.55, vUv.y);

          float wet = wetGlass(vUv, uTime) * uRain;
          vec3 col = mix(uColor, uTint * 1.5, clamp(wet, 0.0, 1.0));
          float alpha = a * yFade * uStrength + wet * 0.12;
          gl_FragColor = vec4(col, alpha);
        }`,
    });
    const faces = [
      { p: [0, (y0 + y1) / 2, -H], r: [0, 0, 0] },
      { p: [0, (y0 + y1) / 2, H], r: [0, Math.PI, 0] },
      { p: [-H, (y0 + y1) / 2, 0], r: [0, Math.PI / 2, 0] },
      { p: [H, (y0 + y1) / 2, 0], r: [0, -Math.PI / 2, 0] },
    ];
    for (const f of faces) {
      const pl = new T.Mesh(new T.PlaneGeometry(H * 2, hgt), streakMat);
      pl.position.set(f.p[0], f.p[1], f.p[2]);
      pl.rotation.set(f.r[0], f.r[1], f.r[2]);
      pl.renderOrder = 8;
      glassGroup.add(pl);
    }

    // --- 底面：可以让盒子“落”在光里的一点反光 ---
    const bottomMat = new T.MeshPhysicalMaterial({
      color: 0x8fb0d0, transparent: true, opacity: 0.09, roughness: 0.1, metalness: 0,
      clearcoat: 1, envMapIntensity: 2.0, depthWrite: false, side: T.DoubleSide,
    });
    const bottom = new T.Mesh(new T.PlaneGeometry(H * 2, H * 2), bottomMat);
    bottom.rotation.x = -Math.PI / 2;
    bottom.position.y = y0 + 0.001;
    bottom.renderOrder = 6;
    glassGroup.add(bottom);

    return { panels, edgeMesh, streakMat };
  }
  buildGlassBox();

  /* ---------- 18. 环境贴图（PMREM）：让玻璃和金属有真实反射源 ---------- */
  function buildEnvironment() {
    const envScene = new T.Scene();
    // 用一个简单的渐变环境 + 几块高亮面片充当“摄影灯”
    const g = new T.SphereGeometry(10, 32, 24);
    const m = new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0);} `,
      fragmentShader: /* glsl */`
        varying vec3 vD;
        void main(){
          float h = vD.y * 0.5 + 0.5;
          vec3 top = vec3(0.35,0.45,0.62);
          vec3 mid = vec3(0.10,0.14,0.20);
          vec3 bot = vec3(0.03,0.04,0.05);
          vec3 c = mix(bot, mid, smoothstep(0.0,0.5,h));
          c = mix(c, top, smoothstep(0.5,1.0,h));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    envScene.add(new T.Mesh(g, m));
    const lights = [
      { p: [-6, 5, 4], s: [4, 3], c: 0xffffff, i: 6 },
      { p: [5, 3, 5], s: [3, 4], c: 0xaad4ff, i: 3.5 },
      { p: [0, 2, -7], s: [6, 2], c: 0x88a8ff, i: 2.5 },
      { p: [0, 7, 0], s: [5, 5], c: 0xffffff, i: 4 },
    ];
    for (const L of lights) {
      const pl = new T.Mesh(
        new T.PlaneGeometry(L.s[0], L.s[1]),
        new T.MeshBasicMaterial({ color: new T.Color(L.c).multiplyScalar(L.i) })
      );
      pl.position.set(L.p[0], L.p[1], L.p[2]);
      pl.lookAt(0, 0, 0);
      envScene.add(pl);
    }
    const pmrem = new T.PMREMGenerator(renderer);
    pmrem.compileEquirectangularShader();
    const rt = pmrem.fromScene(envScene, 0.04);
    scene.environment = rt.texture;
    pmrem.dispose();
  }
  buildEnvironment();

  /* ---------- 19. 后期：ACES + Bloom + 暗角 + 轻色差 ---------- */
  const post = (function () {
    const w = window.innerWidth, h = window.innerHeight;
    const pr = renderer.getPixelRatio();
    const rtScene = new T.WebGLRenderTarget(w * pr, h * pr, {
      type: T.HalfFloatType,
      samples: 4,
    });
    const rtBright = new T.WebGLRenderTarget(w * pr / 2, h * pr / 2, { type: T.HalfFloatType, depthBuffer: false });
    const rtB1 = new T.WebGLRenderTarget(w * pr / 4, h * pr / 4, { type: T.HalfFloatType, depthBuffer: false });
    const rtB2 = new T.WebGLRenderTarget(w * pr / 4, h * pr / 4, { type: T.HalfFloatType, depthBuffer: false });
    const rtB3 = new T.WebGLRenderTarget(w * pr / 8, h * pr / 8, { type: T.HalfFloatType, depthBuffer: false });
    const rtB4 = new T.WebGLRenderTarget(w * pr / 8, h * pr / 8, { type: T.HalfFloatType, depthBuffer: false });

    const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null);
    quad.frustumCulled = false;
    const qs = new T.Scene(); qs.add(quad);
    const qc = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0);} `;

    const brightMat = new T.ShaderMaterial({
      uniforms: { tD: { value: null }, uThresh: { value: 0.88 }, uKnee: { value: 0.42 } },
      vertexShader: vs,
      fragmentShader: /* glsl */`
        uniform sampler2D tD; uniform float uThresh; uniform float uKnee; varying vec2 vUv;
        void main(){
          vec3 c = texture2D(tD, vUv).rgb;
          float l = max(c.r, max(c.g, c.b));
          float soft = clamp(l - uThresh + uKnee, 0.0, 2.0 * uKnee);
          soft = soft * soft / (4.0 * uKnee + 1e-4);
          float w = max(soft, l - uThresh) / max(l, 1e-4);
          gl_FragColor = vec4(c * w, 1.0);
        }`,
    });
    const blurMat = new T.ShaderMaterial({
      uniforms: { tD: { value: null }, uDir: { value: new T.Vector2(1, 0) }, uTexel: { value: new T.Vector2(1 / w, 1 / h) } },
      vertexShader: vs,
      fragmentShader: /* glsl */`
        uniform sampler2D tD; uniform vec2 uDir; uniform vec2 uTexel; varying vec2 vUv;
        void main(){
          vec2 o = uDir * uTexel;
          vec3 s = texture2D(tD, vUv).rgb * 0.2270270270;
          s += texture2D(tD, vUv + o * 1.3846153846).rgb * 0.3162162162;
          s += texture2D(tD, vUv - o * 1.3846153846).rgb * 0.3162162162;
          s += texture2D(tD, vUv + o * 3.2307692308).rgb * 0.0702702703;
          s += texture2D(tD, vUv - o * 3.2307692308).rgb * 0.0702702703;
          gl_FragColor = vec4(s, 1.0);
        }`,
    });
    const composeMat = new T.ShaderMaterial({
      uniforms: {
        tScene: { value: null },
        tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, tB4: { value: null },
        uExposure: { value: 1.0 },
        uBloom: { value: 0.9 },
        uVignette: { value: 0.86 },
        uSat: { value: 1.38 },
        uTime: { value: 0 },
        uFade: { value: 0 },
      },
      vertexShader: vs,
      fragmentShader: /* glsl */`
        uniform sampler2D tScene, tB1, tB2, tB3, tB4;
        uniform float uExposure, uBloom, uVignette, uTime, uFade, uSat;
        varying vec2 vUv;
        vec3 aces(vec3 x){
          const float a=2.51, b=0.03, c=2.43, d=0.59, e=0.14;
          return clamp((x*(a*x+b))/(x*(c*x+d)+e), 0.0, 1.0);
        }
        vec3 toSRGB(vec3 c){ return pow(c, vec3(1.0/2.2)); }
        void main(){
          vec2 uv = vUv;
          // 轻微色差
          vec2 dir = uv - 0.5;
          float ca = 0.0012 * dot(dir, dir);
          vec3 col;
          col.r = texture2D(tScene, uv + dir * ca).r;
          col.g = texture2D(tScene, uv).g;
          col.b = texture2D(tScene, uv - dir * ca).b;

          vec3 bloom = texture2D(tB1, uv).rgb * 0.55
                     + texture2D(tB2, uv).rgb * 0.45
                     + texture2D(tB3, uv).rgb * 0.6
                     + texture2D(tB4, uv).rgb * 0.75;

          col += bloom * uBloom;
          col *= uExposure;
          col = aces(col);
          // 饱和度（ACES 会把高光洗灰，这里补回来）
          {
            float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
            col = mix(vec3(luma), col, uSat);
          }
          // 暗角
          float v = smoothstep(0.95, 0.25, length(dir) * 1.28);
          col *= mix(1.0, v, uVignette);
          // 轻微冷调 + 胶片颗粒
          col = mix(col, col * vec3(0.96, 0.99, 1.06), 0.35);
          col = toSRGB(col);
          // 8-bit 抖动：打散平滑渐变的色带（banding）
          float d1 = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          float d2 = fract(sin(dot(gl_FragCoord.xy + uTime * 0.37, vec2(39.3468, 11.135))) * 24793.17);
          col += ((d1 + d2) * 0.5 - 0.5) * (2.2 / 255.0);
          col *= uFade;
          gl_FragColor = vec4(col, 1.0);
        }`,
    });

    function pass(mat, target) {
      quad.material = mat;
      renderer.setRenderTarget(target);
      renderer.render(qs, qc);
    }

    return {
      rtScene,
      render(dt) {
        renderer.setRenderTarget(rtScene);
        renderer.clear();
        renderer.render(scene, camera);

        // bright pass
        brightMat.uniforms.tD.value = rtScene.texture;
        pass(brightMat, rtBright);

        // 两级 blur，每级 H+V
        blurMat.uniforms.tD.value = rtBright.texture;
        blurMat.uniforms.uTexel.value.set(2 / (w * pr), 2 / (h * pr));
        blurMat.uniforms.uDir.value.set(1, 0); pass(blurMat, rtB1);
        blurMat.uniforms.tD.value = rtB1.texture;
        blurMat.uniforms.uDir.value.set(0, 1); pass(blurMat, rtB2);

        blurMat.uniforms.tD.value = rtB2.texture;
        blurMat.uniforms.uTexel.value.set(4 / (w * pr), 4 / (h * pr));
        blurMat.uniforms.uDir.value.set(1, 0); pass(blurMat, rtB3);
        blurMat.uniforms.tD.value = rtB3.texture;
        blurMat.uniforms.uDir.value.set(0, 1); pass(blurMat, rtB4);

        composeMat.uniforms.tScene.value = rtScene.texture;
        composeMat.uniforms.tB1.value = rtB1.texture;
        composeMat.uniforms.tB2.value = rtB2.texture;
        composeMat.uniforms.tB3.value = rtB3.texture;
        composeMat.uniforms.tB4.value = rtB4.texture;
        pass(composeMat, null);
      },
      setSize(W, Hh) {
        const P = renderer.getPixelRatio();
        rtScene.setSize(W * P, Hh * P);
        rtBright.setSize(W * P / 2, Hh * P / 2);
        rtB1.setSize(W * P / 4, Hh * P / 4);
        rtB2.setSize(W * P / 4, Hh * P / 4);
        rtB3.setSize(W * P / 8, Hh * P / 8);
        rtB4.setSize(W * P / 8, Hh * P / 8);
        brightMat.uniforms.uThresh.value = 0.72;
        composeMat.uniforms.uVignette.value = 0.86;
        composeMat.uniforms.uSat.value = 1.38;
      },
      uniforms: composeMat.uniforms,
    };
  })();

  /* ---------- 20. 相机开机动画 ---------- */
  let introT = 0;
  const INTRO_DUR = 2.6;
  const INTRO_START = (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const lookAtTarget = new T.Vector3();
  function updateIntro(dt) {
    if (introT >= INTRO_DUR) return;
    // 用真实时间推进，避免低帧率机器上开场动画过长
    const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
    introT = Math.min(INTRO_DUR, (nowMs - INTRO_START) / 1000);
    const t = easeInOut(introT / INTRO_DUR);
    camera.position.lerpVectors(CAM_START, CAM_END, t);
    // 轻微过冲
    const over = Math.sin(t * Math.PI) * 0.06;
    camera.position.y += over;
    camera.lookAt(0, 0.42, 0);
    post.uniforms.uFade.value = smoothstep(0, 0.55, t);
    if (introT >= INTRO_DUR) {
      controls.enabled = true;
      controls.target.set(0, 0.50, 0);
      controls.update();
      post.uniforms.uFade.value = 1;
    }
  }

  /* ---------- 21. UI 绑定 ---------- */
  const ui = {
    time: 'night',
    autoRotate: false,
    playing: true,
    raining: false,
    rainAmount: 0,       // 平滑过渡用
    touring: false,
    tourT: 0,
  };
  const timeBtns = document.querySelectorAll('[data-time]');
  const btnRotate = document.getElementById('btnRotate');
  const btnPlay = document.getElementById('btnPlay');
  const btnReset = document.getElementById('btnReset');
  const btnShot = document.getElementById('btnShot');
  const btnFull = document.getElementById('btnFull');
  const btnRain = document.getElementById('btnRain');
  const btnTour = document.getElementById('btnTour');

  let baseExposure = 0.88;
  function applyTimePreset(name) {
    const cf = post.uniforms;
    const top = skyUniforms.uTop.value, bot = skyUniforms.uBottom.value, glow = skyUniforms.uGlow.value;
    if (name === 'night') {
      top.setHex(0x02040a); bot.setHex(0x0b1622); glow.setHex(0x24405c);
      key.color.setHex(0xeaf2ff); key.intensity = 2.45;
      hemi.color.setHex(0x9dbcf0); hemi.intensity = 0.22;
      ambient.intensity = 0.07;
      baseExposure = 0.88; cf.uBloom.value = 0.52;
      cloudLight.color.setHex(0xfff2d8); cloudLight.intensity = 3.4;
    } else if (name === 'dusk') {
      top.setHex(0x16080f); bot.setHex(0x3a1c1e); glow.setHex(0xc06a3a);
      key.color.setHex(0xffb27a); key.intensity = 2.9;
      hemi.color.setHex(0x8f7fa8); hemi.intensity = 0.24;
      ambient.intensity = 0.10;
      baseExposure = 0.96; cf.uBloom.value = 0.70;
      cloudLight.color.setHex(0xffb070); cloudLight.intensity = 4.0;
    } else if (name === 'day') {
      top.setHex(0x2c5f8f); bot.setHex(0xa8cfe0); glow.setHex(0xfff0c0);
      key.color.setHex(0xfff6e6); key.intensity = 2.6;
      hemi.color.setHex(0xbfd8ff); hemi.intensity = 0.55;
      ambient.intensity = 0.22;
      baseExposure = 0.92; cf.uBloom.value = 0.40;
      cloudLight.color.setHex(0xffffff); cloudLight.intensity = 2.0;
    }
    cf.uExposure.value = baseExposure;
    ui.time = name;
    timeBtns.forEach((b) => b.classList.toggle('on', b.dataset.time === name));
  }
  timeBtns.forEach((b) => b.addEventListener('click', () => applyTimePreset(b.dataset.time)));
  applyTimePreset('night');

  // 雨：切换后由主循环平滑过渡
  function setRain(on) {
    ui.raining = on;
    if (btnRain) {
      btnRain.classList.toggle('on', on);
      btnRain.textContent = on ? '☂ 雨停' : '☂ 下雨';
    }
  }
  if (btnRain) btnRain.addEventListener('click', () => setRain(!ui.raining));
  // 巡览：沿固定机位路线走一圈
  function startTour() {
    ui.touring = true;
    ui.tourT = 0;
    controls.enabled = false;
    if (btnTour) { btnTour.classList.add('on'); btnTour.textContent = '■ 停止'; }
  }
  function stopTour() {
    ui.touring = false;
    controls.enabled = true;
    controls.target.set(0, 0.50, 0);
    controls.update();
    if (btnTour) { btnTour.classList.remove('on'); btnTour.textContent = '▶ 巡览'; }
  }
  if (btnTour) btnTour.addEventListener('click', () => { if (ui.touring) stopTour(); else startTour(); });

  btnRotate.addEventListener('click', () => {
    ui.autoRotate = !ui.autoRotate;
    btnRotate.classList.toggle('on', ui.autoRotate);
  });
  btnPlay.addEventListener('click', () => {
    ui.playing = !ui.playing;
    btnPlay.textContent = ui.playing ? '⏸ 暂停' : '▶ 播放';
    btnPlay.classList.toggle('on', !ui.playing);
  });
  btnReset.addEventListener('click', () => {
    introT = INTRO_DUR;
    camera.position.copy(CAM_END);
    controls.target.set(0, 0.50, 0);
    controls.enabled = true;
    controls.update();
  });
  btnShot.addEventListener('click', () => {
    post.render(0.016);
    renderer.domElement.toBlob((blob) => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '玻璃微景观-' + Date.now() + '.png';
      a.click();
    });
  });
  btnFull.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen();
    else document.exitFullscreen();
  });

  /* ---------- 22. 自适应 ---------- */
  function onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    post.setSize(w, h);
  }
  window.addEventListener('resize', onResize);

  /* ---------- 23. 主循环 ---------- */
const clock = new T.Clock();
  let elapsed = 0;
  const tmpV = new T.Vector3();

  /* ---------- 巡览镜头（导演模式） ---------- */
  const TOUR = {
    duration: 8.0,        // 秒
    fps: 25,
    angle0: 5.065,        // 起始方位角（rad）
    sweep: 4.712,         // 270°
  };
  const TOUR_MODE = location.hash.indexOf('tour') >= 0;
  const tourState = { pos: new T.Vector3(), tgt: new T.Vector3(), t: 0 };

  function tourCamera(t) {
    // t: 0..1
    const te = t;
    const a = TOUR.angle0 - TOUR.sweep * te;
    const rad = 8.3 - 1.05 * Math.sin(te * Math.PI);
    const h = 2.02 + 1.45 * Math.sin(te * Math.PI * 1.02);
    tourState.pos.set(Math.sin(a) * rad, h, Math.cos(a) * rad);
    tourState.tgt.set(0, 0.46 + 0.30 * Math.sin(te * Math.PI), 0);
    // 结尾收束到主视角
    const blend = smoothstep(0.86, 1.0, te);
    if (blend > 0) {
      tourState.pos.lerp(CAM_END, blend);
      tourState.tgt.lerp(new T.Vector3(0, 0.50, 0), blend);
    }
    return tourState;
  }

  function tourRain(t) {
    // 中段来一阵雨，再放晴
    return smoothstep(0.38, 0.48, t) * (1 - smoothstep(0.76, 0.86, t));
  }

  // 把场景推进到指定时间点；advanceTime=false 时只应用状态不前进
  function stepScene(dt, advanceTime) {
    if (advanceTime && ui.playing) elapsed += dt;
    waterUniforms.uTime.value = elapsed;
    post.uniforms.uTime.value = elapsed;

    // ---- 雨量平滑过渡 ----
    const targetRain = ui.raining ? 1 : 0;
    if (dt > 0) {
      ui.rainAmount += (targetRain - ui.rainAmount) * Math.min(1, dt * 1.6);
      if (Math.abs(targetRain - ui.rainAmount) < 0.002) ui.rainAmount = targetRain;
    }
    const rainAmt = ui.rainAmount;
    rainUniforms.uRain.value = rainAmt;
    rainUniforms.uTime.value = elapsed;
    pondUniforms.uRain.value = rainAmt;
    if (rainMesh) rainMesh.visible = rainAmt > 0.01;
    if (rainMist) rainMist.visible = rainAmt > 0.01;

    // 下雨时压暗、起雾
    scene.fog.density = 0.032 + rainAmt * 0.05;
    post.uniforms.uVignette.value = 0.86 + rainAmt * 0.09;
    post.uniforms.uExposure.value = baseExposure * (1 - 0.20 * rainAmt);
    post.uniforms.uBloom.value = (ui.time === 'night' ? 0.52 : ui.time === 'dusk' ? 0.70 : 0.40) * (1 - 0.30 * rainAmt);
    post.uniforms.uSat.value = 1.38 - 0.30 * rainAmt;

    // 云缓慢漂移
    for (const c of clouds) {
      const ph = c.userData.phase;
      c.position.y = c.userData.baseY + Math.sin(elapsed * 0.45 + ph) * 0.035;
      c.position.x += Math.sin(elapsed * 0.22 + ph) * 0.0009;
      c.position.z += Math.cos(elapsed * 0.19 + ph) * 0.0009;
      if (c.userData.halo) {
        c.userData.halo.quaternion.copy(camera.quaternion);
        c.userData.halo.quaternion.premultiply(c.quaternion.clone().invert());
      }
      const k = 1 + Math.sin(elapsed * 1.1 + ph) * 0.08;
      c.userData.mat.emissiveIntensity = 0.72 * k * (1 - 0.32 * rainAmt);
    }
    cloudLight.intensity = (ui.time === 'night' ? 3.4 : ui.time === 'dusk' ? 4.0 : 2.0)
      * (1 + Math.sin(elapsed * 1.1) * 0.1) * (1 - 0.35 * rainAmt);

    // 池水微微起伏
    if (pondMesh) {
      pondMesh.position.y = pondMesh.userData.baseY + Math.sin(elapsed * 1.2) * 0.0022;
      pondUniforms.uTime.value = elapsed;
    }

    // 荷花随水波轻晃
    for (const b of lotusBobbers) {
      b.obj.position.y = b.baseY + Math.sin(elapsed * 1.05 + b.phase) * b.amp;
      b.obj.rotation.z = Math.sin(elapsed * 0.85 + b.phase) * b.rotAmp;
      b.obj.rotation.x = Math.cos(elapsed * 0.72 + b.phase * 1.3) * b.rotAmp * 0.8;
    }
    lotusUniforms.uTime.value = elapsed;
  }

  // 巡览模式：跳到第 i 帧（共 n 帧）并渲染
  function seekTourFrame(i, n) {
    const t = n <= 1 ? 0 : i / (n - 1);
    const cam = tourCamera(t);
    camera.position.copy(cam.pos);
    camera.lookAt(cam.tgt);
    controls.target.copy(cam.tgt);
    camera.updateMatrixWorld();
    elapsed = t * TOUR.duration;
    ui.rainAmount = tourRain(t);
    ui.raining = ui.rainAmount > 0.5;
    post.uniforms.uFade.value = 1;
    stepScene(0, false);
    post.render(0.016);
    window.__TOUR_FRAME__ = i;
    return true;
  }

  function animate() {
    if (TOUR_MODE) return;   // 巡览模式由 seekTourFrame 逐帧驱动
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);

    updateIntro(dt);

    // ---- 巡览播放 ----
    if (ui.touring) {
      ui.tourT += dt / TOUR.duration;
      if (ui.tourT >= 1) { ui.tourT = 1; }
      const cam = tourCamera(ui.tourT);
      camera.position.copy(cam.pos);
      camera.lookAt(cam.tgt);
      ui.raining = tourRain(ui.tourT) > 0.5;
      if (btnRain) {
        btnRain.classList.toggle('on', ui.raining);
        btnRain.textContent = ui.raining ? '☂ 雨停' : '☂ 下雨';
      }
      if (ui.tourT >= 1) stopTour();
    }

    if (controls.enabled) {
      controls.autoRotate = ui.autoRotate;
      controls.update();
    }

    stepScene(dt, true);

    post.render(dt);

    if (window.__DIORAMA_READY__ === undefined) window.__DIORAMA_READY__ = true;
  }
  // 调试：强制下雨 / 指定机位（#snap&rain / #snap&cam=pond）
  if (location.hash.indexOf('rain') >= 0) { ui.raining = true; ui.rainAmount = 1; }
  const camMatch = location.hash.match(/cam=([a-z]+)/);
  let DBG_CAM = null;
  if (camMatch) {
    if (camMatch[1] === 'pond') DBG_CAM = [1.35, 0.95, 2.30, 0.56, 0.10, 0.54];
    if (camMatch[1] === 'top') DBG_CAM = [0.6, 3.6, 3.2, 0.4, 0.0, 0.45];
    if (camMatch[1] === 'rain') DBG_CAM = [2.2, 2.2, 6.2, 0, 0.7, 0];
  }
  // 截图调试模式：#snap 直接跳到最终机位
  if (location.hash.indexOf('snap') >= 0) {
    introT = INTRO_DUR;
    camera.position.copy(CAM_END);
    controls.target.set(0, 0.50, 0);
    controls.enabled = true;
    controls.update();
    if (DBG_CAM) {
      camera.position.set(DBG_CAM[0], DBG_CAM[1], DBG_CAM[2]);
      controls.target.set(DBG_CAM[3], DBG_CAM[4], DBG_CAM[5]);
      controls.update();
    }
    post.uniforms.uFade.value = 1;
    const ld = document.getElementById('loader');
    if (ld) ld.classList.add('done');
    window.__DIORAMA_READY__ = true;
  }

  // 像素取样探针：#snap&probe
  if (location.hash.indexOf('probe') >= 0) {
    setTimeout(function () {
      const cv = renderer.domElement;
      const gl = renderer.getContext();
      const W = cv.width, H = cv.height;
      const pts = [[0.42, 0.40], [0.40, 0.47], [0.44, 0.34]];
      function sampleAt(px, py) {
        post.render(0.016);
        const b = new Uint8Array(4);
        gl.readPixels(px, H - py, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, b);
        return b[0] + ',' + b[1] + ',' + b[2];
      }
      const lines = [];
      const list = [];
      scene.traverse(function (o) { if ((o.isMesh || o.isPoints) && o.visible) list.push(o); });
      for (let pi = 0; pi < pts.length; pi++) {
        const px = Math.round(W * pts[pi][0]), py = Math.round(H * pts[pi][1]);
        const base = sampleAt(px, py);
        lines.push('P' + pi + ' (' + px + ',' + py + ') base=' + base);
        for (let i = 0; i < list.length; i++) {
          const o = list[i];
          o.visible = false;
          const s = sampleAt(px, py);
          o.visible = true;
          if (s !== base) {
            lines.push('   hide#' + i + ' ' + o.type + '/' + (o.material && o.material.type) +
              '/ord' + o.renderOrder + '/v' + (o.geometry && o.geometry.attributes.position ? o.geometry.attributes.position.count : -1) + ' -> ' + s);
          }
        }
      }
      const box = document.getElementById('errbox');
      if (box) { box.style.display = 'block'; box.textContent = 'PROBE\n' + lines.join('\n'); }
    }, 2200);
  }
  // 预热一帧确保 shader 编译完成
  renderer.compile(scene, camera);

  if (TOUR_MODE) {
    // 隐藏所有 UI，只留画面
    ['card', 'panel', 'hint', 'loader'].forEach(function (cls) {
      document.querySelectorAll('.' + cls).forEach(function (el) { el.style.display = 'none'; });
    });
    const ld = document.getElementById('loader');
    if (ld) ld.style.display = 'none';
    introT = INTRO_DUR;
    controls.enabled = false;
    // 支持 #tour&frame=NN&total=MM（逐次截图用）
    const fm = location.hash.match(/frame=(\d+)/);
    const tm = location.hash.match(/total=(\d+)/);
    const total = tm ? parseInt(tm[1], 10) : Math.round(TOUR.duration * TOUR.fps);
    const f0 = fm ? parseInt(fm[1], 10) : 0;
    seekTourFrame(f0, total);
    window.__TOUR_TOTAL__ = total;
    window.__DIORAMA_READY__ = true;
    window.__TOUR_READY__ = true;
    // 巡览模式下维持一个极简渲染循环，避免画布被 resize/合成清空
    let tourFrameNow = f0;
    window.__TOUR_SEEK__ = function (i) {
      tourFrameNow = i;
      seekTourFrame(i, total);
    };
    (function tourLoop() {
      requestAnimationFrame(tourLoop);
      if (window.__TOUR_PAUSED__) return;
      post.render(0.016);
    })();
  } else {
    animate();
  }

  // 调试接口
  window.__diorama = {
    setCamera(px, py, pz, tx, ty, tz) {
      introT = INTRO_DUR;
      camera.position.set(px, py, pz);
      controls.target.set(tx || 0, ty || 0.18, tz || 0);
      controls.enabled = true;
      controls.update();
      post.uniforms.uFade.value = 1;
    },
    setTime: applyTimePreset,
    seekTourFrame: seekTourFrame,
    TOUR: TOUR,
    camera: camera,
    clouds: clouds,
    post,
    scene,
    renderer,
    beat() { return elapsed; },
  };
})();
