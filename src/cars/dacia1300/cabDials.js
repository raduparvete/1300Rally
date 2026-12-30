import {tank} from '../../mass.js'
import * as THREE from 'three'
import { axial, block, canvasMap, group, mesh, ring, seeded, surface } from './cabParts.js'

const TAU = Math.PI * 2
const speedAngle = (value,limit=160) => (value / limit - .5) * 4.65
const crankAngle = rpm => (rpm / 8000 - .5) * 4.89
const smallAngle = value => (value - .5) * 1.94

// The dials a car can have for its speed, and where each of them ends.
const speedLimits={speed:160,rallySpeed:200,longSpeed:240}

function paintDial(type,gordini,lup) {
  return canvasMap(640, 640, ctx => {
    const random = seeded(1300)
    ctx.translate(320, 320)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    const ink = '#e6e1d3', faint = '#ada99e'
    const text = (value, x, y, size, color = ink, bold = false) => {
      ctx.save()
      ctx.translate(x, y)
      // Narrow sign-painted figures keep the three-digit speeds inside the scale.
      ctx.scale(bold ? .79 : .89, 1)
      ctx.fillStyle = color
      ctx.font = (bold ? 'bold ' : 'normal ') + size + 'px "Helvetica Neue", Arial, sans-serif'
      ctx.fillText(value, 0, 0)
      ctx.restore()
    }
    function arc(r, start, end, color, width = 4) {
      ctx.beginPath()
      ctx.arc(0, 0, r, start - Math.PI / 2, end - Math.PI / 2)
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.stroke()
    }
    function tick(angle, inner, outer, width, color = ink) {
      ctx.save()
      ctx.rotate(angle)
      ctx.fillStyle = color
      ctx.fillRect(-width / 2, -outer, width, outer - inner)
      ctx.restore()
    }
    const shade = ctx.createRadialGradient(-28, 72, 0, 0, 0, 321)
    shade.addColorStop(0, '#2b2928')
    shade.addColorStop(.72, '#1b1a1b')
    shade.addColorStop(.93, '#121214')
    shade.addColorStop(1, '#040406')
    ctx.fillStyle = shade
    ctx.fillRect(-320, -320, 640, 640)
    arc(298, 0, TAU, '#08090b', 14)
    arc(296, 0, TAU, '#615f5a', 2)
    arc(303, 1.83, 4.25, '#958e80', 3)
    arc(303, 2.26, 3.17, '#cbc3ae', 1.8)
    if (type === 'revs') {
      arc(263,crankAngle(0),crankAngle(8000),faint,3)
      const [amber,red]=lup?[6800,7500]:gordini?[6100,6500]:[6100,6780]
      arc(251,crankAngle(amber),crankAngle(red),'#e99d2b',34)
      arc(251,crankAngle(red),crankAngle(8000),'#c4371e',34)
      for(let rpm=0;rpm<=8000;rpm+=100){
        const a=crankAngle(rpm),major=rpm%1000===0
        tick(a,major?218:rpm%500?254:237,274,major?8:4)
        if(major)text(rpm/1000,177*Math.sin(a),-177*Math.cos(a),65,ink,true)
      }
      text('rot/min',0,-93,35,ink,true)
      text('× 1000',0,94,34)
      if(lup)text('J A E G E R',0,166,16,faint)
      else text(gordini?'G O R D I N I':'R 1 0 0',0,172,26,'#ed803c',true)
    } else if (speedLimits[type]) {
      const limit=speedLimits[type]
      arc(274, speedAngle(0), speedAngle(limit,limit), faint, 2)
      for (let v = 0; v <= limit; v += 2) {
        const a = speedAngle(v,limit)
        const major = v % 20 === 0, mid = v % 10 === 0
        tick(a, major ? 226 : mid ? 240 : 257, 275, major ? 8 : mid ? 6 : 3)
        if (major) text(v, 184 * Math.sin(a), -184 * Math.cos(a), 51, ink, true)
      }
      text('km/h', 0, -75, 32)
      text('J A E G E R', 0, 166, 16, faint)
      // The window and bevel stay still while the distance counter advances.
      const bevel = ctx.createLinearGradient(0, 72, 0, 130)
      bevel.addColorStop(0, '#050506')
      bevel.addColorStop(.7, '#45443f')
      bevel.addColorStop(1, '#9a968b')
      ctx.fillStyle = bevel
      ctx.fillRect(-111, 71, 222, 61)
      ctx.fillStyle = '#060606'
      ctx.fillRect(-108, 75, 216, 52)
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath()
        ctx.arc(49 * i, 220, 16, 0, TAU)
        ctx.fillStyle = '#0a0b0c'
        ctx.fill()
        ctx.strokeStyle = '#333333'
        ctx.lineWidth = 3
        ctx.stroke()
      }
    } else {
      const fuel = type === 'fuel'
      arc(247, -.99, .99, faint, 3)
      arc(200, -.99, .99, faint, 3)
      if (fuel) {
        arc(224, -.96, -.73, '#a74634', 34)
        for (let i = 0; i <= 8; i++) tick(smallAngle(i / 8), i % 2 ? 226 : 200, 247, i % 2 ? 4 : 7)
        text('0', -137, -76, 36)
        text('½', 0, -152, 40)
        text('1', 137, -76, 36)
        // Period petrol pump pictogram.
        ctx.strokeStyle = ink
        ctx.lineWidth = 5
        ctx.strokeRect(-19, -105, 30, 40)
        ctx.fillStyle = ink
        ctx.fillRect(-20, -86, 32, 25)
        ctx.fillRect(-26, -64, 44, 5)
        ctx.beginPath()
        ctx.moveTo(12, -86)
        ctx.bezierCurveTo(32, -86, 16, -64, 29, -70)
        ctx.lineTo(29, -96)
        ctx.lineTo(19, -106)
        ctx.stroke()
      } else {
        for (const [a, b, color] of [[-.96, -.43, '#b14d39'], [-.41, .41, '#739980'], [.43, .96, '#b14d39']])
          arc(223, a, b, color, 38)
        for (let i = 0; i <= 4; i++) tick(smallAngle(i / 4), 199, 247, 6)
        text('−', -135, -72, 45)
        text('+', 135, -72, 45)
        ctx.strokeStyle = ink
        ctx.lineWidth = 5
        ctx.strokeRect(-36, -109, 72, 46)
        ctx.fillStyle = ink
        ctx.fillRect(-27, -118, 13, 9)
        ctx.fillRect(14, -118, 13, 9)
        text('−  +', 0, -82, 23)
      }
      arc(213, 2.19, 4.09, '#aaa89c', 3)
      arc(145, 2.19, 4.09, '#aaa89c', 3)
      for (let i = 0; i <= 4; i++) tick(2.19 + i * .475, 145, 213, 3, faint)
      const labels = fuel ? ['°C', 'OIL', '↔', 'S'] : ['P', '●', 'D', '!']
      for (let i = 0; i < 4; i++) {
        const angle = 2.19 + (i + .5) * .475
        const x = 179 * Math.sin(angle), y = -179 * Math.cos(angle)
        ctx.beginPath()
        ctx.arc(x, y, 27, 0, TAU)
        const lamp = ctx.createRadialGradient(x, y + 10, 0, x, y, 27)
        lamp.addColorStop(0, ['#583625', '#432123', '#254a38', '#48332b'][i])
        lamp.addColorStop(.73, '#181719')
        lamp.addColorStop(1, '#07080a')
        ctx.fillStyle = lamp
        ctx.fill()
        ctx.strokeStyle = '#777269'
        ctx.lineWidth = 2
        ctx.stroke()
        text(labels[i], x, y + 1, labels[i] === 'OIL' ? 18 : 28, '#a79f90')
      }
    }
    // The asymmetric hood casts its deepest shadow above the scale.
    for (let i = 0; i < 2700; i++) {
      ctx.fillStyle = 'rgba(255,244,218,' + random() * .15 + ')'
      ctx.fillRect(640 * random() - 320, 640 * random() - 320, random() * 2, random() * 2)
    }
    const lip = ctx.createRadialGradient(0, 60, 173, 0, 0, 310)
    lip.addColorStop(0, 'rgba(2,2,4,0)')
    lip.addColorStop(.63, 'rgba(2,2,4,.06)')
    lip.addColorStop(.89, 'rgba(0,0,1,.41)')
    lip.addColorStop(1, 'rgba(0,0,1,.79)')
    ctx.fillStyle = lip
    ctx.fillRect(-320, -320, 640, 640)
    const hub = ctx.createRadialGradient(5, 10, 16, 5, 10, 61)
    hub.addColorStop(0, 'rgba(0,0,0,.94)')
    hub.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = hub
    ctx.fillRect(-65, -65, 140, 140)
  })
}

export function distanceWindow(parent) {
  const map = canvasMap(256, 64, () => {})
  const ctx = map.image.getContext('2d')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = 'bold 46px monospace'
  const drum = ctx.createLinearGradient(0, 0, 0, 64)
  drum.addColorStop(0, 'rgba(0,0,0,.96)')
  drum.addColorStop(.26, 'rgba(0,0,0,.17)')
  drum.addColorStop(.46, 'rgba(255,244,218,.08)')
  drum.addColorStop(.68, 'rgba(0,0,0,.06)')
  drum.addColorStop(1, 'rgba(0,0,0,.84)')
  const mat = new THREE.MeshBasicMaterial({ map, toneMapped: false })
  mesh(parent, new THREE.PlaneGeometry(.0374, .0088), mat, 0, -.018, .013)
  let last = -1
  return distance => {
    const digits = Math.floor(distance * 10) % 1000000
    if (last === digits) return
    last = digits
    const text = String(digits).padStart(6, '0')
    ctx.fillStyle = '#030407'
    ctx.fillRect(0, 0, 256, 64)
    for (let i = 0; i < 6; i++) {
      ctx.fillStyle = i === 5 ? '#ccbc9c' : '#171717'
      ctx.fillRect(2 + i * 42, 0, 40, 64)
      ctx.fillStyle = i === 5 ? '#23211f' : '#ede9d4'
      ctx.fillText(text[i], 22 + i * 42, 34)
    }
    ctx.fillStyle = drum
    ctx.fillRect(0, 0, 256, 64)
    map.needsUpdate = true
  }
}

// A common lens finish sits several millimetres in front of the needles. The
// elongated window reflection is continuous across the three bowed covers.
export function lensFinish() {
  const map = canvasMap(1024, 320, ctx => {
    const sky = ctx.createLinearGradient(360, -53, 401, 326)
    sky.addColorStop(0, 'rgba(80,84,89,.02)')
    sky.addColorStop(.31, 'rgba(176,193,210,.085)')
    sky.addColorStop(.45, 'rgba(202,214,220,.065)')
    sky.addColorStop(.47, 'rgba(103,118,139,.038)')
    sky.addColorStop(.76, 'rgba(100,112,123,.035)')
    sky.addColorStop(1, 'rgba(230,205,172,.093)')
    ctx.fillStyle = sky
    ctx.fillRect(0, 0, 1024, 320)
    for (const x of [165, 512, 859]) {
      ctx.beginPath()
      ctx.arc(x, 160, 148, .44, 2.71)
      ctx.lineWidth = 3
      ctx.strokeStyle = 'rgba(220,218,205,.27)'
      ctx.stroke()
    }
  })
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false })
}

// Hood depth varies around the dial. The upper half shades the face from the windshield.
function dial(stationary, moving, m, type, x, glass,gordini,lup) {
  const face = group(stationary, x, 0, 0)
  const isSpeed = type in speedLimits
  const fast = isSpeed||type === 'revs'
  const depth = a => .025 + .014 * Math.sin(a)
  axial(face, m.black, .064, .041, 0, 0, -.010)
  ring(face, m.graphite, .0645, .0024, 0, 0, -.002)
  for (const [r, out] of [[.063, true], [.0598, false]]) {
    surface(face, out ? m.bakelite : m.black, 64, 1, (u, v) => {
      const a = TAU * (out ? u : -u)
      return [r * Math.cos(a), r * Math.sin(a), v * depth(a) + .011]
    })
  }
  surface(face, m.graphite, 64, 1, (u, v) => {
    const a = TAU * u, r = .063 - v * .0032
    return [r * Math.cos(a), r * Math.sin(a), depth(a) + .011]
  })
  // Rolled metal lip follows the asymmetric hood. Its radius and normals
  // vary across the roll to catch a fine highlight against the black shroud.
  surface(face, m.metal, 80, 5, (u, v) => {
    const a = TAU * u, r = .0614 + .00116 * Math.cos(v * Math.PI)
    return [r * Math.cos(a), r * Math.sin(a), depth(a) + .0111 + .00082 * Math.sin(v * Math.PI)]
  })
  ring(face, m.seam, .0589, .00145, 0, 0, .017)
  ring(face, m.bright, .0581, .00086, 0, 0, .0198)
  const lens = new THREE.CircleGeometry(.0581, 80)
  const { position, uv } = lens.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setX(i, .5 + (position.getX(i) + x) / .402)
    position.setZ(i, i === 0 ? .0033 : 0)
  }
  lens.computeVertexNormals()
  mesh(face, lens, glass, 0, 0, .0201)
  const print = new THREE.MeshBasicMaterial({ map: paintDial(type,gordini,lup), toneMapped: false })
  mesh(face, new THREE.CircleGeometry(.0582, 64), print, 0, 0, .012)
  const needle = group(moving, x, 0, .0167)
  const len = fast ? .049 : .0455
  const path = new THREE.Shape()
  path.moveTo(-.0021, -.011)
  path.lineTo(-.00072, len)
  path.lineTo(.00072, len)
  path.lineTo(.0021, -.011)
  path.closePath()
  const pointer = new THREE.ShapeGeometry(path)
  mesh(needle, pointer, m.seam, .00084, -.0009, -.0032)
  mesh(needle, pointer, fast ? m.red : m.ivory)
  if (fast) block(needle, m.ivory, .0016, .012, .0003, 0, len - .006, .0002)
  axial(face, m.bakelite, .006, .004, 0, 0, .019, .0076, 24)
  ring(face, m.graphite, .006, .0007, 0, 0, .021, 24)
  axial(face, m.metal, .0016, .0006, 0, 0, .0214, .0016, 12)
  return { needle, print, odometer: isSpeed && distanceWindow(face) }
}

export function makeInstruments(staticRoot, movingRoot, m, x, y, z, tilt, works=false,gordini=false,lup=false) {
  const panel = group(staticRoot, x, y, z, tilt)
  const animated = group(movingRoot, x, y, z, tilt)
  const glass = lensFinish()
  const fuel = dial(panel, animated, m, 'fuel', -.136, glass)
  const face=lup?'longSpeed':works?'rallySpeed':'speed',revs=works||lup
  const speedo = dial(panel, animated, m, face, 0, glass)
  const charge = dial(panel, animated, m, revs?'revs':'charge', .136, glass,gordini,lup)
  const bulbs = [0x58abdc,0xff361b].map((color,i)=>{
    const material=new THREE.MeshBasicMaterial({color,toneMapped:false})
    return mesh(animated,new THREE.CircleGeometry(.0026,16),material,(i*2-1)*.009,-.04,.015)
  })
  const hotAngle=2.19+.475/2
  const overheat=mesh(animated,new THREE.CircleGeometry(.00486,24),
    new THREE.MeshBasicMaterial({color:0xff2e0c,toneMapped:false,transparent:true,opacity:.81}),
    -.136+.03256*Math.sin(hotAngle),.03256*Math.cos(hotAngle),.015)
  const limit=speedLimits[face]
  let lastTime, indicatedSpeed = 0, indicatedRevs = 0, battery = .49, distance = 31782.6
  speedo.odometer(distance)
  return (time, speed, rpm, throttle, roll, metres, lamps, handbrake, litres=18, condition) => {
    overheat.visible=(condition?.temperature||0)>107
    bulbs[0].visible=lamps&&((condition?.lamps||0)&3)!==3
    bulbs[1].visible=handbrake||!!condition?.failure||condition?.pressure<.52||
      !!condition?.corners?.some(w=>w.hose>.84)
    for(const gauge of [fuel,speedo,charge])gauge.print.color.setHex(lamps?0xedd8b7:0xd9d8d6)
    const dt = lastTime === undefined ? 0 : THREE.MathUtils.clamp(time - lastTime, 0, .125)
    if (!dt || time - lastTime > .5) indicatedSpeed = speed
    lastTime = time
    distance = 31782.6 + metres*.001
    speedo.odometer(distance)
    const vibration = Math.sin(time * 21) * Math.min(speed * .03, .4)
    indicatedSpeed += (speed + vibration - indicatedSpeed) * (1 - Math.exp(-13 * dt))
    speedo.needle.rotation.z = -speedAngle(THREE.MathUtils.clamp(indicatedSpeed, 0, limit),limit)
    if(revs){
      indicatedRevs+=(rpm-indicatedRevs)*(dt?1-Math.exp(-27*dt):1)
      charge.needle.rotation.z=-crankAngle(indicatedRevs)
    }else{
      const output = rpm < 300 ? .1 : .40 + .24 * (1 - Math.exp(-Math.max(0, rpm - 650) / 1350))
      battery += (output - battery) * (dt ? 1 - Math.exp(-5 * dt) : 1)
      charge.needle.rotation.z = -smallAngle(battery + Math.sin(time * 11) * .007 * throttle)
    }
    const level = THREE.MathUtils.clamp(litres/tank.capacity,0,1)
    fuel.needle.rotation.z = -smallAngle(level + THREE.MathUtils.clamp(roll, -.12, .12) * .08)
  }
}
