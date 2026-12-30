import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// All cabin dimensions are in metres. The driver looks down the negative Z axis.
export function group(parent, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const part = new THREE.Group()
  part.position.set(x, y, z)
  part.rotation.set(rx, ry, rz)
  parent.add(part)
  return part
}

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  const part = new THREE.Mesh(geometry, material)
  part.position.set(x, y, z)
  part.rotation.set(rx, ry, rz)
  parent.add(part)
  return part
}

export function block(parent, mat, w, h, d, x, y, z, radius = 0, rx = 0, ry = 0, rz = 0) {
  const geom = radius
    ? new RoundedBoxGeometry(w, h, d, 1, radius)
    : new THREE.BoxGeometry(w, h, d)
  return mesh(parent, geom, mat, x, y, z, rx, ry, rz)
}

export function axial(parent, mat, r, depth, x, y, z, rearRadius = r, n = 48) {
  return mesh(parent, new THREE.CylinderGeometry(r, rearRadius, depth, n), mat, x, y, z, Math.PI / 2)
}

export function ring(parent, mat, r, radius, x, y, z, n = 64) {
  return mesh(parent, new THREE.TorusGeometry(r, radius, 6, n), mat, x, y, z)
}

export function tube(parent, mat, radius, points, segments = 0, sides = 8) {
  const vectors = points.map(p => new THREE.Vector3(...p))
  const path = vectors.length === 2
    ? new THREE.LineCurve3(...vectors)
    : new THREE.CatmullRomCurve3(vectors)
  return mesh(parent, new THREE.TubeGeometry(path, segments || (vectors.length === 2 ? 1 : vectors.length * 3), radius, sides), mat)
}

// A gridded surface allows the vinyl and chrome to follow the same dash curve.
export function surface(parent, mat, nu, nv, point) {
  const pos = [], uvs = [], indices = []
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv
      pos.push(...point(u, v, i, j))
      uvs.push(u, v)
      if (i < nu && j < nv) {
        const a = i + j * (nu + 1), b = a + nu + 1
        indices.push(a, a + 1, b, b, a + 1, b + 1)
      }
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.userData.grid = [nu, nv]
  return mesh(parent, geo, mat)
}

export function canvasMap(w, h, draw) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d'), w, h)
  const map = new THREE.CanvasTexture(canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

// Bake stationary fittings once, sharing a draw call across every part of each finish.
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const byMaterial = new Map()
  root.traverse(part => {
    if (!part.isMesh) return
    const list = byMaterial.get(part.material) || []
    const g = part.geometry.index ? part.geometry.toNonIndexed() : part.geometry
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inverse, part.matrixWorld))
    list.push(g)
    byMaterial.set(part.material, list)
  })
  root.clear()
  for (const [material, list] of byMaterial) {
    mesh(root, list.length === 1 ? list[0] : mergeGeometries(list), material)
  }
}

export function cabinMaterials() {
  const random = seeded(1973)
  const grain = canvasMap(256, 256, (ctx, w, h) => {
    const data = ctx.createImageData(w, h)
    for (let i = 0; i < data.data.length; i += 4) {
      const value = 170 + 80 * random()
      data.data.set([value, value, value, 255], i)
    }
    ctx.putImageData(data, 0, 0)
  })
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping
  grain.repeat.set(6, 2)
  grain.colorSpace = THREE.NoColorSpace
  const metal = (color, roughness, metalness, opts) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, ...opts })
  const grainy = (color, roughness) => metal(color, roughness, .03, { map: grain, bumpMap: grain, bumpScale: .00035 })
  return {
    black: metal(0x111216, .62, .05),
    seam: metal(0x07080a, .86, 0),
    padded: grainy(0x34363a, .58),
    bakelite: metal(0x1b1b1c, .285, .09),
    rubber: metal(0x222328, .8, 0),
    metal: metal(0xbcbab4, .38, .52),
    bright: metal(0xe4e0d3, .22, .82),
    graphite: metal(0x48494a, .39, .53),
    headliner: grainy(0x8e8370, .93),
    paint: metal(0xc5c1b6, .295, .18),
    lacquer: metal(0xcf211a, .245, .13),
    ivory: new THREE.MeshBasicMaterial({ color: 0xf8ecd4, toneMapped: false }),
    red: new THREE.MeshBasicMaterial({ color: 0xee5031, toneMapped: false }),
  }
}
