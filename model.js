import * as T from './vendor/three.js'

// The units of the model correspond to the front texture's pixel coordinates.
const vec = (x, y, z) => new T.Vector3(x - 561, 701 - y, z)
const tau = 2 * Math.PI
const { sin, cos, sqrt, max, abs } = Math
const gauss = (x) => Math.exp(-x * x)
const rings = [
  [435, 350, 1, 1],
  [460, 363, 118, 128],
  [515, 418, 247, 215],
  [580, 480, 321, 267],
  [650, 505, 374, 309],
  [730, 512, 406, 334],
  [804, 515, 410, 347],
  [900, 511, 392, 334],
  [1010, 502, 351, 303],
  [1125, 490, 290, 245],
  [1230, 482, 203, 182],
  [1309, 474, 118, 114],
  [1353, 479, 61, 65],
  [1373, 487, 1, 1],
]
function section(y) {
  const j = rings.findIndex((r) => r[0] >= y)
  if (j <= 0) return rings[j === 0 ? 0 : rings.length - 1]
  const a = rings[j - 1],
    b = rings[j],
    p = rings[j - 2] || a,
    q = rings[j + 1] || b,
    t = (y - a[0]) / (b[0] - a[0])
  return a.map(
    (v, i) =>
      v +
      0.5 *
        t *
        (b[i] -
          p[i] +
          t *
            (2 * p[i] -
              5 * v +
              4 * b[i] -
              q[i] +
              t * (3 * (v - b[i]) + q[i] - p[i]))),
  )
}
function profile(y, a) {
  const [, cx, w, d] = section(y)
  const x = cx + w * sin(a),
    c = cos(a)
  const groove =
    gauss((x - 675 + 0.47 * (y - 700)) / 35) * gauss((y - 890) / 380)
  const shape =
    1 +
    0.033 * sin(3 * a + y * 0.003) +
    0.018 * cos(6 * a - y * 0.002) +
    0.009 * sin(a * 9 + y * 0.015)
  const z = d * c * (shape - 0.082 * groove) - 35 + 70 * gauss((y - 1410) / 240)
  return vec(x, y, z)
}
function surface(x, y, back = false) {
  const [, cx, w] = section(y)
  const a = Math.asin(T.MathUtils.clamp((x - cx) / w, -0.995, 0.995))
  return profile(y, back ? Math.PI - a : a)
}

export function build(material) {
  const group = new T.Group()
  // Closed latitudes with shared vertices for continuous normals.
  function shell(rows, cols, sample, kind) {
    const pos = [],
      uv = [],
      idx = [],
      type = []
    for (let j = 0; j <= rows; j++) {
      for (let i = 0; i < cols; i++) {
        const [point, u, v, shade = 1] = sample((i * tau) / cols, j / rows, j)
        pos.push(...point.toArray())
        uv.push(u, v)
        type.push(kind, shade)
        if (j) {
          const a = (j - 1) * cols + i,
            b = (j - 1) * cols + ((i + 1) % cols)
          if (kind < 2) idx.push(a, a + cols, b, b, a + cols, b + cols)
          else idx.push(a, b, a + cols, b, b + cols, a + cols)
        }
      }
    }
    const g = new T.BufferGeometry()
    for (const [name, data, n] of [
      ['position', pos, 3],
      ['uv', uv, 2],
      ['part', type, 2],
    ])
      g.setAttribute(name, new T.Float32BufferAttribute(data, n))
    g.setIndex(idx)
    g.computeVertexNormals()
    group.add(new T.Mesh(g, material))
  }
  shell(
    112,
    112,
    (a, t) => {
      const y = 435 + t * 938,
        p = profile(y, a)
      const ny = 590 + 735 * t
      const [, cx, w] = section(ny)
      return [p, (cx + w * 0.82 * sin(2 * a + 0.5)) / 1122, 1 - ny / 1402]
    },
    0,
  )
  function lobe(x, y, z, rx, ry, rz, tilt = 0) {
    shell(
      28,
      42,
      (a, t) => {
        const b = (t - 0.5) * Math.PI,
          r = cos(b) * (1 + 0.04 * sin(a * 3 + b * 4) + 0.025 * sin(a * 5 - b))
        return [
          vec(
            x + rx * r * sin(a) + tilt * sin(b),
            y + ry * sin(b),
            z + rz * r * cos(a),
          ),
          0.43 + 0.09 * sin(a) * r,
          0.43 - 0.078 * sin(b),
        ]
      },
      1,
    )
  }
  lobe(318, 564, -22, 214, 266, 218, -4)
  lobe(280, 505, 74, 128, 225, 148, -80)
  lobe(644, 564, -93, 238, 218, 203, 55)
  lobe(795, 610, 13, 104, 159, 151, 52)
  lobe(524, 635, -192, 222, 198, 140)
  // Variable-radius splines with a rounded lip and an inner wall.
  function tube(points, radii, kind = 2) {
    const path = new T.CatmullRomCurve3(
      points.map((p) => (p.isVector3 ? p : vec(...p))),
    )
    const n = kind >= 3 && kind !== 4 ? Math.max(12, points.length * 4) : 36
    const frames = path.computeFrenetFrames(n, false)
    const centers = path.getSpacedPoints(n)
    const extra = kind >= 3 && kind !== 4 ? 0 : 20
    shell(
      n + extra,
      kind >= 3 && kind !== 4 ? 9 : 36,
      (a, t, j) => {
        const k = Math.min(j, n) - Math.max(0, j - n - 10),
          v = k / n,
          ri = v * (radii.length - 1),
          ii = Math.min(Math.floor(ri), radii.length - 2)
        let r = T.MathUtils.lerp(radii[ii], radii[ii + 1], ri - ii),
          offset = 0,
          shade = 1
        if (j > n) {
          const b = (Math.min(j - n, 10) * Math.PI) / 10
          offset = 0.08 * sin(b)
          if (j > n + 10) {
            shade = 0.35 + 0.59 * Math.exp(-(j - n - 10) * 0.32)
          }
          r *= j === n + 20 ? 0.0001 : 0.92 + 0.08 * cos(b)
        }
        const p = centers[k]
          .clone()
          .addScaledVector(frames.tangents[k], offset * r)
        r *= 1 + 0.015 * sin(a * 5 + v * 9) + 0.01 * cos(a * 9 - v * 5)
        p.addScaledVector(frames.normals[k], r * cos(a)).addScaledVector(
          frames.binormals[k],
          r * sin(a),
        )
        return [p, 0.356 + 0.06 * sin(a * 2 + v * 2), 0.79 + 0.11 * v, shade]
      },
      kind,
    )
  }
  tube(
    [
      [313, 615, -34],
      [382, 355, -30],
      [405, 204, -50],
      [398, 90, -13],
    ],
    [136, 98, 74, 84],
  )
  tube(
    [
      [480, 612, 24],
      [504, 402, 2],
      [573, 273, -17],
      [710, 215, -27],
      [794, 238, -59],
      [826, 263, -94],
    ],
    [113, 97, 91, 81, 77],
  )
  tube(
    [
      [611, 215, -38],
      [584, 122, -38],
      [584, 47, -25],
    ],
    [51, 38, 45],
  )
  tube(
    [
      [664, 197, -60],
      [681, 117, -58],
      [691, 25, -45],
    ],
    [41, 29, 33],
  )
  tube(
    [
      [723, 198, -61],
      [751, 115, -74],
      [777, 50, -50],
    ],
    [38, 30, 34],
  )
  tube(
    [
      [506, 654, 168],
      [590, 546, 159],
      [670, 422, 123],
      [745, 405, 99],
      [888, 388, 96],
      [991, 387, 132],
    ],
    [111, 86, 69, 54, 48, 58],
  )
  tube(
    [
      [695, 470, 84],
      [596, 405, -143],
      [346, 391, -155],
      [185, 419, -112],
      [89, 421, -89],
    ],
    [69, 65, 51, 40, 46],
  )
  tube(
    [
      [347, 474, -120],
      [256, 368, -97],
      [182, 311, -69],
      [135, 272, -35],
    ],
    [69, 47, 32, 36],
  )
  tube(
    [
      [306, 391, -109],
      [276, 292, -93],
      [256, 199, -72],
    ],
    [48, 28, 33],
  )
  tube(
    [
      [716, 613, -123],
      [843, 498, -126],
      [948, 521, -113],
      [1044, 562, -77],
    ],
    [91, 72, 42, 46],
  )
  tube(
    [
      [806, 569, -155],
      [960, 520, -166],
      [1053, 476, -135],
    ],
    [55, 26, 23],
  )
  tube(
    [
      [711, 647, -158],
      [818, 574, -217],
      [854, 466, -243],
      [946, 413, -229],
    ],
    [76, 57, 39, 42],
  )
  tube(
    [
      [281, 588, -120],
      [281, 692, -224],
      [291, 848, -327],
      [302, 951, -364],
    ],
    [89, 75, 64, 68], 4,
  )
  // Coronary arteries follow the ventricular surface.
  const branches = [
    [
      [467, 549],
      [419, 582],
      [351, 655],
      [236, 705],
      [155, 798],
      [171, 942],
    ],
    [
      [670, 596],
      [688, 670],
      [660, 748],
      [602, 841],
      [570, 956],
      [480, 1063],
      [437, 1181],
      [362, 1265],
      [410, 1330],
    ],
    [
      [681, 618],
      [775, 679],
      [860, 698],
      [908, 771],
      [901, 871],
    ],
    [
      [678, 712],
      [621, 755],
      [563, 790],
      [484, 813],
      [408, 870],
    ],
    [
      [601, 846],
      [525, 890],
      [432, 907],
      [323, 931],
      [261, 986],
    ],
    [
      [578, 934],
      [643, 879],
      [717, 829],
      [750, 747],
    ],
    [
      [560, 982],
      [519, 1067],
      [520, 1197],
      [473, 1290],
    ],
    [
      [479, 1062],
      [411, 1114],
      [302, 1119],
      [242, 1164],
    ],
    [
      [718, 666],
      [755, 772],
      [798, 843],
      [844, 949],
    ],
    [
      [350, 654],
      [318, 731],
      [302, 867],
      [349, 993],
    ],
    [
      [317, 742],
      [224, 793],
      [189, 882],
      [217, 996],
    ],
    [
      [423, 580],
      [403, 663],
      [421, 754],
      [475, 804],
    ],
    [
      [802, 835],
      [747, 919],
      [739, 996],
      [677, 1088],
    ],
  ]
  // Distinct coronary trunks. Each origin terminates in the aortic root.
  // Keep anterior branches on the tissue, around the pulmonary outflow tract.
  const anterior = (x,y) => {
    const p = surface(x,y)
    p.z += 6
    return p
  }
  const fork = vec(676,599,276)
  tube([[535,497,112],[579,529,216],[619,564,269],fork], [12,16,17,16],6)
  tube([[482,487,95],[470,537,232],[430,576,273],[390,612,257],
        [343,659,238],[240,710,216],[160,775,157],[114,811,40],
        [121,844,-98],[180,852,-222],[278,818,-303],[396,795,-369],[489,787,-378]],
       [13,16,15,13,12,10,8,3],5)
  tube([fork,vec(688,675,292), ...branches[1].slice(2).map(p=>anterior(...p))],
       [16,14,13,10,8,5,1],7)
  tube([fork, [739,633,234],[802,671,179],[863,692,109],[885,711,24],
        [882,710,-112],[826,685,-198],[749,665,-286],[661,668,-336],[586,682,-359]],
       [14,14,12,10,8,5,1],8)
  // Posterior atrioventricular groove, widening toward the right atrium.
  tube([[844,742,-210],[777,739,-295],[687,738,-350],[553,731,-389],
        [443,711,-371],[362,685,-333],[304,666,-278],[288,650,-200]],
       [5,10,15,20,23,24,16],9)
  tube([[542,732,-378],[522,837,-386],[507,940,-369],[478,1050,-310],
        [466,1191,-201],[470,1289,-126]], [10,8,6,3,1],3)
  for (let back of [false, true]) {
    branches.forEach((path, i) => {
      if (i < 3) return
      const pts = path.map(([x, y]) => surface(back ? 1000 - x : x, y, back))
      tube(pts, [7, 5, 3, 0.3], 3)
      const [x, y] = path[1], s = i % 2 ? 1 : -1
      tube([[x, y], [x+26*s,y+52], [x+46*s,y+79], [x+55*s,y+120]]
        .map(([a, b]) => surface(back ? 1000-a : a,b,back)),[4,2,0.1],3)
    })
  }
  return group
}

const vertexShader = `
 attribute vec2 part;
 varying vec3 vN,pt;
 varying vec2 st,info;
 void main(){
   st=uv;pt=position;info=part;
   vN=normalMatrix*normal;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
 }`
const fragmentShader = `
 uniform sampler2D art,depthMap;
 varying vec3 vN,pt;
 varying vec2 st,info;
 uniform float turn, picked;
 float light(vec3 n, vec3 axis,float power){
   return pow(max(0.,dot(n,normalize(axis))),power);
 }
 void main(){
   vec3 n=normalize(vN);
   if(n.z<0.) n=-n;
   vec2 uv=pt.xy/vec2(1122.,1402.)+.5;
   vec4 front=texture2D(art,uv);
   float delta=(texture2D(depthMap,uv).r-.5)*1200.-pt.z;
   float mask=front.a*(1.-smoothstep(3.,34.,delta))*(1.-smoothstep(.06,.73,turn));
   vec3 tex=texture2D(art,st).rgb;
   vec3 color=tex*vec3(.91,.48,.46);
   if(info.x>2.5)color=vec3(.57,.016,.018)+tex*.14;
   float rim=pow(1.-abs(n.z),2.);
   float shine=light(n,vec3(-.56,.6,.6),19.)*.27+light(n,vec3(.86,.35,.3),90.)*.7
              +light(n,vec3(-.46,.63,.54),220.)*.84+light(n,vec3(-.9,-.25,.3),110.)*.65;
   float glow=light(n,vec3(.45,-.54,.7),18.);
   color*=.52+.42*n.z+.16*n.y;
   color+=vec3(.6,.066,.033)*(rim+glow)+vec3(.23,.015,.03)*light(n,vec3(.15,.25,1.),8.);
   float strip=pow(max(0.,1.-abs(n.x+.39*n.y+.41)),24.)*max(0.,n.y+.4);
   shine+=strip*.43+light(n,vec3(.5,.8,.24),34.)*.48;
   color*=info.y;
   color=mix(color,front.rgb,mask);
   color+=(1.-mask*.88)*(vec3(1.,.86,.88)*shine+vec3(.6,.38,.34)*pow(rim,3.))*info.y;
   if(info.x>3.5) {
     if(info.x>8.5 || info.x<4.5) color=mix(color,vec3(.16,.08,.34)*(.58+n.z)+vec3(shine+.22*rim),.68);
     if(abs(info.x-3.-picked)<.2){
       color=vec3(1.,.51,.09)*(.55+.53*n.z+.18*n.y)+vec3(.45,.38,.31)*(shine+rim*.7);
       color*=info.y;
     }
   }
   gl_FragColor=vec4(color,1.);
 }`

export function createViewer(container, img) {
  const canvas = document.createElement('canvas')
  const test = canvas.getContext('webgl2', { alpha: true, antialias: false })
  if (!test) throw new Error('WebGL2 unavailable')
  const ext = test.getExtension('WEBGL_debug_renderer_info')
  const software =
    !ext ||
    /swiftshader|llvmpipe|software/i.test(
      test.getParameter(ext.UNMASKED_RENDERER_WEBGL),
    )
  const renderer = new T.WebGLRenderer({ canvas, context: test, alpha: true })
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-561, 561, 701, -701, 1, 4000)
  camera.position.z = 2000
  const tex = new T.Texture(img)
  tex.needsUpdate = true
  tex.anisotropy = 4
  const target = new T.WebGLRenderTarget(1122, 1402)
  const uniforms = {
    art: { value: tex },
    depthMap: { value: target.texture },
    turn: { value: 0 },
    picked: { value: 0 },
  }
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    side: T.FrontSide,
  })
  const model = build(material)
  scene.add(model)
  const depth = new T.ShaderMaterial({
    vertexShader,
    fragmentShader:
      'varying vec3 pt; void main(){gl_FragColor=vec4(vec3(pt.z/1200.+.5),1.);}',
    side: T.FrontSide,
  })
  scene.overrideMaterial = depth
  renderer.setRenderTarget(target)
  renderer.render(scene, camera)
  renderer.setRenderTarget(null)
  scene.overrideMaterial = null
  depth.dispose()
  const half = 850
  camera.left = camera.bottom = -half
  camera.right = camera.top = half
  camera.updateProjectionMatrix()

  canvas.style.height = (100 * half) / 701 + '%'
  container.append(canvas)
  let last = 0
  return (yaw, pitch, picked=0) => {
    uniforms.picked.value=picked
    const size = Math.min(
      software ? 1050 : 1900,
      Math.round(
        ((container.clientHeight * half) / 701) *
          Math.max(1.65, devicePixelRatio),
      ),
    )
    if (size !== last) {
      renderer.setSize(size, size, false)
      last = size
    }
    model.rotation.set(pitch, yaw, 0, 'XYZ')
    const turn = 1 - Math.cos(yaw) * Math.cos(pitch)
    uniforms.turn.value = turn
    renderer.render(scene, camera)
  }
}
