// Coordinates follow the original cut surface. Positive z faces the viewer.
import { cardiacDetails } from './cardiac.js'
import * as T from './vendor/three.js'
const { sin, cos, PI, sqrt, abs, min, max, exp } = Math
const vec = ([x, y, z]) => new T.Vector3(x - 561, 701 - y, z)
const clamp = (x) => min(1, max(0, x))
const tau = PI * 2

// Cubic interpolation of the outline and variable radii.
function sample(rows, t) {
  const s = clamp(t) * (rows.length - 1),
    i = Math.min(rows.length - 2, Math.floor(s)),
    f = s - i
  const a = rows[i - 1] || rows[i],
    b = rows[i],
    c = rows[i + 1],
    d = rows[i + 2] || c
  return b.map(
    (v, k) =>
      v +
      0.5 *
        f *
        (c[k] -
          a[k] +
          f *
            (2 * a[k] -
              5 * v +
              4 * c[k] -
              d[k] +
              f * (3 * (v - c[k]) + d[k] - a[k]))),
  )
}
function sections(rows) {
  const table = []
  for (let j = 0; j <= 500; j++) {
    const pt = sample(rows, j / 500)
    table[Math.round(pt[0])] = pt
  }
  let last
  for (let j = 0; j < table.length; j++) {
    if (table[j]) last = table[j]
    else if (last) table[j] = last
  }
  return (y) => table[Math.round(y)]
}
// Recess the atrial and ventricular walls independently. Each row is
// height, left and right inner bounds, depth of the chamber.
const right = sections([
  [436, 271, 278, 0],
  [465, 218, 405, 74],
  [524, 174, 437, 147],
  [597, 147, 422, 181],
  [682, 146, 397, 166],
  [724, 157, 395, 103],
  [758, 189, 430, 108],
  [816, 170, 463, 184],
  [915, 210, 481, 224],
  [1021, 275, 490, 192],
  [1128, 340, 494, 150],
  [1201, 415, 495, 77],
  [1239, 465, 484, 0],
])
const left = sections([
  [446, 775, 798, 0],
  [468, 716, 833, 91],
  [525, 666, 875, 153],
  [606, 610, 887, 171],
  [653, 601, 891, 124],
  [694, 587, 906, 109],
  [755, 553, 909, 195],
  [848, 532, 885, 224],
  [950, 533, 833, 222],
  [1060, 534, 746, 200],
  [1162, 535, 657, 149],
  [1248, 541, 587, 57],
  [1274, 555, 562, 0],
])
const outline = [
  [345, 337, 368, 21],
  [366, 279, 622, 128],
  [405, 204, 802, 205],
  [470, 151, 892, 280],
  [572, 108, 936, 352],
  [690, 88, 966, 396],
  [790, 102, 978, 416],
  [903, 137, 940, 401],
  [1021, 190, 862, 354],
  [1129, 268, 778, 311],
  [1225, 354, 694, 246],
  [1310, 430, 612, 158],
  [1375, 495, 552, 55],
  [1390, 519, 525, 5],
]
function chamber(x, y) {
  const r = x < 510 ? right(y) : left(y)
  if (!r || x <= r[1] || x >= r[2]) return [0, 0]
  const d = (x - r[1]) / (r[2] - r[1])
  const f = Math.pow(4 * d * (1 - d), 0.52)
  const ridges =
    sin(0.07 * x + 0.038 * y + 2 * sin(y * 0.03)) + sin(0.046 * x - 0.03 * y)
  const depth =
    f * r[3] * (1 + 0.05 * ridges + 0.018 * sin(x * 0.13 + y * 0.08))
  return [depth, x < 510 ? 1 : 2]
}
export function sectionGeometry() {
  const positions = [],
    indices = [],
    types = []
  function patch(cols, rows, fn, reverse = false) {
    const first = positions.length / 3
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const [p, kind, shade = 1] = fn(i / cols, j / rows, j)
        positions.push(p.x, p.y, p.z)
        types.push(kind, shade)
        if (i && j) {
          const d = first + j * (cols + 1) + i,
            c = d - 1,
            b = d - cols - 1,
            a = b - 1
          if (reverse) indices.push(a, b, c, b, d, c)
          else indices.push(a, c, b, b, c, d)
        }
      }
  }
  // A closed myocardial shell with a rounded cut rim and a convex posterior wall.
  patch(204, 166, (u, v) => {
    const [y, l, r, d] = sample(outline, v)
    const front = u < 0.75
    const t = front ? u / 0.75 : 1 - (u - 0.75) * 4
    const w = front ? t : 0.5 - 0.5 * cos(t * PI)
    const x = l + (r - l) * w
    const bevel = clamp(min(t, 1 - t) * 20)
    const rounded = sqrt(1 - (1 - bevel) ** 2)
    const base =
      67 + 9 * sin(0.01 * y + x * 0.003) + 4 * sin(0.031 * x + 0.018 * y)
    const [h, kind] = front ? chamber(x, y) : [0, 0]
    const z = front
      ? base * rounded * clamp(d / 110) - min(h, d * 0.76)
      : -sin(t * PI) * d * (1 + 0.025 * sin(v * 18 + t * 13))
    return [vec([x, y, z]), kind, kind ? 0.68 + 0.32 * exp(-h / 120) : 1]
  })
  // Hollow vessels with a turning lip and a recessed inner lining.
  // The central inflow and outflow vessels open into longitudinal troughs.
  function conduit(path, kind = 0, open = 0, flatten = 1) {
    const n = 40
    const spline = new T.CatmullRomCurve3(path.map(vec))
    const rings = Array.from({ length: n + 1 }, (_, i) => {
      const t = i / n,
        p = spline.getPoint(t),
        axis = spline.getTangent(t)
      const across = new T.Vector3(axis.y, -axis.x, 0).normalize()
      const forward = new T.Vector3().crossVectors(across, axis).normalize()
      return { p, axis, across, forward, r: sample(path, t)[3] }
    })
    const arc = PI - open
    function polar(i, u, scale, offset = 0) {
      const { p, axis, across, forward, r } = rings[i],
        a = open + 2 * arc * u
      return p
        .clone()
        .addScaledVector(axis, r * offset)
        .addScaledVector(across, sin(a) * r * scale)
        .addScaledVector(forward, cos(a) * r * scale * flatten)
    }
    patch(42, n, (u, v, i) => [polar(i, u, 1), kind])
    patch(
      42,
      n,
      (u, v, i) => [polar(i, u, 0.846), kind || 2, open ? 0.77 : 0.45],
      true,
    )
    for (const end of [0, n]) {
      patch(
        42,
        8,
        (u, v) => [
          polar(
            end,
            u,
            0.923 + 0.077 * cos(PI * v),
            (end ? 1 : -1) * 0.077 * sin(PI * v),
          ),
          kind,
        ],
        !end,
      )
    }
    if (open)
      for (const side of [0, 1]) {
        patch(
          4,
          n,
          (u, v, i) => [polar(i, side, 0.846 + 0.154 * u), kind],
          !!side,
        )
      }
  }
  conduit([
    [573, 471, -19, 69],
    [568, 355, 0, 70],
    [617, 245, -56, 83],
    [734, 210, -88, 75],
    [800, 224, -71, 69],
    [851, 271, -47, 63],
  ])
  conduit([
    [596, 186, -65, 52],
    [577, 111, -62, 41],
    [562, 52, -42, 50],
  ])
  conduit([
    [680, 196, -85, 41],
    [692, 115, -77, 31],
    [696, 24, -51, 37],
  ])
  conduit([
    [762, 192, -79, 42],
    [785, 115, -62, 34],
    [806, 48, -41, 39],
  ])
  conduit([
    [293, 486, -102, 96],
    [348, 314, -72, 84],
    [368, 112, -14, 88],
  ])
  conduit([
    [312, 458, -112, 87],
    [221, 352, -95, 55],
    [105, 317, -39, 44],
  ])
  conduit([
    [296, 439, -95, 51],
    [254, 328, -83, 32],
    [204, 217, -58, 32],
  ])
  conduit([
    [234, 461, -114, 63],
    [168, 451, -79, 42],
    [82, 445, -47, 39],
  ])
  conduit([
    [690, 451, -147, 78],
    [850, 418, -114, 57],
    [1005, 374, -35, 48],
  ])
  conduit([
    [845, 561, -167, 80],
    [947, 517, -114, 48],
    [1039, 507, -53, 45],
  ])
  conduit([
    [294, 790, -226, 69],
    [320, 864, -293, 67],
    [345, 952, -354, 54],
  ])
  // Open superior vena cava, pulmonary trunk and ascending aorta.
  conduit(
    [
      [328, 535, -68, 68],
      [345, 394, 40, 68],
      [365, 237, 40, 67],
      [368, 151, 21, 71],
    ],
    1,
    1.4,
  )
  conduit(
    [
      [470, 859, -10, 20],
      [478, 688, 106, 78],
      [501, 557, 83, 61],
      [586, 459, 44, 50],
      [704, 400, 49, 49],
      [865, 395, 53, 46],
    ],
    1,
    1.38,
  )
  conduit(
    [
      [575, 665, -23, 19],
      [590, 537, 166, 72],
      [578, 407, 140, 53],
      [574, 328, 46, 53],
    ],
    2,
    1.36,
  )
  // Muscular projections, tendinous cords, and leaflet sails.
  function bundle(points, kind) {
    const spline = new T.CatmullRomCurve3(points.map(vec))
    const frames = spline.computeFrenetFrames(20, false)
    const pts = spline.getSpacedPoints(20)
    patch(10, 20, (u, v, j) => {
      const r = sample(points, v)[3]
      return [
        pts[j]
          .clone()
          .addScaledVector(frames.normals[j], r * cos(tau * u))
          .addScaledVector(frames.binormals[j], r * sin(tau * u)),
        kind,
      ]
    })
  }
  for (const [x, y, dir, side] of [
    [288, 918, 1, 1],
    [387, 903, 1, 1],
    [679, 870, -1, 2],
    [793, 870, -1, 2],
  ]) {
    bundle(
      [
        [x + dir * 41, y + 152, -112, 39],
        [x + dir * 25, y + 81, -26, 35],
        [x, y + 21, 5, 19],
        [x, y, 11, 4],
      ],
      side,
    )
  }
  function leaflet(a, b, tip, anchor) {
    const [tx, ty, tz] = tip
    patch(30, 15, (u, v) => {
      const x0 = a[0] + u * (b[0] - a[0]),
        y0 = a[1] + u * (b[1] - a[1]) - 9 * sin(PI * u)
      const reach = 1 - abs(2 * u - 1) ** 1.5
      const x = x0 + v * (tx - (a[0] + b[0]) / 2) * reach
      const y = y0 + v * (ty - y0) * (0.13 + 0.87 * reach)
      const z = 58 + 28 * sin(PI * u) * sin(PI * v) + (tz - 58) * v
      return [vec([x, y, z]), 3]
    })
    for (let j = 1; j <= 6; j++) {
      const u = j / 7,
        f = 1 - abs(2 * u - 1) ** 1.5
      const x = a[0] + u * (b[0] - a[0]) + (tx - (a[0] + b[0]) / 2) * f
      const y0 = a[1] + u * (b[1] - a[1]) - 9 * sin(PI * u)
      const y = y0 + (ty - y0) * (0.13 + 0.87 * f) - 6
      const [ex, ey] = anchor
      bundle(
        [
          [x, y, tz, 3.5],
          [x * 0.5 + ex * 0.5, y * 0.5 + ey * 0.5, tz * 0.5, 1.8],
          [ex + (u - 0.5) * 10, ey + 10, 16, 3],
        ],
        3,
      )
    }
  }
  leaflet([184, 775], [321, 741], [288, 838, 37], [288, 918])
  leaflet([318, 741], [424, 740], [365, 810, 33], [387, 903])
  leaflet([606, 670], [753, 707], [703, 779, 39], [679, 870])
  leaflet([751, 707], [889, 674], [788, 781, 41], [793, 870])
  for (const [x, y, z, r] of [
    [480, 642, 115, 59],
    [590, 499, 176, 63],
  ]) {
    for (const side of [-1, 1])
      patch(22, 16, (u, v) => {
        const w = sin(u * PI)
        return [
          vec([
            x + side * u * r,
            y + u * 25 + v * (20 + 24 * w - 17 * u),
            z + 23 * w * sin(v * PI) - v * 16,
          ]),
          3,
        ]
      })
  }
  // Ridges within the low-pressure ventricle.
  for (let i = 0; i < 5; i++) {
    const y = 914 + i * 54,
      x = 206 + i * 38
    bundle(
      [
        [x, y, -4, 5],
        [x + 48, y + 12, -51, 11],
        [x + 101, y + 45, -75, 9],
        [min(493, x + 153), y + 111, -81, 4],
      ],
      1,
    )
  }
  // Posterior vessels follow the curved outer wall down to the apex.
  const cross = sections(outline)
  const rear = (y, t, r) => {
    const [, l, h, d] = cross(y)
    const f = Math.acos(1 - 2 * t) / PI
    const v = outline.findIndex((row) => row[0] >= y)
    const phase =
      (v - 1 + (y - outline[v - 1][0]) / (outline[v][0] - outline[v - 1][0])) /
      (outline.length - 1)
    return [
      l + t * (h - l),
      y,
      -sin(f * PI) * d * (1 + 0.025 * sin(phase * 18 + f * 13)) - 2,
      r,
    ]
  }
  for (const knots of [
    [
      [630, 0.09, 11],
      [667, 0.24, 14],
      [693, 0.43, 14],
      [679, 0.62, 11],
      [635, 0.83, 10],
      [620, 0.96, 4],
    ],
    [
      [686, 0.48, 13],
      [775, 0.53, 10],
      [902, 0.52, 9],
      [1040, 0.48, 7],
      [1182, 0.42, 5],
      [1320, 0.46, 1],
    ],
    [
      [774, 0.53, 7],
      [809, 0.63, 6],
      [859, 0.74, 5],
      [976, 0.83, 2],
      [1020, 0.85, 0.4],
    ],
    [
      [902, 0.52, 7],
      [971, 0.4, 5],
      [1075, 0.34, 4],
      [1141, 0.24, 0.3],
    ],
    [
      [679, 0.62, 8],
      [731, 0.75, 5],
      [813, 0.88, 3],
      [895, 0.96, 0.3],
    ],
    [
      [692, 0.36, 8],
      [788, 0.31, 5],
      [898, 0.17, 4],
      [969, 0.13, 0.4],
    ],
    [
      [1040, 0.48, 6],
      [1070, 0.6, 4],
      [1186, 0.71, 4],
      [1235, 0.76, 0.5],
    ],
    [
      [731, 0.75, 4],
      [805, 0.72, 3],
      [850, 0.76, 0.2],
    ],
    [
      [788, 0.31, 4],
      [842, 0.35, 3],
      [909, 0.31, 1],
    ],
  ])
    bundle(
      knots.map((p) => rear(...p)),
      0,
    )
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('tissue', new T.Float32BufferAttribute(types, 2))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}

// Use a front-depth prepass to keep the original glass finish on the
// corresponding surfaces only. Hidden faces get their own tissue lighting.
const vertexShader = `
 attribute vec2 tissue;
 varying vec3 pt,nView,nWorld;
 varying vec2 kind;
 void main(){
   pt=position;
   nView=normalMatrix*normal;
   nWorld=normal;
   kind=tissue;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragmentShader = `
 varying vec3 pt,nView,nWorld;
 varying vec2 kind;
 uniform sampler2D art,outerArt,depthMap;
 uniform float turn;
 float gloss(vec3 n, vec3 l, float e){return pow(max(0.,dot(n,normalize(l))),e);}
 void main(){
   vec2 uv=pt.xy/vec2(1122.,1402.)+.5;
   vec4 coat=texture2D(art,uv);
   vec3 n=normalize(nView);
   if(n.z<0.)n=-n;
   float gap=(texture2D(depthMap,uv).r-.5)*1400.-pt.z;
   float front=(1.-smoothstep(3.,17.,gap))*coat.a;
   float angle=smoothstep(.002,.54,turn);
   if(coat.a<.25 && turn<.002)discard;
   vec2 st=vec2(.45,.37)+vec2(pt.x*.00052,pt.y*.00035)+.031*nWorld.xy;
   vec3 grain=texture2D(outerArt,st).rgb;
   float bl=1.-smoothstep(.08,.52,abs(kind.x-1.));
   float leaf=smoothstep(2.7,2.94,kind.x);
   vec3 ruby=vec3(.31,.01,.018)+grain*vec3(.45,.20,.15);
   vec3 base=mix(ruby,vec3(.019,.084,.39)+grain.bgr*vec3(.1,.28,.47),bl);
   base=mix(base,vec3(.94,.66,.43)+grain*.14,leaf);
   float fres=pow(1.-n.z,2.2);
   float spec=gloss(n,vec3(-.55,.65,.58),21.)*.38+gloss(n,vec3(.79,.41,.3),81.)*.75+
    gloss(n,vec3(-.52,.71,.52),164.)*.84+gloss(n,vec3(-.92,-.22,.3),102.)*.57;
   float reflected=gloss(n,vec3(.53,-.44,.7),15.);
   float stripe=pow(max(0.,1.-abs(n.x+.31*n.y+.47)),28.)*max(0.,n.y+.4);
   vec3 lit=base*(.49+.42*n.z+.2*n.y+1.24*fres+.37*reflected)*kind.y;
   vec3 glossColor=(spec+stripe*.49+.55*pow(fres,3.)+.18*gloss(n,vec3(.33,-.29,.9),39.))*vec3(1.,.89,.87)*kind.y;
   float preserve=front*(1.-.72*angle)*(1.-angle*(1.-smoothstep(.06,.36,abs(nWorld.z))));
   // Keep exposed valve fibers light even when the cut is viewed obliquely.
   preserve*=1.-leaf*angle*.8;
   vec3 color=mix(lit,coat.rgb,preserve)+glossColor*(1.-preserve);
   gl_FragColor=vec4(color,1.);
 }`
export function createSection(canvas, art, outerArt, geometry, flow, gl) {
  const renderer = new T.WebGLRenderer({ canvas, context: gl, alpha: true })
  const ext = gl.getExtension('WEBGL_debug_renderer_info')
  const software =
    !ext ||
    /swiftshader|llvmpipe|software/i.test(
      gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),
    )
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-561, 561, 701, -701, 1, 4000)
  camera.position.z = 2000
  const target = new T.WebGLRenderTarget(1122, 1402)
  const texture = (img) => {
    const t = new T.Texture(img)
    t.needsUpdate = true
    return t
  }
  const uniforms = {
    art: { value: texture(art) },
    outerArt: { value: texture(outerArt) },
    depthMap: { value: target.texture },
    turn: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    side: 2,
  })
  const tissue = new T.Mesh(geometry, material)
  const group = new T.Group()
  group.add(tissue)
  scene.add(group)
  const depth = new T.ShaderMaterial({
    vertexShader,
    fragmentShader:
      'varying vec3 pt; void main(){gl_FragColor=vec4(vec3(pt.z/1400.+.5),1.);}',
    side: 2,
  })
  scene.overrideMaterial = depth
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  depth.dispose()
  const anatomy = cardiacDetails()
  group.add(flow.group,anatomy.group)
  const half = 850
  camera.left = camera.bottom = -half
  camera.right = camera.top = half
  camera.updateProjectionMatrix()
  let last = 0
  return (yaw, pitch, moving, circulation, elapsed, zoom, mode, picked, fraction) => {
    anatomy.update(mode,picked,fraction)
    const size = Math.min(
      software ? (moving ? 500 : circulation || mode === "signal" ? 800 : 1100) : 1900,
      Math.round(
        ((canvas.parentElement.clientHeight * half) / 701) *
          Math.max(1.8, devicePixelRatio) *
          Math.min(1.4, zoom),
      ),
    )
    if (size !== last) {
      renderer.setSize(size, size, false)
      last = size
    }
    group.rotation.set(pitch, yaw, 0, 'XYZ')
    uniforms.turn.value = 1 - Math.cos(yaw) * Math.cos(pitch)
    flow.group.visible = circulation
    if (circulation) flow.animate(elapsed, uniforms.turn.value)
    renderer.render(scene, camera)
  }
}

// Intersect an orthographic ray with the actual front-facing tissue.
// Used once per marker, including recessed chamber markers.
export function surfaceQuery(geometry) {
  const vertices = geometry.attributes.position.array,
    idx = geometry.index.array
  const cache = new Map()
  return (x, y) => {
    const key = x + ':' + y
    if (cache.has(key)) return cache.get(key)
    let z = -Infinity
    for (let i = 0; i < idx.length; i += 3) {
      const a = 3 * idx[i],
        b = 3 * idx[i + 1],
        c = 3 * idx[i + 2]
      const ax = vertices[a],
        bx = vertices[b],
        cx = vertices[c]
      if (x < min(ax, bx, cx) || x > max(ax, bx, cx)) continue
      const ay = vertices[a + 1],
        by = vertices[b + 1],
        cy = vertices[c + 1]
      if (y < min(ay, by, cy) || y > max(ay, by, cy)) continue
      const det = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax)
      if (abs(det) < 1e-5) continue
      const u = ((x - ax) * (cy - ay) - (y - ay) * (cx - ax)) / det
      const v = ((bx - ax) * (y - ay) - (by - ay) * (x - ax)) / det
      if (u >= 0 && v >= 0 && u + v <= 1)
        z = max(
          z,
          (1 - u - v) * vertices[a + 2] +
            u * vertices[b + 2] +
            v * vertices[c + 2],
        )
    }
    if (!Number.isFinite(z)) z = 0
    cache.set(key, z)
    return z
  }
}
