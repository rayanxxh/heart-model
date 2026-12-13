import { cardiacDetails } from './cardiac.js'
// CPU triangle rasterizer for embedded browsers without WebGL. It rotates
// the same tissue mesh and blood cell geometry, using a per-pixel depth test.
export function softwareSection(canvas, finish, geometry, flow) {
  const outer = !flow
  const meshes = outer ? geometry.children.map((m) => m.geometry) : [geometry]
  const ctx = canvas.getContext('2d')
  const temp = document.createElement('canvas')
  temp.width = 1122
  temp.height = 1402
  const source = temp.getContext('2d')
  source.drawImage(finish, 0, 0)
  const pixels = source.getImageData(0, 0, 1122, 1402).data
  const { abs, max, min, sin, cos, round, floor, ceil } = Math
  let size = 0,
    scale,
    frame,
    base,
    zbuffer,
    depth
  const details=outer ? null : cardiacDetails()
  let angle, tilt, blood, lastMode, selected, clock
  const projected = new Float32Array(
    Math.max(12000, ...meshes.map((g) => g.attributes.position.count)) * 4,
  )
  function mesh(g, transform, mode = -1, oxygen = 0, opacity = 1) {
    const attr = g.attributes,
      xyz = attr.position.array,
      normal = attr.normal.array,
      index = g.index.array
    const array = projected,
      m = transform
    for (let j = 0, k = 0; j < xyz.length; j += 3, k += 4) {
      const x = xyz[j],
        y = xyz[j + 1],
        z = xyz[j + 2]
      array[k] = size / 2 + scale * (m[0] * x + m[4] * y + m[8] * z + m[12])
      array[k + 1] = size / 2 - scale * (m[1] * x + m[5] * y + m[9] * z + m[13])
      array[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14]
      const nx = normal[j],
        ny = normal[j + 1],
        nz = normal[j + 2]
      const view = abs(nx * m[2] + ny * m[6] + nz * m[10])
      const light = abs(
        0.55 * (nx * m[0] + ny * m[4] + nz * m[8]) -
          0.57 * (nx * m[1] + ny * m[5] + nz * m[9]) -
          0.61 * (nx * m[2] + ny * m[6] + nz * m[10]),
      )
      array[k + 3] = 0.54 + 0.47 * view + 0.34 * (1 - view) ** 2 + light ** 28
    }
    const img = frame.data
    const front = mode < 0 ? max(0, cos(angle) * cos(tilt)) : 0
    for (let j = 0; j < index.length; j += 3) {
      const ai = index[j],
        bi = index[j + 1],
        ci = index[j + 2],
        a = ai * 4,
        b = bi * 4,
        c = ci * 4
      const ax = array[a],
        ay = array[a + 1],
        bx = array[b],
        by = array[b + 1],
        cx = array[c],
        cy = array[c + 1]
      const l = max(0, ceil(min(ax, bx, cx))),
        r = min(size - 1, floor(max(ax, bx, cx)))
      const top = max(0, ceil(min(ay, by, cy))),
        bottom = min(size - 1, floor(max(ay, by, cy)))
      if (r < l || bottom < top) continue
      const det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
      if (abs(det) < 0.0001) continue
      const du = (cy - ay) / det,
        dv = (ay - by) / det
      const type = g.userData.detail || 0
      const shape = mode === -1 && !outer ? attr.tissue.array[ai * 2] : 0
      const blue = shape === 1
      for (let y = top; y <= bottom; y++) {
        let u = (l - ax) * du - ((y - ay) * (cx - ax)) / det,
          v = (l - ax) * dv + ((y - ay) * (bx - ax)) / det
        for (let x = l; x <= r; x++, u += du, v += dv) {
          const w = 1 - u - v
          if (u < -0.00001 || v < -0.00001 || w < -0.00001) continue
          const i = y * size + x,
            p = i * 4
          const z = w * array[a + 2] + u * array[b + 2] + v * array[c + 2]
          if (z < zbuffer[i] && (mode < 0 || cos(angle) * cos(tilt) >= 0))
            continue
          const s = w * array[a + 3] + u * array[b + 3] + v * array[c + 3]
          let red,
            green,
            blueValue,
            mix = 1
          if (type) {
            zbuffer[i] = z
            const active = selected === type
            const gloss = max(0, s - 1) * 140
            if (type >= 10) {
              const times = attr.onset.array
              const t = times[ai]*w + times[bi]*u + times[ci]*v
              const age=(1+clock-t)%1, flash=Math.exp(-age*age*120)
              const glow=active ? 1.16 : selected>=10 && type<14 ? .64 : 1
              red = 255*glow+130*flash
              green = (112+102*s)*glow+150*flash
              blueValue = 65*s+190*flash
            } else {
              red=(active?252:type===7?25:78)*s+gloss
              green=(active?152:type===7?62:121)*s+gloss
              blueValue=(active?32:type===7?158:213)*s+gloss
            }
          } else if (mode < 0) {
            zbuffer[i] = z
            const high = max(0, s - 0.95) * 205
            red = (shape === 3 ? 237 : blue ? 14 : 167) * s + high
            green = (shape === 3 ? 173 : blue ? 50 : 13) * s + high
            blueValue = (shape === 3 ? 124 : blue ? 164 : 23) * s + high
            if (outer) {
              // Interpolate the surface finish across triangles on the back.
              const uv = attr.uv.array
              const grainX = round(1121 * (uv[ai*2]*w + uv[bi*2]*u + uv[ci*2]*v))
              const grainY = round(1401 * (1 - (uv[ai*2+1]*w + uv[bi*2+1]*u + uv[ci*2+1]*v)))
              const part = attr.part.array[ai * 2],
                light = attr.part.array[ai * 2 + 1]
              const tex = 4 * (grainY * 1122 + grainX)
              red =
                (part === 3 ? 182 : 65 + pixels[tex] * 0.56) * s * light + high
              green = (10 + pixels[tex + 1] * 0.36) * s * light + high * 0.86
              blueValue =
                (15 + pixels[tex + 2] * 0.36) * s * light + high * 0.87
            }
            if (front > 0) {
              const ox = round(
                xyz[3 * ai] * w + xyz[3 * bi] * u + xyz[3 * ci] * v + 561,
              )
              const oy = round(
                701 -
                  xyz[3 * ai + 1] * w -
                  xyz[3 * bi + 1] * u -
                  xyz[3 * ci + 1] * v,
              )
              const t = (oy * 1122 + ox) * 4,
                f = (pixels[t + 3] / 255) * front * front
              if (!outer && !pixels[t + 3] && front > 0.999) {
                img[p + 3] = 0
                continue
              }
              red += (pixels[t] - red) * f
              green += (pixels[t + 1] - green) * f
              blueValue += (pixels[t + 2] - blueValue) * f
            }
            if (outer) {
              const id = attr.part.array[ai*2]-3
              const light = attr.part.array[ai*2+1]
              if (id>0 && id===selected) {
                red=(255*s+high)*light
                green=(147*s+high)*light
                blueValue=(30*s+high)*light
              } else if(id===1 || id===6){
                red=red*.42+21*s+high*.35
                green=green*.66+13*s
                blueValue=blueValue*.7+79*s
              }
            }
          } else {
            if (mode >= 2) zbuffer[i] = z
            const st = attr.profile.array
            const r0 = st[ai * 2] * w + st[bi * 2] * u + st[ci * 2] * v
            const white =
              mode === 3
                ? 1
                : mode === 1
                  ? 0.52
                  : mode === 2
                    ? max(0, 1 - abs(r0 - 0.8) * 2.5)
                    : 0
            red = oxygen ? 255 : 240 * white
            green = oxygen ? 54 + 190 * white : 149 + 105 * white
            blueValue = oxygen ? 26 + 185 * white : 255
            mix = opacity * (mode === 0 ? 0.14 : 1)
          }
          img[p] += (red - img[p]) * mix
          img[p + 1] += (green - img[p + 1]) * mix
          img[p + 2] += (blueValue - img[p + 2]) * mix
          img[p + 3] = 255
        }
      }
    }
  }
  function drawForm(test) {
    for (const m of flow.group.children) {
      const u = m.material.uniforms
      if (test(u.form.value))
        mesh(
          m.geometry,
          m.matrixWorld.elements,
          u.form.value,
          u.oxygen.value,
          u.fade.value,
        )
    }
  }
  return (yaw, pitch, moving, circulation, time, zoom, mode, picked=0, phase=0) => {
    const signal=mode==='signal'
    clock=phase
    if(details) details.update(mode,picked,phase)
    const dim = outer ? 820 : moving ? 422 : signal ? 860 : circulation ? 790 : 1030
    const refresh =
      angle !== yaw || tilt !== pitch || blood !== circulation || size !== dim || mode!==lastMode || selected!==picked
    selected=picked
    lastMode=mode
    if (size !== dim) {
      size = canvas.height = canvas.width = dim
      scale = size / 1700
      frame = ctx.createImageData(size, size)
      zbuffer = new Float32Array(size * size)
    }
    const group = outer ? geometry : flow.group
    if (circulation) flow.animate(time, 1 - cos(yaw) * cos(pitch))
    group.rotation.set(pitch, yaw, 0, 'XYZ')
    group.updateMatrixWorld(true)
    if (refresh) {
      angle = yaw
      tilt = pitch
      blood = circulation
      zbuffer.fill(-Infinity)
      frame.data.fill(0)
      for (const g of meshes) mesh(g, group.matrixWorld.elements)
      if(details) for(const m of details.group.children){
        if(m.visible && m.geometry.userData.detail<10) mesh(m.geometry,group.matrixWorld.elements,-2)
      }
      if (circulation || signal) {
        if(circulation) drawForm((form) => form < 2)
        base = frame.data.slice()
        depth = zbuffer.slice()
      }
    } else if (circulation || signal) {
      frame.data.set(base)
      zbuffer.set(depth)
    }
    if (circulation) drawForm((form) => form >= 2)
    if (signal) for(const m of details.group.children){
      if(m.visible && m.geometry.userData.detail>=10) mesh(m.geometry,group.matrixWorld.elements,-2)
    }
    ctx.putImageData(frame, 0, 0)
  }
}
