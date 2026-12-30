import {wrappedWheel} from '../raid/cabin.js'
import {mouldedWheel} from '../coachworks/horn.js'
import {columnCowl} from '../cabins/cowl.js'
import {lateWheel} from '../cn4/cabin.js'
import * as THREE from 'three'
import { axial, batch, block, canvasMap, group, mesh, ring, seeded, surface, tube } from './cabParts.js'

export const column = -.045

function crest() {
  const map = canvasMap(384, 384, ctx => {
    ctx.translate(192, 192)
    ctx.beginPath()
    ctx.moveTo(-124, -146)
    ctx.lineTo(124, -146)
    ctx.bezierCurveTo(121, -5, 151, 92, 0, 159)
    ctx.bezierCurveTo(-151, 92, -121, -5, -124, -146)
    ctx.closePath()
    ctx.fillStyle = '#174d65'
    ctx.fill()
    ctx.strokeStyle = '#d7cead'
    ctx.lineWidth = 9
    ctx.stroke()
    ctx.fillStyle = '#dedfca'
    ctx.fillRect(-107, -130, 214, 61)
    ctx.textAlign = 'center'
    ctx.font = 'bold 52px Arial, sans-serif'
    ctx.fillStyle = '#192c43'
    ctx.fillText('U A P', 0, -81)
    ctx.fillStyle = '#d7dec4'
    for (const sign of [-1, 1]) {
      ctx.save()
      ctx.scale(sign, 1)
      ctx.beginPath()
      for (const [x, y] of [[0, 6], [47, -38], [104, -47], [65, -17], [97, -23], [52, 9],
        [90, 2], [36, 39], [62, 33], [22, 65], [8, 39], [23, 86], [0, 79]]) ctx.lineTo(x, y)
      ctx.fill()
      ctx.restore()
    }
    ctx.beginPath()
    for (const [x, y] of [[-12, 21], [-22, -40], [16, -43], [27, -29], [8, -30], [13, 39]]) ctx.lineTo(x, y)
    ctx.fill()
    ctx.fillRect(-46, 90, 92, 6)
    const shine = ctx.createLinearGradient(-24, -182, 0, 120)
    shine.addColorStop(0, 'rgba(255,255,255,.25)')
    shine.addColorStop(.48, 'rgba(255,255,255,.05)')
    shine.addColorStop(1, 'rgba(48,24,0,.2)')
    ctx.fillStyle = shine
    ctx.beginPath()
    ctx.arc(0, 0, 180, 0, Math.PI * 2)
    ctx.fill()
  })
  return new THREE.MeshStandardMaterial({ map, alphaTest: .12, roughness: .21, metalness: .1,
    emissiveMap: map, emissive: 0x606468 })
}

// Pressed aluminium strips with rolled edges around each of the four piercings.
function steeringSpokes(wheel, resin) {
  const grain = canvasMap(512, 96, (ctx, w, h) => {
    const r = seeded(1970)
    const light = ctx.createLinearGradient(0, 0, 0, h)
    for (const [t, c] of [[0, '#818285'], [.14, '#f3f5f6'], [.55, '#dadbd9'], [.9, '#f6f5f0'], [1, '#949698']])
      light.addColorStop(t, c)
    ctx.fillStyle = light
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 1450; i++) {
      ctx.fillStyle = r() < .5 ? '#1e242c18' : '#ffffff66'
      ctx.fillRect(w * r() - 70, h * r(), 5 + 160 * r(), .56)
    }
  })
  const brushed = new THREE.MeshStandardMaterial({ map: grain, metalness: .42, roughness: .34,
    emissiveMap: grain, emissive: 0x4c4c4e })
  const plate = new THREE.Shape()
  plate.moveTo(.029, -.014)
  plate.lineTo(.174, -.0102)
  plate.lineTo(.174, .0102)
  plate.lineTo(.029, .014)
  plate.closePath()
  for (const [x, r] of [[.067, .0093], [.096, .0088], [.124, .0082], [.151, .0076]]) {
    const cut = new THREE.Path()
    cut.absarc(x, 0, r, 0, 2 * Math.PI, true)
    plate.holes.push(cut)
  }
  const strip = new THREE.ExtrudeGeometry(plate, { depth: .0029, curveSegments: 13,
    bevelThickness: .00072, bevelSize: .00072, bevelSegments: 2 })
  const { position, uv } = strip.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i)
    uv.setXY(i, (x - .027) / .15, .5 + position.getY(i) / .031)
    // The stamped center is slightly dished back from the rim.
    position.setZ(i, position.getZ(i) + .008 * (x - .029) / .145)
  }
  strip.computeVertexNormals()
  for (const side of [-1, 1]) {
    const spoke = group(wheel, 0, 0, -.006, 0, 0, side > 0 ? -.448 : Math.PI + .448)
    mesh(spoke, strip.clone(), brushed)
    block(spoke, resin, .022, .035, .018, .176, 0, .005, .006)
    block(spoke, resin, .024, .036, .018, .034, 0, .001, .006)
  }
  strip.dispose()
}

export function ignition(support, m, root, place) {
  const lock = group(support, ...(place || [.102, .017, -.079]), 0, .48, -.12)
  if (!place) block(support, m.black, .104, .052, .057, .065, .011, -.097, .019)
  axial(lock, m.graphite, .019, .026, 0, 0, 0, .023)
  ring(lock, m.bright, .0155, .0016, 0, 0, .013)
  axial(lock, m.metal, .014, .002, 0, 0, .013)
  block(lock, m.seam, .004, .018, .002, 0, 0, .014, .0007)
  block(lock, m.bright, .0027, .009, .021, 0, 0, .024, .0007)
  block(lock, m.bakelite, .006, .023, .026, 0, 0, .038, .003)
  ring(lock, m.bright, .012, .0011, 0, -.012, .046, 36)
  ring(lock, m.metal, .0116, .0008, 0, -.012, .0448, 36)
  // Only the key ring swings. The ignition barrel and stalks stay bolted
  // to the column, independent of the two drilled spokes.
  const tag = group(lock, 0, -.023, .043, .42, -.75, .21)
  const leather = m.padded.clone()
  leather.color.setHex(0x5b3324)
  block(tag, leather, .021, .049, .004, 0, -.023, 0, .002)
  for(const s of [-1,1])for(let i=0;i<9;i++)
    block(tag, m.metal, .0005, .0024, .0004, s*.008, -.005-.0045*i, .002)
  axial(tag, m.bright, .0032, .005, 0, -.002, 0, .0032, 16)
  block(tag, m.metal, .018, .0022, .0048, 0, -.045, 0, .0008)
  const spare = group(lock, .003, -.021, .047, .28, -.9, .55)
  ring(spare, m.metal, .0073, .0024, 0, -.006, 0, 26)
  block(spare, m.bright, .007, .032, .002, 0, -.028, 0, .0007)
  for (const y of [-.025, -.03, -.037])
    block(spare, m.metal, .003, .004, .0018, .004, y, 0, .0006)
  batch(tag);batch(spare)
  root.attach(tag);root.attach(spare)
  const homeTag=tag.quaternion.clone(),homeKey=spare.quaternion.clone()
  const tilt=new THREE.Euler()
  let x=0,z=0,u=0,v=0,previous
  return function swing(clock,ax,ay,shake){
    const dt=clock-previous
    previous=clock
    if(!(dt>=0&&dt<.2))x=z=u=v=0
    else for(let h=dt;h>0;h-=1/120){
      const step=Math.min(1/120,h)
      u+=step*(146*(THREE.MathUtils.clamp(-ax*.069,-.46,.46)-x)-5.9*u)
      v+=step*(158*(THREE.MathUtils.clamp(-ay*.086,-.72,.72)-z)-5.4*v)
      x+=u*step;z+=v*step
    }
    tag.quaternion.setFromEuler(tilt.set(x+.038*shake,0,z)).multiply(homeTag)
    spare.quaternion.setFromEuler(tilt.set(x*1.04+.012*u,.1*z,z-.022*v)).multiply(homeKey)
  }
}

// The padding stands 24 cm behind the rim in all the cabins.
function cowl(root, m, family) {
  const {rows,ring,seam,screws}=columnCowl(family,.24)
  surface(root, m.bakelite, 40, rows.length-1, (u,t,i,j)=>ring(rows[j],-2*Math.PI*u))
  for(const a of [0,Math.PI])tube(root, m.seam, .0011, seam(a), 18, 6)
  for(const [x,y,z] of screws)axial(root, m.seam, .0055, .004, x, y, z)
}

export function steering(root, shell, m, family, raid=false, cover=true, late=false) {
  const tilt = -.445
  const support = group(shell, column, -.27, -.55, tilt)
  if (cover) cowl(support, m, late ? 'sport' : family)
  for (const [height, depth, len] of [[.021, -.035, .173], [.002, -.055, .155]]) {
    const end = [-len, height + .014, depth]
    tube(support, m.graphite, .0037, [[-.031, .002, -.057], [-.086, height, depth], end])
    tube(support, m.bakelite, .0076, [end, [-len - .037, height + .02, depth]], 1, 12)
    tube(support, m.bright, .0079, [end, [-len + .002, height + .0136, depth]], 1, 12)
  }

  const swing=ignition(support, m, root)
  const wheel = group(root, column, -.27, -.55, tilt)
  if(family==='pickup'||late){
    const stalk=group(support,.094,.016,-.075,0,-.24,.242)
    block(stalk,m.black,.127,.013,.011,.029,0,0,.005)
    block(stalk,m.bakelite,.05,.024,.021,.089,0,0,.009)
    for(const x of [.109,.104,.099])block(stalk,m.graphite,.002,.021,.003,x,0,.01)
  }
  fitWheel(wheel,m,family,raid,late)
  batch(wheel)
  wheel.name='Dacia steering wheel'
  return {wheel,swing}
}

export function fitWheel(wheel,m,family,raid,late){
  if(late)lateWheel(wheel,m)
  else if(raid)wrappedWheel(wheel,m,crest)
  else if(family!=='sport'&&family!=='pickup')periodWheel(wheel,m,family==='eleven')
  else mouldedWheel(wheel,m,family==='pickup',crest)
}

function periodWheel(wheel,m,early){
  const resin = new THREE.MeshPhysicalMaterial({ color: 0x171719, roughness: .235,
    clearcoat: .89, clearcoatRoughness: .115, envMapIntensity: 1.24 })
  const rim = new THREE.TorusGeometry(.189, .0096, 20, 144)
  mesh(wheel, rim, resin).scale.z = 1.21
  ring(wheel, m.black, .1796, .00046, 0, 0, .0002, 144)
  steeringSpokes(wheel, resin)
  axial(wheel, m.black, .043, .015, 0, 0, -.001, .046)
  axial(wheel, resin, .038, .015, 0, 0, .013, .043)
  ring(wheel, m.bright, .0384, .0012, 0, 0, .019)
  ring(wheel, resin, .0337, .0046, 0, 0, .0205)
  axial(wheel, m.black, .0298, .004, 0, 0, .0217)
  ring(wheel, m.graphite, .022, .0013, 0, 0, .024)
  ring(wheel, m.bright, .0198, .00075, 0, 0, .0245)
  axial(wheel, resin, .0189, .003, 0, 0, .024)
  if(early){
    axial(wheel,m.metal,.0188,.003,0,0,.0252)
    for(const r of [.014,.016,.018])ring(wheel,m.bright,r,.00045,0,0,.0268)
  }
  mesh(wheel, new THREE.PlaneGeometry(early?.021:.032, early?.021:.032), crest(), 0, 0, early?.0269:.0258)
}

function lettering() {
  const map = canvasMap(640, 130, ctx => {
    const ink = ctx.createLinearGradient(0, 12, 0, 113)
    for (const [t, c] of [[0, '#fffdee'], [.45, '#e8e3d3'], [.51, '#888883'], [1, '#e7e5dc']])
      ink.addColorStop(t, c)
    ctx.fillStyle = ink
    ctx.font = 'italic 700 88px Arial, sans-serif'
    ctx.shadowColor = '#111'
    ctx.shadowBlur = 5
    ctx.shadowOffsetY = 3
    for(const [i,ch] of [...'Dacia'].entries())ctx.fillText(ch,54+i*113,96)
  })
  return new THREE.MeshStandardMaterial({map, alphaTest:.17,roughness:.27,metalness:.38})
}

function aluminium(m) {
  const finish = m.metal.clone()
  finish.map = canvasMap(2048, 128, (ctx, w, h) => {
    const rand = seeded(1973)
    const wash = ctx.createLinearGradient(0, 0, 0, h)
    for (const [t, value] of [[0, '#555558'], [.18, '#b8b8ba'], [.5, '#ebeae6'], [.81, '#fffefa'], [1, '#adaba6']])
      wash.addColorStop(t, value)
    ctx.fillStyle = wash
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 5200; i++) {
      ctx.fillStyle = rand() > .5 ? 'rgba(255,255,255,.09)' : 'rgba(41,36,32,.065)'
      ctx.fillRect(rand() * w, rand() * h, 5 + rand() * 126, .62)
    }
    for (const [x, r] of [[-.344, .047], [-.264, .03], [column - .136, .093],
      [column, .093], [column + .136, .093], [.312, .039]]) {
      const u = (x + .46) * w / 1.58
      const v = (r < .05 ? .55 : .68) * h
      const radius = r * w / 1.58
      const shade = ctx.createRadialGradient(u, v, radius * .4, u, v, radius)
      shade.addColorStop(0, '#26221e')
      shade.addColorStop(.4, 'rgba(25,21,19,.52)')
      shade.addColorStop(1, 'rgba(25,21,19,0)')
      ctx.fillStyle = shade
      ctx.fillRect(u - radius, 0, radius * 2, h)
    }
  })
  return finish
}

function switchLegend() {
  const map = canvasMap(512, 96, ctx => {
    ctx.lineWidth = 6
    ctx.strokeStyle = '#d1caba'
    // Windscreen wiper, parking lamps, fan, hazard lights.
    ctx.beginPath()
    ctx.moveTo(44, 67)
    ctx.lineTo(30, 30)
    ctx.quadraticCurveTo(64, 15, 98, 30)
    ctx.lineTo(84, 67)
    ctx.closePath()
    ctx.moveTo(53, 65)
    ctx.lineTo(77, 33)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(190, 48, 23, -Math.PI / 2, Math.PI / 2)
    ctx.closePath()
    ctx.stroke()
    ctx.fillStyle = ctx.strokeStyle
    for (const y of [32, 45, 58]) ctx.fillRect(162, y, 19, 5)
    ctx.save()
    ctx.translate(320, 48)
    for (let i = 0; i < 3; i++) {
      ctx.rotate(Math.PI * 2 / 3)
      ctx.beginPath()
      ctx.ellipse(0, 15, 7, 17, .27, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
    ctx.strokeStyle = '#d94a26'
    ctx.lineWidth = 8
    ctx.beginPath()
    ctx.moveTo(448, 18)
    ctx.lineTo(479, 71)
    ctx.lineTo(417, 71)
    ctx.closePath()
    ctx.stroke()
  })
  return new THREE.MeshBasicMaterial({ map, alphaTest: .18, toneMapped: false })
}

function knobs(root, m) {
  const plinth = group(root, 0, -.25, -.769, -.265)
  // Rotary lights and starter choke in their own pressed-metal recesses.
  for (const [x,y,size] of [[-.347,.012,1.08],[-.275,.012,.74],[.306,.025,.86]]) {
    const p=group(plinth,x,y,.007)
    p.scale.setScalar(size)
    axial(p, m.bright, .021, .006, 0, 0, 0, .022, 36)
    axial(p, m.bakelite, .017, .011, 0, 0, .005, .019, 32)
    axial(p, m.metal, .006, .02, 0, 0, .017, .007, 14)
    axial(p, m.bakelite, .013, .018, 0, 0, .029, .011, 32)
    ring(p, m.graphite, .0127, .001, 0, 0, .038,32)
    axial(p, x>0?m.metal:m.black, .0095, .0012, 0, 0, .038, .0095,24)
    if(x<-.30)block(p,m.ivory,.0014,.006,.001,0,.006,.0389)
  }
  // Slim chrome bezels above the two heater slides.
  const legends = switchLegend()
  for (const [index,x] of [.196,.224,.252,-.205].entries()) {
    const rocker=group(plinth,x,.024,.004)
    if(index===3)rocker.position.set(-.31,-.004,.008)
    block(rocker,m.bright,.026,.037,.005,0,0,0,.0015)
    block(rocker,m.seam,.023,.034,.007,0,0,.001,.002)
    block(rocker,m.bakelite,.019,.029,.01,0,0,.005,.002,-.27)
    const face=new THREE.PlaneGeometry(.015,.011)
    const uv=face.attributes.uv
    for(let i=0;i<uv.count;i++)uv.setX(i,(index+uv.getX(i))/4)
    mesh(rocker,face,legends,0,.005,.0096,-.27)
  }
  block(plinth,m.graphite,.156,.025,.004,.258,-.012,.006,.001)
  block(plinth,m.metal,.154,.023,.005,.258,-.012,.006,.001)
  for(const s of [-1,1]){
    const y=-.012+s*.005
    block(plinth,m.seam,.147,.006,.003,.258,y,.01,.001)
    const x=.258+s*.043
    block(plinth,m.metal,.006,.003,.017,x,y,.018)
    block(plinth,m.bakelite,.024,.007,.012,x,y,.029,.002)
    block(plinth,m.graphite,.015,.001,.001,x,y+.001,.036)
    for(let i=0;i<11;i++)
      block(plinth,i===10&&s>0?m.red:m.black,.0013,.001,.001,.198+i*.012,y+.004,.01)
  }
  // Individual raised script and a separate glovebox latch.
  const badge=group(root,.815,-.261,-.755,-.4)
  mesh(badge,new THREE.PlaneGeometry(.177,.032),lettering(),0,0,.005)
  block(root,m.graphite,.031,.013,.012,.652,-.265,-.758,.004)
  block(root,m.bright,.021,.006,.004,.652,-.264,-.751,.002)
}

// The padded glovebox lid opens upwards, with its forward edge dropping
// over the fascia. The lip and side gaps follow the lid all the way round.
function glovebox(shell, m, vinyl) {
  const box = group(shell, .748, -.194, -.835, .157)
  block(box, m.seam, .471, .024, .17, 0, -.01, 0, .009)
  block(box, vinyl, .46, .024, .161, 0, -.006, 0, .009)
  block(box, m.black, .461, .012, .007, 0, -.013, .079, .003)
  block(box, m.bright, .45, .0018, .002, 0, -.011, .082, .0007)
  for (const x of [-.162, .162]) {
    block(box, m.graphite, .043, .005, .012, x, -.001, -.081, .002)
    tube(box, m.bright, .0013, [[x-.019, .001, -.081], [x+.019, .001, -.081]])
  }
  block(box, m.bakelite, .051, .009, .02, 0, -.024, .068, .003)
  block(box, m.metal, .04, .002, .003, 0, -.023, .079)
}

function radioConsole(shell, m) {
  const console = group(shell, .316, -.493, -.636, -.36)
  block(console, m.black, .258, .334, .125, 0, -.014, -.044, .014)
  block(console, m.padded, .239, .302, .019, 0, -.016, .017, .008)
  block(console, m.metal, .19, .053, .016, 0, .064, .028, .003)
  block(console, m.seam, .117, .042, .006, 0, .064, .037, .002)
  for (let i = 0; i <= 28; i++)
    block(console, m.metal, .00075, i % 4 ? .006 : .012, .001, (i - 14) * .0038, .072, .0405)
  block(console, m.red, .001, .034, .001, .017, .064, .041)
  for (const x of [-.076, .076]) {
    axial(console, m.bright, .016, .006, x, .064, .038)
    axial(console, m.bakelite, .013, .014, x, .064, .047)
    ring(console, m.graphite, .01, .001, x, .064, .054)
    axial(console, m.black, .032, .01, x, -.005, .03)
    ring(console, m.bright, .028, .0025, x, -.005, .036)
    for (let j = -4; j <= 4; j++) {
      const t = j * .48
      block(console, m.metal, .0012, .004, .001, x + .021 * Math.sin(t), -.005 + .021 * Math.cos(t), .036, 0, 0, 0, -t)
    }
    tube(console, m.metal, .0009, [[x, -.005, .037], [x + Math.sign(x)*.013, .008, .037]])
  }
  for (let i = 0; i < 10; i++)
    block(console, m.seam, .137, .003, .002, 0, -.059 - i * .007, .026)
  // Shallow parcel shelf below the passenger's knee pad.
  block(shell, m.bakelite, .596, .014, .134, .753, -.465, -.73, .006)
  block(shell, m.graphite, .592, .003, .005, .753, -.46, -.662)
}

export function dashboard(shell, m, apron = true) {
  const xStart = -.46, xEnd = 1.12
  const shoulder = x => .042 * THREE.MathUtils.smoothstep(x, .361, .503)
  const vinyl = m.padded.clone()
  vinyl.color.setHex(0x747474)
  vinyl.roughness = .71
  const silver = m.aluminium || aluminium(m)
  if (!m.aluminium) {
    silver.color.setHex(0xe3e1de)
    silver.metalness = .38
    silver.roughness = .46
  }

  // A level lower rail and a swept, raised instrument hood share the same
  // cross-sections. Flatten the step as it reaches the base of the screen.
  const fascia = (mtrl, profile, ribbed = false) => {
    surface(shell, mtrl, ribbed ? 520 : 96, profile.length - 1, (u, v, i, j) => {
      const x = xStart + (xEnd - xStart) * u
      const [y, z, drop = 0] = profile[j]
      const fold = ribbed ? (.5+.5*Math.cos(Math.PI*2*(u*43+.066*Math.sin(52*u)+.07*v)))**5 : 0
      const padding = ribbed ? Math.sin(Math.PI * v)*(.005-.012*fold) : 0
      // Die the rib into the binding at both seams. Dropping the top
      // vertices left narrow openings onto bright sky behind the fascia.
      const crease=fold*.005*v*Math.sin(Math.PI*v)
      return [x, y - drop * shoulder(x) - crease, z + padding]
    })
  }
  // Seen past an open door, the footwell is open below the rail.
  fascia(m.black, [...(apron ? [[-.68, -.772], [-.435, -.776]] : [[-.38, -1.02], [-.43, -.89]]), [-.414, -.783], [-.396, -.756], [-.367, -.754]])
  const rail=m.padded.clone()
  rail.roughness=.39
  rail.color.setHex(0x44464a)
  fascia(rail, [[-.367, -.754], [-.352, -.739], [-.322, -.733], [-.302, -.737], [-.294, -.748]], true)
  fascia(m.graphite, [[-.294, -.748], [-.29, -.747], [-.286, -.752]])
  fascia(m.bright, [[-.286, -.752], [-.284, -.751], [-.282, -.754]])
  fascia(silver, [[-.282, -.754], [-.242, -.772, .48], [-.199, -.79, 1]])
  fascia(m.bright, [[-.199, -.79, 1], [-.196, -.79, 1], [-.194, -.792, 1]])
  fascia(m.seam, [[-.194, -.792, 1], [-.192, -.778, 1], [-.19, -.77, 1]])
  fascia(m.black, [[-.19, -.77, 1], [-.186, -.759, 1], [-.18, -.757, 1]])
  fascia(vinyl, [[-.18, -.757, 1], [-.171, -.756, 1], [-.164, -.764, 1],
    [-.161, -.78, 1], [-.159, -.796, 1], [-.159, -.855, .77], [-.165, -.907, .37],
    [-.171, -.933, 0], [-.189, -.991, 0], [-.207, -1.02, 0]])
  fascia(m.rubber, [[-.207, -1.02], [-.218, -1.035], [-.278, -1.047]])
  glovebox(shell, m, vinyl)

  // A long shallow plenum stands proud of the pad. Each vertical blade has
  // a narrow front edge against the dark duct, visible from the driver's seat.
  const duct = group(shell, .329, -.173, -.964, -.24)
  block(duct, m.rubber, 1.29, .035, .066, 0, .001, 0, .012)
  block(duct, m.seam, 1.264, .032, .056, 0, .007, .009, .005)
  for (let i = -76; i <= 76; i++) {
    const x = i * .00822
    block(duct, m.graphite, .0027, .031, .054, x, .011, .013)
  }
  block(duct, m.bakelite, 1.268, .003, .01, 0, .026, .035)
  block(duct, m.metal, 1.255, .0015, .003, 0, .027, .04)
  for (const x of [-.217, .217])
    block(duct, m.rubber, .017, .034, .059, x, .011, .012, .003)
  radioConsole(shell, m)
  knobs(shell, m)
}
