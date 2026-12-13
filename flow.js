import * as T from './vendor/three.js'
import { paths } from './inside.js'
const { sin, cos, PI, min, max } = Math
const V = T.Vector3
const TAU = 2 * PI
// Depth knots along the original two paths. The pulmonary passage
// crosses behind the ascending aorta, then emerges on its left.
const depth = [
  [
    [157, 93],
    [380, 98],
    [535, 64],
    [609, 5],
    [680, 42],
    [755, 104],
    [833, 42],
    [936, -8],
    [1065, -7],
    [956, 13],
    [835, 87],
    [689, 174],
    [553, 132],
    [468, 93],
    [400, 103],
  ],
  [
    [505, -8],
    [535, 101],
    [575, 55],
    [667, 103],
    [755, 117],
    [820, 49],
    [912, -27],
    [1080, -40],
    [947, -6],
    [815, 22],
    [710, 112],
    [567, 221],
    [460, 207],
    [339, 131],
    [220, 77],
  ],
]
function channel(d, id) {
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path')
  path.setAttribute('d', d)
  const len = path.getTotalLength()
  const points = Array.from({ length: 1201 }, (_, i) =>
    path.getPointAtLength((len * i) / 1200),
  )
  const low = points.reduce((r, p, i) => (p.y > points[r].y ? i : r), 0)
  const knots = depth[id]
  const end = points.findIndex((p, i) => i > low && p.y <= (id ? 222 : 409))
  return points.map(({ x, y }, i) => {
    const up = i > low
    let k = up ? 8 : 0
    while (
      k < knots.length - 2 &&
      (up ? y < knots[k + 1][0] : k < 7 && y > knots[k + 1][0])
    )
      k++
    const [a, b] = knots[k],
      [c, e] = knots[k + 1]
    const t = min(1, max(0, (y - a) / (c - a)))
    let z = b + (e - b) * t * t * (3 - 2 * t)
    if (!id && i < low && y > 445 && y < 575)
      z += 44 * sin((PI * (y - 445)) / 130)
    if (id && i < low && y < 575) z += 74 * sin(PI * min(1, (1031 - x) / 291))
    if (i >= end && end > 0) {
      const f = (i - end) / (1200 - end)
      z = id ? 77 - 45 * f * f : 103 - 38 * f * f
    }
    return new V(x - 561, 701 - y, z)
  })
}
function grid(n, m, sample) {
  const pos = [],
    params = [],
    idx = []
  for (let j = 0; j <= m; j++)
    for (let i = 0; i <= n; i++) {
      const [p, u, v] = sample(i / n, j / m, j)
      pos.push(...p.toArray())
      params.push(u, v)
      if (i && j) {
        const d = j * (n + 1) + i,
          b = d - n - 1
        idx.push(b - 1, b, d - 1, d - 1, b, d)
      }
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('profile', new T.Float32BufferAttribute(params, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
const vertexShader = `
 attribute vec2 profile;
 varying vec2 st;
 varying vec3 N;
 void main(){
 st=profile;N=normalMatrix*normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragmentShader = `
 varying vec2 st;
 varying vec3 N;
 uniform float form,oxygen,fade;
 void main(){
   vec3 base=mix(vec3(0.,.58,1.),vec3(1.,.19,.08),oxygen);
   vec3 edge=mix(vec3(.43,.94,1.),vec3(1.,.74,.43),oxygen);
   vec3 n=normalize(N);
   float facing=abs(n.z);
   float spec=pow(abs(dot(n,normalize(vec3(-.53,.64,.64)))),24.);
   vec3 c;
   float a=fade;
   if(form<.5){
      c=base;
      a*=.14+.11*facing;
   }else if(form<1.5){
      c=edge;a*=.83;
   }else if(form<2.5){
      c=mix(base,edge,smoothstep(0.,.74,st.x));
      c=mix(c,vec3(1.,.98,.89),smoothstep(.68,.86,st.x));
      c=mix(c,base,smoothstep(.87,1.,st.x));
      c=c*(.94+.16*facing)+.45*spec;
   }else{
      c=vec3(1.);
   }
   gl_FragColor=vec4(c,a);
 }`
function surface(g, form, oxygen) {
  const uniforms = {
    form: { value: form },
    oxygen: { value: oxygen },
    fade: { value: 1 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader,
    fragmentShader,
    side: 2,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
  })
  const mesh = new T.Mesh(g, mat)
  mesh.renderOrder = form + 1
  return mesh
}
function channelTube(points, r) {
  return grid(10, 200, (u, v, j) => {
    const i = j * 6
    const d = points[min(1200, i + 1)]
      .clone()
      .sub(points[max(i - 1, 0)])
      .normalize()
    const side = new V(-d.y, d.x, 0).normalize(),
      up = new V().crossVectors(d, side)
    const p = points[i]
      .clone()
      .addScaledVector(side, r * sin(TAU * u))
      .addScaledVector(up, r * cos(TAU * u))
    return [p, u, v]
  })
}
export function makeFlow() {
  const group = new T.Group()
  const cell = grid(20, 14, (u, v) => {
    const r = sin(v * PI),
      h = cos(v * PI) * (2.4 + 9 * r * r)
    return [new V(17 * r * cos(u * TAU), 17 * r * sin(u * TAU), h), r, v]
  })
  const arrow = grid(8, 12, (u, v) => {
    const a = TAU * u,
      s = v < 0.5 ? 1 : -1
    return [
      new V(
        8 - 39 * Math.abs(v - 0.5) + s * 4 * cos(a),
        32 * v - 16 + 4 * cos(a),
        4 * sin(a),
      ),
      u,
      v,
    ]
  })
  const routes = paths.map((path, id) => {
    const points = channel(path, id)
    group.add(
      surface(channelTube(points, 24), 0, id),
      surface(channelTube(points, 3), 1, id),
    )
    const cells = Array.from({ length: 40 }, (_, j) => {
      const m = j % 5 ? surface(cell, 2, id) : surface(arrow, 3, id)
      group.add(m)
      return m
    })
    return { points, cells }
  })
  let xray = false
  function animate(elapsed, turn = 0) {
    // Reveal the same circulating cells through the posterior wall.
    if (xray !== turn > 1) {
      xray = turn > 1
      for (const m of group.children) m.material.depthTest = !xray
    }
    for (const { points, cells } of routes)
      cells.forEach((m, j) => {
        const f = (elapsed / 5100 + j / 40) % 1,
          i = Math.floor(1200 * f)
        const p = points[i],
          q = points[i + 1]
        const angle = Math.atan2(q.y - p.y, q.x - p.x)
        const phase = j * 13.73 + f * 18
        m.position.copy(p).lerp(q, f * 1200 - i)
        m.material.uniforms.fade.value =
          min(1, f * 28, (1 - f) * 28) * (xray ? 0.74 : 1)
        if (j % 5) {
          m.position.x += sin(angle) * sin(phase) * 14
          m.position.y -= cos(angle) * sin(phase) * 14
          m.position.z += cos(phase) * 8
          m.rotation.set(
            0.87 - 0.26 * cos(phase),
            0.16 * sin(phase),
            angle - sin(phase * 0.74) * 0.72,
            'ZXY',
          )
        } else {
          m.rotation.set(
            0,
            -Math.atan2(q.z - p.z, Math.hypot(q.y - p.y, q.x - p.x)),
            angle,
            'ZYX',
          )
        }
      })
  }
  return { group, routes, animate }
}
