const { readFileSync, writeFileSync } = require('node:fs')
const { resolve } = require('node:path')

const file = resolve(__dirname, '../assets/scene/main.composite')
const scene = JSON.parse(readFileSync(file, 'utf8'))
const firstArenaEntity = 600
const root = '0'
const obsidian = '#100B19'
const violet = '#8B5CF6'
const pink = '#FF2D95'
const cyan = '#00E5FF'
const gold = '#FFD166'
const white = '#F5F0FF'

function component(name) {
  let value = scene.components.find((entry) => entry.name === name)
  if (!value) {
    value = { name, data: {} }
    scene.components.push(value)
  }
  return value.data
}

function put(name, id, json) {
  component(name)[id] = { json }
}

const nodes = component('inspector::Nodes')[root].json.value
for (const entry of scene.components) {
  for (const id of Object.keys(entry.data)) {
    if (Number(id) >= firstArenaEntity || Number(id) === 512 || Number(id) === 514) delete entry.data[id]
  }
}
const rootNode = nodes.find(({ entity }) => entity === 0)
nodes.splice(3, nodes.length - 3, { entity: 513, children: [] })
rootNode.children = [513]
component('core-schema::Tags')[root].json.tags = ['drip-thief-stylist', 'catwalk-start', 'crash-rack']

const vector = ([x, y, z]) => ({ x, y, z })
const rotationY = (degrees) => ({ x: 0, y: Math.sin(degrees * Math.PI / 360), z: 0, w: Math.cos(degrees * Math.PI / 360) })
const color = (hex) => {
  const [r, g, b] = hex.slice(1).match(/../g).map((channel) => Number.parseInt(channel, 16) / 255)
  return { r, g, b }
}
const applyTransform = (id, position, scale = [1, 1, 1], rotation = rotationY(0)) => {
  put('core::Transform', id, { parent: 0, position: vector(position), scale: vector(scale), rotation })
}
applyTransform(513, [16, 0.57, 26], [3, 3, 3], rotationY(180))
let nextEntity = firstArenaEntity

function entity(name, position, scale, rotation) {
  const id = nextEntity++
  put('core-schema::Name', id, { value: name })
  applyTransform(id, position, scale, rotation)
  nodes.push({ entity: id, children: [] })
  rootNode.children.push(id)
  return id
}

function shape(name, position, scale, tint, { glow, yaw = 0, mesh = 'box', collider, tag } = {}) {
  const id = entity(name, position, scale, rotationY(yaw))
  const geometry = mesh === 'cylinder' ? { radiusTop: 0.5, radiusBottom: 0.5 } : { uvs: [] }
  put('core::MeshRenderer', id, { mesh: { $case: mesh, [mesh]: geometry } })
  const pbr = { albedoColor: { ...color(tint), a: 1 }, roughness: 0.82, metallic: 0 }
  if (glow) Object.assign(pbr, { emissiveColor: color(tint), emissiveIntensity: glow })
  put('core::Material', id, { material: { $case: 'pbr', pbr } })
  if (collider) put('core::MeshCollider', id, { mesh: { $case: mesh, [mesh]: geometry }, collisionMask: collider })
  if (tag) put('core-schema::Tags', id, { tags: [tag] })
  return id
}

function text(name, copy, position, fontSize, tint = white) {
  const id = entity(name, position, undefined, rotationY(0))
  put('core::TextShape', id, {
    text: copy, fontSize, textColor: { ...color(tint), a: 1 }, outlineWidth: 0.12,
    outlineColor: { r: 0.04, g: 0.02, b: 0.07, a: 1 }
  })
}

function spotlight(name, x, z, tint) {
  const id = entity(name, [x, 8.4, z], undefined, { x: Math.SQRT1_2, y: 0, z: 0, w: Math.SQRT1_2 })
  put('core::LightSource', id, {
    active: true, color: color(tint), intensity: 20000, range: 19, shadow: true,
    type: { $case: 'spot', spot: { innerAngle: 25, outerAngle: 52 } }
  })
}

shape('Parcel floor', [16, 0.04, 16], [31.9, 0.08, 31.9], obsidian, { collider: 2 })
shape('West dodge lane', [8.5, 0.081, 16], [7.7, 0.02, 25.5], '#251C3A')
shape('East dodge lane', [23.5, 0.081, 16], [7.7, 0.02, 25.5], '#251C3A')
shape('Runway', [16, 0.10, 16], [6.7, 0.04, 31.4], '#38284F', { collider: 2 })
for (const x of [12.55, 19.45]) {
  shape('Runway light rail', [x, 0.131, 16], [0.085, 0.025, 31.3], violet, { glow: 1.2 })
}
for (let z = 7; z <= 23; z += 2) {
  shape('Runway stitch', [16, 0.135, z], [0.045, 0.014, 0.66], white, { glow: 0.45 })
}
for (const x of [2.3, 29.7]) {
  shape('Audience riser', [x, 0.31, 16], [4.4, 0.44, 25.5], '#2B1E3D')
  for (let i = 0; i < 9; i++) {
    const z = 6.8 + i * 2.25
    const offset = i % 2 ? 0.52 : -0.34
    const pose = i % 3
    const bodyX = x + offset
    shape('Audience silhouette', [bodyX, 1.08 + pose * 0.045, z], [0.39, 1.05, 0.28], '#100E1D', { yaw: 19 * pose })
    shape('Audience head', [bodyX, 1.75 + pose * 0.09, z], [0.29, 0.31, 0.29], '#211430', { mesh: 'cylinder' })
  }
}
for (const [side, x] of [['Left', 2.1], ['Right', 29.9]]) {
  for (const z of [3.7, 10, 22, 28.3]) {
    shape(side + ' border pillar', [x, 2.1, z], [0.66, 4.2, 0.66], '#251936')
    shape(side + ' pillar tube', [x < 16 ? x + 0.36 : x - 0.36, 2.37, z], [0.07, 3.05, 0.18], pink, { glow: 1.6 })
  }
}
for (const [x, z, yaw] of [[4, 16, 90], [28, 16, 90], [9, 28, 0], [23, 28, 0], [8, 3.5, 0], [24, 3.5, 0]]) {
  shape('Crash rack crossbar', [x, 2.26, z], [2.25, 0.13, 0.16], gold, { glow: 0.32, yaw, tag: 'crash-rack' })
  for (const offset of [-1.0, 1.0]) {
    shape('Crash rack upright', [x + (yaw === 90 ? 0 : offset), 1.16, z + (yaw === 90 ? offset : 0)],
      [0.14, 2.3, 0.14], '#B08A58')
  }
}
shape('Throne dais', [16, 0.29, 26.9], [7.8, 0.56, 5.9], '#523160')
shape('Throne back', [16, 3.86, 29.95], [7.25, 7.15, 0.36], '#281B3D')
shape('Throne inset', [16, 4, 29.73], [5.7, 5.25, 0.08], '#402A55')
for (const x of [12.65, 19.35]) {
  shape('Throne side light', [x, 4.02, 29.65], [0.12, 5.95, 0.09], pink, { glow: 1.7 })
}
shape('Entrance arch left', [10.82, 2.46, 3], [0.52, 4.9, 3.4], '#302140')
shape('Entrance arch right', [21.18, 2.46, 3], [0.52, 4.9, 3.4], '#302140')
shape('Entrance header', [16, 4.92, 3], [10.9, 0.64, 3.4], '#302140')
shape('Entrance trim', [16, 4.64, 4.73], [10.2, 0.09, 0.10], violet, { glow: 1.18 })
shape('Start pad', [16, 0.125, 5.65], [2.8, 0.06, 1.7], '#067381', { glow: 0.6, collider: 1, tag: 'catwalk-start' })
shape('Start pad stripe', [16, 0.169, 4.86], [2.65, 0.02, 0.08], cyan, { glow: 1 })
text('Start pad marker', 'START', [16, 0.5, 5.08], 2.6, cyan)
text('Title', 'DRIP THIEF', [16, 5.3, 4.8], 4.5, white)
shape('Tutorial billboard', [9.6, 2.45, 11.4], [6.1, 2.65, 0.28], '#22182D')
shape('Tutorial sidebar', [6.6, 2.45, 11.23], [0.09, 2.47, 0.08], violet, { glow: 1 })
text('Runway instructions', 'THE STYLIST WANTS YOUR OUTFIT\n\nDODGE  ·  CLICK PRICE TAGS\nWASD MOVE  ·  SPACE JUMP', [9.6, 2.58, 11.24], 2.08)
text('Desktop compatibility', 'DESKTOP 0.199.0 OR LATER', [9.6, 1.53, 11.24], 1.52, cyan)
shape('Victory podium', [24.45, 0.235, 6.95], [2.85, 0.44, 2.85], '#452E43', { mesh: 'cylinder' })
shape('Podium rim', [24.45, 0.45, 6.95], [2.95, 0.055, 2.95], gold, { mesh: 'cylinder', glow: 0.35 })

spotlight('Runway key light', 13, 11.5, '#F5F0FF')
spotlight('Throne key light', 18, 24, '#FFD9EE')

scene.components = scene.components.filter((entry) => Object.keys(entry.data).length)
writeFileSync(file, JSON.stringify(scene, null, 2) + '\n')
console.log('Arena entities added:', nextEntity - firstArenaEntity)
