import { vessels, structures, conduction, angles, detailId } from './additions.js'
import { parts } from './inside.js'
import { buildAtlas } from './atlas.js'

import { makeIndex, setupSearch } from './search.js'
const $ = (s) => document.querySelector(s)
const stage = $('#stage'),
  object = $('#object'),
  img = $('#heart')
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches

const anatomy = [
  [
    'Aorta',
    645,
    208,
    58,
    'The largest artery in the body carries oxygen-rich blood from the left ventricle. Its arch branches toward the head and arms.',
  ],
  [
    'Superior vena cava',
    396,
    212,
    39,
    'This large vein returns oxygen-poor blood from the head, neck, arms and chest to the right atrium.',
  ],
  [
    'Right atrium',
    234,
    526,
    242,
    'The right atrium collects blood returning from the body and passes it through the tricuspid valve into the right ventricle.',
  ],
  [
    'Right ventricle',
    408,
    820,
    307,
    'The right ventricle pumps oxygen-poor blood through the pulmonary valve toward the lungs.',
  ],
  [
    'Pulmonary artery',
    687,
    427,
    195,
    'The pulmonary trunk divides into two arteries. Each carries oxygen-poor blood to a lung, where the blood picks up oxygen.',
  ],
  [
    'Pulmonary veins',
    962,
    527,
    -72,
    'These vessels return oxygen-rich blood from the lungs to the left atrium. From there it passes through the mitral valve.',
  ],
  [
    'Left ventricle',
    688,
    936,
    265,
    'The left ventricle has the thickest muscle wall of the four chambers. It generates the pressure needed to send blood through the aorta to the body.',
  ],
  [
    'Coronary arteries',
    604,
    834,
    305,
    'These branching arteries run across the surface of the heart, supplying oxygen and nutrients to the heart muscle itself.',
  ],
]
anatomy[0].push('AO')
anatomy[1].push('SVC')
anatomy[4].push('pulmonary trunk MPA')
parts[8].push('bicuspid valve')
parts[12].push('interventricular septum IVS')
const groups = buildAtlas(anatomy, parts)
groups[0][2].push(...vessels)
groups[1][2].push(...structures)
groups.push(['Conduction','signal',conduction])
const index = makeIndex(groups)
// The guided cutaway includes the shared landmarks as well as the close-up details.
const fullInterior = [
  ...parts,
  ...groups[1][2].filter((item) => !parts.some((p) => p[0] === item[0])),
]
const rhythm = [
  [
    'Filling',
    234,
    526,
    242,
    'As the heart relaxes, blood flows from the atria into the ventricles. The atria contract to complete the filling phase.',
  ],
  [
    'Contraction',
    407,
    820,
    307,
    'The ventricles contract. The mitral and tricuspid valves close, producing the first sound of the heartbeat. Blood moves into the pulmonary artery and aorta.',
  ],
  [
    'Relaxation',
    645,
    208,
    58,
    'The aortic and pulmonary valves close, creating the second sound. Pressure in the ventricles drops and the cycle begins again.',
  ],
]
const chapters = [
  ['HUMAN ANATOMY', 'The human<br>heart', 'Explore in 3D', anatomy],
  ['CIRCULATION', 'Blood <br>flow', 'Trace blood flow', parts.slice(0, 12)],
  ['CARDIAC CYCLE', 'The <br>heartbeat', 'Explore the cycle', rhythm],
  ['INTERIOR', 'Inside the <br>heart', 'Explore chambers', parts],
]
const baseCount = chapters.length
for (const [label, , items] of groups)
  chapters.push([
    label.toUpperCase(),
    'The human<br>heart',
    'Explore in 3D',
    items,
  ])
const search = setupSearch(index, (entry) =>
  change(baseCount + entry.g, entry.i),
)
let mode='model', picked=0, electrical=true
let chapter = 0,
  active = -1,
  yaw = 0,
  pitch = 0,
  zoom = 1,
  render,
  dirty = true
let panX = 0,
  panY = 0
const target = { yaw: 0, pitch: 0, zoom: 1, x: 0, y: 0 }
let pins = [],
  inside = false,
  paused = reduced
const cutaway = $('#cutaway'),
  stream = $('#stream'),
  pause = $('#pause')
let drawSection,
  elapsed = 0,
  frontZ
const exteriorLabel = stage.getAttribute('aria-label')
function playback() {
  pause.textContent = paused ? 'Play flow' : 'Pause flow'
  pause.classList.toggle('paused', paused)
}
pause.onclick = () => {
  paused = !paused
  playback()
  dirty = true
}
const routes = ['anatomy', 'blood-flow', 'heartbeat', 'interior']
const tabs = [$('#anatomy'), $('#circulation'), $('#heartbeat'), $('#interior')]
const number = (n) => String(n).padStart(2, '0')

function reset() {
  target.yaw = Math.round(yaw / (2 * Math.PI)) * 2 * Math.PI
  target.pitch = 0
  target.zoom = 1
  target.x = target.y = 0
}
function change(c, part = -1, focus = true) {
  const prev = chapter
  chapter = part < 0 ? (c + baseCount) % baseCount : c
  const atlas = chapter >= baseCount
  const view = chapter===2 && electrical ? 'signal' : atlas
    ? groups[chapter - baseCount][1]
    : ['model', 'inside', 'model', 'inside'][chapter]
  const routeId = atlas
    ? 'part/' +
      index.find((t) => t.g === chapter - baseCount && t.i === part).slug
    : chapter===2 && !electrical ? 'cycle' : routes[chapter]
  const [label, title, cta, baseItems] = chapters[chapter]
  const signal = view==='signal'
  if(signal) electrical=true
  mode=signal ? 'signal' : chapter===1 ? 'flow' : view
  const items = signal ? conduction : chapter===3 ? (part>=0 ? fullInterior : [...parts,...structures]) : baseItems
  picked=part>=0 ? detailId(items[part][0]) : 0
  active = part
  const exploring = active >= 0
  inside = view !== 'model'
  if (
    location.protocol.startsWith('http') &&
    (location.hash || routeId !== 'anatomy')
  )
    history.replaceState(null, '', '#' + routeId)
  stage.dataset.view = view
  stage.classList.toggle('dense', atlas || (chapter === 3 && exploring))
  cutaway.hidden = !inside
  object.hidden = inside
  stage.classList.toggle('inside', inside)
  stage.setAttribute(
    'aria-label',
    inside
      ? '3D heart section. Drag to rotate, pinch or scroll to zoom, two-finger drag to pan.'
      : exteriorLabel,
  )
  $('#legend').hidden = chapter !== 1
  $('#systems').hidden = chapter !== 2
  $('#electric').setAttribute('aria-pressed',electrical)
  $('#muscle').setAttribute('aria-pressed',!electrical)
  document.body.classList.toggle('signal',signal)
  document.body.classList.toggle('enhanced',picked>0)
  pause.hidden = chapter !== 1
  if (chapter === 1) {
    if (prev !== 1) paused = reduced
    playback()
  }
  document.body.dataset.chapter = chapter
  $('#intro').hidden = exploring
  $('#detail').hidden = !exploring
  const currentTab = signal ? 2 : atlas ? (inside ? 3 : 0) : chapter
  tabs.forEach((button, i) =>
    button.setAttribute('aria-pressed', i === currentTab),
  )
  $('#intro .eyebrow').innerHTML =
    '0' + (chapter + 1) + ' &nbsp;/&nbsp; ' + label
  $('h1').innerHTML = title + '<span>.</span>'
  $('#explore span').textContent = signal ? 'Trace signal' : cta
  const track = $('.track')
  const count = exploring ? items.length : baseCount
  const position = exploring ? active : chapter
  track.setAttribute('aria-label', exploring ? 'Tour step' : 'Chapter')
  track.setAttribute('aria-valuemax', count)
  track.setAttribute('aria-valuenow', position + 1)
  track.firstElementChild.style.width = 100 / count + '%'
  track.firstElementChild.style.transform =
    'translateX(' + position * 100 + '%)'
  reset()
  $('#markers').replaceChildren()
  pins = []
  if (exploring || inside) {
    if (exploring) {
      const [name, , , , description] = items[active]
      $('#detail .eyebrow').textContent =
        number(active + 1) + ' / ' + number(items.length) + '  ' + label
      $('h2').classList.toggle(
        'long',
        name.length > 17 || name.split(' ').some((w) => w.length > 10),
      )
      $('h2').innerHTML = name + '<span>.</span>'
      $('#detail p').textContent = description
      const alternate = $('#alternate')
      const altIndex = (inside ? anatomy : parts).findIndex(
        (item) => item[0] === name,
      )
      alternate.hidden = altIndex < 0 || chapter === 1
      alternate.textContent = inside ? 'View exterior' : 'View interior'
      alternate.onclick = () => change(inside ? baseCount : 3, altIndex)
    }
    pins = items.map(([name, x, y, z], i) => {
      const node = document.createElement('button')
      node.className = 'pin' + (active === i ? ' current' : '')
      if ((chapter === 1 || signal) && active !== i)
        node.classList.add(exploring ? 'quiet' : 'spot')
      node.title = name
      node.setAttribute('aria-label', name)
      node.onclick = () => change(signal ? baseCount+2 : chapter, i)
      $('#markers').append(node)
      const id=detailId(name)
      if(id) node.classList.add('feature')
      if(!exploring && chapter===3 && id) node.onclick=()=>change(3,fullInterior.findIndex(item=>item[0]===name))
      return { node, x: x - 561, y: 701 - y, z, id }
    })
  }
  if (exploring && focus && chapter !== 1 && chapter !== 2) {
    const { x, y, z } = pins[active]
    const [a,b,magnification]=angles[picked] || [0,0,inside ? 2.05 : 1.65]
    target.yaw = a+Math.round((yaw-a)/(2*Math.PI))*2*Math.PI
    target.pitch=b
    target.zoom=magnification
    const px=Math.cos(a)*x+Math.sin(a)*z
    const py=Math.cos(b)*y-Math.sin(b)*(Math.cos(a)*z-Math.sin(a)*x)
    pan(-px*magnification/14.02,py*magnification/14.02)
  }
  dirty = true
}
function back() {
  change(mode==='signal' ? 2 : chapter >= baseCount ? (inside ? 3 : 0) : chapter)
}
function step(d) {
  if (active < 0) change(chapter + d)
  else {
    const n = pins.length
    change(chapter, (active + d + n) % n)
  }
}
$('#prev').onclick = () => step(-1)
$('#next').onclick = () => step(1)
$('#logo').onclick = () => change(0)
tabs.forEach((button, i) => {
  button.onclick = () => change(i)
})
$('#electric').onclick = () => { electrical=true; change(2) }
$('#muscle').onclick = () => { electrical=false; change(2) }
$('#explore').onclick = () => {
  if(mode==='signal') change(baseCount+2,0)
  else change(chapter === 0 ? baseCount : chapter, chapter === 3 ? 1 : 0, false)
}
$('#back').onclick = back
$('#reset').onclick = reset
function route() {
  const hash = location.hash.slice(1)
  const entry = index.find((t) => hash === 'part/' + t.slug)
  if (search.dialog.open) search.dialog.close()
  if (entry) change(baseCount + entry.g, entry.i)
  else {
    if (hash==='cycle' || hash==='heartbeat') electrical=hash!=='cycle'
    change(hash==='cycle' ? 2 : Math.max(0, routes.indexOf(hash)))
    if (hash === 'atlas' || hash==='new') search.open(hash==='new')
  }
}

window.addEventListener('hashchange', route)
route()
// Pan coordinates are percentages of the viewport of the model.
function pan(x, y) {
  const limit = 50 * Math.max(0, target.zoom - 1)
  target.x = clamp(x, -limit, limit)
  target.y = clamp(y, -limit, limit)
}
function scale(factor, anchor) {
  const prev = target.zoom
  target.zoom = clamp(prev * factor, 0.65, 2.6)
  const ratio = target.zoom / prev
  const rect = stage.getBoundingClientRect()
  let x = 0,
    y = 0
  if (anchor) {
    x = ((anchor.clientX - rect.left) / rect.width) * 100 - 50
    y = ((anchor.clientY - rect.top) / rect.height) * 100 - 50
  } else if (pins[active]) {
    x = parseFloat(pins[active].node.style.left) - 50 || 0
    y = parseFloat(pins[active].node.style.top) - 50 || 0
  }
  pan(target.x * ratio + x * (1 - ratio), target.y * ratio + y * (1 - ratio))
}

$('#in').onclick = () => scale(1.24)
$('#out').onclick = () => scale(1 / 1.24)
stage.ondblclick = reset
stage.onwheel = (e) => {
  e.preventDefault()
  scale(Math.exp(-e.deltaY * 0.0015), e)
}
const pointers = new Map()
function distance() {
  const [a, b] = pointers.values()
  return Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY)
}
let startPin
stage.onpointerdown = (e) => {
  // Capture the drag even when the first contact falls on a marker.
  if (!pointers.size && e.target.closest('button')) {
    startPin = {
      x: e.clientX,
      y: e.clientY,
      button: e.target.closest('button'),
    }
  } else startPin = null
  stage.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, e)
}
stage.onpointermove = (e) => {
  const old = pointers.get(e.pointerId)
  if (!old) return
  if (
    startPin &&
    (pointers.size > 1 ||
      Math.hypot(e.clientX - startPin.x, e.clientY - startPin.y) > 6)
  )
    startPin = null
  if (startPin) return
  const dist = pointers.size === 2 ? distance() : 0
  pointers.set(e.pointerId, e)
  if (dist > 0 || e.shiftKey) {
    if (dist > 0) {
      const [a, b] = pointers.values()
      scale(distance() / dist, {
        clientX: (a.clientX + b.clientX) / 2,
        clientY: (a.clientY + b.clientY) / 2,
      })
    }
    const p = (dist ? 50 : 100) / stage.clientWidth
    pan(
      target.x + p * (e.clientX - old.clientX),
      target.y + p * (e.clientY - old.clientY),
    )
  } else {
    const k = 5 / stage.clientWidth
    target.yaw += (e.clientX - old.clientX) * k
    target.pitch = clamp(
      target.pitch + (e.clientY - old.clientY) * k,
      -1.45,
      1.45,
    )
  }
}
stage.onlostpointercapture = stage.onpointercancel = (e) => {
  pointers.delete(e.pointerId)
  startPin = null
}
stage.onpointerup = (e) => {
  if (
    startPin &&
    pointers.size === 1 &&
    Math.hypot(e.clientX - startPin.x, e.clientY - startPin.y) <= 6
  )
    startPin.button.click()
  startPin = null
  pointers.delete(e.pointerId)
}
window.onkeydown = (e) => {
  if (search.dialog.open) return
  if (e.key === '/' || ((e.ctrlKey || e.metaKey) && e.key === 'k')) {
    e.preventDefault()
    search.open()
    return
  }
  if (e.key === 'Escape') {
    if (active >= 0) back()
    else reset()
  }
  if (e.ctrlKey || e.metaKey) return
  if (e.key === '+' || e.key === '=') scale(1.2)
  if (e.key === '-') scale(1 / 1.2)
  if (document.activeElement === stage) {
    if (e.key === 'ArrowRight') target.yaw += 0.25
    if (e.key === 'ArrowLeft') target.yaw -= 0.25
    if (e.key === 'ArrowDown') target.pitch = Math.min(1.45, target.pitch + 0.2)
    if (e.key === 'ArrowUp') target.pitch = Math.max(-1.45, target.pitch - 0.2)
  } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft')
    step(e.key === 'ArrowRight' ? 1 : -1)
}
// One looping sound buffer keeps the animation and both heart sounds on the
// same clock even when a rotating model briefly slows the display frame rate.
const cycle = 0.833
let audio,
  beatBuffer,
  source,
  startedAt = 0
function synthesizeBeat(context) {
  const rate = context.sampleRate
  const buffer = context.createBuffer(1, Math.round(rate * cycle), rate)
  const samples = buffer.getChannelData(0)
  for (const [delay, frequency, peak] of [
    [0, 83, 0.34],
    [0.23, 100, 0.24],
  ]) {
    const start = Math.round(delay * rate)
    let phase = 0
    for (let i = 0; i < 0.22 * rate; i++) {
      const t = i / rate
      phase +=
        (2 * Math.PI * frequency * (41 / frequency) ** Math.min(1, t / 0.16)) /
        rate
      const envelope =
        t < 0.022 ? t / 0.022 : Math.max(0, 1 - (t - 0.022) / 0.188)
      samples[start + i] = peak * envelope * Math.sin(phase)
    }
  }
  return buffer
}
const sound = $('#sound')
sound.onclick = () => {
  if (source) {
    source.stop()
    source.disconnect()
    source = null
    audio.suspend()
  } else {
    audio ??= new AudioContext()
    audio.resume()
    beatBuffer ??= synthesizeBeat(audio)
    source = audio.createBufferSource()
    source.buffer = beatBuffer
    source.loop = true
    source.connect(audio.destination)
    startedAt = audio.currentTime
    source.start(startedAt)
  }
  sound.querySelector('span').textContent = source ? 'Sound on' : 'Sound off'
  sound.setAttribute('aria-pressed', Boolean(source))
}
function beatMotion(time) {
  if (!source && ((chapter !== 2 && mode!=='signal') || reduced)) return 0
  const seconds = source ? audio.currentTime - startedAt : time / 1000
  const t = seconds % (source ? beatBuffer.duration : cycle)
  const strength = reduced ? 0.012 : 0.032
  return (
    strength *
    (exp(-(((t - 0.066) / 0.054) ** 2)) +
      0.64 * exp(-(((t - 0.296) / 0.048) ** 2)))
  )
}
let lastTime = 0,
  blend = 1
function ease(a, b) {
  return abs(a - b) < 0.001 || reduced ? b : a + (b - a) * blend
}
const { sin, cos, abs, exp } = Math
function update(time) {
  requestAnimationFrame(update)
  const signal = mode==='signal'
  const seconds = source ? audio.currentTime - startedAt : time / 1000
  const phase = (reduced && !source) ? .34 : (seconds/(source ? beatBuffer.duration : cycle)+.28)%1
  const running = chapter === 1 && !paused && !search.dialog.open
  if (running) elapsed += Math.min(time - lastTime, 130)
  blend = 1 - exp((lastTime - time) / 54)
  lastTime = time
  if (
    dirty || (signal && (!reduced || source)) ||
    yaw !== target.yaw ||
    pitch !== target.pitch ||
    (inside && (running || zoom !== target.zoom))
  ) {
    const moving = yaw !== target.yaw || pitch !== target.pitch
    yaw = ease(yaw, target.yaw)
    pitch = ease(pitch, target.pitch)
    if (inside && drawSection)
      drawSection(
        yaw,
        pitch,
        moving && (yaw !== target.yaw || pitch !== target.pitch),
        chapter === 1,
        elapsed,
        target.zoom, mode, picked, phase,
      )
    if (!inside && render) {
      render(yaw, pitch, picked)
      // The poster only covers initial loading. Keep the mesh visible at every angle.
      if (!img.hidden) img.hidden = true
    }
    dirty = false
  }
  zoom = ease(zoom, target.zoom)
  panX = ease(panX, target.x)
  panY = ease(panY, target.y)
  const close = zoom > 1.04
  stage.classList.toggle('close', close)
  $('#options').hidden = !inside && active < 0 && !close

  // The cutaway, flow, and projected markers share the same pulse.
  const pulse = beatMotion(time)
  const sx = zoom * (1 + pulse)
  const sy = zoom * (1 + 0.72 * pulse)
  const visible = inside ? cutaway : object
  visible.style.transform =
    'translate(' + panX + '%,' + panY + '%) scale(' + sx + ',' + sy + ')'
  const a = yaw
  const b = pitch
  const stageSize = stage.clientWidth
  const used = []
  for (const pin of pins) {
    const { node, x, y } = pin
    if (inside && !pin.id && frontZ && pin.depth == null) pin.depth = frontZ(x, y)
    const z = pin.depth ?? pin.z
    const depth = -sin(a) * x + cos(a) * z
    const px = cos(a) * x + sin(a) * z,
      py = cos(b) * y - sin(b) * depth
    const left = 50 + panX + (px * sx) / 14.02,
      top = 50 + panY - (py * sy) / 14.02
    node.style.left = left + '%'
    node.style.top = top + '%'
    let hidden =
      (inside ? cos(b) * cos(a) < 0.25 : cos(b) * depth + sin(b) * y < -95) ||
      (close && (left < 7 || left > 94 || top < 6 || top > 94))
    if (pin.id && !inside && !hidden) {
      const baseline = pin.id===1 || pin.id===6 ? Math.PI : pin.id===5 ? -1.05 : 0
      hidden = cos(a-baseline)<.18
    }
    if (
      (chapter >= baseCount || (chapter === 3 && active >= 0)) &&
      !hidden &&
      node !== pins[active].node
    ) {
      const distance = 2600 / stageSize
      const current = pins[active]
      hidden =
        Math.hypot(
          (px - (cos(a)*current.x+sin(a)*(current.depth??current.z)))*sx,
          (py - (cos(b)*current.y-sin(b)*(-sin(a)*current.x+cos(a)*(current.depth??current.z))))*sy
        ) / 14.02 < distance ||
        used.some(([l, t]) => Math.hypot(l - left, t - top) < distance)
      if (!hidden) used.push([left, top])
    }
    if (node.hidden !== hidden) node.hidden = hidden
  }
}
requestAnimationFrame(update)
window.onresize = () => {
  dirty = true
}
Promise.all([import('./model.js'), img.decode()]).then(async ([m]) => {
  if (document.createElement('canvas').getContext('webgl2')) {
    render = m.createViewer(object, img)
  } else {
    const { softwareSection } = await import('./software.js')
    const canvas = document.createElement('canvas')
    canvas.style.height = (100 * 850) / 701 + '%'
    object.append(canvas)
    const software = softwareSection(canvas, img, m.build(null))
    render = (a, b, id) => software(a, b, false, false, 0, 1, 'model', id)
  }
  dirty = true
})

Promise.all([
  import('./cutaway.js'),
  import('./flow.js'),
  $('#finish').decode(),
  img.decode(),
]).then(async ([section, flowModule]) => {
  const geometry = section.sectionGeometry()
  const flow = flowModule.makeFlow()
  frontZ = section.surfaceQuery(geometry)
  const gl = stream.getContext('webgl2', { alpha: true, antialias: false })
  drawSection = gl
    ? section.createSection(stream, $('#finish'), img, geometry, flow, gl)
    : (await import('./software.js')).softwareSection(
        stream,
        $('#finish'),
        geometry,
        flow,
      )
  dirty = true
})
