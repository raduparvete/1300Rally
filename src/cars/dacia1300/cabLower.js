import {hydraulicLever} from '../raid/cabin.js'
import * as THREE from 'three'
import { axial, batch, block, canvasMap, group, mesh, ring, surface, tube } from './cabParts.js'
import {gate,hydraulicAngle} from './movements.js'
import {cloth,gaiter} from '../cn4/cabin.js'

// Nine heat-sealed channels in the centre of each cushion. The same profile
// drives both the depth of each fold and the occlusion in the seam.
function cushion(shell, x, m, hide, family, raid, late) {
  const seat = group(shell, x, -.564, -.145, .092)
  block(seat, m.black, .521, .19, .477, 0, -.136, 0, .051)
  block(seat, m.padded, .555, .118, .516, 0, -.077, 0, .047)
  const early=family==='eleven',truck=family==='pickup',coupe=family==='sport'
  const tint = []
  const top = surface(seat, hide, 144, 24, (u, v) => {
    const a = u * 2 - 1, b = 1 - 2 * v
    const edge = Math.abs(a)
    const panel = !truck && !late && Math.abs(a) <= (early?.81:.501)
    const fold = panel ? (.5 - .5 * Math.cos(a * (early?10:18) * Math.PI+.07*Math.sin(b*10+a*5))) ** 5 : 0
    const bolster = (raid?.093:coupe?.038:.019) * Math.sin(Math.PI * THREE.MathUtils.smoothstep(edge, .49, 1))
    const roll = .047 * (edge ** 18 + b ** 16)
    const crease=Math.sin(38*a+b*18)*Math.sin(22*a-b*13)*.0011*(1-edge)
    const shade = .98 - .28 * fold - .21 * edge ** 12 - .13 * b ** 12 + crease*27
    const stripe=truck&&edge>.518&&edge<.702?.12:1
    tint.push(shade*stripe,shade*stripe,shade*stripe)
    return [.278 * a * (1 - .075 * b ** 10), bolster - roll - .0046 * fold + .005 * b * b + crease,
      .26 * b * (1 - .08 * edge ** 10)]
  })
  top.geometry.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
  const piping = []
  for (const sign of [-1, 1]) {
    for (const [a, b] of [[-.275, -.187], [-.262, -.236], [-.22, -.255], [0, -.26], [.22, -.255],
      [.262, -.236], [.275, -.187], [.277, 0]]) piping.push([a * sign, -.022, b * sign])
    block(seat, m.graphite, .023, .017, .492, sign * .212, -.202, -.013, .006)
    axial(seat, m.bakelite, .018, .028, sign * .237, -.12, -.234, .02)
  }
  tube(seat, m.rubber, .0031, [...piping, piping[0]], 96)
  // The cloth is sewn across as well, behind the knees.
  if(late)tube(seat,m.graphite,.0014,Array.from({length:13},(_,i)=>{const a=i/6-1;return [.176*a,.0022,-.098-.018*(1-a*a)]}),30,6)
  for(const s of [-1,1]){
    const e=(late?.178:early?.228:truck?.187:.137)*s
    tube(seat,m.graphite,.0014,[[e,-.034,-.258],[e,.001,-.203],[e,-.001,0],[e,.001,.205],[e,-.037,.259]],32,6)
  }
}

function door(shell, m, s, family, end, late) {
  // Local positive Z always points towards the passengers.
  const panel = group(shell, .34 + .755 * s, 0, 0, 0, -s * Math.PI / 2)
  const early=family==='eleven',truck=family==='pickup'||late,sport=family==='sport'
  const card=m.padded.clone()
  if(sport)card.color.setHex(0x9297a3)
  if(truck)card.color.setHex(0x292c33)
  // The door card ends at the striker. Keep the rear pillar and sill on
  // the car as it swings free, even in the pickup's shorter cab.
  const width=end+.944,mid=s*(end-.944)*.5
  block(panel, early?m.paint:card, width, .677, .061, mid, -.554, -.033, .018)
  block(panel, m.paint, end+.11, .041, .05, s*(end-.11)*.5, -.203, -.038, .006)
  block(panel, m.black, end+.111, .025, .03, s*(end-.111)*.5, -.181, -.033, .006)
  block(panel, m.bright, end+.111, .004, .006, s*(end-.111)*.5, -.187, -.014)
  if(early){
    block(panel,m.bakelite,width-.123,.173,.013,mid,-.369,.003,.006)
    block(panel,m.black,width-.143,.154,.009,mid,-.369,.011,.004)
  }
  if(truck){
    const speaker=group(panel,-.518*s,-.631,.032)
    axial(speaker,m.bakelite,.079,.023,0,0,0,.085,48)
    ring(speaker,m.graphite,.073,.0026,0,0,.012)
    axial(speaker,m.seam,.069,.009,0,0,.013,.069,32)
    for(let i=-12;i<=12;i++){
      const len=Math.sqrt(.065**2-(i*.005)**2)
      block(speaker,m.padded,len*2,.0027,.0025,0,i*.005,.018)
    }
    block(panel,m.black,.484,.107,.041,-.183*s,-.671,.04,.018)
    block(panel,m.padded,.489,.013,.049,-.183*s,-.618,.048,.006)
  }
  block(panel, m.graphite, width-.084, .005, .006, mid, -.272, .003)
  block(panel, m.black, width-.123, .256, .02, mid, -.655, .005, .009)
  block(panel, m.graphite, width-.126, .004, .007, mid, -.529, .014)
  for (let i = 0; i < 10; i++)
    block(panel, m.rubber, width-.153, .007, .004, mid, -.562 - .021 * i, .015, .0018)
  const handle = group(panel, -.306 * s, -.317, .006)
  block(handle, m.bright, .128, .045, .008, 0, 0, 0, .004)
  block(handle, m.seam, .121, .039, .01, 0, 0, .002, .005)
  tube(handle, m.bright, .006, [[-.04*s, 0, .006], [-.024*s, .001, .019], [.043*s, .006, .024]])
  const crank = group(panel, -.485 * s, -.394, .005)
  axial(crank, m.black, .029, .011, 0, 0, .004)
  axial(crank, m.bright, .02, .014, 0, 0, .016)
  axial(crank, m.bakelite, .013, .005, 0, 0, .023)
  block(crank, m.bright, .016, .12, .012, s * .032, -.05, .024, .005, 0, 0, s * .57)
  axial(crank, m.graphite, .014, .011, .063 * s, -.099, .024)
  axial(crank, m.bakelite, .016, .032, .063 * s, -.099, .044, .014)
  ring(crank, m.graphite, .012, .0011, .063 * s, -.099, .06)
  const grip = group(panel, -.135 * s, -.448, .014)
  for (const sign of [-1, 1]) {
    block(grip, m.graphite, .042, .046, .069, .124 * sign, 0, .015, .008)
    axial(grip, m.bright, .005, .006, .124 * sign, 0, .061)
  }
  block(grip, sport?card:m.padded, .297, .047, .046, 0, 0, .049, .019)
  block(grip, m.metal, .273, .006, .005, 0, -.01, .072, .002)
}

function shifter(shell, m, dynamic, family, raid, late) {
  const tunnel = group(shell, .333, -.77, -.394)
  block(tunnel, m.padded, .176, .131, 1.233, 0, -.052, .33, .037)
  block(tunnel, m.black, .155, .022, .176, 0, .013, 0, .011)
  const folds = [[.074, .019], [.072, .034], [.052, .04], [.064, .052], [.044, .057],
    [.052, .069], [.031, .074], [.037, .083], [.017, .09], [.014, .102]]
  if(late)gaiter(tunnel,m)
  else mesh(tunnel, new THREE.LatheGeometry(folds.map(([x, y]) => new THREE.Vector2(x, y)), 32), m.rubber)
  const lever = group(dynamic, .333, -.676, -.394, -.172, 0, -.047)
  lever.name='Gear lever'
  tube(lever, late?m.metal:m.bright, .006, [[0, 0, 0], [0, .305, 0]], 1, 16)
  tube(lever, m.graphite, .0105, [[0, .271, 0], [0, .296, 0]], 1, 20)
  const grip=m.bakelite.clone()
  grip.roughness=.12
  grip.color.setHex(0x171c23)
  mesh(lever, new THREE.SphereGeometry(.0265, 32, 18), grip, 0, .314, 0).scale.y = 1.19
  ring(lever,m.bright,.0266,.00085,0,.315,0).rotation.x=-Math.PI*.5
  ring(lever, m.bright, .018, .0014, 0, .337, 0).rotation.x = -Math.PI / 2
  tube(lever, m.metal, .0175, [[0, .336, 0], [0, .34, 0]], 1, 30)
  const cap=mesh(lever,new THREE.SphereGeometry(.0164,32,12),m.bright,0,.339,0)
  cap.scale.y=.25
  if(family){
    const early=family==='eleven',truck=family==='pickup'
    // The white H gate is on a recessed Bakelite insert. The hand still
    // meets the same knob centre when fifth or reverse is selected.
    const map=canvasMap(256,256,c=>{
      c.fillStyle='#212226'
      c.fillRect(0,0,256,256)
      c.strokeStyle=c.fillStyle='#c9c7bc'
      c.textAlign='center'
      c.font='bold 34px monospace'
      c.lineWidth=5
      c.beginPath()
      for(let j=0;j<3;j++){
        const x=66+62*j
        if(!early||j<2)c.fillText(1+j*2,x,84)
        c.fillText(j===2?'R':2+j*2,x,193)
        c.moveTo(x,early&&j===2?128:94);c.lineTo(x,157)
      }
      c.moveTo(66,128);c.lineTo(190,128);c.stroke()
    })
    for(const obj of lever.children)if(obj.position.y>=.315)obj.material=grip
    mesh(lever,new THREE.CircleGeometry(.0162,32),new THREE.MeshStandardMaterial({map,roughness:.43}),
      0,.3435,0,-Math.PI/2)
    if(truck){
      tube(lever,m.rubber,.008,[[0,.049,0],[0,.292,0]],1,18)
      tube(lever,m.bakelite,.015,[[0,.259,0],[0,.304,0]],1,18)
      for(let j=0;j<4;j++)block(tunnel,m.rubber,.148-j*.022,.018,.162-j*.026,0,.021+j*.017,0,.009)
    }
  }
  const brake = group(dynamic, .321, -.764, .064, .26)
  brake.name='Handbrake'
  if(raid)hydraulicLever(shell,brake,m)
  else{
    block(brake, m.black, .032, .035, .249, 0, .017, -.112, .009)
    tube(brake, m.bakelite, .018, [[0, .019, -.14], [0, .019, -.266]])
    axial(brake, m.bright, .009, .013, 0, .019, -.27)
  }
  batch(lever)
  batch(brake)
  const motion={upright:raid,knob:new THREE.Vector3(),handle:new THREE.Vector3()}
  return view=>{
    gate(view,motion)
    lever.rotation.z=-.047-(view.gear?motion.horizontal*.097:0)
    lever.rotation.x=-.172+(view.gear?motion.longitudinal*.115:0)
    brake.rotation.x=raid?hydraulicAngle(motion.brake):.26+.56*motion.brake
    motion.knob.set(0,.314,0).applyQuaternion(lever.quaternion).add(lever.position)
    motion.handle.set(0,raid?.315:.019,raid?0:-.209).applyQuaternion(brake.quaternion).add(brake.position)
    return motion
  }
}

export function lowerCabin(shell, m, dynamic, family, raid, doors, late) {
  const hide = m.padded.clone()
  hide.color.setHex(family==='eleven'?0x323234:family==='sport'?0x959dad:family==='pickup'?0x868988:0xb8b8bf)
  if(raid)hide.color.setHex(0x302f2e)
  if(late){hide.color.setHex(0xffffff);hide.map=cloth();hide.bumpMap=null}
  hide.vertexColors = true
  hide.roughness = late||family==='pickup'||family==='sport'?.79:.41
  if(family==='pickup'){
    const weave=canvasMap(128,128,c=>{
      c.fillStyle='#a1a1a0'
      c.fillRect(0,0,128,128)
      for(let i=0;i<32;i++)for(let j=0;j<32;j++){
        c.fillStyle=(i+j)%2?'#e4e6eb':'#757981'
        c.fillRect(i*4,j*4,3,3)
      }
    })
    weave.wrapS=weave.wrapT=THREE.RepeatWrapping
    weave.repeat.set(10,9)
    hide.map=weave
  }
  block(shell, m.seam, 1.66, .067, 1.77, .34, -.919, -.162)
  block(shell, m.seam, 1.65, .158, .28, .34, -.827, -.724)
  block(shell, m.black, 1.66, .572, .095, .34, -.627, -.835)
  block(shell, m.seam, 1.66, .221, .142, .34, -.531, -.85)
  for (const side of [-1, 1]) {
    door(doors.get(side), m, side, family, doors.end, late)
    cushion(shell, .34 + side * .338, m, hide, family, raid, late)
    const x = .34 + side * .359
    block(shell, m.rubber, .529, .014, .454, x, -.881, -.438, .006)
    for (let i = -16; i <= 16; i++)
      block(shell, m.black, .005, .004, .432, x + .015 * i, -.874, -.438)
  }
  for (const [x, w, h,bend] of [[-.173,.059,.067,.028],[-.045,.059,.067,-.029],[.081,.04,.109,.016]]) {
    tube(shell, m.black, .007, [[x+bend,-.588,-.695],[x+bend,-.677,-.652],[x,-.755,-.602],[x,-.778,-.55]])
    const pedal = group(shell, x, -.778, -.552, -.52)
    block(pedal, m.rubber, w, h, .017, 0, 0, 0, .006)
    block(pedal, m.metal, w-.005, h-.005, .006, 0, 0, .008, .002)
    for (let i = -.5 * h + .012; i < .5 * h; i += .014)
      for (let j = -.5*w+.012; j < .5*w-.008; j += .016)
        axial(pedal,m.black,.0042,.002,j,i,.011,.0046,8)
  }
  return shifter(shell, m, dynamic, family, raid, late)
}
